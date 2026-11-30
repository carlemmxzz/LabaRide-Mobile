import { useLayoutEffect, useRef } from "react";

const spring = "linear(0, .094 5.6%, .274 11.1%, .455 16.7%, .608 22.2%, .726 27.8%, .812 33.3%, .873 38.9%, .916 44.4%, .944 50%, .977 61.1%, .990 72.2%, .996 83.3%, 1)";

export function useOrderRowMotion(changeKey: string) {
  const body = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, number> | null>(null);

  function captureRows() {
    previous.current = new Map(Array.from(body.current?.querySelectorAll<HTMLElement>("[data-order-row]") ?? [], row => [row.dataset.orderRow!, row.offsetTop]));
  }

  useLayoutEffect(() => {
    const first = previous.current;
    previous.current = null;
    if (!first || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nodes = body.current?.querySelectorAll<HTMLElement>("[data-order-row]") ?? [];
    const easing = CSS.supports("animation-timing-function", spring) ? spring : "cubic-bezier(.18,.72,.28,1)";
    const animations: Animation[] = [];
    let entering = 0;
    for (const row of nodes) {
      const before = first.get(row.dataset.orderRow!);
      if (before === undefined) {
        animations.push(row.animate([{ transform: "translateY(8px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }],
          { duration: 360, delay: entering++ * 30, easing: "ease-out", fill: "backwards" }));
      } else if (before !== row.offsetTop) {
        animations.push(row.animate([{ transform: `translateY(${before - row.offsetTop}px)` }, { transform: "translateY(0)" }], { duration: 587, easing }));
      }
    }
    return () => animations.forEach(animation => animation.cancel());
  }, [changeKey]);

  return { body, captureRows };
}
