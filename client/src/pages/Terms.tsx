import { PolicyPage } from "@/features/info/components/PolicyPage";

const SECTIONS = [
  "accept",
  "service",
  "account",
  "content",
  "conduct",
  "wca",
  "accuracy",
  "openSource",
  "donate",
  "liability",
  "changes",
] as const;

export default function Terms() {
  return <PolicyPage ns="terms" sections={SECTIONS} />;
}
