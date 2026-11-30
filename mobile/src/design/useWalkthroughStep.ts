import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

export function useWalkthroughStep(roleId: string, count: number) {
  const [selection, setSelection] = useState({ roleId, step: 0 });
  const [reduced, setReduced] = useState(true);
  const step = selection.roleId === roleId ? selection.step : 0;

  useEffect(() => {
    if (Platform.OS === "web") {
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
      const sync = () => setReduced(preference.matches);
      sync();
      preference.addEventListener("change", sync);
      return () => preference.removeEventListener("change", sync);
    }
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (live) setReduced(value);
    }, () => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  const finishStep = useCallback(() => {
    setSelection(current => {
      const index = current.roleId === roleId ? current.step : 0;
      return index === step ? { roleId, step: (step + 1) % count } : current;
    });
  }, [count, roleId, step]);

  const move = (direction: number) => {
    setSelection(current => {
      const index = current.roleId === roleId ? current.step : 0;
      return { roleId, step: (index + direction + count) % count };
    });
  };

  const selectStep = (index: number) => setSelection({ roleId, step: index });

  return { step, move, reduced, finishStep, selectStep };
}
