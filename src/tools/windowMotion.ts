import {
  useLayoutEffect,
  useRef,
  type RefObject,
  type PointerEvent as Pointer,
} from "react";

type Box = { left: number; top: number; width: number; height: number };
type Grip = {
  id: number;
  x: number;
  y: number;
  box: Box;
  side: string;
  touch: boolean;
};
const mobile = () => matchMedia("(max-width:760px)").matches;
const still = () =>
  matchMedia("(prefers-reduced-motion:reduce)").matches ||
  document.body.hasAttribute("data-still");
const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));
const positions = new Map<string, Box>();

// Only geometry is retained here. The editor owns files and undo history.
export function useWindowMotion(
  frame: RefObject<HTMLDivElement | null>,
  route: string,
  full: boolean,
  maximize: (v: boolean) => void,
  minimize: () => void,
  ready: boolean,
) {
  const grip = useRef<Grip | null>(null);
  const motion = useRef<Animation | null>(null);
  const leaving = useRef(false);
  function key(node: HTMLElement) {
    return (
      route +
      (node.querySelector(".mp-work[data-active=true]") ? ":edit" : ":start")
    );
  }
  function bounds(node: HTMLElement) {
    const editing = node.querySelector(".mp-work[data-active=true]");
    const dock = document
      .querySelector(".topbar .navigation")
      ?.getBoundingClientRect();
    return {
      width: innerWidth - 16,
      height: (!editing && dock?.height ? dock.top - 10 : innerHeight) - 16,
    };
  }
  function layout(node: HTMLElement, b: Box) {
    const limits = bounds(node);
    const width = clamp(
      b.width,
      node.querySelector(".mp-work[data-active=true]")
        ? Math.min(1060, limits.width)
        : Math.min(560, limits.width),
      limits.width,
    );
    const height = clamp(b.height, Math.min(320, limits.height), limits.height);
    const left = clamp(b.left, 8, limits.width + 8 - width);
    const top = clamp(b.top, 8, limits.height + 8 - height);
    node.dataset.placed = "";
    for (const [name, value] of Object.entries({ left, top, width, height }))
      node.style.setProperty("--win-" + name, value + "px");
  }
  function handles(node: HTMLElement) {
    const r = node.getBoundingClientRect();
    node.style.setProperty("--grip-x", r.right - 25 + "px");
    node.style.setProperty("--grip-y", r.bottom - 25 + "px");
  }
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    function fit() {
      if (!node) return;
      const box = positions.get(key(node));
      if (
        !box ||
        mobile() ||
        full ||
        node.querySelector(".mp-focus[aria-pressed=true]")
      )
        delete node.dataset.placed;
      else layout(node, box);
      handles(node);
    }
    fit();
    const resize = new ResizeObserver(() => handles(node));
    resize.observe(node);
    const observer = new MutationObserver(fit);
    observer.observe(node, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-active", "aria-pressed"],
    });
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("resize", fit);
      grip.current = null;
      delete node.dataset.moving;
      node.style.removeProperty("translate");
    };
  }, [route, full, ready]);
  function animate(out: boolean) {
    const node = frame.current;
    if (!node || still() || !node.animate) return;
    motion.current?.cancel();
    const r = node.getBoundingClientRect();
    const bag = document.querySelector(".tools-enter")?.getBoundingClientRect();
    const x = bag?.width ? bag.left + bag.width / 2 : innerWidth / 2;
    const y = bag?.height ? bag.top + bag.height / 2 : innerHeight - 30;
    const small = {
      opacity: 0,
      transform:
        "translate(" +
        (x - r.left - r.width / 2) +
        "px," +
        (y - r.top - r.height / 2) +
        "px) scale(.12)",
    };
    const large = { opacity: 1, transform: "none" };
    const a = node.animate(out ? [large, small] : [small, large], {
      duration: out ? 175 : 245,
      easing: out
        ? "cubic-bezier(.5,0,.85,.45)"
        : "cubic-bezier(.18,.76,.22,1)",
    });
    // A transformed window becomes the containing block of its fixed grip.
    // Measure again in viewport coordinates once the animation releases it.
    node.dataset.animating = "";
    const settle = () => {
      if (motion.current !== a) return;
      delete node.dataset.animating;
      handles(node);
      motion.current = null;
    };
    a.finished.then(settle, settle);
    motion.current = a;
    return a;
  }
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    leaving.current = false;
    animate(false);
    return () => {
      motion.current?.cancel();
      leaving.current = false;
    };
  }, [ready]);
  function fold() {
    if (leaving.current) return;
    leaving.current = true;
    const a = animate(true);
    if (!a) {
      minimize();
      return;
    }
    a.onfinish = () => {
      leaving.current = false;
      if (location.hash === route) minimize();
    };
    a.oncancel = () => {
      leaving.current = false;
    };
  }
  function start(e: Pointer<HTMLElement>, side = "") {
    const node = frame.current;
    if (
      !node ||
      leaving.current ||
      grip.current ||
      !e.isPrimary ||
      e.button !== 0
    )
      return;
    if (
      !side &&
      (e.target as HTMLElement).closest("a,button,input,label,select,dialog")
    )
      return;
    const touch = mobile();
    if (!touch && (full || node.querySelector(".mp-focus[aria-pressed=true]")))
      return;
    motion.current?.cancel();
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      box: node.getBoundingClientRect(),
      side,
      touch,
    };
    node.dataset.moving = "";
  }
  function move(e: Pointer<HTMLElement>) {
    const g = grip.current,
      node = frame.current;
    if (!g || !node || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (g.touch) {
      if (!still())
        node.style.translate = "0 " + clamp(dy * 0.65, -80, 145) + "px";
      return;
    }
    const { left, top, width, height } = g.box;
    layout(
      node,
      g.side
        ? {
            left,
            top,
            width: clamp(width + dx, 0, innerWidth - left - 8),
            height: clamp(height + dy, 0, bounds(node).height + 8 - top),
          }
        : { left: left + dx, top: top + dy, width, height },
    );
    handles(node);
  }
  function finish(e: Pointer<HTMLElement>) {
    const g = grip.current,
      node = frame.current;
    if (!g || !node || g.id !== e.pointerId) return;
    grip.current = null;
    delete node.dataset.moving;
    node.style.removeProperty("translate");
    if (!g.touch) {
      if (e.type !== "pointerup") layout(node, g.box);
      if (node.hasAttribute("data-placed"))
        positions.set(key(node), node.getBoundingClientRect());
      handles(node);
      return;
    }
    const dy = e.clientY - g.y;
    if (
      e.type !== "pointerup" ||
      Math.abs(dy) < 56 ||
      Math.abs(dy) < Math.abs(e.clientX - g.x)
    )
      return;
    if (dy > 0) fold();
    else maximize(true);
  }
  const events = {
    onPointerMove: move,
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
  };
  return {
    fold,
    bar: {
      ...events,
      onPointerDown: (e: Pointer<HTMLElement>) => start(e),
      onDoubleClick: (e: React.MouseEvent) => {
        if (!(e.target as HTMLElement).closest("button,a,label,select,dialog"))
          maximize(!full);
      },
    },
    resize: {
      ...events,
      onPointerDown: (e: Pointer<HTMLElement>) => start(e, "se"),
    },
    center: () => {
      const node = frame.current;
      if (node) {
        positions.delete(key(node));
        delete node.dataset.placed;
        handles(node);
      }
    },
  };
}
