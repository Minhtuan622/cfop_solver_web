import { PolicyPage } from "@/features/info/components/PolicyPage";

const SECTIONS = [
  "local",
  "account",
  "sessions",
  "signIn",
  "sync",
  "notifications",
  "video",
  "telemetry",
  "analytics",
  "email",
  "thirdParty",
  "retention",
  "delete",
  "children",
] as const;

export default function Privacy() {
  return <PolicyPage ns="privacy" sections={SECTIONS} />;
}
