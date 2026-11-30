import type { ReactNode } from "react";
import type { Order } from "./data";
import type { OperationStage } from "./live-operations";

export type LiveOperationsBoardProps = {
  active: Order[];
  visible: Order[];
  compact: boolean;
  busy: boolean;
  limit: number;
  onLimit: (limit: number) => void;
  onMove: (order: Order, target: OperationStage) => void;
  renderCard: (order: Order) => ReactNode;
};

export function LiveOperationsBoard(_props: LiveOperationsBoardProps) {
  return null;
}
