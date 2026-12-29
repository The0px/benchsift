import type { DisplayLang } from "./format";
import type { OpenAsrColumn } from "./open-asr-data";
import { own } from "./own";

/*
 * French versions of the column names the Open ASR Leaderboard publishes in
 * English only: the languages of its multilingual table and its two groups of
 * private sets. Keyed by column key; datasets keep their own names, and a
 * column the leaderboard adds later keeps its English source until it is
 * translated here.
 */

const COLUMNS: Record<string, string> = {
  armenian: "Arménien",
  chinese: "Chinois",
  dutch: "Néerlandais",
  english: "Anglais",
  french: "Français",
  german: "Allemand",
  hindi: "Hindi",
  italian: "Italien",
  korean: "Coréen",
  nepali: "Népalais",
  polish: "Polonais",
  portuguese: "Portugais",
  spanish: "Espagnol",
  turkish: "Turc",
  urdu: "Ourdou",
  vietnamese: "Vietnamien",
  "private-scripted": "Privé (parole lue)",
  "private-conversational": "Privé (conversation)",
};

/** A column's name in the page's language. */
export function openAsrColumnLabel(column: OpenAsrColumn, lang: DisplayLang): string {
  return lang === "fr" ? own(COLUMNS, column.key) ?? column.label : column.label;
}
