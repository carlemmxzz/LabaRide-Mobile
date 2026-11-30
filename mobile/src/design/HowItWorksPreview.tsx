import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { ArrowLeft, Bell, Bike, Camera, Check, Clock3, ClipboardList, Heart, LayoutGrid, MapPin, Package, Search, ShoppingBasket, UserRound, WashingMachine } from "lucide-react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Txt } from "./ui";
import type { RolePreview } from "./how-it-works-content";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const road = "M21 111V86Q21 76 31 76H77Q87 76 87 66V46Q87 36 97 36H171";
const mapboxToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
const shopMapUrl = mapboxToken
  ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+2457ad(123.1948,13.6217)/123.1948,13.6217,15/320x64@2x?access_token=${encodeURIComponent(mapboxToken)}`
  : undefined;
type PreviewProps = { role: RolePreview; step: number; playing: boolean };

export function usePreviewMotion(playing: boolean, onComplete: () => void, browsing = false) {
  const progress = useRef(new Animated.Value(1)).current;
  const indicator = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!playing) return;
    let mounted = true;
    let animation: Animated.CompositeAnimation | undefined;
    const run = (reduced: boolean) => {
      if (!mounted) return;
      animation?.stop();
      progress.setValue(reduced ? 1 : 0);
      indicator.setValue(reduced ? 1 : 0);
      if (reduced) return;
      const settings = { toValue: 1, easing: Easing.linear, useNativeDriver: false, isInteraction: false };
      animation = Animated.parallel([
        Animated.timing(progress, { ...settings, duration: browsing ? 4400 : 1550 }),
        Animated.timing(indicator, { ...settings, duration: browsing ? 4400 : 2700 }),
      ]);
      animation.start(({ finished }) => {
        if (mounted && finished) onComplete();
      });
    };
    const preference = Platform.OS === "web" && typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : undefined;
    const change = (event: MediaQueryListEvent) => run(event.matches);
    preference?.addEventListener("change", change);
    const subscription = Platform.OS === "web" ? undefined : AccessibilityInfo.addEventListener("reduceMotionChanged", run);
    if (Platform.OS === "web") run(preference?.matches ?? false);
    else void AccessibilityInfo.isReduceMotionEnabled().then(run, () => run(true));
    return () => {
      mounted = false;
      preference?.removeEventListener("change", change);
      subscription?.remove();
      animation?.stop();
      progress.setValue(1);
      indicator.setValue(1);
    };
  }, [browsing, indicator, onComplete, playing, progress]);
  return { progress, indicator };
}

function Reveal({ progress, at = 0, children }: { progress: Animated.Value; at?: number; children: ReactNode }) {
  const value = progress.interpolate({ inputRange: [at, at + .07, at + .25], outputRange: [0, .5, 1], extrapolate: "clamp" });
  return <Animated.View style={{ opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
    {children}
  </Animated.View>;
}

function Label({ children }: { children: ReactNode }) {
  return <Txt style={styles.label}>{children}</Txt>;
}

function SampleRow({ children, label, detail, meta }: { children?: ReactNode; label: string; detail: string; meta?: string }) {
  return <View style={styles.row}>
    {children}
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Txt style={styles.rowTitle}>{label}</Txt><Txt style={styles.detail}>{detail}</Txt></View>
    {!!meta && <Txt style={styles.meta}>{meta}</Txt>}
  </View>;
}

function Result({ text, role, progress, at = .64 }: { text: string; role: RolePreview; progress: Animated.Value; at?: number }) {
  return <Reveal progress={progress} at={at}><View style={[styles.result, { backgroundColor: role.soft }]}>
    <Check size={16} color={role.accent} /><Txt style={{ color: role.accent, fontWeight: "700", fontSize: 12, flexShrink: 1 }}>{text}</Txt>
  </View></Reveal>;
}

function ShopPreviewMap() {
  const [failed, setFailed] = useState(false);
  return <Image
    source={shopMapUrl && !failed ? { uri: shopMapUrl } : require("../../assets/flutter/maps.png")}
    onError={() => setFailed(true)}
    style={styles.customerMap}
    resizeMode="stretch"
  />;
}

function CustomerShopSelection({ role, progress }: { role: RolePreview; progress: Animated.Value }) {
  const transition = progress.interpolate({ inputRange: [.43, .56], outputRange: [0, 1], extrapolate: "clamp" });
  const browseOpacity = progress.interpolate({ inputRange: [0, .13, .43, .56], outputRange: [0, 1, 1, 0], extrapolate: "clamp" });
  const accentText = { color: role.accent, fontWeight: "700" } as const;
  return <View style={styles.customerScene}>
    <Animated.View style={[styles.customerPage, {
      opacity: browseOpacity,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, .13, .43, .56], outputRange: [12, 0, 0, -12], extrapolate: "clamp" }) }],
    }]}>
      <View style={styles.customerHeader}>
        <Label>Hello, Alex</Label>
        <View style={styles.customerIcons}>
          <View style={styles.customerIcon}><Bell size={14} color={role.accent} /></View>
          <View style={styles.customerIcon}><UserRound size={14} color={role.accent} /></View>
        </View>
      </View>
      <View style={styles.customerInline}><MapPin size={11} color={role.accent} /><Txt style={styles.detail}>Santa Cruz, Naga City</Txt></View>
      <View style={[styles.search, styles.customerSearch]}><Search size={14} color={role.accent} /><Txt style={styles.detail}>Search laundry shops</Txt></View>
      <Txt style={styles.customerHeading}>Find your laundry care</Txt>
      <View style={styles.customerInline}>
        {["All shops", "Nearby", "Favorites"].map((tab, index) => (
          <View key={tab} style={[styles.customerChip, index === 0 && { backgroundColor: role.accent }]}>
            <Txt style={[styles.detail, index === 0 && { color: "white" }]}>{tab}</Txt>
          </View>
        ))}
      </View>
      <View style={styles.customerHeader}><Txt style={styles.customerHeading}>Laundry shops</Txt><Txt style={[styles.detail, accentText]}>View all</Txt></View>
      <View style={styles.customerCard}>
        <View style={styles.customerCover}>
          <Image source={require("../../assets/flutter/welcome.png")} style={styles.customerImage} resizeMode="contain" />
          <View style={styles.customerFavorite}><Heart size={14} color={role.accent} /></View>
        </View>
        <Txt style={styles.customerHeading}>Neighborhood Laundry</Txt>
        <Txt style={[styles.detail, accentText]}>Open now</Txt>
        <View style={styles.customerInline}><MapPin size={11} color={role.accent} /><Txt style={styles.detail}>Santa Cruz, Naga City · 0.8 km</Txt></View>
      </View>
    </Animated.View>
    <Animated.View style={[styles.customerPage, {
      opacity: transition,
      transform: [{ translateY: transition.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
    }]}>
      <View style={styles.customerInline}><ArrowLeft size={16} color={role.accent} /><Label>Shop information</Label></View>
      <ShopPreviewMap />
      <Txt style={styles.customerHeading}>Services &amp; prices</Txt>
      {[
        ["Wash Only", "₱23.00 / kg"],
        ["Dry", "₱55.00 / kg"],
        ["Full Service", "₱255.00 / load (up to 8 kg)"],
      ].map(([name, price]) => (
        <View key={name} style={styles.customerCard}>
          <View style={styles.customerInline}>
            <View style={[styles.customerIcon, { backgroundColor: role.soft }]}><WashingMachine size={15} color={role.accent} /></View>
            <Txt style={styles.rowTitle}>{name}</Txt>
          </View>
          <Txt style={[styles.detail, accentText]}>{price}</Txt>
          <View style={[styles.customerOrder, { backgroundColor: role.accent }]}>
            <ShoppingBasket size={12} color="white" /><Txt style={[styles.detail, { color: "white", fontWeight: "700" }]}>Place order</Txt>
          </View>
        </View>
      ))}
    </Animated.View>
  </View>;
}

function CustomerScreen({ step, role, progress }: PreviewProps & { progress: Animated.Value }) {
  if (step === 0) return <CustomerShopSelection role={role} progress={progress} />;
  if (step === 1) return <>
    <Label>Order details</Label>
    <Reveal progress={progress}><SampleRow label="Full service" detail="Up to 8 kg per load" meta="₱255"><WashingMachine size={19} color={role.accent} /></SampleRow></Reveal>
    <Reveal progress={progress} at={.19}><SampleRow label="Rider pickup" detail="Tomorrow · 10:00 AM"><Bike size={19} color={role.accent} /></SampleRow></Reveal>
    <Reveal progress={progress} at={.36}><SampleRow label="Return delivery" detail="Deliver to my address"><MapPin size={19} color={role.accent} /></SampleRow></Reveal>
    <Result role={role} progress={progress} text="Booking submitted" />
  </>;
  return <>
    <Label>Track order</Label>
    <PreviewRouteMap role={role} progress={progress} />
    <View style={styles.timeline}>
      {["Laundry received", "Processing", "Delivered"].map((label, index) =>
        <Reveal key={label} progress={progress} at={index * .17}>
          <View style={styles.timelineRow}><View style={[styles.dot, { backgroundColor: role.accent }]}><Check size={11} color="white" /></View><Txt style={styles.rowTitle}>{label}</Txt></View>
        </Reveal>)}
    </View>
    <Result role={role} progress={progress} text="Receipt confirmed" />
  </>;
}

function ShopScreen({ step, role, progress }: PreviewProps & { progress: Animated.Value }) {
  if (step === 0) return <>
    <Label>Services & pricing</Label>
    <Reveal progress={progress} at={.08}><SampleRow label="Full service" detail="Up to 8 kg per load" meta="₱255"><WashingMachine size={19} color={role.accent} /></SampleRow></Reveal>
    <Reveal progress={progress} at={.26}><SampleRow label="Business hours" detail="8:00 AM – 6:00 PM"><Clock3 size={17} color={role.accent} /></SampleRow></Reveal>
    <Reveal progress={progress} at={.43}><SampleRow label="Service area" detail="Within 5 km"><MapPin size={17} color={role.accent} /></SampleRow></Reveal>
    <Result role={role} progress={progress} text="Service settings saved" />
  </>;
  const labels = step === 1 ? ["Pending", "Received", "Processing"] : ["Processing", "Ready for return"];
  const cardPosition = step === 1
    ? progress.interpolate({ inputRange: [0, .24, .42, .55, .73, 1], outputRange: ["0%", "0%", "33.333%", "33.333%", "66.666%", "66.666%"] })
    : progress.interpolate({ inputRange: [0, .24, .62, 1], outputRange: ["0%", "0%", "50%", "50%"] });
  return <>
    <Label>Live operations</Label>
    <View style={{ flexDirection: "row" }}>
      {labels.map(label => <View key={label} style={{ flex: 1, minWidth: 0, paddingHorizontal: 2 }}>
        <View style={[styles.lane, { backgroundColor: role.soft }]}>
          <Txt style={{ color: role.accent, fontSize: 10, lineHeight: 13, fontWeight: "700" }}>{label}</Txt>
        </View>
      </View>)}
      <Animated.View testID="how-preview-order" style={{ position: "absolute", top: 36, left: cardPosition, width: step === 1 ? "33.333%" : "50%", paddingHorizontal: 7 }}>
        <View style={styles.laneCard}>
          <Txt style={styles.rowTitle}>Full service</Txt><Txt style={styles.detail}>8 kg</Txt>
        </View>
      </Animated.View>
    </View>
    <Result role={role} progress={progress} at={step === 1 ? .73 : .64}
      text={step === 1 ? "Processing started" : "Return delivery available"} />
  </>;
}

function PreviewRouteMap({ role, progress }: { role: RolePreview; progress: Animated.Value }) {
  return (
    <View style={[styles.map, { backgroundColor: role.soft }]}>
      <Svg width="100%" height={138} viewBox="0 0 194 138" preserveAspectRatio="xMidYMid meet">
        <Path d="M0 36H194M0 76H194M0 111H194M21 0V138M87 0V138M171 0V138" stroke="#FFFFFF" strokeWidth={9} />
        <Path d={road} stroke="#BDDBE0" strokeWidth={6} strokeLinecap="round" fill="none" />
        <AnimatedPath d={road} fill="none" stroke={role.accent} strokeWidth={5} strokeLinecap="round" strokeDasharray={[225, 225]}
          strokeDashoffset={progress.interpolate({ inputRange: [.08, .8], outputRange: [225, 0], extrapolate: "clamp" })} />
        <Circle cx={21} cy={111} r={6} fill="white" stroke={role.accent} strokeWidth={3} />
        <Circle cx={171} cy={36} r={6} fill={role.accent} stroke="white" strokeWidth={2} />
      </Svg>
    </View>
  );
}

function RiderScreen({ step, role, progress }: PreviewProps & { progress: Animated.Value }) {
  if (step === 0) return <>
    <Label>Available jobs</Label>
    <Reveal progress={progress}><View style={styles.result}><View style={[styles.dot, { width: 9, height: 9, backgroundColor: "#16865C" }]} /><Txt style={styles.rowTitle}>Online</Txt></View></Reveal>
    <Reveal progress={progress} at={.19}><SampleRow label="Laundry pickup" detail="Customer → laundry shop" meta="2.4 km"><Bike size={21} color={role.accent} /></SampleRow></Reveal>
    <Result role={role} progress={progress} at={.48} text="Claimed · added to My jobs" />
  </>;
  if (step === 1) return <>
    <Label>Pickup route</Label>
    <PreviewRouteMap role={role} progress={progress} />
    <Reveal progress={progress} at={.2}><SampleRow label="Laundry shop" detail="Next stop · drop off laundry"><MapPin size={18} color={role.accent} /></SampleRow></Reveal>
  </>;
  return <>
    <Label>Handover proof</Label>
    <Reveal progress={progress} at={.1}><View style={[styles.photo, { backgroundColor: role.soft }]}>
      <Package size={42} strokeWidth={1.5} color={role.accent} />
      <View style={styles.photoBadge}><Camera size={14} color={role.accent} /><Txt style={styles.detail}>Sample handover</Txt></View>
    </View></Reveal>
    <Reveal progress={progress} at={.34}><SampleRow label="Handed over to the shop" detail="Handover photo saved"><Camera size={16} color={role.accent} /></SampleRow></Reveal>
    <Result role={role} progress={progress} text="Trip completed" />
  </>;
}

export function WalkthroughProgress({ role, step, indicator, onSelect }: {
  role: RolePreview; step: number; indicator: Animated.Value; onSelect: (index: number) => void;
}) {
  const currentFill = indicator.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <View style={styles.progress} testID="how-preview-progress">
      {role.steps.map((title, index) => (
        <Pressable key={title} accessibilityRole="button" accessibilityLabel={title}
          accessibilityState={{ selected: index === step }} onPress={() => onSelect(index)} style={styles.progressButton}>
          <View style={styles.progressTrack}>
            {index <= step && <Animated.View style={[styles.progressFill, { width: index < step ? "100%" : currentFill }]} />}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function HowItWorksPreview({ role, step, playing, progress }: PreviewProps & { progress: Animated.Value }) {
  const { width } = useWindowDimensions();
  const laptop = role.id === "laundry-care";
  const scene = { role, step, playing, progress };
  return <View testID={laptop ? "how-laptop" : "how-phone"} pointerEvents="none" accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: "100%", maxWidth: laptop ? 810 : 340, alignSelf: "center" }}>
    <View style={[styles.device, laptop ? styles.laptop : styles.phone]}>
      {laptop ? <View style={styles.laptopBar}>
        <View style={{ flexDirection: "row", gap: 4 }}>{["#F29DA2", "#F7CB84", "#9DD0AE"].map(color => <View key={color} style={[styles.chromeDot, { backgroundColor: color }]} />)}</View>
        <Txt style={[styles.meta, { color: role.accent }]}>LabaRide · Shop management</Txt>
      </View> : <View style={styles.island} />}
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#F6F8FC" }}>
        {laptop && <View style={[styles.sidebar, { backgroundColor: role.soft }]}>
          <LayoutGrid size={17} color={role.accent} /><ClipboardList size={17} color={role.accent} /><WashingMachine size={17} color={role.accent} />
        </View>}
        <View style={[styles.screen, laptop && { minHeight: width < 720 ? 215 : 380, padding: 11 }]}>
          {laptop ? <ShopScreen {...scene} /> : role.id === "book-a-service" ? <CustomerScreen {...scene} /> : <RiderScreen {...scene} />}
        </View>
      </View>
      {!laptop && <View style={styles.homeIndicator} />}
    </View>
    {laptop && <View style={styles.laptopBase}><View style={styles.laptopNotch} /></View>}
  </View>;
}

const styles = StyleSheet.create({
  device: { borderColor: "#171C2A", backgroundColor: "white", overflow: "hidden", boxShadow: "0 20px 50px rgba(15, 22, 46, .24)" },
  phone: { width: "100%", aspectRatio: 0.5, borderWidth: 5, borderRadius: 38 },
  laptop: { marginHorizontal: 8, borderWidth: 6, borderBottomWidth: 9, borderRadius: 17 },
  laptopBar: { paddingHorizontal: 9, minHeight: 30, flexDirection: "row", gap: 7, alignItems: "center", backgroundColor: "white" },
  chromeDot: { width: 5, height: 5, borderRadius: 3 },
  progress: { flexDirection: "row", gap: 6, width: "100%", maxWidth: 240, marginTop: 20 },
  progressButton: { flex: 1, minHeight: 44, justifyContent: "center" },
  progressTrack: { height: 5, overflow: "hidden", borderRadius: 4, backgroundColor: "#FFFFFF45" },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: "white" },
  laptopBase: { height: 12, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: "#CFD6E3", alignItems: "center" },
  laptopNotch: { width: "26%", height: 4, backgroundColor: "#9DA9BF", borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
  sidebar: { width: 35, paddingTop: 15, alignItems: "center", gap: 17 },
  island: { width: 70, height: 16, marginTop: 8, marginBottom: 6, alignSelf: "center", backgroundColor: "#171C2A", borderRadius: 10 },
  homeIndicator: { alignSelf: "center", width: 68, height: 4, marginVertical: 8, backgroundColor: "#171C2A", borderRadius: 4 },
  screen: { flex: 1, minWidth: 0, padding: 14, gap: 9 },
  customerScene: { flex: 1, overflow: "hidden" },
  customerPage: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, gap: 10 },
  customerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  customerIcons: { flexDirection: "row", gap: 4 },
  customerIcon: { width: 25, height: 25, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "white" },
  customerInline: { flexDirection: "row", alignItems: "center", gap: 6 },
  customerSearch: { backgroundColor: "white", marginTop: 4 },
  customerHeading: { fontSize: 13, lineHeight: 17, fontWeight: "700" },
  customerChip: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 15, backgroundColor: "white" },
  customerCard: { gap: 5, padding: 8, borderRadius: 12, backgroundColor: "white", borderWidth: 1, borderColor: "#E4E9F2" },
  customerCover: { height: 125, borderRadius: 9, overflow: "hidden", backgroundColor: "#E6EFFC" },
  customerImage: { width: "100%", height: "100%" },
  customerFavorite: { position: "absolute", top: 5, right: 5, padding: 6, borderRadius: 14, backgroundColor: "white" },
  customerMap: { width: "100%", height: 55, borderRadius: 9 },
  customerOrder: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  label: { fontWeight: "700", fontSize: 18, lineHeight: 23, color: "#202033", marginBottom: 3 },
  search: { minHeight: 32, flexDirection: "row", gap: 6, alignItems: "center", backgroundColor: "#EFF3F8", paddingHorizontal: 8, borderRadius: 8 },
  row: { minHeight: 46, flexDirection: "row", gap: 7, alignItems: "center", backgroundColor: "white", borderWidth: 1, borderColor: "#E4E9F2", borderRadius: 9, padding: 7 },
  rowTitle: { fontSize: 11, lineHeight: 15, fontWeight: "700" },
  detail: { fontSize: 10, lineHeight: 13, color: "#626B7D" },
  meta: { fontSize: 10, lineHeight: 13, fontWeight: "700" },
  result: { minHeight: 34, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: "#EAF6EF", flexDirection: "row", gap: 5, alignItems: "center" },
  timeline: { borderRadius: 10, padding: 10, gap: 12, backgroundColor: "white", borderColor: "#E4E9F2", borderWidth: 1 },
  timelineRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  dot: { width: 18, height: 18, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  lane: { flex: 1, minWidth: 0, minHeight: 100, padding: 5, borderRadius: 8, gap: 6 },
  laneCard: { backgroundColor: "white", borderRadius: 6, padding: 5, gap: 2 },
  map: { borderRadius: 10, overflow: "hidden" },
  photo: { minHeight: 105, borderRadius: 10, alignItems: "center", justifyContent: "center", gap: 4 },
  photoBadge: { flexDirection: "row", gap: 5, alignItems: "center", borderRadius: 7, backgroundColor: "white", padding: 4 },
});
