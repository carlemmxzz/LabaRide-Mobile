import { useEffect, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowRight } from "lucide-react-native";
import { BrandMark } from "./BrandMark";
import { HowItWorksPreview, WalkthroughProgress, usePreviewMotion } from "./HowItWorksPreview";
import { walkthroughRoles } from "./how-it-works-content";
import { useWalkthroughStep } from "./useWalkthroughStep";
import { returnToWelcome, useWalkthroughTransition } from "./useWalkthroughTransition";
import { Txt } from "./ui";

export function HowItWorksScreen() {
  const transition = useWalkthroughTransition("walkthrough");
  const [roleIndex, setRoleIndex] = useState(0);
  const [previewVisible, setPreviewVisible] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const viewport = useRef({ top: 0, height: 0 });
  const device = useRef({ top: 0, height: 0 });
  const focused = useIsFocused();
  const role = walkthroughRoles[roleIndex];
  const playing = focused && previewVisible;
  const { step, move, reduced, finishStep, selectStep } = useWalkthroughStep(role.id, role.steps.length);
  const { progress, indicator } = usePreviewMotion(playing, finishStep, role.id === "book-a-service" && step === 0);
  const flip = useRef(new Animated.Value(1)).current;
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy),
    onPanResponderRelease: (_, { dx }) => {
      if (Math.abs(dx) >= 36) move(dx < 0 ? 1 : -1);
    },
  });

  useEffect(() => {
    flip.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(flip, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [flip, role.id, step, reduced]);

  const updatePreviewVisibility = () => {
    const { top, height } = viewport.current;
    const visibleHeight = Math.min(top + height, device.current.top + device.current.height) - Math.max(top, device.current.top);
    setPreviewVisible(device.current.height > 0 && visibleHeight >= device.current.height * .3);
  };

  return (
    <Animated.View testID="walkthrough-transition" style={transition.style}>
    <SafeAreaView style={[styles.page, { backgroundColor: role.background }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable accessibilityRole="link" onPress={() => transition.navigate(returnToWelcome)} style={styles.brand}>
          <BrandMark size={40} white />
          <Txt style={[styles.light, styles.brandName]}>LabaRide</Txt>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push("/(auth)/login")} style={styles.control}>
          <Txt style={styles.light}>Sign in</Txt>
        </Pressable>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {walkthroughRoles.map(({ id, tab }, index) => <Pressable key={id} accessibilityRole="tab"
          accessibilityState={{ selected: roleIndex === index }}
          style={[styles.control, roleIndex === index && styles.selected]} onPress={() => {
            if (roleIndex === index) return;
            setRoleIndex(index);
            scroll.current?.scrollTo({ y: 0, animated: false });
          }}>
          <Txt style={styles.light}>{tab}</Txt>
        </Pressable>)}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={styles.content} onLayout={event => {
        viewport.current.height = event.nativeEvent.layout.height;
        updatePreviewVisibility();
      }} onScroll={event => {
        viewport.current.top = event.nativeEvent.contentOffset.y;
        updatePreviewVisibility();
      }} scrollEventThrottle={64}>
        <Animated.View style={{ opacity: flip, transform: [{ perspective: 520 }, { rotateX: flip.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) }] }}>
          <Txt accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.stepTitle}>{role.steps[step]}</Txt>
        </Animated.View>
        <Txt style={styles.roleLabel}>{role.title}</Txt>
        <View>
          <Pressable accessibilityRole="link"
            onPress={() => role.id === "book-a-service" ? router.replace(role.action.href) : router.push(role.action.href)}
            style={[styles.control, styles.action]}>
            <Txt style={{ color: role.background, fontWeight: "700" }}>{role.action.label}</Txt>
            <ArrowRight size={18} color={role.background} />
          </Pressable>
          <WalkthroughProgress role={role} step={step} indicator={indicator} onSelect={selectStep} />
        </View>
        <View style={styles.preview} {...swipe.panHandlers} accessible accessibilityRole="adjustable"
          accessibilityLabel="Device preview"
          accessibilityValue={{ min: 1, max: role.steps.length, now: step + 1, text: role.steps[step] }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent }) => move(nativeEvent.actionName === "increment" ? 1 : -1)}
          onLayout={event => {
          const { y, height } = event.nativeEvent.layout;
          device.current = { top: y, height };
          updatePreviewVisibility();
        }}>
          <HowItWorksPreview key={`${role.id}-${step}`} role={role} step={step} playing={playing} progress={progress} />
        </View>
      </ScrollView>
    </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { paddingHorizontal: 20, paddingVertical: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  brandName: { fontSize: 20, fontWeight: "700" },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 20, paddingVertical: 5, borderBottomWidth: 1, borderColor: "#FFFFFF33" },
  light: { color: "white", fontWeight: "600" },
  content: { width: "100%", maxWidth: 620, alignSelf: "center", paddingHorizontal: 22, paddingVertical: 28, gap: 14 },
  control: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 24, borderWidth: 1, borderColor: "transparent" },
  selected: { backgroundColor: "#FFFFFF26", borderColor: "#FFFFFF55" },
  stepTitle: { color: "white", fontSize: 42, lineHeight: 46, fontWeight: "700", letterSpacing: -1.4 },
  roleLabel: { color: "#FFFFFFCC", fontSize: 19, fontWeight: "600" },
  preview: { alignItems: "center", marginVertical: 8 },
  action: { backgroundColor: "white", alignSelf: "flex-start", paddingHorizontal: 16 },
});
