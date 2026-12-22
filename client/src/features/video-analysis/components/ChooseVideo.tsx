import { ErrorNote } from "@/components/ui/ErrorNote";
import { FilePicker } from "@/components/common/FilePicker";
import { useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Camera, FileUp, Link2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { parseYouTubeId } from "../lib/youtubeLink";

type Props = {
  onFile: (file: File) => void;
  onRecord: () => void;
  onYoutube: (videoId: string) => void;
};

/** Trạng thái đầu: một vùng thả lớn, một nút chính, hai lối phụ (quay, dán link). */
export function ChooseVideo({ onFile, onRecord, onYoutube }: Props) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState<"link" | "file" | null>(null);

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setProblem("file");
      return;
    }
    setProblem(null);
    onFile(file);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer.files[0]);
  };
  const openLink = () => {
    const id = parseYouTubeId(link);
    if (!id) {
      setProblem("link");
      return;
    }
    setProblem(null);
    onYoutube(id);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center gap-4 rounded-card border-2 border-dashed justify-center px-6 py-14 text-center lg:min-h-[26rem] transition-colors ${dragging ? "border-primary bg-primary/5" : "border-line bg-surface"}`}
        data-testid="video-drop"
      >
        <FileUp className="h-10 w-10 text-primary" aria-hidden />
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{t(dragging ? "video.drop.dragging" : "video.drop.title")}</h2>
          <p className="text-sm text-muted">{t("video.drop.hint")}</p>
        </div>
        <Button type="button" variant="primary" size="lg" onClick={() => input.current?.click()}>
          {t("video.drop.pick")}
        </Button>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="ghost" onClick={onRecord}>
            <Camera className="h-4 w-4" aria-hidden />
            {t("video.drop.record")}
          </Button>
          <Button type="button" variant="ghost" aria-expanded={linkOpen} onClick={() => setLinkOpen(open => !open)}>
            <Link2 className="h-4 w-4" aria-hidden />
            {t("video.drop.link")}
          </Button>
        </div>
        <FilePicker ref={input} accept="video/*" label={t("video.drop.pick")} data-testid="video-file" onFile={take} />
      </div>
      {linkOpen ? (
        <div className="mx-auto flex max-w-xl gap-2">
          <Input
            aria-label={t("video.youtube.placeholder")}
            value={link}
            autoFocus
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={problem === "link"}
            onChange={event => setLink(event.target.value)}
            onKeyDown={event => event.key === "Enter" && openLink()}
          />
          <Button type="button" variant="primary" onClick={openLink}>
            {t("video.youtubeOpen")}
          </Button>
        </div>
      ) : null}
      {problem ? (
        <ErrorNote className="text-center">
          {t(problem === "link" ? "video.youtubeInvalid" : "video.drop.notVideo")}
        </ErrorNote>
      ) : null}
      <p className="text-center text-xs text-muted">{t("video.privacy")}</p>
    </div>
  );
}
