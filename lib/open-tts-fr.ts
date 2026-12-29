import { OPEN_TTS_VOICES } from "./open-tts-data";

/*
 * French names of the languages the Open TTS Leaderboard publishes in English
 * only, by key. A language it adds later keeps its English name until it is
 * translated here.
 */
const LANGUAGES: Record<string, string> = {
  arabic: "Arabe",
  bulgarian: "Bulgare",
  cantonese: "Cantonais",
  catalan: "Catalan",
  chinese: "Chinois",
  croatian: "Croate",
  czech: "Tchèque",
  danish: "Danois",
  dutch: "Néerlandais",
  english: "Anglais",
  filipino: "Filipino",
  finnish: "Finnois",
  french: "Français",
  german: "Allemand",
  greek: "Grec",
  hebrew: "Hébreu",
  hindi: "Hindi",
  hungarian: "Hongrois",
  indonesian: "Indonésien",
  italian: "Italien",
  japanese: "Japonais",
  korean: "Coréen",
  malay: "Malais",
  norwegian: "Norvégien",
  persian: "Persan",
  polish: "Polonais",
  portuguese: "Portugais",
  romanian: "Roumain",
  russian: "Russe",
  slovak: "Slovaque",
  spanish: "Espagnol",
  swedish: "Suédois",
  thai: "Thaï",
  turkish: "Turc",
  ukrainian: "Ukrainien",
  vietnamese: "Vietnamien",
};

/** Board names in French, by board id. */
export const OPEN_TTS_BOARDS_FR: Record<string, string> = Object.fromEntries(
  OPEN_TTS_VOICES.flatMap((voice) => Object.entries(LANGUAGES).map(([key, name]) => [`${voice}-${key}`, name])),
);
