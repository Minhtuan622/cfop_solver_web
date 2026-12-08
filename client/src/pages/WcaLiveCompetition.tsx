import { useRoute } from "wouter";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { LiveCompetitionView } from "@/features/wca-live";

export default function WcaLiveCompetition() {
  const [, params] = useRoute("/wca/live/:id");
  return (
    <div className={pageContainerClass()}>
      <LiveCompetitionView competitionId={params?.id ?? ""} />
    </div>
  );
}
