import { ExternalLink, Package, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const INDIA_POST_TRACKING_PAGE =
  "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx";

type OrderShipmentLike = {
  packedImageUrl?: string | null;
  carrier?: string | null;
  carrierName?: string | null;
  trackingId?: string | null;
  trackingUrl?: string | null;
};

function hasShipment(order: OrderShipmentLike) {
  return Boolean(
    order.packedImageUrl || order.trackingId || order.carrier || order.carrierName
  );
}

function courierLabel(order: OrderShipmentLike) {
  if (order.carrier === "india_post" || order.carrier === "INDIA_POST") {
    return "India Post";
  }
  return order.carrierName?.trim() || "Courier";
}

function trackUrl(order: OrderShipmentLike) {
  if (order.trackingUrl) return order.trackingUrl;
  if (order.carrier === "india_post" || order.carrier === "INDIA_POST") {
    return INDIA_POST_TRACKING_PAGE;
  }
  return null;
}

export function OrderShipmentDetails({ order }: { order: OrderShipmentLike }) {
  if (!hasShipment(order)) return null;

  const url = trackUrl(order);

  return (
    <div className="mb-3 rounded-lg border border-[#DC143C]/20 bg-[#FFF8F3] p-3 sm:p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#801030]">
        <Package className="h-4 w-4" />
        Packed & dispatched
      </p>
      {order.packedImageUrl ? (
        <a
          href={order.packedImageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-3 block"
        >
          <img
            src={order.packedImageUrl}
            alt="Packed parcel"
            className="h-40 w-full rounded-md border object-cover sm:h-52"
          />
        </a>
      ) : null}
      <div className="space-y-1 text-sm">
        <p>
          <span className="text-muted-foreground">Sent via: </span>
          <span className="font-medium">{courierLabel(order)}</span>
        </p>
        {order.trackingId ? (
          <p>
            <span className="text-muted-foreground">Tracking ID: </span>
            <span className="font-mono font-semibold tracking-wide">
              {order.trackingId}
            </span>
          </p>
        ) : null}
      </div>
      {url ? (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="mt-3 min-h-[40px] border-[#DC143C] text-[#DC143C] hover:bg-[#DC143C] hover:text-white"
        >
          <a href={url} target="_blank" rel="noopener noreferrer">
            <Truck className="mr-1 h-3 w-3" />
            Track on {courierLabel(order)}
            <ExternalLink className="ml-1 h-3 w-3" />
          </a>
        </Button>
      ) : null}
    </div>
  );
}
