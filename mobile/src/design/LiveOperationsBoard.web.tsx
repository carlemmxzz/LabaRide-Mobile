import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Order } from "./data";
import { operationMove, operationStage, operationStages, type OperationStage } from "./live-operations";
import { usePalette } from "./ui";
import type { LiveOperationsBoardProps } from "./LiveOperationsBoard";
import "./live-operations-board.css";

export function LiveOperationsBoard({ active, visible, compact, busy, limit, onLimit, onMove, renderCard }: LiveOperationsBoardProps) {
  const palette = usePalette();
  const [view, setView] = useState<"Board" | "List">("Board");
  const [dragged, setDragged] = useState<number>();
  const [dragHeight, setDragHeight] = useState(0);
  const [hovered, setHovered] = useState<OperationStage>();
  const board = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, DOMRect>());
  const refreshDragBounds = useRef<(() => void) | undefined>(undefined);
  const cleanupDrag = useRef<(() => void) | undefined>(undefined);
  const suppressClickUntil = useRef(0);
  const moveOrder = useRef(onMove);
  useLayoutEffect(() => { moveOrder.current = onMove; }, [onMove]);
  const source = visible.find(order => order.id === dragged);
  const destination = source && operationMove(source)?.target;
  const counts = useMemo(() => operationStages.map(stage => active.filter(order => operationStage(order) === stage.id).length), [active]);
  const columns = useMemo(() => operationStages.map(stage => visible.filter(order => operationStage(order) === stage.id)), [visible]);
  const preview = source && destination === hovered && !busy &&
    (destination !== "processing" || !limit || counts[operationStages.findIndex(stage => stage.id === "processing")] < limit) ? destination : undefined;
  const signature = JSON.stringify([view, compact, preview, preview && dragged, columns.map(orders => orders.map(order => order.id))]);
  useEffect(() => () => cleanupDrag.current?.(), []);
  useLayoutEffect(() => {
    const origin = board.current?.getBoundingClientRect();
    if (!origin) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, DOMRect>();
    const animations: Animation[] = [];
    for (const card of board.current?.querySelectorAll<HTMLElement>("[data-live-card]") ?? []) {
      if (card.hasAttribute("data-preview-away")) continue;
      const bounds = card.getBoundingClientRect();
      const key = card.dataset.liveCard!;
      const rect = new DOMRect(bounds.left - origin.left, bounds.top - origin.top, bounds.width, bounds.height);
      next.set(key, rect);
      const previous = positions.current.get(key);
      if (!previous || reduced) continue;
      const x = previous.x - rect.x, y = previous.y - rect.y;
      if (x || y) animations.push(card.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }],
        { duration: 360, easing: "cubic-bezier(.2,.7,.25,1)" }));
    }
    positions.current = next;
    refreshDragBounds.current?.();
    return () => animations.forEach(animation => animation.cancel());
  }, [signature]);

  function createGhost(card: HTMLDivElement, width: number) {
    const content = card.querySelector('[data-testid^="live-order-"]') || card;
    const ghost = content.cloneNode(true) as HTMLElement;
    for (const node of [ghost, ...ghost.querySelectorAll("[id], [data-testid]")]) {
      node.removeAttribute("id");
      node.removeAttribute("data-testid");
    }
    ghost.classList.add("live-kanban-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    ghost.style.position = "fixed";
    ghost.style.boxShadow = "0 6px 14px rgba(27, 20, 44, .20)";
    ghost.style.width = `${width}px`;
    document.body.append(ghost);
    return ghost;
  }

  function startPointerDrag(event: ReactPointerEvent<HTMLDivElement>, order: Order) {
    if (event.pointerType === "touch" || event.button !== 0 || cleanupDrag.current) return;
    if (!(event.target instanceof Element) || !event.target.closest('[data-testid^="live-order-"]')) return;
    const move = operationMove(order);
    if (!move || busy || view !== "Board") return;
    const card = event.currentTarget;
    const { pointerId, clientX: startX, clientY: startY } = event;
    let ghost: HTMLElement | undefined;
    let offsetX = 0, offsetY = 0, x = startX, y = startY;
    let frame: number | undefined;
    let lastStage: OperationStage | undefined;
    let lanes: { stage: OperationStage; left: number; right: number; top: number; bottom: number }[] = [];
    let boundsChanged = false;
    function measureLanes() {
      const viewport = board.current?.getBoundingClientRect();
      if (!viewport) { lanes = []; return; }
      lanes = Array.from(board.current?.querySelectorAll<HTMLElement>("[data-live-stage]") ?? [], column => {
        const rect = column.getBoundingClientRect();
        return { stage: column.dataset.liveStage as OperationStage, left: Math.max(rect.left, viewport.left),
          right: Math.min(rect.right, viewport.right), top: Math.max(rect.top, viewport.top), bottom: Math.min(rect.bottom, viewport.bottom) };
      });
      boundsChanged = false;
    }
    function dropStageAt(x: number, y: number) {
      const column = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-live-stage]");
      return column && board.current?.contains(column) ? column.dataset.liveStage as OperationStage : undefined;
    }
    function draw() {
      frame = undefined;
      if (!ghost) return;
      ghost.style.transform = `translate3d(${x - offsetX}px,${y - offsetY}px,0) rotate(1.5deg)`;
      if (boundsChanged) measureLanes();
      const stage = lanes.find(lane => x >= lane.left && x < lane.right && y >= lane.top && y < lane.bottom)?.stage;
      if (stage !== lastStage) {
        lastStage = stage;
        setHovered(stage);
      }
    }
    function invalidateBounds() {
      boundsChanged = true;
      if (ghost && frame === undefined) frame = requestAnimationFrame(draw);
    }
    function onPointerMove(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      x = pointer.clientX;
      y = pointer.clientY;
      if (!ghost) {
        if (Math.hypot(x - startX, y - startY) < 5) return;
        const bounds = card.getBoundingClientRect();
        offsetX = startX - bounds.left;
        offsetY = startY - bounds.top;
        ghost = createGhost(card, bounds.width);
        refreshDragBounds.current = invalidateBounds;
        measureLanes();
        setDragHeight(bounds.height);
        setDragged(order.id);
      }
      pointer.preventDefault();
      if (frame === undefined) frame = requestAnimationFrame(draw);
    }
    function cleanup() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      ghost?.remove();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("scroll", invalidateBounds, true);
      window.removeEventListener("resize", invalidateBounds);
      refreshDragBounds.current = undefined;
      cleanupDrag.current = undefined;
    }
    function cancel() {
      if (ghost) suppressClickUntil.current = performance.now() + 250;
      cleanup();
      setDragged(undefined);
      setHovered(undefined);
    }
    function finish(pointer: PointerEvent) {
      if (pointer.pointerId !== pointerId) return;
      const target = ghost && pointer.type === "pointerup" ? dropStageAt(pointer.clientX, pointer.clientY) : undefined;
      if (ghost) pointer.preventDefault();
      cancel();
      if (target && target === move?.target) moveOrder.current(order, target);
    }
    function escape(key: KeyboardEvent) { if (key.key === "Escape") cancel(); }
    cleanupDrag.current = cleanup;
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    window.addEventListener("scroll", invalidateBounds, { capture: true, passive: true });
    window.addEventListener("resize", invalidateBounds);
  }
  const colors = {
    "--live-accent": palette.primary, "--live-soft": palette.soft, "--live-line": palette.line,
    "--live-ink": palette.ink, "--live-muted": palette.muted, "--live-warning": palette.warning,
  } as CSSProperties;
  return <section className="live-kanban" style={colors} data-testid="live-operations-board" onClickCapture={event => {
    if (performance.now() < suppressClickUntil.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClickUntil.current = 0;
    }
  }}>
    <div className="live-kanban-tools">
      <div className="live-kanban-switch" role="group" aria-label="Live operations view">
        {(["Board", "List"] as const).map(value => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>{value}</button>)}
      </div>
      <label className="live-kanban-limit">Processing limit
        <input type="number" min="1" max="999" step="1" placeholder="Off" value={limit || ""} onChange={event => {
          const value = Number(event.currentTarget.value);
          if (Number.isInteger(value) && value >= 0 && value <= 999) onLimit(value);
        }} />
      </label>
    </div>
    <div ref={board} className={`live-kanban-columns ${view === "List" ? "is-list" : ""}`}>
      {operationStages.map((stage, index) => {
        const orders = columns[index];
        const showingPreview = preview === stage.id;
        const before = showingPreview && source && orders.find(order => visible.indexOf(order) > visible.indexOf(source));
        const slot = showingPreview && <div key="drop-preview" className="live-kanban-placeholder" data-live-drop-preview
          style={{ minHeight: dragHeight }} aria-hidden="true">Drop here</div>;
        const capped = stage.id === "processing" && limit > 0;
        const full = capped && counts[index] >= limit;
        const dropState = hovered === stage.id ? (destination === stage.id && !full && !busy ? "allowed" : "blocked") : undefined;
        return <section key={stage.id} data-testid={`live-stage-${stage.id}`} data-live-stage={stage.id} className="live-kanban-column" data-drop={dropState}>
          <div className="live-kanban-heading" data-testid={`live-progress-${stage.id}`}>
            <div><h3>{stage.title}</h3><span className="live-kanban-count" data-full={full || undefined}>{capped ? `${counts[index]} / ${limit}` : counts[index]}</span>{full && <small>Limit reached</small>}</div>
            {!compact && <p>{stage.description}</p>}
          </div>
          <div className="live-kanban-cards">
            {orders.length ? orders.flatMap(order => {
              const move = operationMove(order);
              const isDragged = dragged === order.id;
              const card = <div key={order.id} data-live-card={order.id} data-dragging={isDragged || undefined}
                data-preview-away={isDragged && !!preview || undefined} className="live-kanban-card"
                data-movable={view === "Board" && !!move && !busy || undefined}
                onPointerDown={event => startPointerDrag(event, order)}>
                {renderCard(order)}
              </div>;
              return before && order.id === before.id ? [slot, card] : [card];
            }) : !showingPreview && <p className="live-kanban-empty">{stage.empty}</p>}
            {!before && slot}
          </div>
        </section>;
      })}
    </div>
  </section>;
}
