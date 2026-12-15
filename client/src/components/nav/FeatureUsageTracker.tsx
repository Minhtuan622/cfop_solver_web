import { useEffect } from "react";
import { useLocation } from "wouter";
import { featureOfPath, recordFeatureVisit } from "@/lib/featureUsage";

/** Every door of the home cube that can move by use. The home page itself is not counted. */
export const TRACKED_FEATURES = [
  "/timer", "/learn", "/learn/solve", "/learn/review", "/learn/catalog", "/daily", "/rooms", "/history", "/play", "/video",
  "/wca", "/competition", "/profile", "/settings", "/guide", "/report-bug",
] as const;

/** Notes which part of the app was opened, for the home cube's order. */
export function FeatureUsageTracker() {
  const [location] = useLocation();
  useEffect(() => {
    const feature = featureOfPath(location, TRACKED_FEATURES);
    if (feature) recordFeatureVisit(feature);
  }, [location]);
  return null;
}
