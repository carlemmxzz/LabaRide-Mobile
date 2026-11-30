import { create } from "zustand";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// Expo SecureStore is native only. Web sessions stay in this browser tab.
const storage = {
  async get(key: string) {
    return Platform.OS === "web"
      ? typeof window === "undefined"
        ? null
        : window.sessionStorage.getItem(key)
      : SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string) {
    if (Platform.OS === "web") window.sessionStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
  async delete(key: string) {
    if (Platform.OS === "web") window.sessionStorage.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  },
};

interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  birthdate?: string | null;
  gender?: string | null;
  isShopOwner: boolean;
  isAdmin?: boolean;
  isRider?: boolean;
  riderApplicationStatus?: string;
  riderReviewReason?: string | null;
  photoUrl?: string | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  authError: string | null;
  setAuth: (user: User, token: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  authError: null,

  setAuth: async (user, token) => {
    await storage.set("auth_token", token);
    await storage.set("auth_user", JSON.stringify(user));
    set({ user, token, authError: null });
  },


  logout: async () => {
    const previous = get();
    try {
      await storage.delete("auth_token");
      await storage.delete("auth_user");
    } catch (error) {
      // Keep a failed secure-storage logout from leaving half a saved session.
      await Promise.allSettled([
        previous.token ? storage.set("auth_token", previous.token) : Promise.resolve(),
        previous.user ? storage.set("auth_user", JSON.stringify(previous.user)) : Promise.resolve(),
      ]);
      throw error;
    }
    set({ user: null, token: null, authError: null });
  },

  checkAuth: async () => {
    set({ isLoading: true, authError: null });
    let restoringToken: string | null = null;
    try {
      const token = await storage.get("auth_token");
      const userStr = await storage.get("auth_user");

      if (token && userStr) {
        restoringToken = token;
        // Refresh saved sessions from the server before granting page access.
        // Older cached sessions may not include the onboarding fields at all.
        set({ token, user: null });
        const { default: client } = await import("../api/client");
        const response = await client.post<unknown, { data: { user: User; token: string } }>("/auth/verify-token", {});
        if (get().token !== token) return;
        await get().setAuth(response.data.user, response.data.token);
      } else {
        set({ user: null, token: null });
      }
    } catch {
      if (restoringToken && get().token !== restoringToken) return;
      set({ user: null, authError: "We couldn't check your account. Please try again." });
    } finally {
      set({ isLoading: false });
    }
  },
}));
