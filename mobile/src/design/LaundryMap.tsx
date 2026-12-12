import { View } from "react-native";
import { Asset } from "./ui";
import type { Shop } from "./data";
export interface MapProps {
  shops?: Shop[];
  latitude?: number | string | null;
  longitude?: number | string | null;
  onSelect?: (shop: Shop) => void;
  hoveredShopId?: number;
  onHoverShop?: (id?: number) => void;
  selectedShopId?: number;
  focusShop?: { id: number };
  syncSelection?: boolean;
  onClusterSelect?: (shops: Shop[]) => void;
  discovery?: boolean;
  onPin?: (coordinate: { latitude: number; longitude: number }) => void;
  pinEditing?: { point: { latitude: number; longitude: number } | null; enabled: boolean; recenterKey: number };
  showExpand?: boolean;
  showPin?: boolean;
}
export default function LaundryMap(_props: MapProps) {
  return (
    <View style={{ flex: 1 }}>
      <Asset name="maps.png" style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
