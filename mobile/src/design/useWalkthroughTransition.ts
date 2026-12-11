import { useLayoutEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, useWindowDimensions } from "react-native";
import { router, useIsFocused } from "expo-router";

type Screen = "welcome" | "walkthrough" | "login" | "home" | "shops";
let arriving: Screen | undefined;
let returnToHero = false;
let pendingView: { destination: Screen; ready: () => void } | undefined;

const usesStackPush = (screen: Screen) => screen === "login" || screen === "home";

function animateWebNavigation(screen: Screen, destination: Screen, open: () => void) {
  const root = document.documentElement;
  const returningFromLogin = screen === "login" && destination === "welcome";
  root.dataset.walkthroughSlide = returningFromLogin ? "stack-return" : usesStackPush(destination) ? "stack" : screen === "welcome" ? "down" : "up";
  const transition = document.startViewTransition(() => new Promise<void>(resolve => {
    const ready = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    const timeout = window.setTimeout(ready, 500);
    pendingView = { destination, ready };
    open();
  }));
  const cleanup = () => {
    delete root.dataset.walkthroughSlide;
    pendingView = undefined;
  };
  void transition.ready.then(() => {
    if (usesStackPush(destination) || returningFromLogin) {
      const timing = { duration: 640, easing: returningFromLogin ? "cubic-bezier(1,0,.68,.28)" : "cubic-bezier(.32,.72,0,1)", fill: "both" } as const;
      const landing = [{ transform: "translateX(0)" }, { transform: "translateX(-28%)" }];
      const panel = [{ transform: "translateX(100%)" }, { transform: "translateX(0)" }];
      root.animate(returningFromLogin ? panel.reverse() : landing,
        { ...timing, pseudoElement: "::view-transition-old(root)" });
      root.animate(returningFromLogin ? landing.reverse() : panel,
        { ...timing, pseudoElement: "::view-transition-new(root)" });
      return;
    }
    const travel = screen === "welcome" ? 100 : -100;
    const timing = { duration: 480, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "both" } as const;
    root.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-travel}%)` }],
      { ...timing, pseudoElement: "::view-transition-old(root)" });
    root.animate([{ transform: `translateY(${travel}%)` }, { transform: "translateY(0)" }],
      { ...timing, pseudoElement: "::view-transition-new(root)" });
  }, () => {});
  void transition.finished.then(cleanup, cleanup);
}

export function returnToWelcome() {
  if (returnToHero && router.canGoBack()) router.back();
  else router.replace("/(onboarding)/welcome");
}

function withMotion(run: (reduced: boolean) => void) {
  if (Platform.OS === "web") {
    run(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } else {
    void AccessibilityInfo.isReduceMotionEnabled().then(run, () => run(true));
  }
}

export function useWalkthroughTransition(screen: Screen) {
  const focused = useIsFocused();
  const offset = useRef(new Animated.Value(0)).current;
  const leaving = useRef(false);
  const mounted = useRef(false);
  const { height } = useWindowDimensions();

  const animate = (toValue: number, direction: "in" | "out") => Animated.timing(offset, {
    toValue, duration: direction === "out" ? 280 : 360,
    easing: direction === "out" ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
    useNativeDriver: Platform.OS !== "web", isInteraction: false,
  });

  useLayoutEffect(() => {
    mounted.current = focused;
    if (!focused) return;
    const shouldEnter = arriving === screen || (screen === "welcome" && returnToHero);
    if (arriving === screen || screen === "welcome") arriving = undefined;
    if (screen === "welcome") returnToHero = false;
    leaving.current = false;
    offset.setValue(0);
    const snapshot = pendingView?.destination === screen ? pendingView : undefined;
    snapshot?.ready();
    let active = true;
    if (shouldEnter && !snapshot) withMotion(reduced => {
      if (!active || reduced || leaving.current) return;
      offset.setValue(screen === "welcome" ? -1 : 1);
      animate(0, "in").start();
    });
    return () => {
      active = false;
      mounted.current = false;
      offset.stopAnimation();
    };
  }, [focused, offset, screen]);

  const navigate = (open: () => void, destination: Screen = screen === "welcome" ? "walkthrough" : "welcome") => {
    if (leaving.current) return;
    leaving.current = true;
    withMotion(reduced => {
      if (!mounted.current) return;
      const returningFromLogin = screen === "login" && destination === "welcome";
      const commit = () => {
        leaving.current = false;
        arriving = usesStackPush(destination) || returningFromLogin ? undefined : destination;
        if (screen === "welcome" && destination === "walkthrough") returnToHero = true;
        open();
      };
      if (reduced) commit();
      else if (Platform.OS === "web" && typeof document.startViewTransition === "function") {
        if (!document.documentElement.dataset.walkthroughSlide) animateWebNavigation(screen, destination, commit);
        else leaving.current = false;
      }
      else if (usesStackPush(destination) || returningFromLogin) commit();
      else animate(screen === "welcome" ? -1 : 1, "out").start(({ finished }) => {
        if (finished && mounted.current) commit();
      });
    });
  };

  const distance = Math.min(150, height * .19);
  return {
    navigate,
    focused,
    style: {
      flex: 1,
      minHeight: 0,
      opacity: offset.interpolate({ inputRange: [-1, 0, 1], outputRange: [.5, 1, .5] }),
      transform: [{ translateY: offset.interpolate({ inputRange: [-1, 0, 1], outputRange: [-distance, 0, distance] }) }],
    },
  };
}
