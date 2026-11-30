import { useNotificationBadgeStore } from "./notification-badge-store";
import { Text, View, type ColorValue } from "react-native";
import { Bell } from "lucide-react-native";
import { usePalette } from "./theme";
import { useNotifications, notificationQueryKey, type NotificationScope } from "./useNotificationToasts";
import { useAuthStore } from "../store/authStore";

export function NotificationBell({ size = 22, color, shopMode = false, audience }: NotificationScope & { size?: number; color?: ColorValue }) {
  const palette = usePalette();
  const user = useAuthStore(state => state.user);
  // Observe the shared cache; the root owns polling and socket refreshes.
  const notifications = useNotifications({ shopMode, audience });
  const scope = JSON.stringify(notificationQueryKey(user?.id, { shopMode, audience }));
  const viewedThrough = useNotificationBadgeStore(state => state.viewedThrough[scope] || 0);
  const hydrated = useNotificationBadgeStore(state => state.hydrated);
  const count = user && hydrated ? (notifications.data || []).filter(item => !item.readAt && item.id > viewedThrough).length : 0;
  return <View pointerEvents="none" accessibilityRole="image"
    accessibilityLabel={count ? `Notifications, ${count} new ${count === 1 ? 'notification' : 'notifications'}` : "Notifications"}
    style={{ width: size, height: size }}>
    <Bell size={size} color={color || palette.primary} />
    {count > 0 && <View testID="notification-count-badge" style={{
      position: "absolute", top: -8, right: -9, minWidth: 18, height: 18, paddingHorizontal: 3,
      alignItems: 'center', justifyContent: 'center', borderRadius: 9,
      backgroundColor: palette.danger, borderWidth: 1, borderColor: palette.white,
    }}><Text style={{ color: palette.white, fontSize: 10, lineHeight: 14, fontWeight: '700' }}>{count > 99 ? '99+' : count}</Text></View>}
  </View>;
}
