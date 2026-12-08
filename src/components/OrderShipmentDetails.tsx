import { useState } from "react";
import { Package } from "lucide-react";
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

export function getOrderTrackingUrl(order: OrderShipmentLike): string | null {
  if (order.trackingUrl) return order.trackingUrl;
  if (order.carrier === "india_post" || order.carrier === "INDIA_POST") {
    return INDIA_POST_TRACKING_PAGE;
  }
  return null;
}

export function OrderShipmentDetails({
  order,
  showPackedImage = false,
}: {
  order: OrderShipmentLike;
  showPackedImage?: boolean;
}) {
  const [imageOpen, setImageOpen] = useState(showPackedImage);

  if (!hasShipment(order)) return null;

  return (
    <div className="mb-3 rounded-lg border border-[#DC143C]/20 bg-[#FFF8F3] p-3 sm:p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#801030]">
        <Package className="h-4 w-4" />
        Packed & dispatched
      </p>
      {order.packedImageUrl && imageOpen ? (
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
      {order.packedImageUrl && !showPackedImage ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mb-2 h-auto px-0 text-xs text-[#DC143C] hover:bg-transparent hover:text-[#801030]"
          onClick={() => setImageOpen((open) => !open)}
        >
          {imageOpen ? "Hide packed photo" : "View packed photo"}
        </Button>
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
    </div>
  );
}
