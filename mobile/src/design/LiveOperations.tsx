import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { ArrowUpRight, RefreshCw } from "lucide-react-native";
import { useQueryClient } from "@tanstack/react-query";
import { api, confirmAction, message, useFlowNavigation, useOrders, useOwnedShop, type Order, type Service } from "./data";
import { Button, Card, Empty, IconButton, Screen, SearchBox, Txt, money, usePalette } from "./ui";
import { QueryState } from "./UserScreens";
import { shopOrderProgress, shopOrderTiming, shopOrderTransport } from "./shop-orders";
import { operationMove, operationOrders, operationStage, operationStages, operationTime, pastReadyEstimate, type OperationStage } from "./live-operations";
import { LiveOperationsBoard } from "./LiveOperationsBoard";
import { serviceCardColors } from "./service-colors";
import { socketService } from "../services/socket.service";
import { ProcessingTimer } from "./ProcessingTimer";

function OperationCard({ order, services, width, now, compact, desktop = false }: { order: Order; services: Service[]; width: number | "100%"; now: number; compact: boolean; desktop?: boolean }) {
  const palette = usePalette();
  const { go } = useFlowNavigation();
  const timing = shopOrderTiming(order);
  const colors = serviceCardColors(services.find(service => service.serviceName === order.serviceName)?.color);
  const overdue = pastReadyEstimate(order, now);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open live order ${order.orderReference || order.id}, ${order.userName}`}
    onPress={() => go("shop-transaction", { id: String(order.id) })}
    style={({ pressed }) => ({ width, opacity: pressed ? 0.8 : 1 })}>
    <Card testID={`live-order-${order.id}`} style={{ padding: desktop ? compact ? 12 : 16 : compact ? 10 : 12, gap: desktop ? compact ? 8 : 12 : compact ? 5 : 7, borderWidth: desktop ? 1 : 2, borderColor: desktop ? palette.line : colors.background, borderRadius: desktop ? 14 : 16, ...(desktop ? { boxShadow: '0 2px 6px rgba(32, 32, 51, 0.04)' } : {}) }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Txt style={{ fontSize: desktop ? 12 : 16, fontWeight: "700", color: desktop ? palette.muted : palette.primary }}>{order.orderReference || `#${order.id}`}</Txt>
        <Txt style={{ fontSize: desktop ? 18 : 16, fontWeight: "700", color: desktop ? palette.ink : palette.primary, fontVariant: ['tabular-nums'] }}>{money(order.totalAmount)}</Txt>
      </View>
      <Txt numberOfLines={desktop ? 2 : 1} style={{ fontWeight: "700", fontSize: desktop ? 14 : 15 }}>{order.userName}</Txt>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
        <View style={{ maxWidth: "100%", backgroundColor: colors.background, borderRadius: 7, overflow: "hidden" }}>
          <View style={{ backgroundColor: colors.detailBackground, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Txt numberOfLines={2} style={{ fontSize: 12, fontWeight: "700", color: colors.foreground }}>{order.serviceName}</Txt>
          </View>
        </View>
        <Txt style={{ color: palette.muted, fontSize: 12 }}>{Number(order.kiloAmount)} kg</Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        {desktop && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: overdue ? '#B45309' : palette.primary, marginTop: 6 }} />}
        <Txt style={{ color: desktop ? palette.muted : palette.primary, fontWeight: "600", fontSize: 12 }}>{shopOrderProgress(order)}</Txt>
      </View>
      <ProcessingTimer order={order} compact />
      {!compact && <Txt style={{ fontSize: 11, color: palette.muted }}>{shopOrderTransport(order)}</Txt>}
      {(!compact || overdue) && <View style={{ borderTopWidth: compact ? 0 : 1, borderTopColor: palette.line, paddingTop: compact ? 0 : 8, gap: 2 }}>
        {overdue && <Txt style={{ color: "#9A3412", fontWeight: "700", fontSize: 12 }}>Past ready estimate</Txt>}
        {!compact && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt style={{ color: palette.muted, fontSize: 11, flex: 1 }}>{timing.label}: {operationTime(timing.value)} (PHT)</Txt>{desktop && <ArrowUpRight size={14} color={palette.muted} />}</View>}
      </View>}
    </Card>
  </Pressable>;
}

export function LiveOperationsDesign() {
  const palette = usePalette();
  const owned = useOwnedShop();
  const orders = useOrders(true);
  const cache = useQueryClient();
  const connection = useSyncExternalStore(socketService.subscribeConnection, socketService.getConnectionStatus, socketService.getConnectionStatus);
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 1100;
  const [query, setQuery] = useState("");
  const [service, setService] = useState("");
  const [compact, setCompact] = useState(false);
  const [limit, setLimit] = useState(0);
  const [moving, setMoving] = useState<number>();
  const [feedback, setFeedback] = useState("");
  const inFlight = useRef(false);
  const limitKey = owned.data ? `labaride:live-processing-limit:${owned.data.id}` : "";
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const { refetch } = orders;
  useEffect(() => { if (connection === "connected") void refetch(); }, [connection, refetch]);
  const active = operationOrders(orders.data || []);
  const visible = operationOrders(orders.data || [], query, service);
  const services = owned.data?.services || [];
  const options = [...new Set([...services.map(item => item.serviceName), ...active.map(order => order.serviceName)])].sort();
  // A full card plus a visible edge of the next card makes each horizontal rail discoverable on phones.
  const cardWidth = Math.min(272, Math.max(180, width - 112));
  const loading = owned.isLoading || (!!owned.data && orders.isLoading);
  const error = owned.error || orders.error;
  const stale = orders.isError && !!orders.data;
  useEffect(() => {
    let saved = 0;
    if (limitKey && Platform.OS === "web") {
      try { saved = Number(window.localStorage.getItem(limitKey)); } catch { /* Storage can be unavailable. */ }
    }
    setLimit(Number.isInteger(saved) && saved > 0 && saved <= 999 ? saved : 0);
  }, [limitKey]);

  function changeLimit(value: number) {
    setLimit(value);
    if (limitKey && Platform.OS === "web") {
      try { window.localStorage.setItem(limitKey, String(value)); } catch { /* Keep the current session value. */ }
    }
  }

  async function moveOrder(order: Order, target: OperationStage) {
    const move = operationMove(order);
    if (inFlight.current || stale || !move || move.target !== target) return;
    if (target === "processing" && limit > 0 && active.filter(item => operationStage(item) === "processing").length >= limit) {
      setFeedback(`Processing is at its board limit of ${limit}.`);
      return;
    }
    if (move.action && order.workflowVersion == null) {
      setFeedback("Refresh live operations before moving this order.");
      return;
    }
    inFlight.current = true;
    setMoving(order.id);
    setFeedback("");
    try {
      const detail = target === "queue" ? "Confirm that the laundry has physically arrived at your shop."
        : target === "processing" ? "Confirm that you are starting this laundry now."
        : order.workflowStatus && order.deliveryType === "Deliver" ? "Confirm the laundry is packed. This opens the return job for riders."
        : "Confirm the laundry is packed and ready for handover.";
      if (!await confirmAction(move.title, detail, { confirmLabel: move.title })) return;
      if (move.action) await api.put(`/delivery/orders/${order.id}/action`, { action: move.action, expectedVersion: order.workflowVersion });
      else await api.put(`/transactions/${order.id}/status`, { status: move.status });
      await Promise.all(["delivery", "notifications", "user-orders", "shop-orders", "shop-analytics"].map(key => cache.invalidateQueries({ queryKey: [key] })));
    } catch (failure) {
      setFeedback(message(failure));
      await orders.refetch();
    } finally {
      inFlight.current = false;
      setMoving(undefined);
    }
  }

  function renderCard(order: Order, wide: boolean) {
    const move = operationMove(order);
    return <View key={order.id} style={{ width: wide ? "100%" : cardWidth, gap: 5 }}>
      <OperationCard order={order} services={services} width="100%" now={now} compact={compact} desktop={wide} />
      {move && <Button title={move.title} compact outline busy={moving === order.id} disabled={moving !== undefined || stale}
        onPress={() => { void moveOrder(order, move.target); }} />}
    </View>;
  }
  return <Screen title="Live operations" maxWidth={desktop ? 1800 : 1200} right={<IconButton label="Refresh live operations" onPress={() => { void owned.refetch(); void orders.refetch(); }}><RefreshCw size={20} color={palette.primary} /></IconButton>}>
    <View style={{ gap: 14 }}>
      <View style={{ gap: 5 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Txt numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: "700" }}>{owned.data?.shopName || "Your laundry workflow"}</Txt>
          <Pressable accessibilityRole="switch" accessibilityLabel="Compact live operations" accessibilityState={{ checked: compact }} onPress={() => setCompact(value => !value)}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}>
            <Txt style={{ fontSize: 12, fontWeight: "600", color: palette.primary }}>Compact</Txt>
            <View style={{ width: 36, height: 22, padding: 3, borderRadius: 11, justifyContent: "center", backgroundColor: compact ? palette.primary : palette.muted }}>
              <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "white", alignSelf: compact ? "flex-end" : "flex-start" }} />
            </View>
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: stale ? "#9A3412" : connection === "connected" ? "#15803D" : palette.muted }} />
          <Txt accessibilityLiveRegion="polite" style={{ color: palette.muted, fontSize: 12 }}>
            {stale ? "Updates unavailable · showing saved orders" : connection === "connected" ? "Live updates connected" : "Auto-refresh every 15 seconds"}
          </Txt>
        </View>
        {!compact && !!orders.dataUpdatedAt && <Txt style={{ color: palette.muted, fontSize: 11 }}>Last fetched: {operationTime(new Date(orders.dataUpdatedAt).toISOString())} (PHT)</Txt>}
      </View>
      <SearchBox value={query} onChangeText={setQuery} placeholder="Search order, customer or service" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {["", ...options, ...(service && !options.includes(service) ? [service] : [])].map(value => <Pressable key={value || "all"} accessibilityRole="button"
          accessibilityLabel={`Live service: ${value || "All services"}`} accessibilityState={{ selected: service === value }} onPress={() => setService(value)}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 22, backgroundColor: service === value ? palette.primary : "white", borderWidth: 1, borderColor: service === value ? palette.primary : palette.line }}>
          <Txt style={{ color: service === value ? "white" : palette.ink, fontWeight: "600", fontSize: 12 }}>{value || "All services"}</Txt>
        </Pressable>)}
      </ScrollView>
      <QueryState loading={loading} error={error} retry={() => { void owned.refetch(); void orders.refetch(); }} />
      {!loading && !error && !owned.data && <Empty title="Set up your laundry shop" message="Register your shop from Dashboard to manage ongoing orders." />}
      {!loading && owned.data && (!error || stale) && <>
        <View style={{ gap: 2 }}>
          <Txt accessibilityLiveRegion="polite" style={{ fontWeight: "700" }}>{query.trim() || service ? `${visible.length} of ${active.length}` : active.length} active {active.length === 1 ? "order" : "orders"}</Txt>
          <Txt style={{ color: palette.muted, fontSize: 11 }}>{desktop ? 'Workflow moves left to right · Drag eligible cards or use their action buttons' : 'Oldest orders first · Swipe rows · Tap to manage'}</Txt>
        </View>
        {!!feedback && <Txt accessibilityRole="alert" style={{ color: palette.danger }}>{feedback}</Txt>}
        {active.length === 0 ? <Card><Empty title="No ongoing orders" message="New bookings will appear here as they move through your laundry workflow." /></Card>
          : visible.length === 0 ? <Card><Empty title="No matching orders" message="Try another customer, order number or service." action="Clear filters" onPress={() => { setQuery(""); setService(""); }} /></Card>
          : desktop ? <LiveOperationsBoard active={active} visible={visible} compact={compact} busy={moving !== undefined || stale}
            limit={limit} onLimit={changeLimit} onMove={(order, target) => { void moveOrder(order, target); }} renderCard={order => renderCard(order, true)} />
          : <View testID="live-operations-board">{operationStages.map((stage, index) => {
            const stageOrders = visible.filter(order => operationStage(order) === stage.id);
            return <View key={stage.id} testID={`live-stage-${stage.id}`} style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ width: 30, alignItems: "center" }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: stageOrders.length ? palette.primary : "white", borderWidth: 2, borderColor: stageOrders.length ? palette.primary : palette.line }}>
                  <Txt style={{ fontWeight: "700", fontSize: 12, color: stageOrders.length ? "white" : palette.muted }}>{index + 1}</Txt>
                </View>
                {index < operationStages.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 24, backgroundColor: palette.line }} />}
              </View>
              <View style={{ flex: 1, minWidth: 0, paddingBottom: compact ? 14 : 22, gap: compact ? 5 : 9 }}>
                <View style={{ flexDirection: "row", alignItems: "center", minHeight: 30, gap: 8 }}>
                  <Txt accessibilityRole="header" style={{ flex: 1, fontWeight: "700", fontSize: 17 }}>{stage.title}</Txt>
                  <View style={{ backgroundColor: palette.soft, borderRadius: 12, minWidth: 26, paddingHorizontal: 7, alignItems: "center" }}><Txt style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>{stageOrders.length}</Txt></View>
                </View>
                {!compact && <Txt style={{ color: palette.muted, fontSize: 11 }}>{stage.description}</Txt>}
                {stageOrders.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 2 }}>
                  {stageOrders.map(order => renderCard(order, false))}
                </ScrollView> : <View style={{ padding: 13, borderRadius: 12, backgroundColor: "white", borderWidth: 1, borderStyle: "dashed", borderColor: palette.line }}><Txt style={{ color: palette.muted, fontSize: 12 }}>{stage.empty}</Txt></View>}
              </View>
            </View>;
          })}</View>}
      </>}
    </View>
  </Screen>;
}
