/*
 * Les thèmes de fin d'année : quand ils sont proposés, et le choix du visiteur.
 * Le serveur décide, pour que son rendu et celui du navigateur s'accordent.
 */

export const SEASONS = ["christmas", "newyear"] as const;
export type Season = (typeof SEASONS)[number];

export interface SeasonState {
  /** La fête du jour, ou null hors saison : le menu n'existe alors pas. */
  today: Season | null;
  /** L'habillage affiché : la fête du jour, celle que le visiteur a choisie, ou aucun. */
  active: Season | null;
}

export const SEASON_COOKIE = "benchsift_season";
/** À peine plus que la saison : le choix d'une année ne vaut pas pour la suivante. */
const CHOICE_SECONDS = 40 * 24 * 60 * 60;

/** Noël du 1er au 30 décembre, le Nouvel An du 31 décembre au 6 janvier inclus, en temps universel. */
export function seasonAt(date: Date): Season | null {
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  if (month === 11) return day === 31 ? "newyear" : "christmas";
  return month === 0 && day <= 6 ? "newyear" : null;
}

export function readSeason(date: Date, cookie: string | undefined): SeasonState {
  const today = seasonAt(date);
  if (!today || cookie === "off") return { today, active: null };
  return { today, active: SEASONS.find((season) => season === cookie) ?? today };
}

/** Choisir la fête du jour efface le choix : Noël laisse ainsi sa place au Nouvel An le 31. */
export function seasonCookie(choice: Season | null, today: Season | null): string {
  const attributes = "path=/;SameSite=Lax";
  if (choice === today) return `${SEASON_COOKIE}=;max-age=0;${attributes}`;
  return `${SEASON_COOKIE}=${choice ?? "off"};max-age=${CHOICE_SECONDS};${attributes}`;
}

/** L'année que l'on fête : la suivante en décembre, celle en cours en janvier. */
export function celebratedYear(date: Date): number {
  return date.getFullYear() + (date.getMonth() === 11 ? 1 : 0);
}

/** Le temps qui reste avant minuit chez le visiteur ; null une fois l'année commencée. */
export function untilNewYear(date: Date): { days: number; hours: number; minutes: number; seconds: number } | null {
  if (date.getMonth() !== 11) return null;
  const left = Math.max(0, Math.floor((new Date(date.getFullYear() + 1, 0, 1).getTime() - date.getTime()) / 1000));
  return { days: Math.floor(left / 86400), hours: Math.floor(left / 3600) % 24, minutes: Math.floor(left / 60) % 60, seconds: left % 60 };
}
