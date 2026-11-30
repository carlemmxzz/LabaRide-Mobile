import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions, type ViewStyle } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Line, Text as SvgText } from "react-native-svg";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect, useIsFocused } from "expo-router";
import { Banknote, CalendarDays, CheckCircle2, ClipboardList, WashingMachine } from "lucide-react-native";
import { api } from "./data";
import { Button, Card, Txt, money, usePalette, styles } from "./ui";
import { QueryState } from "./UserScreens";
import PickerField from "./PickerField";
import { usePerformanceDraw } from "./usePerformanceDraw";
import { chartScale, dashboardToday, displayAnalyticsDate, pointLabel, presetDates, rangeError, type ChartMetric, type DashboardPreset, type ShopAnalytics } from "./dashboard-analytics";

const analyticsCard: ViewStyle = {
  borderRadius: 18,
  padding: 18,
  boxShadow: "0px 9px 24px rgba(24, 41, 74, 0.07), 0px 2px 4px rgba(24, 41, 74, 0.04)",
};

function useReducedMotion() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    const update = (enabled: boolean) => { if (active) setReduced(enabled); };
    const preference = Platform.OS === "web" && typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
    const preferenceChanged = (event: MediaQueryListEvent) => update(event.matches);
    preference?.addEventListener("change", preferenceChanged);
    const subscription = Platform.OS === "web" ? undefined : AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    if (Platform.OS === "web") update(preference?.matches ?? false);
    else void AccessibilityInfo.isReduceMotionEnabled().then(update, () => update(true));
    return () => {
      active = false;
      preference?.removeEventListener("change", preferenceChanged);
      subscription?.remove();
    };
  }, []);
  return reduced;
}

function useFirstVisible() {
  const ref = useRef<View>(null);
  const [visible, setVisible] = useState(false);
  const { height: viewportHeight } = useWindowDimensions();
  useEffect(() => {
    const target = ref.current;
    if (visible || !target) return;
    if (Platform.OS === "web") {
      if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
      const observer = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.5) {
          observer.disconnect();
          setVisible(true);
        }
      }, { threshold: 0.5 });
      observer.observe(target as unknown as Element);
      return () => observer.disconnect();
    }
    let active = true;
    const measure = () => target.measureInWindow((_x, y, width, height) => {
      const visibleHeight = Math.min(y + height, viewportHeight) - Math.max(y, 0);
      if (active && width > 0 && height > 0 && visibleHeight >= height / 2) setVisible(true);
    });
    const timer = setInterval(measure, 120);
    measure();
    return () => { active = false; clearInterval(timer); };
  }, [viewportHeight, visible]);
  return { ref, visible };
}

function DashboardReveal({ children, delay = 0, style, reduced }: { children: ReactNode; delay?: number; style?: ViewStyle; reduced: boolean | null }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced === null) return;
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, { toValue: 1, delay, duration: 440, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" });
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
    {children}
  </Animated.View>;
}

function PerformanceChart({ data, reduced, animationKey }: { data: ShopAnalytics; reduced: boolean | null; animationKey: string }) {
  const palette = usePalette();
  const [metric, setMetric] = useState<ChartMetric>("Orders");
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [animationKey]);
  const [measuredWidth, setWidth] = useState<number>();
  const width = measuredWidth ?? 280;
  const { ref: chartRef, visible } = useFirstVisible();
  const focused = useIsFocused();
  const svgId = `performance-${useId().replace(/[^\w-]/g, "")}`;
  const playbackKey = `${animationKey}:${metric}`;
  const [playback, setPlayback] = useState<{ key: string; index: number }>();
  const onIndex = useCallback((index: number) => setPlayback({ key: playbackKey, index }), [playbackKey]);
  const points = data.series;
  const values = points.map(point => metric === "Orders" ? point.orders : point.completedValue);
  const scale = chartScale(values, metric);
  const color = metric === "Orders" ? palette.primary : palette.successInk;
  const height = 260, left = 48, right = width - 12, top = 16, bottom = 224;
  const coordinates = values.map((value, index) => ({ x: left + index * (right - left) / Math.max(1, values.length - 1), y: bottom - value / scale.maximum * (bottom - top) }));
  const line = coordinates.map((point, index) => {
    if (index === 0) return `M${point.x},${point.y}`;
    const previous = coordinates[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `C${middle},${previous.y} ${middle},${point.y} ${point.x},${point.y}`;
  }).join(" ");
  const total = metric === "Orders" ? data.summary.orders : data.summary.completedValue;
  usePerformanceDraw({
    ref: chartRef, enabled: visible && focused && measuredWidth !== undefined && reduced === false && selected === null && total !== 0 && coordinates.length > 1,
    path: line, animationKey: playbackKey, left, right, count: coordinates.length, onIndex,
  });
  const formatValue = (value: number) => metric === "Orders" ? `${value} ${value === 1 ? "order" : "orders"}` : money(value);
  const readoutIndex = selected ?? (reduced === false && playback?.key === playbackKey ? playback.index : null);
  const readoutPoint = readoutIndex === null ? null : points[readoutIndex];
  const shortValue = (value: number) => metric === "Orders" ? String(value) : `₱${value >= 1_000_000 ? `${+(value / 1_000_000).toFixed(1)}m` : value >= 1000 ? `${+(value / 1000).toFixed(1)}k` : value % 1 ? value.toFixed(2) : value}`;
  const tickIndices = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])].filter(index => index >= 0);
  const highlighted = selected ?? coordinates.length - 1;
  return <Card testID="dashboard-performance" style={[analyticsCard, { flex: 1, minWidth: 0 }]}>
    <Txt accessibilityRole="header" style={styles.heading}>Performance</Txt>
    <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 4, borderRadius: 12, backgroundColor: palette.surface }}>
      {(["Orders", "Revenue"] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={`Show ${value.toLowerCase()} graph`} accessibilityState={{ selected: metric === value }}
        onPress={() => { setMetric(value); setSelected(null); }} style={{ flex: 1, minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 9, backgroundColor: metric === value ? "white" : "transparent", borderWidth: 1, borderColor: metric === value ? palette.line : "transparent" }}>
        <Txt style={{ fontWeight: "700", color: metric === value ? color : palette.muted }}>{value}</Txt>
      </Pressable>)}
    </View>
    <View style={{ gap: 2 }}>
      <Txt testID="dashboard-chart-total" style={{ color, fontWeight: "700", fontSize: 28 }}>{formatValue(total)}</Txt>
      <Txt style={{ color: palette.muted, fontSize: 12 }}>{metric === "Revenue" ? "Based on completed order value · includes delivery" : "Orders received by date placed"}</Txt>
      <Txt style={{ color: palette.muted, fontSize: 11 }}>{({ hour: "Hourly", day: "Daily", week: "Weekly", month: "Monthly" })[data.range.granularity]} totals · Philippine time</Txt>
    </View>
    <View ref={chartRef} onLayout={event => setWidth(Math.max(160, event.nativeEvent.layout.width))} testID="dashboard-line-chart" style={{ height }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} accessible={false}>
        <Defs>
          <LinearGradient id={`${svgId}-fill`} x1="0%" y1="0%" x2="0%" y2="100%"><Stop offset="0" stopColor={color} stopOpacity={0.23} /><Stop offset="1" stopColor={color} stopOpacity={0.02} /></LinearGradient>
          <ClipPath id={`${svgId}-clip`}><Rect id={`${svgId}-draw-area`} x={left} width={right - left} height={height} /></ClipPath>
        </Defs>
        {scale.ticks.map(value => {
          const y = bottom - value / scale.maximum * (bottom - top);
          return <Svg key={value}><Line x1={left} x2={right} y1={y} y2={y} stroke={palette.line} strokeDasharray="4 4" /><SvgText x={left - 8} y={y + 4} textAnchor="end" fontSize={10} fill={palette.muted}>{metric === "Orders" ? value : shortValue(value)}</SvgText></Svg>;
        })}
        {!!coordinates.length && <>
          <Path d={`${line} L${coordinates[coordinates.length - 1].x},${bottom} L${left},${bottom} Z`} fill={`url(#${svgId}-fill)`} clipPath={`url(#${svgId}-clip)`} />
          <Path id={`${svgId}-draw-line`} d={line} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          <G id={`${svgId}-draw-dot`} opacity={0}>
            <Circle r={10} fill={color} opacity={0.2} />
            <Circle r={5} fill="white" stroke={color} strokeWidth={2.5} />
          </G>
        </>}
        {selected !== null && coordinates[selected] && <Line x1={coordinates[selected].x} x2={coordinates[selected].x} y1={top} y2={bottom} stroke={color} strokeDasharray="3 3" />}
        {coordinates[highlighted] && <Circle id={`${svgId}-end-dot`} cx={coordinates[highlighted].x} cy={coordinates[highlighted].y} r={5} fill={color} stroke="white" strokeWidth={2} />}
        {tickIndices.map(index => <SvgText key={index} x={coordinates[index]?.x || left} y={250} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} fill={palette.muted} fontSize={10}>
          {data.range.granularity === "hour" ? `${Number(points[index].date.slice(11, 13)) % 12 || 12}${Number(points[index].date.slice(11, 13)) < 12 ? "am" : "pm"}` : displayAnalyticsDate(points[index].date, false)}
        </SvgText>)}
      </Svg>
      <View style={{ position: "absolute", left: left - 7, right: 5, top: 0, bottom: 30, flexDirection: "row" }}>
        {points.map((point, index) => <Pressable key={point.date} accessibilityRole="button" accessibilityLabel={`${pointLabel(point, data.range.granularity)}: ${formatValue(values[index])}`}
          onPress={() => setSelected(index)} style={{ flex: 1 }} />)}
      </View>
    </View>
    <View testID="dashboard-chart-readout" style={{ backgroundColor: palette.surface, padding: 12, borderRadius: 10, gap: 3, minHeight: 64 }} accessibilityLiveRegion={selected === null ? "none" : "polite"}>
      <Txt style={{ color: palette.muted, fontSize: 12 }}>{readoutPoint ? pointLabel(readoutPoint, data.range.granularity) : total === 0 ? "No activity for this metric in the selected period" : "Tap the graph to see an exact value"}</Txt>
      {readoutIndex !== null && readoutPoint && <Txt style={{ color, fontWeight: "700" }}>{formatValue(values[readoutIndex])}</Txt>}
    </View>
  </Card>;
}

function SummaryCards({ summary, wide, reduced }: { summary: ShopAnalytics["summary"]; wide: boolean; reduced: boolean | null }) {
  const palette = usePalette();
  const { ref, visible } = useFirstVisible();
  const progress = useRef(new Animated.Value(0)).current;
  const [fraction, setFraction] = useState(0);
  useEffect(() => {
    if (reduced === null) return;
    if (reduced) { progress.setValue(1); setFraction(1); return; }
    if (!visible) return;
    const listener = progress.addListener(({ value }) => setFraction(value));
    const animation = Animated.timing(progress, { toValue: 1, duration: 1800, easing: Easing.out(Easing.poly(4)), useNativeDriver: false, isInteraction: false });
    animation.start(({ finished }) => { if (finished) setFraction(1); });
    return () => { animation.stop(); progress.removeListener(listener); };
  }, [progress, reduced, visible]);
  const metrics = [
    { label: "Completed order value", target: summary.completedValue, format: money, Icon: Banknote },
    { label: "Orders received", target: summary.orders, format: (value: number) => String(Math.round(value)), Icon: ClipboardList },
    { label: "Completed orders", target: summary.completedOrders, format: (value: number) => String(Math.round(value)), Icon: CheckCircle2 },
    { label: "Laundry processed", target: summary.kilos, format: (value: number) => `${Number(value.toFixed(2))} kg`, Icon: WashingMachine },
  ];
  return <View ref={ref} collapsable={false} style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
    {metrics.map(({ label, target, format, Icon }, index) => <DashboardReveal key={label} reduced={reduced} delay={index * 55} style={{ flexBasis: wide ? "22%" : "44%", flexGrow: 1, minWidth: 0 }}>
      <Card style={[analyticsCard, { flex: 1, gap: 8, minHeight: 98 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: palette.soft, alignItems: "center", justifyContent: "center" }}>
            <Icon size={17} color={palette.primary} />
          </View>
          <Txt style={{ flex: 1, color: palette.muted, fontSize: 13 }}>{label}</Txt>
        </View>
        <Txt accessibilityLabel={format(target)} style={{ fontWeight: "700", fontSize: 26, color: palette.ink, fontVariant: ["tabular-nums"] }}>{format(target * (reduced ? 1 : fraction))}</Txt>
      </Card>
    </DashboardReveal>)}
  </View>;
}

function ServiceBar({ label, fraction, delay, visible, reduced }: { label: string; fraction: number; delay: number; visible: boolean; reduced: boolean | null }) {
  const palette = usePalette();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced === null) return;
    if (reduced) { progress.setValue(1); return; }
    if (!visible) return;
    const animation = Animated.spring(progress, { toValue: 1, delay, stiffness: 150, damping: 20, mass: 1, useNativeDriver: false, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced, visible]);
  const finalWidth = `${fraction * 100}%` as const;
  const width = reduced ? finalWidth : progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", finalWidth], extrapolateLeft: "clamp" });
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
    style={{ height: 10, borderRadius: 5, backgroundColor: palette.soft, overflow: "hidden" }}>
    <Animated.View style={{ height: "100%", width, backgroundColor: palette.primary, borderRadius: 5 }} />
  </View>;
}

function PopularServices({ services, wide, reduced }: { services: ShopAnalytics["popularServices"]; wide: boolean; reduced: boolean | null }) {
  const palette = usePalette();
  const { ref, visible } = useFirstVisible();
  return <Card style={[analyticsCard, { width: wide ? "39%" : undefined, gap: 16 }]} testID="dashboard-popular-services">
    <View ref={ref} collapsable={false}><Txt accessibilityRole="header" style={styles.heading}>Popular services</Txt><Txt style={{ color: palette.muted, fontSize: 12 }}>By orders completed in this period</Txt></View>
    {services.length ? services.map((service, index) => <View key={service.name} style={{ gap: 7 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}><Txt style={{ flex: 1, fontWeight: "600" }}>{service.name}</Txt><Txt style={{ color: palette.primary, fontWeight: "700" }}>{service.orders}</Txt></View>
      <ServiceBar label={`${service.name} completed orders relative to the most popular service`} fraction={service.orders / Math.max(1, services[0].orders)} delay={index * 120} visible={visible} reduced={reduced} />
      <Txt style={{ fontSize: 11, color: palette.muted }}>{Number(service.kilos.toFixed(2))} kg · {money(service.value)}</Txt>
    </View>) : <Txt style={{ color: palette.muted }}>No completed services in this period.</Txt>}
  </Card>;
}

export function DashboardAnalytics({ shopId, shopName, shopReference, actions }: { shopId: number; shopName: string; shopReference?: string; actions: ReactNode }) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const [visit, setVisit] = useState(0);
  const hasFocused = useRef(false);
  useFocusEffect(useCallback(() => {
    if (hasFocused.current) setVisit(current => current + 1);
    hasFocused.current = true;
  }, []));
  const { width } = useWindowDimensions();
  const [contentWidth, setContentWidth] = useState(0);
  const wide = (contentWidth || width) >= 740;
  const today = dashboardToday();
  const [preset, setPreset] = useState<DashboardPreset>("30 days");
  const [customRange, setCustomRange] = useState(presetDates("30 days", today));
  const range = preset === "Custom" ? customRange : presetDates(preset, today);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(range);
  const [error, setError] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["shop-analytics", shopId, range.start, range.end], enabled: !!shopId,
    queryFn: () => api.get<ShopAnalytics>(`/shops/${shopId}/analytics?start=${range.start}&end=${range.end}`), refetchInterval: 15000 });
  const data = query.data;
  function choose(value: DashboardPreset) {
    if (value === "Custom") { setDraft(range); setError(null); setEditing(true); } else setPreset(value);
  }
  const animationKey = `${shopId}:${range.start}:${range.end}:${visit}`;
  const dateLabel = displayAnalyticsDate(range.start) + (range.start === range.end ? "" : ` – ${displayAnalyticsDate(range.end)}`);
  return <View style={{ gap: 20 }} onLayout={event => setContentWidth(event.nativeEvent.layout.width)}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 5 }}>
        <Txt style={{ color: palette.muted, fontSize: 11, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase" }}>{shopName}{shopReference ? ` · ${shopReference}` : ""}</Txt>
        <Txt accessibilityRole="header" style={{ color: palette.ink, fontSize: 30, fontWeight: "700", letterSpacing: -0.8 }}>Dashboard</Txt>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, maxWidth: "100%" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Change reporting dates. ${dateLabel}, Philippine time`} onPress={() => choose("Custom")}
          style={{ flexDirection: "row", alignItems: "center", minHeight: 44, paddingHorizontal: 12, gap: 8, borderRadius: 12, backgroundColor: "white", borderWidth: 1, borderColor: palette.line }}>
          <CalendarDays size={16} color={palette.ink} /><Txt style={{ fontSize: 12, fontWeight: "600" }}>{dateLabel}</Txt>
        </Pressable>
        {actions}
      </View>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {(["Today", "7 days", "30 days", "Custom"] as DashboardPreset[]).map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Dashboard ${value}`} accessibilityState={{ selected: preset === value }} onPress={() => choose(value)}
        style={{ minHeight: 44, paddingHorizontal: 18, borderWidth: 1, borderColor: preset === value ? palette.primary : palette.line, backgroundColor: preset === value ? palette.primary : "white", borderRadius: 22, justifyContent: "center" }}>
        <Txt style={{ color: preset === value ? "white" : palette.muted, fontWeight: "600", fontSize: 13 }}>{value}</Txt>
      </Pressable>)}
    </ScrollView>
    <QueryState loading={query.isLoading} error={query.error} retry={() => query.refetch()} />
    {data && !query.error && <>
      <SummaryCards key={animationKey} summary={data.summary} wide={wide} reduced={reduced} />
      {!!data.undatedCompletedOrders && <Txt style={{ color: palette.muted, fontSize: 12 }}>{data.undatedCompletedOrders} older completed {data.undatedCompletedOrders === 1 ? "order has" : "orders have"} no recorded completion date and {data.undatedCompletedOrders === 1 ? "is" : "are"} excluded from completion-based metrics.</Txt>}
      <View style={{ flexDirection: wide ? "row" : "column", alignItems: "stretch", gap: 16 }}>
        <PerformanceChart data={data} reduced={reduced} animationKey={animationKey} />
        <PopularServices key={animationKey} services={data.popularServices} wide={wide} reduced={reduced} />
      </View>
    </>}
    <Modal transparent visible={editing} animationType="none" onRequestClose={() => setEditing(false)}>
      <View style={{ flex: 1, backgroundColor: "#00000066", padding: 20, alignItems: "center", justifyContent: "center" }}>
        <Card style={{ width: "100%", maxWidth: 440 }}><ScrollView keyboardShouldPersistTaps="handled">
          <Txt style={[styles.heading, { marginBottom: 16 }]}>Choose date range</Txt>
          <PickerField label="Analytics start date" mode="date" value={draft.start} maximumDate={new Date(today + "T23:59:59")} onChange={value => { setDraft(current => ({ ...current, start: value })); setError(null); }} />
          <PickerField label="Analytics end date" mode="date" value={draft.end} maximumDate={new Date(today + "T23:59:59")} onChange={value => { setDraft(current => ({ ...current, end: value })); setError(null); }} />
          <Txt style={{ color: palette.muted, fontSize: 12, marginBottom: 16 }}>Up to 366 days, using Philippine time.</Txt>
          {!!error && <Txt accessibilityRole="alert" style={{ color: palette.danger, marginBottom: 12 }}>{error}</Txt>}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12 }}><Button title="Cancel" outline onPress={() => setEditing(false)} /><Button title="Apply dates" onPress={() => {
            const invalid = rangeError(draft.start, draft.end, today);
            if (invalid) return setError(invalid);
            setCustomRange(draft); setPreset("Custom"); setEditing(false);
          }} /></View>
        </ScrollView></Card>
      </View>
    </Modal>
  </View>;
}
