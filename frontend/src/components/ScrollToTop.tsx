import { useEffect } from "react";
import { useLocation } from "react-router";

/**
 * Moving to another page keeps the browser's scroll position, so a page
 * could open halfway down. This jumps to the top whenever the path changes.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    // "instant" so the global smooth scrolling doesn't animate the jump.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
