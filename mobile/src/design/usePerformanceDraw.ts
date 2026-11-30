import type { RefObject } from "react";
import type { View } from "react-native";

export type PerformanceDrawOptions = {
  ref: RefObject<View | null>;
  enabled: boolean;
  path: string;
  animationKey: string;
  left: number;
  right: number;
  count: number;
  onIndex: (index: number) => void;
};

export function usePerformanceDraw(_options: PerformanceDrawOptions) {}
