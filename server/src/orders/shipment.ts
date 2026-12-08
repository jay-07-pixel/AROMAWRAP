import { ShipmentCarrier } from "@prisma/client";

export const INDIA_POST_TRACKING_PAGE =
  "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx";

export const PACKED_IMAGE_PATH =
  /^\/uploads\/orders\/[A-Za-z0-9-]+\.(jpg|jpeg|png|webp)$/i;

export function indiaPostTrackingUrl(): string {
  return INDIA_POST_TRACKING_PAGE;
}

export function carrierDisplayName(
  carrier: ShipmentCarrier | null | undefined,
  carrierName: string | null | undefined
): string | null {
  if (carrier === ShipmentCarrier.INDIA_POST) {
    return "India Post";
  }
  const name = carrierName?.trim();
  return name || null;
}

export function resolveTrackingUrl(
  carrier: ShipmentCarrier | null | undefined,
  trackingUrl: string | null | undefined
): string | null {
  if (carrier === ShipmentCarrier.INDIA_POST) {
    return indiaPostTrackingUrl();
  }
  const url = trackingUrl?.trim();
  return url || null;
}
