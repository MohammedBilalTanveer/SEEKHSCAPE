/**
 * Connects the conversation to the router: it is the only place that navigates on Chirag's behalf, and only to
 * catalogue routes (relative app paths validated by the server). Leaving a page stops speech and cancels any
 * tour that belonged to it.
 */
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { registry } from "../../features/conversation/worldActions";
import { topicById } from "../../features/conversation/catalog";
import { tourById } from "../../features/tours/tourCatalog";
import { useTour } from "../../features/tours/tourStore";

/** An address inside this app. Browsers read a leading double slash, or any backslash, as another site. */
export const isAppPath = (to: string) => to.startsWith("/") && !to.startsWith("//") && !to.includes("\\");

/** True when `route` is this page: same path, and every query value the route names (a route without one means the default). */
export function leadsTo(route: string | undefined, pathname: string, search: string): boolean {
  const [path, query] = (route ?? "").split("?");
  const have = new URLSearchParams(search);
  if (path !== pathname) return false;
  const want = new URLSearchParams(query);
  if ([...want].some(([k, v]) => have.get(k) !== v)) return false;
  return want.size > 0 || !["site", "place", "trip"].some((k) => have.has(k) && !DEFAULT_PLACE.includes(have.get(k)!));
}
const DEFAULT_PLACE = ["giza", "plateau"];

/** The tour of the place being opened stays; any other tour or waiting request ends, so it cannot start later unasked. */
export function endForeignTour(pathname: string, search: string) {
  const t = useTour.getState();
  const tour = t.requested ? tourById(t.requested.tourId) : t.tour;
  if (tour && !leadsTo(topicById(tour.topicId)?.route, pathname, search)) t.reset();
}

export function ConversationBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    registry.navigate = (to: string) => {
      if (isAppPath(to)) navigate(to);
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
    endForeignTour(location.pathname, location.search);
  }, [where, location.pathname, location.search]);
  // Going Back while the world is still downloading: the page never showed it, so there is no change of route to notice.
  useEffect(() => {
    const onPop = () => endForeignTour(window.location.pathname, window.location.search);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return null;
}
