import { useLayoutEffect, useRef } from "react";
import { useIsFocused } from "expo-router";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { usePalette } from "./ui";
import "./welcome-actions.css";

gsap.registerPlugin(SplitText);

export function WelcomeHeadline({ size }: { size: number }) {
  const palette = usePalette();
  const focused = useIsFocused();
  const headline = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const element = headline.current;
    if (!focused || !element) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const split = SplitText.create(element, { type: "words,chars", charsClass: "welcome-headline-char", aria: "auto" });
      const rise = gsap.from(split.chars, {
        yPercent: 45,
        rotationX: -90,
        transformOrigin: "50% 100%",
        transformPerspective: 600,
        opacity: 0,
        duration: 1.1,
        stagger: 0.035,
        ease: "expo.out",
        clearProps: "transform,opacity",
      });
      return () => {
        rise.kill();
        split.revert();
      };
    });
    return () => media.revert();
  }, [focused]);

  return <h1 ref={headline} data-testid="welcome-headline" style={{
    margin: 0, fontFamily: '"Inter-Bold", Inter, system-ui, sans-serif', fontWeight: "normal",
    fontSize: size, lineHeight: 1.1, letterSpacing: -1.4, color: palette.ink,
  }}>
    Laundry, picked up and <span style={{ color: palette.primary }}>delivered.</span>
  </h1>;
}
