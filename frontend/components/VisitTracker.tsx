"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/analytics";

/**
 * Records one page view per navigation. Mounted once in the root layout.
 *
 * <p>Deliberately skips /admin: the kitchen looking at its own dashboard is not a customer
 * visit, and counting it would quietly inflate every number on that same dashboard.
 */
export default function VisitTracker() {
  const pathname = usePathname();
  // React may run effects twice in development; this keeps one view per path either way.
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/agent")) return;
    if (lastSent.current === pathname) return;
    lastSent.current = pathname;
    trackPageView(pathname);
  }, [pathname]);

  return null;
}
