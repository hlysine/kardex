const running = new WeakMap<HTMLElement, () => void>();

function scrollParent(el: HTMLElement): HTMLElement | null {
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

function animateScrollTop(container: HTMLElement, target: number) {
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

  const duration = Math.min(260, 120 + Math.abs(distance) / 25);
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
    const t = Math.min(1, (now - start) / duration);
    container.scrollTop = from + distance * (1 - (1 - t) ** 3);
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  container.addEventListener('pointerdown', stop, { passive: true });
  container.addEventListener('wheel', stop, { passive: true });
  container.addEventListener('touchstart', stop, { passive: true });
  running.set(container, stop);
  frame = requestAnimationFrame(step);
}

/**
 * Quickly scrolls `el` to the middle of its scroll container, below the sticky
 * bed row if present. Tall elements are aligned to the top instead. Touching
 * the container cancels the animation.
 */
export function scrollToCenter(el: HTMLElement) {
  const container = scrollParent(el);
  if (!container) return;
  const inset =
    container.querySelector<HTMLElement>('[data-bedmap]')?.offsetHeight ?? 0;
  const c = container.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const offset = r.top - c.top - inset;
  const visible = c.height - inset;
  const delta =
    r.height >= visible ? offset - 8 : offset - (visible - r.height) / 2;
  animateScrollTop(container, container.scrollTop + delta);
}
