import type { Href } from "expo-router";

type WalkthroughRole = {
  id: string;
  tab: string;
  title: string;
  background: string;
  accent: string;
  soft: string;
  action: { label: string; href: Href };
  steps: readonly [string, string, string];
};

export const walkthroughRoles = [
  {
    id: "book-a-service", tab: "Customer", title: "Customer", background: "#2457AD", accent: "#2457AD", soft: "#EDF4FF",
    action: { label: "Browse shops", href: "/(user)/shops" },
    steps: [
      "Choose a shop and service",
      "Book your laundry",
      "Track and receive",
    ],
  },
  {
    id: "laundry-care", tab: "Laundry shop", title: "Laundry shop", background: "#6842D9", accent: "#5632B7", soft: "#F3EEFF",
    action: { label: "Register a laundry shop", href: { pathname: "/(auth)/login", params: { intent: "shop" } } },
    steps: [
      "Set up services",
      "Accept and process orders",
      "Mark laundry ready",
    ],
  },
  {
    id: "fresh-delivery", tab: "Rider", title: "Rider", background: "#166778", accent: "#176B7B", soft: "#EAF6F7",
    action: { label: "Apply as a rider", href: "/(auth)/rider-signup" },
    steps: [
      "Go online and claim a job",
      "Collect and transport laundry",
      "Complete the handover",
    ],
  },
] as const satisfies readonly WalkthroughRole[];

export type RolePreview = (typeof walkthroughRoles)[number];
