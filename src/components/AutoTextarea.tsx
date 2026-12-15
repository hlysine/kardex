import {
  useLayoutEffect,
  useRef,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../utils/uiUtils';

/** A textarea that grows to fit its content */
export default function AutoTextarea({
  className,
  value,
  ref: externalRef,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  value: string;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    // Re-fit when the width changes (text rewraps)
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      resize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <textarea
      ref={el => {
        ref.current = el;
        if (typeof externalRef === 'function') externalRef(el);
        else if (externalRef) externalRef.current = el;
      }}
      rows={1}
      className={cn('resize-none overflow-hidden', className)}
      value={value}
      {...props}
    />
  );
}
