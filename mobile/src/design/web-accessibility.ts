import { useEffect } from "react";
import { Platform } from "react-native";

export function useWebAccessibility(primary: string) {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const style = document.createElement("style");
    style.textContent = `
      :root { color-scheme: light; accent-color: ${primary}; }
      :focus-visible { outline: 3px solid ${primary} !important; outline-offset: 3px; }
<<<<<<< HEAD
      :is([data-testid="profile-settings-form"], [data-testid="address-settings-form"]) :is(input, textarea):focus-visible { outline: none !important; }
      :is([data-testid="profile-settings-form"], [data-testid="address-settings-form"]) div:has(> :is(input, textarea):focus:not([type="date"])),
      [data-testid="profile-settings-form"] input[type="date"]:focus {
        background-color: white !important;
        border-color: ${primary} !important;
        box-shadow: 0 0 0 3px color-mix(in srgb, ${primary} 18%, transparent) !important;
      }
=======
      [data-testid="search-field"]:focus-within { outline: 2px solid ${primary}; outline-offset: -1px; }
      [data-testid="search-field"] input:focus { outline: none !important; }
>>>>>>> d8c0f022df0ece90680b3b9b06968c9c0fc5b9ea
      input, textarea, select { font: inherit; }
      a { color: inherit; text-decoration: none; }
      [role="button"], [role="tab"], a { touch-action: manipulation; }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
      }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, [primary]);
}
