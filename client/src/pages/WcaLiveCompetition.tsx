import { useRoute } from "wouter";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { DEMO_COMPETITIONS, LiveCompetitionView } from "@/features/wca-live";

export default function WcaLiveCompetition() {
  const [, params] = useRoute("/wca/live/:id");
  const competition = DEMO_COMPETITIONS.find(c => c.id === params?.id) ?? DEMO_COMPETITIONS[0];
  return (
    <div className={pageContainerClass("wide")}>
      <LiveCompetitionView competition={competition} />
    </div>
  );
}
