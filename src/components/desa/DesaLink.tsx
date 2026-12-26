"use client";

import { useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import Link, { useLinkStatus } from "next/link";

/** Shows at once that the click worked, until the next page is on screen. */
function PendingIndicator() {
  const { pending } = useLinkStatus();
  if (!pending) return null;

  // Portal: a card with a hover transform would otherwise trap position: fixed.
  return createPortal(
    <div role="status">
      <div className="loading-bar" aria-hidden />
      <div className="fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
        <span className="inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-lux-2">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" aria-hidden />
          Membuka data desa…
        </span>
      </div>
    </div>,
    document.body,
  );
}

type Props = Omit<ComponentProps<typeof Link>, "prefetch" | "onMouseEnter" | "onTouchStart" | "onFocus">;

/**
 * Link to a desa detail page. Detail pages are cached whole, so prefetching every
 * visible card would render a dozen pages nobody opens. This one prefetches only
 * when the visitor points at, touches or focuses the link.
 */
export default function DesaLink({ children, ...props }: Props) {
  const [intent, setIntent] = useState(false);
  const prefetchNow = () => setIntent(true);

  return (
    <Link
      {...props}
      prefetch={intent ? null : false}
      onMouseEnter={prefetchNow}
      onTouchStart={prefetchNow}
      onFocus={prefetchNow}
    >
      {children}
      <PendingIndicator />
    </Link>
  );
}
