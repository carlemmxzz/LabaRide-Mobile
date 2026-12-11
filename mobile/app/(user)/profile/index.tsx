import { useLocalSearchParams } from "expo-router";
import { EditProfileDesign, UserProfileDesign } from "../../../src/design/ProfileScreens";
import { useAuthStore } from "../../../src/store/authStore";

export default function ProfileScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const signedIn = useAuthStore(state => !!state.user);
  return edit === "true" && signedIn ? <EditProfileDesign /> : <UserProfileDesign />;
}
