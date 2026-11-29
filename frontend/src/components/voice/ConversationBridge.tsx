/**
 * Connects the conversation to the router: it is the only place that navigates on Chirag's behalf, and only to
 * catalogue routes (relative app paths validated by the server). Leaving a page stops speech and cancels any
 * tour that belonged to it.
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { registry } from "../../features/conversation/worldActions";
import { useTour } from "../../features/tours/tourStore";

export function ConversationBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    registry.navigate = (to: string) => {
      if (to.startsWith("/") && !to.startsWith("//")) navigate(to);
    };
    return () => {
      registry.navigate = null;
    };
  }, [navigate]);
  // A tour that was running in the previous world ends when the learner leaves it (a requested tour survives).
  // Only a real change of route counts, not a remount.
  const where = `${location.pathname}${location.search}`;
  const previous = useRef(where);
  useEffect(() => {
    if (previous.current === where) return;
    previous.current = where;
    const t = useTour.getState();
    if (t.tour && !t.requested) t.reset();
  }, [where]);
  return null;
}
