import React, { useEffect, useState } from 'react';

export function ReadingProgressBar() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (h <= 0) {
        setPct(0);
        return;
      }
      setPct(Math.min(100, Math.max(0, (window.scrollY / h) * 100)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pct <= 1) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-[2px] z-[80] pointer-events-none bg-transparent no-print"
    >
      <div
        style={{ width: `${pct}%` }}
        className="h-full bg-gradient-to-r from-[#946D26] via-[#E2C176] to-[#946D26] transition-[width] duration-150 ease-out"
      />
    </div>
  );
}
