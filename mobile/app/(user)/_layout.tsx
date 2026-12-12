import { InterfaceTheme } from "../../src/design/theme";
import { Pressable, View, useWindowDimensions } from "react-native";
import { router, Tabs, useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Asset, Brand, Button, Txt, usePalette } from "../../src/design/ui";
import { workspaceSidebar } from '../../src/navigation/WorkspaceSidebar';
import { ClipboardList, House, LogIn, UserRound } from 'lucide-react-native';
import { CustomerLiveUpdates } from '../../src/design/CustomerLiveUpdates';
import { useAuthStore } from "../../src/store/authStore";
import { useWalkthroughTransition } from "../../src/design/useWalkthroughTransition";

export default function UserTabs() {
  useWalkthroughTransition("home");
  const palette = usePalette();
  const guest = useAuthStore(state => !state.user);
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const insets = useSafeAreaInsets();
  const tabBarHeight = 68 + insets.bottom;
  const segments = useSegments() as string[];
  const hideTabs = segments.some((s) =>
    ["order", "orders", "shops"].includes(s),
  );
  return (
    <InterfaceTheme role="customer"><View style={{ flex: 1 }}><Tabs
      screenOptions={{
        headerShown: false,
        tabBarBackground: desktop ? () => <View pointerEvents="none" style={{ position: "absolute", top: 24, left: 20 }}><Brand /><Txt style={{ color: palette.muted, marginTop: 8 }}>Your laundry, simplified</Txt></View> : undefined,
        tabBarPosition: desktop ? "left" : "bottom",
        tabBarLabelPosition: desktop ? "beside-icon" : "below-icon",
        tabBarActiveBackgroundColor: palette.soft,
        tabBarItemStyle: { borderRadius: 12, marginHorizontal: desktop ? 8 : 2, marginVertical: desktop ? 4 : 0 },
        tabBarActiveTintColor: palette.blue,
        tabBarInactiveTintColor: palette.muted,
        tabBarLabelStyle: { fontFamily: "Inter-Medium", fontSize: 12 },
        tabBarStyle: {
          display: hideTabs ? "none" : "flex",
          backgroundColor: "white", borderTopWidth: 1, borderTopColor: palette.line,
          borderRightColor: palette.line, width: desktop ? 224 : undefined, maxWidth: desktop ? 224 : undefined, minWidth: desktop ? 224 : undefined,
          height: desktop ? undefined : tabBarHeight,
          paddingTop: desktop ? 116 : 8, paddingBottom: desktop ? 16 : Math.max(insets.bottom, 8),
        },
        ...(desktop ? { ...workspaceSidebar(palette, insets.bottom, 'Your laundry, simplified'), ...(hideTabs ? { tabBarStyle: { display: 'none' as const } } : {}) } : {}),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => (
            desktop ? <House size={24} color={color} /> : <Asset name="home.png" tint={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{
          title: "Orders",
          tabBarIcon: ({ color }) => (
            desktop ? <ClipboardList size={24} color={color} /> : <Asset name="activities.png" tint={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile/index"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            desktop ? <UserRound size={24} color={color} /> : <Asset name="profile.png" tint={color} size={26} />
          ),
        }}
      />
      <Tabs.Screen name="shops/index" options={{ href: null }} />
      <Tabs.Screen name="shops/[id]" options={{ href: null }} />
      <Tabs.Screen name="order/[shopId]" options={{ href: null }} />
      <Tabs.Screen name="order/confirm" options={{ href: null }} />
      <Tabs.Screen name="order/tracking/[id]" options={{ href: null }} />
    </Tabs>
      {!guest && !desktop && !hideTabs && <CustomerLiveUpdates bottom={tabBarHeight + 12} />}
      {guest && !hideTabs && (
        <View pointerEvents="box-none" style={{ position: "absolute", left: desktop ? 236 : 12, right: 12, bottom: desktop ? insets.bottom + 20 : tabBarHeight + 12, alignItems: "center", zIndex: 10 }}>
          <View testID="guest-mode-snackbar" style={{ width: "100%", maxWidth: 440, flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 18, backgroundColor: palette.primary, shadowColor: palette.ink, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.28, shadowRadius: 16, elevation: 8 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255, 255, 255, 0.16)" }}>
                <UserRound size={16} color="white" />
              </View>
              <Txt style={{ flexShrink: 1, fontSize: 15, fontWeight: "700", color: "white" }}>Guest mode</Txt>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Exit guest mode" onPress={() => router.replace("/(onboarding)/welcome")}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.6)", backgroundColor: pressed ? "rgba(255, 255, 255, 0.18)" : "transparent" })}>
              <Txt style={{ fontSize: 14, fontWeight: "600", color: "white" }}>Exit</Txt>
            </Pressable>
            <Button title="Sign in" compact color="white" textColor={palette.primary} icon={<LogIn size={16} color={palette.primary} />}
              onPress={() => router.push("/(auth)/login")} />
          </View>
        </View>
      )}
    </View></InterfaceTheme>
  );
}
