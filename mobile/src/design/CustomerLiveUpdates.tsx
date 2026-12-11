import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { WashingMachine, Bike, ArrowUpRight, X } from "lucide-react-native";
import { router } from "expo-router";
import { useQueries } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { api, useOrders, type Order } from "./data";
import { processingIsActive } from "./processing-timer";
import { Txt, usePalette } from "./ui";
import { returnDeliveryUpdate } from './return-delivery';
import { turnaroundTime } from './TurnaroundDetails';

type LiveUpdate = { order: Order; title: string; description?: string; delivery: boolean };

export function CustomerLiveUpdates({ bottom }: { bottom: number }) {
  const { height } = useWindowDimensions();
  const orders = useOrders();
  const userId = useAuthStore(state => state.user?.id);
  // Arrival does not change DeliveryAccepted. Read the handover endpoint as well
  // so the card follows the same authoritative state as the shop order details.
  const returning = (orders.data || []).filter(order => order.workflowStatus === "DeliveryAccepted");
  const returnDetails = useQueries({ queries: returning.map(order => ({
    queryKey: ['delivery', 'order', order.id, userId],
    queryFn: () => api.get<Order>(`/delivery/orders/${order.id}`),
    enabled: !!userId, refetchInterval: 15000, refetchIntervalInBackground: false,
  })) });
  const liveOrders = (orders.data || []).map(order => {
    const index = returning.findIndex(item => item.id === order.id);
    const detail = index >= 0 ? returnDetails[index]?.data : undefined;
    return detail ? { ...order, status: detail.status ?? order.status, workflowStatus: detail.workflowStatus ?? order.workflowStatus, handoff: detail.handoff ?? order.handoff } : order;
  });
  const active = liveOrders.flatMap<LiveUpdate>(order => {
    const delivery = returnDeliveryUpdate(order);
    if (delivery) return [{ order, ...delivery, delivery: true }];
    if (!processingIsActive(order)) return [];
    return [{
      order, title: "Your laundry is being processed", delivery: false,
      description: order.estimatedReadyAt ? `Estimated ready: ${turnaroundTime(order.estimatedReadyAt)}` : undefined,
    }];
  });
  const hasActive = active.length > 0;
  useEffect(() => {
    if (!hasActive) return;
    const subscription = AppState.addEventListener("change", state => { if (state === "active") void orders.refetch(); });
    return () => subscription.remove();
  }, [hasActive, orders.refetch]);
  if (!hasActive || orders.isError) return null;
  return <LiveUpdatesButton active={active} bottom={bottom} maxListHeight={Math.min(280, height * 0.36)} />;
}

function LiveUpdatesButton({ active, bottom, maxListHeight }: {
  active: LiveUpdate[];
  bottom: number;
  maxListHeight: number;
}) {
  const palette = usePalette();
  const [expanded, setExpanded] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS === "web") {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const onChange = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
      setReduceMotion(preference.matches);
      preference.addEventListener("change", onChange);
      return () => preference.removeEventListener("change", onChange);
    }
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => { if (mounted) setReduceMotion(enabled); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!panelVisible) return;
    const animation = Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: reduceMotion ? 0 : expanded ? 240 : 190,
      easing: expanded ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && !expanded) setPanelVisible(false);
    });
    return () => animation.stop();
  }, [expanded, panelVisible, progress, reduceMotion]);

  const first = active[0];
  const StatusIcon = first.delivery ? Bike : WashingMachine;
  return <View testID="customer-live-updates" pointerEvents="box-none" style={[styles.overlay, { bottom }]}>
    <Pressable
      testID="live-updates-button"
      accessibilityRole="button"
      accessibilityLabel={expanded ? "Close live updates" : "Open live updates"}
      accessibilityHint={expanded ? undefined : `${active.length} active ${active.length === 1 ? "order" : "orders"}. ${first.title}`}
      accessibilityState={{ expanded }}
      onPress={() => { setPanelVisible(true); setExpanded(value => !value); }}
      style={({ pressed }) => [styles.button, { backgroundColor: palette.primary, opacity: pressed ? 0.85 : 1 }]}
    >
      <Animated.View testID={first.delivery ? "live-return-icon" : "live-processing-icon"} style={{ opacity: Animated.subtract(1, progress) }}>
        <StatusIcon size={26} color="white" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.closeIcon, {
        opacity: progress,
        transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["-45deg", "0deg"] }) }],
      }]}>
        <X size={26} color="white" />
      </Animated.View>
      {!expanded && <View style={[styles.badge, { backgroundColor: palette.soft }]}>
        <Txt style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{active.length}</Txt>
      </View>}
    </Pressable>
    {panelVisible && <Animated.View
      testID="live-updates-content"
      pointerEvents={expanded ? "auto" : "none"}
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
      aria-hidden={!expanded}
      style={[styles.panel, { borderColor: palette.line, opacity: progress, transform: [
        { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
        { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
      ] }]}
    >
      <View style={styles.header}>
        <Txt accessibilityRole="header" style={{ flex: 1, fontSize: 15, fontWeight: "700", color: palette.ink }}>Live laundry updates</Txt>
        <Txt style={{ fontSize: 13, color: palette.muted }}>{active.length} active</Txt>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: maxListHeight }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }}>
        {active.map(({ order, title, description, delivery }) => {
          const Icon = delivery ? Bike : WashingMachine;
          return <Pressable key={order.id} accessibilityRole="button" accessibilityLabel={`View live order ${order.id}`} tabIndex={expanded ? 0 : -1} onPress={() => router.push({ pathname: "/(user)/order/tracking/[id]", params: { id: String(order.id) } })} style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, backgroundColor: "white", borderWidth: 1, borderColor: palette.line, alignItems: "flex-start" }}>
            <Icon size={26} color={palette.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <Txt style={{ fontSize: 16, fontWeight: "600", color: palette.ink }}>{title}</Txt>
              <Txt style={{ fontSize: 13, color: palette.muted }}>Order {order.orderReference || `#${order.id}`} · {order.serviceName}</Txt>
              {description && <Txt style={{ fontSize: 13, color: palette.muted, lineHeight: 19 }}>{description}</Txt>}
            </View>
            <ArrowUpRight size={20} color={palette.primary} style={{ marginTop: 2 }} />
          </Pressable>;
        })}
      </ScrollView>
    </Animated.View>}
  </View>;
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, left: 16, right: 16, justifyContent: "flex-end", alignItems: "flex-end", zIndex: 10 },
  button: {
    width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", zIndex: 1,
    shadowColor: "#102A56", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.24, shadowRadius: 10, elevation: 8,
  },
  closeIcon: { position: "absolute" },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 21, height: 21, paddingHorizontal: 3, borderRadius: 11, borderWidth: 1, borderColor: "white", alignItems: "center", justifyContent: "center" },
  panel: {
    position: "absolute", bottom: 68, right: 0, width: "100%", maxWidth: 360,
    backgroundColor: "white", borderWidth: 1, borderRadius: 20,
    shadowColor: "#102A56", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.20, shadowRadius: 14, elevation: 8,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
});
