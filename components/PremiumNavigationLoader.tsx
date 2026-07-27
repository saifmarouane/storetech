"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const LOADING_ROUTES = ["/product/", "/shop", "/admin"];

export default function PremiumNavigationLoader() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setIsLoading(false);

    if (safetyTimer.current) {
      clearTimeout(safetyTimer.current);
      safetyTimer.current = null;
    }
  }, [pathname]);

  useEffect(() => {
    const handleNavigationClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as Element | null;
      const link = target?.closest<HTMLAnchorElement>("a[href]");

      if (!link || link.target === "_blank" || link.hasAttribute("download")) {
        return;
      }

      const destination = new URL(link.href, window.location.href);
      const usesPremiumLoading = LOADING_ROUTES.some((route) =>
        destination.pathname.startsWith(route),
      );
      const isSamePage =
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search;

      if (
        destination.origin !== window.location.origin ||
        !usesPremiumLoading ||
        isSamePage
      ) {
        return;
      }

      setIsLoading(true);

      if (safetyTimer.current) {
        clearTimeout(safetyTimer.current);
      }

      // Avoid trapping the interface if navigation is cancelled or fails.
      safetyTimer.current = setTimeout(() => setIsLoading(false), 10000);
    };

    document.addEventListener("click", handleNavigationClick, true);

    return () => {
      document.removeEventListener("click", handleNavigationClick, true);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
    };
  }, []);

  if (!isLoading) return null;

  return (
    <div
      className="premium-navigation-loader"
      role="status"
      aria-live="polite"
      aria-label="Chargement de la page"
    >
      <div className="premium-loader-glow premium-loader-glow-one" />
      <div className="premium-loader-glow premium-loader-glow-two" />

      <div className="premium-loader-card">
        <div className="premium-loader-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="premium-loader-label">Chargement</p>
        <p className="premium-loader-message">
          Nous préparons votre sélection
        </p>
        <div className="premium-loader-progress" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
