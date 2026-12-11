export const shopTabs = ["home", "transactions", "operations", "services", "customers", "profile"] as const;
export type ShopTab = (typeof shopTabs)[number];

const shopFlowPaths = {
  home: "/shop/home/[flow]",
  transactions: "/shop/transactions/[flow]",
  operations: "/shop/operations/[flow]",
  services: "/shop/services/[flow]",
  customers: "/shop/customers/[flow]",
  profile: "/shop/profile/[flow]",
} as const;

export const legacyShopFlows: Record<string, ShopTab> = {
  "shop-notifications": "home",
  "shop-location": "home",
  "shop-customers": "transactions",
  "shop-transaction": "transactions",
  "shop-live-operations": "transactions",
  "shop-details": "profile",
  "account-information": "profile",
  security: "profile",
  "decline-order": "transactions",
  "decline-closed": "transactions",
  "decline-busy": "transactions",
  "decline-services": "transactions",
  "order-declined": "transactions",
};

export function flowTarget(
  screen: string,
  params: Record<string, string> = {},
  segments: readonly string[] = [],
): { pathname: "/(user)/profile"; params: Record<string, string> } | {
  pathname: (typeof shopFlowPaths)[ShopTab] | "/(flows)/[flow]";
  params: Record<string, string> & { flow: string };
} {
  if (segments[0] === "(user)" && screen === "edit-profile") {
    return { pathname: "/(user)/profile", params: { ...params, edit: "true" } };
  }
  const tab = shopTabs.find((tab) => tab === segments[1]);
  // Account deletion ends the signed-in session and returns to the public flow.
  const pathname = segments[0] === "shop" && tab && screen !== "account-deleted"
    ? shopFlowPaths[tab]
    : "/(flows)/[flow]";
  return { pathname, params: { ...params, flow: screen } };
}
