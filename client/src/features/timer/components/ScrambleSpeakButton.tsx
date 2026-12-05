import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Volume2, VolumeX } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { scrambleToSpeech, speak, speechSupported, stopSpeaking } from "@/lib/speech";

/** Reads the scramble aloud, one move at a time, so blindfolded solvers can practise without looking at the screen. */
export function ScrambleSpeakButton({ scramble }: { scramble: string }) {
  const { language, t } = useLanguage();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSpeaking(false);
    return () => stopSpeaking();
  }, [scramble]);

  if (!speechSupported() || !scramble.trim()) return null;

  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(speak(scrambleToSpeech(scramble, language), language));
    window.setTimeout(() => setSpeaking(false), Math.max(3000, scramble.split(/\s+/).length * 1100));
  };

  return (
    <Button
      variant="soft"
      size="sm"
      type="button"
      aria-pressed={speaking}
      icon={speaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      onClick={toggle}
    >
      {speaking ? t("timer.stopSpeaking") : t("timer.speakScramble")}
    </Button>
  );
}
