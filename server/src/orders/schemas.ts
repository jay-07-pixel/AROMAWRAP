import { z } from "zod";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShipmentCarrier,
} from "@prisma/client";
import { PACKED_IMAGE_PATH } from "./shipment.js";

const shippingFieldsSchema = z.object({
  shippingName: z.string().trim().min(1).max(200),
  shippingEmail: z
    .string()
    .trim()
    .email()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value === "" ? undefined : value)),
  shippingPhone: z.string().trim().min(1).max(30),
  shippingAddress: z.string().trim().min(1).max(500),
  shippingCity: z.string().trim().min(1).max(100),
  shippingState: z.string().trim().min(1).max(100),
  shippingPincode: z.string().trim().min(1).max(20),
});

const upiTransactionRefSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9]{10,35}$/,
    "Enter a valid UPI UTR / Transaction ID (10–35 letters or digits)"
  );

export const createOrderSchema = shippingFieldsSchema
  .extend({
    paymentMethod: z.nativeEnum(PaymentMethod),
    userClaimedPaidAt: z.coerce.date().optional(),
    upiTransactionRef: upiTransactionRefSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === PaymentMethod.COD && data.userClaimedPaidAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "userClaimedPaidAt is only allowed for ONLINE payments",
        path: ["userClaimedPaidAt"],
      });
    }
    if (data.paymentMethod === PaymentMethod.COD && data.upiTransactionRef) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "upiTransactionRef is only allowed for ONLINE payments",
        path: ["upiTransactionRef"],
      });
    }
    if (data.paymentMethod === PaymentMethod.ONLINE && !data.upiTransactionRef) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter your UPI UTR / Transaction ID after paying",
        path: ["upiTransactionRef"],
      });
    }
  });

const httpsTrackingUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      return (
        parsed.protocol === "https:" &&
        !parsed.username &&
        !parsed.password &&
        host.includes(".") &&
        host !== "localhost" &&
        !host.endsWith(".localhost")
      );
    } catch {
      return false;
    }
  }, {
    message: "Tracking link must be a public https URL",
  });

export const updateOrderStatusSchema = z
  .object({
    status: z.nativeEnum(OrderStatus),
    statusReason: z.string().trim().min(1).max(1000).optional(),
    packedImageUrl: z
      .string()
      .trim()
      .regex(PACKED_IMAGE_PATH, "Invalid packed order image")
      .optional(),
    carrier: z.nativeEnum(ShipmentCarrier).optional(),
    carrierName: z.string().trim().min(1).max(80).optional(),
    trackingId: z
      .string()
      .trim()
      .min(5)
      .max(40)
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9\s-]{3,38}[A-Za-z0-9]$/,
        "Enter a valid tracking / consignment ID"
      )
      .transform((value) => value.replace(/\s+/g, "").toUpperCase())
      .optional(),
    trackingUrl: httpsTrackingUrlSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === OrderStatus.PENDING && !data.statusReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please explain why this order is pending",
        path: ["statusReason"],
      });
    }

    if (data.status === OrderStatus.SHIPPED) {
      if (!data.carrier) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select India Post or another courier",
          path: ["carrier"],
        });
      }
      if (data.carrier === ShipmentCarrier.OTHER && !data.carrierName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter the courier name",
          path: ["carrierName"],
        });
      }
      if (!data.trackingId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter the parcel tracking ID",
          path: ["trackingId"],
        });
      }
    }
  });

export const updatePaymentReviewSchema = z
  .object({
    action: z.enum(["approve", "reject"]),
    rejectionReason: z.string().trim().min(1).max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reject" && !data.rejectionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "rejectionReason is required when rejecting payment",
        path: ["rejectionReason"],
      });
    }
  });

export const adminListOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.nativeEnum(OrderStatus).optional(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  search: z.string().trim().max(100).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type UpdatePaymentReviewInput = z.infer<
  typeof updatePaymentReviewSchema
>;
export type AdminListOrdersQuery = z.infer<typeof adminListOrdersQuerySchema>;
