import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { LocateFixed, MapPin, X } from "lucide-react-native";
import { address, type Shop } from "./data";
import type { AddressData } from "./address";
import { coordinates, nearestShops } from "./discovery";
import LaundryMap from "./LaundryMap";
import { ShopPhoto } from "./ShopPhoto";
import { Button, Card, Section, Txt, usePalette, servicePriceLabel } from "./ui";
import { useShopAvailability } from "./useShopAvailability";

function ShopMapPreview({ shop, origin, onView, onClose }: { shop: Shop; origin?: AddressData | null; onView: (shop: Shop) => void; onClose: () => void }) {
  const palette = usePalette();
  const availability = useShopAvailability(shop);
  const distance = nearestShops([shop], origin)[0]?.distance;
  const service = shop.services?.reduce((lowest, item) => Number(item.price) < Number(lowest.price) ? item : lowest);
  return <View testID="map-shop-preview" accessibilityRole="summary" style={{ position: "absolute", bottom: 10, left: 10, right: 10, maxWidth: 420, maxHeight: 194, borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: "white", padding: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close shop preview" onPress={onClose} style={{ position: "absolute", right: 4, top: 4, padding: 10, zIndex: 1 }}><X size={18} color={palette.primary} /></Pressable>
    <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 168 }}>
      <View style={{ flexDirection: "row", gap: 12, paddingRight: 22 }}>
        <ShopPhoto compact name={shop.shopName} photoUrl={shop.photoUrl} style={{ width: 60, height: 64, borderRadius: 10, aspectRatio: undefined }} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Txt numberOfLines={1} style={{ fontWeight: "700", fontSize: 15 }}>{shop.shopName}</Txt>
          <Txt style={{ color: palette.primary, fontSize: 12 }}>{availability.label}{distance != null ? ` · ${distance.toFixed(1)} km away` : ""}</Txt>
          <Txt numberOfLines={2} style={{ color: palette.muted, fontSize: 12, lineHeight: 17 }}>{address(shop) || "Address not provided"}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}><Txt numberOfLines={2} style={{ fontSize: 12, color: palette.muted }}>{service ? `From ${servicePriceLabel(service)} · ${service.serviceName}` : "Pricing available from the shop"}</Txt></View>
        <Button title="View Shop" compact onPress={() => onView(shop)} />
      </View>
    </ScrollView>
  </View>;
}

export function HomeMapSection({ shops, origin, usingCurrent, locating, locationError, loading, error, onChoose, onLocate, onExpand, onView, onRetry }: {
  shops: Shop[]; origin?: AddressData | null; usingCurrent: boolean; locating: boolean; locationError: string | null;
  loading: boolean; error: unknown; onChoose: () => void; onLocate: () => void; onExpand: () => void; onView: (shop: Shop) => void; onRetry: () => void;
}) {
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [clusterIds, setClusterIds] = useState<number[]>([]);
  const selected = shops.find(shop => shop.id === selectedId);
  const point = coordinates(origin);
  const location = usingCurrent ? "Current location" : address(origin);
  const missingPins = shops.filter(shop => !coordinates(shop)).length;
  return <Card testID="home-map-section" style={{ padding: 0, overflow: "hidden", gap: 0 }}>
    <View style={{ padding: width < 600 ? 14 : 20, gap: 12 }}>
      <Section title="Find Laundry Near You" action="View Full Map" onPress={onExpand} />
      <View style={{ flexDirection: width >= 700 ? "row" : "column", alignItems: width >= 700 ? "center" : "stretch", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <MapPin size={20} color={palette.primary} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Txt numberOfLines={2} style={{ fontWeight: "600", fontSize: 14 }}>{location || "Your location"}</Txt>
            <Txt style={{ color: palette.muted, fontSize: 12, lineHeight: 18 }}>{point ? "Discover laundry shops near your location." : "Set your location to discover nearby laundry shops."}</Txt>
          </View>
        </View>
        <Button title={location || point ? "Change Location" : "Choose Location"} outline={!!location || !!point} compact onPress={onChoose} style={{ alignSelf: "flex-start" }} />
      </View>
      {locationError && <Txt accessibilityRole="alert" style={{ color: palette.danger, fontSize: 13 }}>{locationError}</Txt>}
    </View>
    <View testID="home-discovery-map" style={{ height: width >= 1024 ? 380 : width >= 700 ? 330 : 280, width: "100%", position: "relative", backgroundColor: palette.soft }}>
      <LaundryMap discovery shops={shops} latitude={point?.latitude} longitude={point?.longitude} showExpand={false}
        onSelect={shop => { setSelectedId(shop.id); setClusterIds([]); }} onClusterSelect={items => { setSelectedId(null); setClusterIds(items.map(shop => shop.id)); }} />
      <View style={{ position: "absolute", top: 10, right: 10 }}>
        <Button title={locating ? "Locating…" : "Current location"} accessibilityLabel="Use current location" compact outline busy={locating} icon={<LocateFixed size={18} color={palette.primary} />} onPress={onLocate} />
      </View>
      {selected && <ShopMapPreview shop={selected} origin={origin} onView={onView} onClose={() => setSelectedId(null)} />}
      {!!clusterIds.length && <View style={{ position: "absolute", bottom: 10, left: 10, right: 10, maxWidth: 420, maxHeight: 190, backgroundColor: "white", borderRadius: 16, borderWidth: 1, borderColor: palette.line, padding: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Txt style={{ fontWeight: "600" }}>Choose a laundry shop</Txt><Pressable accessibilityRole="button" accessibilityLabel="Close shop choices" onPress={() => setClusterIds([])} style={{ padding: 10 }}><X size={18} color={palette.primary} /></Pressable></View>
        <ScrollView>{shops.filter(shop => clusterIds.includes(shop.id)).map(shop => <Pressable key={shop.id} accessibilityRole="button" onPress={() => { setSelectedId(shop.id); setClusterIds([]); }} style={{ minHeight: 44, justifyContent: "center", paddingVertical: 8 }}><Txt style={{ color: palette.primary }}>{shop.shopName}</Txt></Pressable>)}</ScrollView>
      </View>}
    </View>
    {(loading || !!error || missingPins > 0 || (!loading && !shops.length)) && <View style={{ padding: 12, gap: 8 }}>
      <Txt accessibilityRole={error ? "alert" : undefined} style={{ color: palette.muted, fontSize: 12 }}>{loading ? "Loading laundry shops…" : error ? "Shops could not load. You can still explore the map." : !shops.length ? "No shops available yet. Check back soon." : `${missingPins} ${missingPins === 1 ? "shop has" : "shops have"} no map pin yet. Find them in the list below.`}</Txt>
      {!!error && <Button title="Retry shops" compact outline onPress={onRetry} style={{ alignSelf: "flex-start" }} />}
    </View>}
  </Card>;
}
