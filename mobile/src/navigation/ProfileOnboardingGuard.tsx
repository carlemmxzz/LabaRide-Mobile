import type { ReactNode } from "react";
import { Redirect, useGlobalSearchParams, useSegments } from "expo-router";
import { useAuthStore } from "../store/authStore";
import { needsProfileOnboarding } from "./profile-onboarding";

export function ProfileOnboardingGuard({ children }: { children: ReactNode }) {
  const user = useAuthStore(state => state.user);
  const segments = useSegments() as string[];
  // This guard wraps screens outside their local route context.
  const params = useGlobalSearchParams<{ flow?: string; intent?: string; returnShopId?: string; id?: string }>();
  if (!needsProfileOnboarding(user) || (segments[0] === "(flows)" && params.flow === "user-details")) {
    return <>{children}</>;
  }
  const intent = params.intent === "shop" || segments[0] === "shop" ? "shop" : undefined;
  const returnShopId = params.returnShopId || (segments[0] === "(user)" && segments[1] === "shops" ? params.id : undefined);
  return <Redirect href={{ pathname: "/(flows)/[flow]", params: {
    flow: "user-details",
    ...(intent ? { intent } : {}),
    ...(returnShopId && /^\d+$/.test(returnShopId) ? { returnShopId } : {}),
  } }} />;
}
