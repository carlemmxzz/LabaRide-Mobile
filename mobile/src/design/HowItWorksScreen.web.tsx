import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useIsFocused } from "expo-router";
import { Animated } from "react-native";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight } from "lucide-react-native";
import { BrandMark } from "./BrandMark";
import { HowItWorksPreview, WalkthroughProgress, usePreviewMotion } from "./HowItWorksPreview";
import { walkthroughRoles, type RolePreview } from "./how-it-works-content";
import { useWalkthroughStep } from "./useWalkthroughStep";
import { returnToWelcome, useWalkthroughTransition } from "./useWalkthroughTransition";
import "./how-it-works.css";

gsap.registerPlugin(ScrollTrigger);

const sectionColors = [
  { background: "#FFFFFF", ink: "#102347" },
  ...walkthroughRoles.map(({ background }) => ({ background, ink: "#FFFFFF" })),
];

function RoleSection({ role, active }: { role: RolePreview; active: boolean }) {
  const [previewVisible, setPreviewVisible] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const playing = active && previewVisible;
  const { step, move, finishStep, selectStep } = useWalkthroughStep(role.id, role.steps.length);
  const { progress, indicator } = usePreviewMotion(playing, finishStep, role.id === "book-a-service" && step === 0);

  useEffect(() => {
    if (!preview.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setPreviewVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setPreviewVisible(entry.intersectionRatio >= .3), { threshold: .3 });
    observer.observe(preview.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id={role.id} className="how-it-works-section" aria-labelledby={`how-${role.id}`} tabIndex={-1}>
      <div className="how-it-works-content how-it-works-role">
        <div className="how-it-works-copy">
          <h2 className="how-it-works-step-title" aria-live="polite">
            <span key={step}>{role.steps[step]}</span>
          </h2>
          <p id={`how-${role.id}`} className="how-it-works-role-label">{role.title}</p>
        </div>
        <div className="how-it-works-actions">
          <Link href={role.action.href} replace={role.id === "book-a-service"} className="how-it-works-button">
            {role.action.label} <ArrowRight size={18} color="currentColor" aria-hidden />
          </Link>
          <WalkthroughProgress role={role} step={step} indicator={indicator} onSelect={selectStep} />
        </div>
        <div className="how-it-works-preview" ref={preview} tabIndex={0} role="group"
          aria-label="Device preview. Use the left and right arrow keys to change steps."
          onKeyDown={event => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }}
          onPointerDown={event => {
            if (event.isPrimary && event.button === 0) dragStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={() => { dragStart.current = null; }}
          onPointerLeave={() => { dragStart.current = null; }}
          onPointerUp={event => {
            const start = dragStart.current;
            dragStart.current = null;
            if (!start || event.pointerId !== start.id) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
          }}>
          <HowItWorksPreview key={step} role={role} step={step} playing={playing} progress={progress} />
        </div>
      </div>
    </section>
  );
}

export function HowItWorksScreen() {
  const transition = useWalkthroughTransition("walkthrough");
  const page = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const focused = useIsFocused();

  const showSection = (id: string) => {
    const section = page.current?.querySelector<HTMLElement>(`#${id}`);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
    section?.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const scroller = page.current;
    if (!focused || !scroller) return;

    const stops = Array.from(scroller.querySelectorAll<HTMLElement>("section")).slice(1);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let boundaries: number[] = [];
    let current = -1;
    let transition: gsap.core.Tween | undefined;

    const paint = (trigger: ScrollTrigger, animate: boolean) => {
      const activationLine = trigger.scroll() + scroller.clientHeight * 0.55;
      let next = 0;
      while (next < boundaries.length && boundaries[next] <= activationLine) next++;
      if (next === current && animate) return;
      if (next !== current) setActiveIndex(next);
      current = next;

      const { background, ink } = sectionColors[next];
      const colors = { "--how-background": background, "--how-ink": ink };
      transition?.kill();
      if (animate && !reducedMotion.matches) {
        transition = gsap.to(scroller, { ...colors, duration: 0.45, ease: "power2.out" });
      } else {
        gsap.set(scroller, colors);
      }
    };

    const refreshColors = (trigger: ScrollTrigger) => {
      boundaries = stops.map(section => section.offsetTop);
      paint(trigger, false);
    };
    const trigger = ScrollTrigger.create({
      scroller,
      start: 0,
      end: "max",
      onRefresh: refreshColors,
      onUpdate: self => paint(self, true),
    });
    const resize = new ResizeObserver(() => trigger.refresh());
    stops.forEach(section => resize.observe(section));
    refreshColors(trigger);
    const syncMotion = () => paint(trigger, false);
    reducedMotion.addEventListener("change", syncMotion);

    return () => {
      resize.disconnect();
      reducedMotion.removeEventListener("change", syncMotion);
      trigger.kill();
      transition?.kill();
    };
  }, [focused]);

  return (
    <Animated.View testID={transition.focused ? "walkthrough-transition" : undefined} style={transition.style}>
    <div ref={page} className="how-it-works" data-testid="how-it-works" tabIndex={0} aria-label="How it works">
      <header className="how-it-works-header">
        <a href="/welcome" className="how-it-works-brand" onClick={event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          transition.navigate(returnToWelcome);
        }}>
          <span aria-hidden="true"><BrandMark size={42} white /></span>
          LabaRide
        </a>
        <nav className="how-it-works-role-nav" aria-label="Walkthrough roles">
          {walkthroughRoles.map(({ id, tab }, index) => (
            <button key={id} type="button" aria-current={activeIndex === index + 1 ? "location" : undefined} onClick={() => showSection(id)}>
              {tab}
            </button>
          ))}
        </nav>
        <Link className="how-it-works-sign-in" href="/(auth)/login">Sign in</Link>
      </header>

      <main>
        <section id="overview" className="how-it-works-section" aria-labelledby="how-overview">
          <div className="how-it-works-content">
            <h1 id="how-overview">How it works</h1>
            <p>See how customers, laundry shops, and riders work together from booking to clean laundry.</p>
            <button type="button" className="how-it-works-button" onClick={() => showSection(walkthroughRoles[0].id)}>
              See the steps <ArrowDown size={18} color="currentColor" aria-hidden />
            </button>
          </div>
        </section>
        {walkthroughRoles.map((role, index) => <RoleSection key={role.id} role={role} active={focused && activeIndex === index + 1} />)}
      </main>
    </div>
    </Animated.View>
  );
}
