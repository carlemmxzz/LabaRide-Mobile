import { useLayoutEffect } from "react";
import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import type { PerformanceDrawOptions } from "./usePerformanceDraw";

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);

export function usePerformanceDraw({ ref, enabled, path, animationKey, left, right, count, onIndex }: PerformanceDrawOptions) {
  useLayoutEffect(() => {
    const chart = ref.current as unknown as HTMLElement | null;
    if (!enabled || !chart || right <= left) return;
    const line = chart.querySelector<SVGPathElement>('[id$="-draw-line"]');
    const area = chart.querySelector<SVGRectElement>('[id$="-draw-area"]');
    const dot = chart.querySelector<SVGGElement>('[id$="-draw-dot"]');
    const end = chart.querySelector<SVGCircleElement>('[id$="-end-dot"]');
    if (!line || !area || !dot || !end) return;

    let lastIndex = -1;
    const context = gsap.context(() => {
      gsap.set(end, { opacity: 0 });
      const track = () => {
        const x = Number(gsap.getProperty(dot, "x"));
        const fraction = Math.max(0, Math.min(1, (x - left) / (right - left)));
        area.setAttribute("width", String((right - left) * fraction));
        const index = Math.round(fraction * (count - 1));
        if (index !== lastIndex) {
          lastIndex = index;
          onIndex(index);
        }
      };
      const timing = { duration: 2.8, ease: "power1.inOut" };
      area.setAttribute("width", "0");
      gsap.timeline({ onComplete: () => {
        area.setAttribute("width", String(right - left));
        onIndex(count - 1);
      } })
        .set(dot, { opacity: 1 }, 0)
        .fromTo(line, { drawSVG: "0% 0%" }, { ...timing, drawSVG: "0% 100%" }, 0)
        .to(dot, { ...timing, motionPath: { path: line }, onUpdate: track }, 0)
        .set(dot, { opacity: 0 }, 2.8)
        .set(end, { opacity: 1 }, 2.8);
    }, chart);
    return () => {
      context.revert();
      area.setAttribute("width", String(right - left));
    };
  }, [animationKey, count, enabled, left, onIndex, path, ref, right]);
}
