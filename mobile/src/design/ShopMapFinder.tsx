import { useCallback, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Button, Txt, usePalette } from "./ui";
import { address, type Shop } from "./data";
import { shopAvailability } from "./shop-hours";
import LaundryMap from "./LaundryMap";

export function ShopMapFinder({ shops, point, distances, controls, onOpen }: {
  shops: Shop[];
  point: { latitude: number; longitude: number } | null;
  distances: Map<number, number>;
  controls: ReactNode;
  onOpen: (shop: Shop) => void;
}) {
  const palette = usePalette();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const [hovered, setHovered] = useState<number>();
  const [focusShop, setFocusShop] = useState<{ id: number }>();
  const selected = focusShop?.id;
  const list = useRef<ScrollView>(null);
  const rowOffsets = useRef(new Map<number, number>());
  const selectPin = useCallback((shop: Shop) => {
    setFocusShop({ id: shop.id });
    requestAnimationFrame(() => {
      const y = rowOffsets.current.get(shop.id);
      if (y === undefined) return;
      const reduced = Platform.OS === "web" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      list.current?.scrollTo({ y: Math.max(0, y - 8), animated: !reduced });
    });
  }, []);
  const map = <View testID="shop-finder-map" style={{ flex: wide ? 1 : undefined, minWidth: 0, height: wide ? undefined : 280, backgroundColor: palette.surface }}>
    <LaundryMap shops={shops} latitude={point?.latitude} longitude={point?.longitude} onSelect={selectPin}
      hoveredShopId={hovered} onHoverShop={setHovered} selectedShopId={selected} focusShop={focusShop} syncSelection showExpand={false} />
  </View>;

  return <View testID="shop-map-finder" style={{
    flexDirection: wide ? "row" : "column", height: wide ? Math.max(530, height - 118) : undefined,
    backgroundColor: "white", borderWidth: 1, borderColor: palette.line, borderRadius: 16, overflow: "hidden",
  }}>
    {!wide && map}
    <View testID="shop-finder-sidebar" style={{ width: wide ? 360 : "100%", flexShrink: 0, minHeight: 0, borderRightWidth: wide ? 1 : 0, borderColor: palette.line }}>
      <View style={{ padding: 16, gap: 12, borderBottomWidth: 1, borderColor: palette.line }}>
        {controls}
      </View>
      <ScrollView ref={list} testID="shop-finder-list" keyboardShouldPersistTaps="handled"
        style={{ flex: wide ? 1 : undefined, maxHeight: wide ? undefined : 340 }} contentContainerStyle={{ padding: 8, gap: 6 }}>
        {shops.map((shop, index) => {
          const active = selected === shop.id;
          const hot = hovered === shop.id;
          const availability = shopAvailability(shop);
          const distance = distances.get(shop.id);
          return <View key={shop.id} testID="shop-finder-card" onLayout={({ nativeEvent }) => rowOffsets.current.set(shop.id, nativeEvent.layout.y)}
            style={{ borderRadius: 12, borderWidth: 1, borderColor: active ? palette.primary : hot ? palette.line : "transparent",
              backgroundColor: active || hot ? palette.soft : "white" }}>
            <Pressable accessibilityRole="button" aria-expanded={active} testID={`shop-finder-row-${shop.id}`}
              onPress={() => setFocusShop({ id: shop.id })}
              onHoverIn={() => setHovered(shop.id)} onHoverOut={() => setHovered(undefined)}
              onFocus={() => setHovered(shop.id)} onBlur={() => setHovered(undefined)}
              style={{ padding: 10, flexDirection: "row", alignItems: "flex-start", gap: 9 }}>
              <View testID={active || hot ? "shop-finder-badge-filled" : "shop-finder-badge"} style={{ width: 29, height: 29,
                borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: active && Platform.OS !== "web" ? palette.primary : palette.surface }}>
                <Txt style={{ fontSize: 12, fontWeight: "700", color: active ? "white" : palette.primary }}>{index + 1}</Txt>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Txt style={{ fontSize: 14, fontWeight: "700" }}>{shop.shopName}</Txt>
                <Txt style={{ color: palette.muted, fontSize: 12 }}>{address(shop) || "Address not provided"}</Txt>
                <Txt style={{ color: availability.isOpen ? palette.successInk : palette.muted, fontSize: 11, fontWeight: "600" }}>{availability.label}</Txt>
              </View>
              {distance !== undefined && <Txt style={{ fontSize: 11, fontWeight: "700", color: palette.primary }}>{distance.toFixed(1)} km</Txt>}
            </Pressable>
            {active && <View style={{ alignSelf: "flex-start", marginLeft: 48, marginBottom: 10 }}>
              <Button title="View shop" compact onPress={() => onOpen(shop)} />
            </View>}
          </View>;
        })}
      </ScrollView>
    </View>
    {wide && map}
  </View>;
}
