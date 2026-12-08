import { Router } from "express";
import {
  OnlinePaymentReview,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShipmentCarrier,
} from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import {
  adminListOrdersQuerySchema,
  updateOrderStatusSchema,
  updatePaymentReviewSchema,
  type AdminListOrdersQuery,
} from "../../orders/schemas.js";
import {
  carrierDisplayName,
  resolveTrackingUrl,
} from "../../orders/shipment.js";
import { serializeAdminOrder } from "../../orders/serializer.js";
import { deleteUploadFile, isLocalUploadUrl } from "../../uploads/paths.js";
import {
  correctPendingReason,
  listPendingReasonSuggestions,
  rememberPendingReason,
} from "../../orders/pendingReasons.js";
import {
  getAdminOrderById,
  listAdminOrders,
} from "../../orders/service.js";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { AppError } from "../../middleware/errorHandler.js";
import { validateBody, validateQuery } from "../../middleware/validate.js";

export const adminOrdersRouter = Router();

adminOrdersRouter.use(requireAdmin);

function getRouteParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

adminOrdersRouter.get(
  "/",
  validateQuery(adminListOrdersQuerySchema),
  async (req, res, next) => {
    try {
      const query = res.locals.validatedQuery as AdminListOrdersQuery;
      const { total, orders } = await listAdminOrders(query);

      res.json({
        success: true,
        data: {
          orders: orders.map(serializeAdminOrder),
          pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit) || 1,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

adminOrdersRouter.get("/pending-reasons", async (_req, res, next) => {
  try {
    const suggestions = await listPendingReasonSuggestions();
    res.json({
      success: true,
      data: { suggestions },
    });
  } catch (error) {
    next(error);
  }
});

adminOrdersRouter.get("/:id", async (req, res, next) => {
  try {
    const orderId = getRouteParam(req.params.id);
    const order = await getAdminOrderById(orderId);

    if (!order) {
      res.status(404).json({
        success: false,
        error: "Order not found",
      });
      return;
    }

    res.json({
      success: true,
      data: serializeAdminOrder(order),
    });
  } catch (error) {
    next(error);
  }
});

adminOrdersRouter.patch(
  "/:id/status",
  validateBody(updateOrderStatusSchema),
  async (req, res, next) => {
    try {
      const orderId = getRouteParam(req.params.id);
      const {
        status,
        statusReason,
        packedImageUrl,
        carrier,
        carrierName,
        trackingId,
        trackingUrl,
      } = req.body;

      const existing = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!existing) {
        res.status(404).json({
          success: false,
          error: "Order not found",
        });
        return;
      }

      const pendingReason =
        status === "PENDING" && typeof statusReason === "string"
          ? correctPendingReason(statusReason)
          : null;

      const nextCarrier: ShipmentCarrier | null = carrier ?? existing.carrier;
      const nextTrackingId =
        typeof trackingId === "string" ? trackingId : existing.trackingId;
      const nextPackedImageUrl =
        typeof packedImageUrl === "string"
          ? packedImageUrl
          : existing.packedImageUrl;
      const nextCarrierName =
        nextCarrier === ShipmentCarrier.INDIA_POST
          ? "India Post"
          : carrierName?.trim() || existing.carrierName;

      const requiresShipment =
        status === OrderStatus.SHIPPED ||
        (status === OrderStatus.DELIVERED &&
          (!existing.trackingId || !existing.carrier || !existing.packedImageUrl));

      if (requiresShipment) {
        if (!nextPackedImageUrl) {
          throw new AppError(
            400,
            "Upload a packed parcel photo before marking this order shipped"
          );
        }
        if (!nextCarrier) {
          throw new AppError(400, "Select India Post or another courier");
        }
        if (nextCarrier === ShipmentCarrier.OTHER && !nextCarrierName) {
          throw new AppError(400, "Enter the courier name");
        }
        if (!nextTrackingId) {
          throw new AppError(400, "Enter the parcel tracking ID");
        }
      }

      const keepShipment =
        status === OrderStatus.SHIPPED ||
        status === OrderStatus.DELIVERED ||
        status === OrderStatus.PROCESSING;

      const shipmentData = keepShipment
        ? {
            packedImageUrl: nextPackedImageUrl,
            carrier: nextCarrier,
            carrierName: carrierDisplayName(nextCarrier, nextCarrierName),
            trackingId: nextTrackingId,
            trackingUrl: resolveTrackingUrl(
              nextCarrier,
              typeof trackingUrl === "string" ? trackingUrl : existing.trackingUrl
            ),
            shippedAt:
              status === OrderStatus.SHIPPED
                ? existing.shippedAt ?? new Date()
                : existing.shippedAt,
          }
        : {
            packedImageUrl: existing.packedImageUrl,
            carrier: existing.carrier,
            carrierName: existing.carrierName,
            trackingId: existing.trackingId,
            trackingUrl: existing.trackingUrl,
            shippedAt: existing.shippedAt,
          };

      const movingToCancelled =
        existing.status !== OrderStatus.CANCELLED &&
        status === OrderStatus.CANCELLED;
      const restoringFromCancelled =
        existing.status === OrderStatus.CANCELLED &&
        status !== OrderStatus.CANCELLED;

      const order = await prisma.$transaction(async (tx) => {
        if (movingToCancelled) {
          for (const item of existing.items) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        } else if (restoringFromCancelled) {
          for (const item of existing.items) {
            const decremented = await tx.product.updateMany({
              where: {
                id: item.productId,
                stock: { gte: item.quantity },
              },
              data: { stock: { decrement: item.quantity } },
            });
            if (decremented.count === 0) {
              throw new AppError(
                409,
                `Not enough stock to re-open this order for "${item.productNameSnapshot}"`
              );
            }
          }
        }

        return tx.order.update({
          where: { id: orderId },
          data: {
            status,
            // Customer-visible note while pending; clear once order moves on
            statusReason: pendingReason,
            ...shipmentData,
          },
          include: {
            items: { orderBy: { id: "asc" } },
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
              },
            },
          },
        });
      });

      if (pendingReason) {
        await rememberPendingReason(pendingReason);
      }

      if (
        typeof packedImageUrl === "string" &&
        existing.packedImageUrl &&
        existing.packedImageUrl !== packedImageUrl &&
        isLocalUploadUrl(existing.packedImageUrl, "orders")
      ) {
        await deleteUploadFile(existing.packedImageUrl, "orders").catch(() => false);
      }

      res.json({
        success: true,
        data: serializeAdminOrder(order),
      });
    } catch (error) {
      next(error);
    }
  }
);

adminOrdersRouter.patch(
  "/:id/payment-review",
  validateBody(updatePaymentReviewSchema),
  async (req, res, next) => {
    try {
      const orderId = getRouteParam(req.params.id);
      const { action, rejectionReason } = req.body;

      const existing = await prisma.order.findUnique({
        where: { id: orderId },
      });

      if (!existing) {
        res.status(404).json({
          success: false,
          error: "Order not found",
        });
        return;
      }

      if (existing.paymentMethod !== PaymentMethod.ONLINE) {
        res.status(400).json({
          success: false,
          error: "Payment review is only available for ONLINE orders",
        });
        return;
      }

      const updateData =
        action === "approve"
          ? {
              paymentStatus: PaymentStatus.PAID,
              onlinePaymentReview: OnlinePaymentReview.APPROVED,
              paymentRejectionReason: null,
            }
          : {
              paymentStatus: PaymentStatus.FAILED,
              onlinePaymentReview: OnlinePaymentReview.REJECTED,
              paymentRejectionReason: rejectionReason,
            };

      const order = await prisma.order.update({
        where: { id: orderId },
        data: updateData,
        include: {
          items: { orderBy: { id: "asc" } },
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
        },
      });

      res.json({
        success: true,
        data: serializeAdminOrder(order),
      });
    } catch (error) {
      next(error);
    }
  }
);
