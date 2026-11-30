import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { router, useIsFocused } from "expo-router";
import { ArrowRight, Bike, MapPin, WashingMachine } from "lucide-react-native";
import { BrandMark } from "./BrandMark";
import { go } from "./data";
import { Button, Txt, usePalette } from "./ui";
import { WelcomeHeadline } from "./WelcomeHeadline";
import { useWalkthroughTransition } from "./useWalkthroughTransition";

function AppPreview({ wide }: { wide: boolean }) {
  const palette = usePalette();
  const focused = useIsFocused();
  const motion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!focused) return;
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    const update = (reduced: boolean) => {
      if (!active) return;
      animation?.stop();
      motion.setValue(0);
      if (reduced) return;
      const drift = (toValue: number) => Animated.timing(motion, {
        toValue, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== "web", isInteraction: false,
      });
      animation = Animated.loop(Animated.sequence([drift(1), drift(0)]));
      animation.start();
    };
    const preference = Platform.OS === "web" && typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : undefined;
    const change = (event: MediaQueryListEvent) => update(event.matches);
    preference?.addEventListener("change", change);
    const subscription = Platform.OS === "web" ? undefined : AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    if (Platform.OS === "web") update(preference?.matches ?? false);
    else void AccessibilityInfo.isReduceMotionEnabled().then(update, () => update(true));
    return () => {
      active = false;
      animation?.stop();
      subscription?.remove();
      preference?.removeEventListener("change", change);
    };
  }, [focused, motion]);

  return <View testID="welcome-app-preview" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
    pointerEvents="none" style={{ width: "100%", maxWidth: wide ? 470 : 370, alignSelf: "center", paddingHorizontal: 8, paddingTop: 8, paddingBottom: 32 }}>
    <Animated.View style={{ position: "absolute", bottom: 21, left: "17%", right: "17%", height: 23, borderRadius: 99,
      backgroundColor: "#CDD9ED", boxShadow: "0px 0px 19px 7px #CDD9ED", opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [.68, .36] }),
      transform: [{ scaleX: motion.interpolate({ inputRange: [0, 1], outputRange: [1, .82] }) }] }} />
    <Animated.View testID="welcome-floating-card" style={{ borderRadius: 22, borderWidth: 1, borderColor: palette.line,
      backgroundColor: "white", boxShadow: "0px 15px 34px rgba(26, 50, 87, .12)",
      transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [3, -6] }) },
        { rotate: motion.interpolate({ inputRange: [0, 1], outputRange: wide ? ["-.7deg", "1deg"] : ["-.35deg", ".5deg"] }) }] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderColor: palette.line }}>
        {[0, 1, 2].map(dot => <View key={dot} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#D8E2F3" }} />)}
        <Txt style={{ marginLeft: 6, color: palette.muted, fontSize: 12, fontWeight: "700" }}>LabaRide</Txt>
      </View>
      <View style={{ gap: 15, padding: wide ? 24 : 17 }}>
        <Image testID="welcome-shop-photo" source={require("../../assets/brand/hero-laundry-shop.jpg")} resizeMode="cover"
          style={{ width: "100%", height: wide ? 132 : 106, borderRadius: 14, backgroundColor: palette.soft }} />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Txt style={{ fontSize: wide ? 21 : 16, fontWeight: "700" }}>Neighborhood Laundry</Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <MapPin size={13} color={palette.primary} />
              <Txt style={{ color: palette.muted, fontSize: 12 }}>0.8 km away</Txt>
            </View>
          </View>
          <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: "#E7F4EB" }}>
            <Txt style={{ color: palette.successInk, fontSize: 11, fontWeight: "700" }}>Open now</Txt>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9, padding: 10, borderRadius: 14, backgroundColor: palette.soft }}>
          <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
            <WashingMachine size={18} color={palette.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Txt style={{ fontWeight: "700", fontSize: 14 }}>Full Service</Txt>
            <Txt style={{ color: palette.muted, fontSize: 11 }}>Wash, dry &amp; fold</Txt>
          </View>
          <View style={{ alignItems: "flex-end", gap: 2 }}>
            <Txt style={{ color: palette.primary, fontWeight: "700", fontSize: 13 }}>₱255 per load</Txt>
            <Txt style={{ color: palette.muted, fontSize: 11 }}>Up to 8 kg</Txt>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <Bike size={16} color={palette.primary} />
          <Txt style={{ color: palette.muted, fontWeight: "600", fontSize: 12 }}>Pickup and delivery available</Txt>
        </View>
      </View>
    </Animated.View>
  </View>;
}

export function WelcomeHero() {
  const transition = useWalkthroughTransition("welcome");
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const headingSize = wide ? Math.min(64, width * .051) : width < 380 ? 34 : 40;
  return <SafeAreaView testID="welcome-hero" style={{ flex: 1, backgroundColor: "#F4F7FC" }}>
    <StatusBar style="dark" />
    <Animated.View testID={transition.focused ? "welcome-transition" : undefined} style={transition.style}>
    <ScrollView contentContainerStyle={{ flexGrow: 1, width: "100%", maxWidth: 1320, alignSelf: "center", paddingHorizontal: wide ? 48 : 20, paddingBottom: 18 }}>
      <View testID="welcome-header" style={{ minHeight: 68, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderColor: palette.line }}>
        <View testID="welcome-brand" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><BrandMark size={45} /><Txt style={{ fontSize: 21, fontWeight: "700", color: palette.primary }}>LabaRide</Txt></View>
        <View testID="welcome-sign-in">
          <Button title="Sign in" round style={{ paddingHorizontal: 24 }} onPress={() => transition.navigate(() => router.push("/(auth)/login"), "login")} />
        </View>
      </View>
      <View style={{ flexGrow: 1, flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "stretch", justifyContent: "center", gap: wide ? 52 : 26, paddingVertical: wide ? 56 : 30 }}>
        <View style={{ flex: wide ? 1 : undefined, minWidth: 0, gap: 18 }}>
          <WelcomeHeadline size={headingSize} />
          <Txt style={{ fontSize: wide ? 18 : 15, lineHeight: wide ? 29 : 23, color: palette.muted, maxWidth: 440 }}>
            Find a local laundry shop, book a service, and track your order from pickup to return.
          </Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <Button title="Browse shops" onPress={() => transition.navigate(() => router.replace("/(user)/shops"), "shops")} testID="welcome-browse" icon={<ArrowRight size={17} color="white" />} />
            <Button title="How it works" outline testID="welcome-walkthrough" onPress={() => transition.navigate(() => go("how-it-works"))} />
          </View>
        </View>
        <View style={{ flex: wide ? 1 : undefined, minWidth: 0 }}><AppPreview wide={wide} /></View>
      </View>
    </ScrollView>
    </Animated.View>
  </SafeAreaView>;
}
