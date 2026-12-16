import { PolicyPage } from "@/features/info/components/PolicyPage";

const SECTIONS = ["local", "account", "sync", "video", "telemetry", "thirdParty", "delete", "children"] as const;

export default function Privacy() {
  return <PolicyPage ns="privacy" sections={SECTIONS} />;
}
