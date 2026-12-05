const SPOKEN = {
  en: { prime: "prime", double: "two", wide: "wide" },
  vi: { prime: "ngược", double: "hai", wide: "rộng" },
} as const;

/** Turns `R U' F2 Rw` into words a speech engine reads one move at a time (`R, U prime, F two, R wide`). */
export function scrambleToSpeech(scramble: string, language: "vi" | "en"): string {
  const words = SPOKEN[language];
  return scramble
    .split(/\s+/)
    .filter(Boolean)
    .map(token => {
      const match = /^(\d?)([URFDLBMESxyz])(w?)(2|')?$/i.exec(token) ?? /^([A-Za-z0-9]+)(2|')?$/.exec(token);
      if (!match) return token;
      if (match.length === 3) return token;
      const [, depth, face, wide, suffix] = match;
      const name = `${depth}${face}${wide ? ` ${words.wide}` : ""}`;
      return suffix === "'" ? `${name} ${words.prime}` : suffix === "2" ? `${name} ${words.double}` : name;
    })
    .join(", ");
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function speak(text: string, language: "vi" | "en", rate = 0.95): boolean {
  if (!speechSupported()) return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "vi" ? "vi-VN" : "en-US";
    utterance.rate = rate;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
