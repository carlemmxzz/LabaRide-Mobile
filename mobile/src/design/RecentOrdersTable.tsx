import type { ReactNode } from "react";
import type { Order } from "./data";

export type RecentOrdersTableProps = {
  orders: Order[];
  onOrder: (id: number) => void;
  onViewAll: () => void;
  nativeFallback: ReactNode;
};

export function RecentOrdersTable({ nativeFallback }: RecentOrdersTableProps) {
  return <>{nativeFallback}</>;
}
