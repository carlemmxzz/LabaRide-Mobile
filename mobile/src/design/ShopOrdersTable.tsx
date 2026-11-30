import type { ReactNode } from "react";
import type { Order } from "./data";
import type { ShopOrderSort, ShopOrderSortColumn } from "./shop-orders";

export type ShopOrdersTableProps = {
  orders: Order[];
  onOrder: (order: Order) => void;
  formatTime: (value: string) => string;
  renderProgress: (order: Order) => ReactNode;
  sort?: ShopOrderSort;
  onSort: (column: ShopOrderSortColumn) => void;
  footer: ReactNode;
  nativeFallback: ReactNode;
};

export function ShopOrdersTable({ nativeFallback, footer }: ShopOrdersTableProps) {
  return <>{nativeFallback}{footer}</>;
}
