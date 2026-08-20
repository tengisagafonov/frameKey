"use client";

import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Original on the left, processed on the right, with a handle between them.
 *
 * Draggable with the pointer and with the arrow keys, because comparing two
 * versions of a photograph is the moment where trust in the product is either
 * earned or lost.
 */
export function BeforeAfterSlider({
  originalSrc,
  enhancedSrc,
  className,
}: {
  originalSrc: string;
  enhancedSrc: string;
  className?: string;
}) {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const setFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, pct)));
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setFromClientX(e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    setFromClientX(e.clientX);
  };

  const onPointerUp = () => {
    draggingRef.current = false;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 4));
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 4));
    }
    if (e.key === "Home") setPosition(0);
    if (e.key === "End") setPosition(100);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={cn(
        "relative aspect-4/3 w-full touch-none overflow-hidden rounded-lg bg-sunken select-none",
        className,
      )}
    >
      <img
        src={enhancedSrc}
        alt="Enhanced version"
        className="fk-enhanced absolute inset-0 size-full object-cover"
        draggable={false}
      />

      {/* Clipped rather than width-constrained, so both images stay the same
          size and the seam lands exactly under the handle. */}
      <img
        src={originalSrc}
        alt="Original version"
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        draggable={false}
      />

      <span className="pointer-events-none absolute top-3 left-3 rounded-sm bg-graphite/85 px-2 py-1 text-[11px] font-medium text-white">
        Original
      </span>
      <span className="pointer-events-none absolute top-3 right-3 rounded-sm bg-graphite/85 px-2 py-1 text-[11px] font-medium text-white">
        Enhanced
      </span>

      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"
        style={{ left: `${position}%` }}
      />

      <button
        type="button"
        role="slider"
        aria-label="Compare original and enhanced"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        onKeyDown={onKeyDown}
        className="absolute top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-hairline bg-surface shadow-raised focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
        style={{ left: `${position}%` }}
      >
        <span className="text-[13px] leading-none text-ink-muted" aria-hidden>
          ‹›
        </span>
      </button>
    </div>
  );
}
