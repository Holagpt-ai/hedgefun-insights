import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { formatPct } from "./format";

export function MobileSection({ id, title, action, children, className }: {
  id: string; title: string; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn("m-section", className)} aria-labelledby={id}>
      <div className="m-section-head">
        <h2 id={id}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function MobileSectionLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="m-section-action">{children}</Link>;
}

/** Direction is carried by the sign as well as the colour. */
export function MobilePriceChange({ value, className }: { value: number | null | undefined; className?: string }) {
  const tone = value == null ? "m-flat" : value >= 0 ? "m-up" : "m-down";
  return <span className={cn("m-num", tone, className)}>{formatPct(value)}</span>;
}

export function MobileLoading({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="m-loading">
      {Array.from({ length: rows }, (_, i) => <span key={i} />)}
    </div>
  );
}

export function MobileEmpty({ children, onRetry, retryLabel }: { children: ReactNode; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div className="m-empty">
      <p>{children}</p>
      {onRetry && <button type="button" className="m-button" onClick={onRetry}>{retryLabel}</button>}
    </div>
  );
}

/** True once the element has been near the viewport; defers below-the-fold work. */
export function useNearViewport<T extends Element>(rootMargin = "200px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setNear(true); observer.disconnect(); }
    }, { rootMargin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near, rootMargin]);
  return { ref, near };
}
