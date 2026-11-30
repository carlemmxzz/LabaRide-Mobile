import { useEffect, useState } from "react";
import { AppState, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { ChevronDown, ChevronUp, WashingMachine, Bike, ArrowUpRight } from "lucide-react-native";
import { router } from "expo-router";
import { useQueries } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { api, useOrders, type Order } from "./data";
import { processingIsActive } from "./processing-timer";
import { Txt, usePalette } from "./ui";
import { returnDeliveryUpdate } from './return-delivery';
import { turnaroundTime } from './TurnaroundDetails';

export function CustomerLiveUpdates() {
  const palette = usePalette();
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
  const [expanded, setExpanded] = useState(true);
  const active = liveOrders.flatMap<{ order: Order; title: string; description?: string; delivery: boolean }>(order => {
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
  if (!active.length || orders.isError) return null;
  const first = active[0];
  return <View testID="customer-live-updates" pointerEvents="box-none" style={{ position: "absolute", bottom: "100%", left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 12 }}>
    <View style={{ backgroundColor: "white", borderWidth: 1.5, borderColor: palette.primary, borderRadius: 20, shadowColor: "#102A56", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.20, shadowRadius: 14, elevation: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Minimize live updates" : "Expand live updates"} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ minHeight: 52, paddingHorizontal: 16, paddingVertical: 14, flexDirection: "row", gap: 10, alignItems: "center" }}>
        {expanded ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: palette.primary }} /> : <View testID={first.delivery ? "live-return-icon" : "live-processing-icon"} style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 16, backgroundColor: palette.soft, alignItems: "center", justifyContent: "center" }}>{first.delivery ? <Bike size={28} color={palette.primary} /> : <WashingMachine size={28} color={palette.primary} />}</View>}
        <View style={{ flex: 1, gap: 4 }}><Txt style={{ fontSize: 15, fontWeight: "700", color: palette.ink }}>{expanded ? "Live laundry updates" : first.title}</Txt>
          {!expanded && <Txt style={{ fontSize: 13, color: palette.muted }}>Order {first.order.orderReference || `#${first.order.id}`}{active.length > 1 ? ` · +${active.length - 1} more` : ""}</Txt>}
        </View>
        {expanded && <Txt style={{ fontSize: 13, color: palette.muted }}>{active.length} active</Txt>}
        {expanded ? <ChevronDown size={20} color={palette.primary} /> : <ChevronUp size={20} color={palette.primary} />}
      </Pressable>
      {expanded && <ScrollView testID="live-updates-content" showsVerticalScrollIndicator={false} style={{ maxHeight: Math.min(280, height * 0.36) }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }}>
        {active.map(({ order, title, description, delivery }) => {
          const Icon = delivery ? Bike : WashingMachine;
          return <Pressable key={order.id} accessibilityRole="button" accessibilityLabel={`View live order ${order.id}`} onPress={() => router.push({ pathname: "/(user)/order/tracking/[id]", params: { id: String(order.id) } })} style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, backgroundColor: "white", borderWidth: 1, borderColor: palette.line, alignItems: "flex-start" }}>
            <Icon size={26} color={palette.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <Txt style={{ fontSize: 16, fontWeight: "600", color: palette.ink }}>{title}</Txt>
              <Txt style={{ fontSize: 13, color: palette.muted }}>Order {order.orderReference || `#${order.id}`} · {order.serviceName}</Txt>
              {description && <Txt style={{ fontSize: 13, color: palette.muted, lineHeight: 19 }}>{description}</Txt>}
            </View>
            <ArrowUpRight size={20} color={palette.primary} style={{ marginTop: 2 }} />
          </Pressable>;
        })}
      </ScrollView>}
    </View>
  </View>;
}
