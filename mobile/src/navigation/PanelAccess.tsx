import { Stack } from "expo-router";
import { useAuthStore } from "../store/authStore";
import { ProfileOnboardingGuard } from "./ProfileOnboardingGuard";

// Admin sessions have their own panel, including direct links and browser Back.
export function PanelAccess() {
  const isAdmin = useAuthStore(state => state.user?.isAdmin);
  const isRider = useAuthStore(state => state.user?.isRider);
  const application = useAuthStore(state => state.user?.riderApplicationStatus);
  return <Stack screenOptions={{ headerShown: false }} screenLayout={({ children }) => <ProfileOnboardingGuard>{children}</ProfileOnboardingGuard>}>
    <Stack.Screen name="(auth)/login" />
    {/* Guest customers can browse shops; authenticated-only screens handle their own redirects. */}
    <Stack.Protected guard={!isAdmin && !isRider && !application}>
      <Stack.Screen name="(user)" />
      <Stack.Screen name="shop" />
    </Stack.Protected>
    <Stack.Screen name="(flows)/[flow]" />
    <Stack.Screen name="(onboarding)/welcome" />
    <Stack.Screen name="admin" />
    <Stack.Screen name="rider" />
    <Stack.Screen name="(auth)/signup" />
    <Stack.Screen name="(auth)/rider-signup" />
    <Stack.Screen name="rider-application" />
    <Stack.Screen name="index" />
  </Stack>;
}
