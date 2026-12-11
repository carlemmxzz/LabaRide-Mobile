import { NotificationBell } from "./NotificationBell";
import { useNotifications, useNotificationVisibility, notificationQueryKey, openNotificationOrder, type Notification } from "./useNotificationToasts";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../store/authStore";
import { useRef } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { ChevronRight, X } from "lucide-react-native";
import { api, fail, go, message } from "./data";
import { Button, Empty, Txt, styles, usePalette } from "./ui";
import { router } from 'expo-router';
import { NotificationCard } from './NotificationCard';
import { useNotificationInboxStore } from './notification-inbox-store';

export function RecentNotificationsModal({ anchor, onClose, shopMode = false, shopName, audience }: {
  anchor: { x: number; y: number; width: number; height: number };
  onClose: () => void;
  shopMode?: boolean;
  audience?: "rider";
  shopName?: string;
}) {
  const palette = usePalette();
  const { width, height } = useWindowDimensions();
  const panelWidth = Math.min(420, width - 24);
  const panelTop = Math.max(12, Math.min(anchor.y + anchor.height + 8, height - 300));
  const panelLeft = Math.max(12, Math.min(anchor.x + anchor.width - panelWidth, width - panelWidth - 12));
  const user = useAuthStore(state => state.user);
  const cache = useQueryClient();
  const orders = useNotifications({ shopMode, audience });
  const inboxScope = JSON.stringify([user?.id, shopMode, audience || 'customer']);
  const inbox = useNotificationInboxStore(state => state.byScope[inboxScope]);
  async function open(notification: Notification) {
    try {
      if (!notification.readAt) {
        await api.put(`/notifications/${notification.id}/read`, {});
        cache.setQueryData<Notification[]>(notificationQueryKey(user?.id, { shopMode, audience }), current =>
          current?.map(item => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      }
      onClose();
      openNotificationOrder(notification, { shopMode, audience });
    } catch (error) { fail(error); }
  }
  const closeButton = useRef<View>(null);
  const recent = [...(orders.data || [])]
    .filter(item => !(shopMode || audience === 'rider') || !inbox?.archived.includes(item.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id)
    .slice(0, 5);
  useNotificationVisibility({ shopMode, audience }, orders.data);

  return <Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}
    aria-labelledby="recent-notifications-title"
    onShow={() => { if (Platform.OS === "web") closeButton.current?.focus(); }}>
    <View style={{ flex: 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss notifications" tabIndex={-1} onPress={onClose}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <View testID="recent-notifications-preview" accessibilityViewIsModal aria-labelledby="recent-notifications-title"
        style={{ position: "absolute", top: panelTop, left: panelLeft, width: panelWidth,
          maxHeight: Math.max(0, Math.min(560, height - panelTop - 12)), borderRadius: 20, backgroundColor: "white",
          borderWidth: 1, borderColor: palette.line, shadowColor: "#202033", shadowOpacity: 0.16,
          shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8, overflow: "hidden" }}>
        <View style={[styles.row, { padding: 20, borderBottomWidth: 1, borderBottomColor: palette.line }]}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: palette.soft, alignItems: "center", justifyContent: "center" }}>
            <NotificationBell audience={audience} shopMode={shopMode} size={22} color={palette.primary} />
          </View>
          <View style={styles.grow}>
            <Txt nativeID="recent-notifications-title" accessibilityRole="header" style={{ fontSize: 19, fontWeight: "700" }}>Recent notifications</Txt>
            <Txt style={{ color: palette.muted, fontSize: 12 }}>{audience === 'rider' ? 'Your latest trip updates' : shopMode ? 'Your latest shop updates' : 'Your latest laundry order updates'}</Txt>
          </View>
          <Pressable ref={closeButton} accessibilityRole="button" accessibilityLabel="Close notifications" onPress={onClose}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? palette.soft : "white" })}>
            <X size={20} color={palette.muted} />
          </Pressable>
        </View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
          {orders.isLoading ? <ActivityIndicator accessibilityLabel="Loading notifications" color={palette.primary} style={{ marginVertical: 24 }} />
            : orders.error ? <View accessibilityRole="alert" style={{ gap: 12 }}>
              <Txt style={{ color: palette.muted }}>{message(orders.error)}</Txt>
              <Button title="Retry" outline onPress={() => { void orders.refetch(); }} />
            </View>
            : recent.length ? recent.map(order => (shopMode || audience === 'rider') ? <NotificationCard key={order.id} item={order} shopName={shopName} pinned={inbox?.pinned.includes(order.id)} onPress={() => { void open(order); }} /> : <Pressable key={order.id} accessibilityRole="button"
              accessibilityLabel={`${order.readAt ? "Read" : "Unread"}: ${order.title}. ${order.message}`}
              onPress={() => { void open(order); }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
                borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: pressed ? palette.soft : "white" })}>
              <View style={styles.grow}>
                <Txt numberOfLines={1} style={{ fontWeight: "600", color: palette.primary }}>{order.title}</Txt>
                <Txt numberOfLines={2} style={{ fontSize: 13, marginTop: 4 }}>{order.message}</Txt>
                <Txt style={{ fontSize: 11, color: palette.muted, marginTop: 6 }}>{new Date(order.createdAt).toLocaleString()}</Txt>
              </View>
              <ChevronRight size={18} color={palette.primary} />
            </Pressable>)
              : <Empty title="No notifications yet" message={audience === "rider" ? "Updates about your trips will appear here." : "Updates about your laundry orders will appear here."} />}
        </ScrollView>
        <View style={{ padding: 20, borderTopWidth: 1, borderTopColor: palette.line }}>
          <Button title="Check all notifications" onPress={() => {
            onClose();
            if (audience === 'rider') router.push('/rider/notifications');
            else if (shopMode) router.push({ pathname: '/shop/transactions/[flow]', params: { flow: 'shop-notifications' } });
            else go("notifications");
          }} />
        </View>
      </View>
    </View>
  </Modal>;
}
