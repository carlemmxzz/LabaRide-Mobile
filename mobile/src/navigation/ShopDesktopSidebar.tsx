import { useEffect, useRef, useState, type ComponentProps } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, View } from "react-native";
import { Tabs } from "expo-router";
import { ChevronRight, ClipboardList, LayoutDashboard, ListTree, UserRound, WashingMachine } from "lucide-react-native";
import { Brand, Txt, usePalette } from "../design/ui";

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];
const orderChildren = [{ name: "operations", title: "Live operations", icon: ListTree }];

export function ShopDesktopSidebar({ state, navigation }: Props) {
  const palette = usePalette();
  const current = state.routes[state.index].name;
  const [expanded, setExpanded] = useState(current === "transactions" || current === "operations");
  const progress = useRef(new Animated.Value(expanded ? 1 : 0)).current;
  const [submenuHeight, setSubmenuHeight] = useState(0);
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (current === "transactions" || current === "operations") setExpanded(true);
  }, [current]);
  useEffect(() => {
    if (Platform.OS === "web") {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const sync = () => setReduced(preference.matches);
      sync();
      preference.addEventListener("change", sync);
      return () => preference.removeEventListener("change", sync);
    }
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    const target = expanded ? 1 : 0;
    if (reduced) {
      progress.setValue(target);
      return;
    }
    const motion = Animated.timing(progress, {
      toValue: target, duration: expanded ? 560 : 300, easing: Easing.bezier(.22, 1, .36, 1),
      useNativeDriver: false, isInteraction: false,
    });
    motion.start();
    return () => motion.stop();
  }, [expanded, progress, reduced]);
  function open(name: string) {
    const route = state.routes.find(item => item.name === name);
    if (!route) return;
    const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (!event.defaultPrevented) navigation.navigate(route.name, route.params);
  }
  function item(name: string, title: string, Icon: typeof LayoutDashboard, nested = false) {
    const selected = current === name;
    return <Pressable key={name} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected }} tabIndex={nested && !expanded ? -1 : undefined} onPress={() => open(name)}
      style={({ pressed }) => ({ minHeight: 44, borderRadius: 12, marginVertical: 4, marginLeft: 8, marginRight: 8, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 16, backgroundColor: selected || pressed ? palette.soft : "transparent" })}>
      <Icon size={nested ? 18 : 24} color={selected ? palette.primary : palette.muted} />
      <Txt style={{ fontSize: 12, fontFamily: "Inter-Medium", color: selected ? palette.primary : palette.muted }}>{title}</Txt>
    </Pressable>;
  }
  const ordersSelected = current === "transactions";
  return <View style={{ width: 224, backgroundColor: "white", borderRightWidth: 1, borderColor: palette.line }}>
    <View style={{ position: "absolute", top: 24, left: 20 }}><Brand /><Txt style={{ color: palette.muted, marginTop: 8 }}>Shop management</Txt></View>
    <ScrollView contentContainerStyle={{ paddingTop: 116, paddingBottom: 16 }}>
      {item("home", "Dashboard", LayoutDashboard)}
      <View style={{ flexDirection: "row", alignItems: "center", marginHorizontal: 8, marginVertical: 4, borderRadius: 12, backgroundColor: ordersSelected ? palette.soft : "transparent" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Orders" accessibilityState={{ selected: ordersSelected }} onPress={() => { setExpanded(true); open("transactions"); }} style={{ flex: 1, minHeight: 44, flexDirection: "row", gap: 16, alignItems: "center", paddingLeft: 12 }}>
          <ClipboardList size={24} color={ordersSelected ? palette.primary : palette.muted} /><Txt style={{ fontSize: 12, fontFamily: "Inter-Medium", color: ordersSelected ? palette.primary : palette.muted }}>Orders</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={expanded ? "Collapse Orders" : "Expand Orders"} aria-expanded={expanded} aria-controls="shop-orders-submenu" onPress={() => setExpanded(value => !value)} style={{ width: 40, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Animated.View testID="orders-submenu-chevron" style={{ transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "90deg"] }) }] }}>
            <ChevronRight size={16} color={palette.muted} />
          </Animated.View>
        </Pressable>
      </View>
      <Animated.View nativeID="shop-orders-submenu" testID="orders-submenu-reveal" pointerEvents={expanded ? "auto" : "none"}
        aria-hidden={!expanded} accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
        style={{ overflow: "hidden", height: submenuHeight
          ? progress.interpolate({ inputRange: [0, 1], outputRange: [0, submenuHeight] })
          : expanded ? undefined : 0 }}>
        <View testID={expanded ? "orders-submenu" : undefined}
          onLayout={({ nativeEvent }) => setSubmenuHeight(nativeEvent.layout.height)}
          style={{ flexShrink: 0, marginLeft: 30, borderLeftWidth: 2, borderColor: palette.line }}>
          {orderChildren.map(({ name, title, icon }, index) => {
            const start = index * .055;
            const reveal = progress.interpolate({ inputRange: [start, Math.min(start + .38, 1)], outputRange: [0, 1], extrapolate: "clamp" });
            return <Animated.View key={name} style={{ opacity: reveal,
              transform: [{ translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }}>
              {item(name, title, icon, true)}
            </Animated.View>;
          })}
        </View>
      </Animated.View>
      {item("services", "Services", WashingMachine)}
      {item("profile", "Profile", UserRound)}
    </ScrollView>
  </View>;
}
