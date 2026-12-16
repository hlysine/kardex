/** Fast, interruptible scroll animations (native smooth scroll is slow) */

const running = new WeakMap<HTMLElement, () => void>();

function duration(distance: number) {
  // 120ms for short hops up to 260ms for long jumps
  return Math.min(260, 120 + Math.abs(distance) / 25);
}

/** Nearest ancestor that actually scrolls vertically */
export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      p.scrollHeight > p.clientHeight
    ) {
      return p;
    }
  }
  return null;
}

export function animateScrollTop(container: HTMLElement, target: number) {
  running.get(container)?.();
  const max = container.scrollHeight - container.clientHeight;
  const to = Math.max(0, Math.min(max, target));
  const from = container.scrollTop;
  const distance = to - from;
  if (Math.abs(distance) < 1) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    container.scrollTop = to;
    return;
  }

  const ms = duration(distance);
  let start: number | null = null;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    running.delete(container);
    container.removeEventListener('pointerdown', stop);
    container.removeEventListener('wheel', stop);
    container.removeEventListener('touchstart', stop);
  };
  const step = (now: number) => {
    start ??= now;
    const p = Math.min(1, (now - start) / ms);
    container.scrollTop = from + distance * (1 - (1 - p) ** 3); // ease-out
    if (p < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  // The user grabbing the list takes over immediately
  container.addEventListener('pointerdown', stop, { passive: true });
  container.addEventListener('wheel', stop, { passive: true });
  container.addEventListener('touchstart', stop, { passive: true });
  running.set(container, stop);
  frame = requestAnimationFrame(step);
}

/**
 * Scrolls an element to the middle of its scroll container (or to the top
 * edge if it is too tall to fit), keeping clear of the sticky bed row.
 */
export function scrollToCenter(el: HTMLElement) {
  const container = scrollParent(el);
  if (!container) return;
  const topInset =
    container.querySelector<HTMLElement>('[data-bedmap]')?.offsetHeight ?? 0;
  const c = container.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const offset = r.top - c.top;
  const visible = c.height - topInset;
  const delta =
    r.height >= visible
      ? offset - topInset - 8
      : offset - topInset - (visible - r.height) / 2;
  animateScrollTop(container, container.scrollTop + delta);
}
