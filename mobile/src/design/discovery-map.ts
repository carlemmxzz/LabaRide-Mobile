import type { MapProps } from "./LaundryMap";
import { coordinates } from "./discovery";
import { shopPhotoUri } from "./ShopPhoto";

export type DiscoveryPin = { id: number; name: string; latitude: number; longitude: number; photoUri?: string };
export type DiscoveryMapData = { shops: DiscoveryPin[]; origin: { latitude: number; longitude: number } | null };
export function discoveryMapData({ shops = [], latitude, longitude }: MapProps): DiscoveryMapData {
  return { shops: shops.flatMap(shop => {
    const point = coordinates(shop);
    return point ? [{ id: shop.id, name: shop.shopName, ...point, photoUri: shopPhotoUri(shop.photoUrl) }] : [];
  }), origin: coordinates({ latitude, longitude }) };
}

// A small screen-space grid keeps neighboring shop pins usable without a dependency.
export function clusterDiscoveryPins<T extends { latitude: number; longitude: number }>(pins: T[], zoom: number) {
  const buckets = new Map<string, T[]>();
  const scale = 256 * 2 ** zoom;
  for (const pin of pins) {
    const sin = Math.sin(Math.max(-85, Math.min(85, pin.latitude)) * Math.PI / 180);
    const x = (pin.longitude + 180) / 360 * scale;
    const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
    const key = `${Math.floor(x / 56)}:${Math.floor(y / 56)}`;
    const group = buckets.get(key) || []; group.push(pin); buckets.set(key, group);
  }
  return [...buckets.values()].map(points => ({ points,
    latitude: points.reduce((sum, pin) => sum + pin.latitude, 0) / points.length,
    longitude: points.reduce((sum, pin) => sum + pin.longitude, 0) / points.length,
  }));
}
