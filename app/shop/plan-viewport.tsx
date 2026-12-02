'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export function usePlanScrolling(selection?: string, markerSelector?: string) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    const diagram = viewport?.firstElementChild;
    if (!viewport || !diagram) return;

    function update() {
      if (!viewport) return;
      const overflows = viewport.clientWidth > 0 && viewport.scrollWidth > viewport.clientWidth;
      setCanScroll(overflows);
      if (!overflows || !selection || !markerSelector) return;
      const selected = viewport.querySelector(markerSelector);
      if (!selected) return;
      const frame = viewport.getBoundingClientRect();
      const marker = selected.getBoundingClientRect();
      if (marker.left < frame.left + 8 || marker.right > frame.right - 8) {
        viewport.scrollLeft += (marker.left + marker.right - frame.left - frame.right) / 2;
      }
    }

    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    observer.observe(diagram);
    update();
    return () => observer.disconnect();
  }, [selection, markerSelector]);

  return { viewportRef, canScroll };
}

export function PlanViewport({ children, selectedPlace }: {
  children: ReactNode;
  selectedPlace?: string;
}) {
  const { viewportRef, canScroll } = usePlanScrolling(selectedPlace, 'button[aria-pressed="true"]');
  return (
    <>
      {canScroll && <p className="plan-viewport__hint">Схему можно прокручивать влево и вправо.</p>}
      <div className="plan-viewport" ref={viewportRef} tabIndex={-1}>
        {children}
      </div>
    </>
  );
}
