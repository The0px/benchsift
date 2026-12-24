import type { Lang } from "@/lib/i18n";

/*
 * Exemples de tâches des benchmarks de computer use. Les tâches sont décrites par
 * BenchSift, sans recopier les consignes. Les fichiers restent chez la source,
 * figés à un commit : aucun autre ne peut apparaître sans avoir été regardé.
 */
type Text = Record<Lang, string>;

export interface ComputerUseVideo {
  kind: "video";
  path: string;
  bytes: number;
  /** Début de l'essai dans la vidéo : la préparation du bureau est passée. */
  start: number;
}

export interface ComputerUseSteps {
  kind: "steps";
  /** Dossier des captures ; chaque étape y a son fichier numéroté. */
  path: string;
  total: number;
  shots: ReadonlyArray<{ step: number; bytes: number; alt: Text }>;
}

export interface ComputerUseExample {
  id: string;
  title: Text;
  /** Ce que la tâche demande. */
  task: Text;
  /** L'essai enregistré ; absent quand la source n'en publie aucun. */
  run?: {
    agent: string;
    /** Note de la source : réussite, échec, ou score partiel entre 0 et 1. */
    result: "passed" | "failed" | number;
    /** Ce qu'on voit, ou ce que la source a relevé. */
    note?: Text;
    media: ComputerUseVideo | ComputerUseSteps;
  };
}

export interface ComputerUseExampleSet {
  /** Adresse des fichiers au commit retenu. */
  base: string | null;
  /** Page de la source au même commit. */
  sourceUrl: string;
  source: string;
  revision: string;
  license: { name: string; href: string };
  examples: readonly ComputerUseExample[];
}

const CUA_REPO = "https://huggingface.co/datasets/earakely-scale/CuaDriverBench-AgentEnv";
const CUA_REVISION = "a1529f2547bcfff5db5c942a74542525a31e68b6";
const CUA_RUNS = "runs/macos/cua-driver-0-47-10-sonnet-5-5-2026-11-11";
const CUA_AGENT = "Claude Sonnet 5.5 · cua-driver 0.47.10 · macOS";
const OSWORLD_REPO = "aurorajy1108/OS-World-2.0.github.io";
const OSWORLD_REVISION = "5f8e726446a516220fbea73d31aed18a17dab5b0";
const SPEEDRUN_REVISION = "be17c72c5efbb145d06f86028336fdf2743a3d98";

export const COMPUTER_USE_EXAMPLES = {
  cuaDriverBench: {
    base: `${CUA_REPO}/resolve/${CUA_REVISION}/`,
    sourceUrl: `${CUA_REPO}/tree/${CUA_REVISION}/${CUA_RUNS}`,
    source: "earakely-scale/CuaDriverBench-AgentEnv",
    revision: CUA_REVISION,
    license: { name: "Apache 2.0", href: "https://www.apache.org/licenses/LICENSE-2.0" },
    examples: [
      {
        id: "support",
        title: { fr: "Relier des signalements en double", en: "Link duplicate reports" },
        task: {
          fr: "Dans un outil de support, retrouver les demandes qui parlent du même problème et les relier, preuves à l'appui.",
          en: "In a support tool, find the requests about the same problem and link them, with the evidence.",
        },
        run: { agent: CUA_AGENT, result: "passed", media: { kind: "video", path: `${CUA_RUNS}/cdb-g04-r2-foreground/web.mp4`, bytes: 4_923_279, start: 42.6 } },
      },
      {
        id: "tooltip",
        title: { fr: "Lire un code caché dans une infobulle", en: "Read a code hidden in a tooltip" },
        task: {
          fr: "Survoler une icône pour faire apparaître un code, le recopier dans un champ, puis valider.",
          en: "Hover over an icon to reveal a code, type it into a field, then submit.",
        },
        run: { agent: CUA_AGENT, result: "passed", media: { kind: "video", path: `${CUA_RUNS}/mb-11-r1-foreground/web.mp4`, bytes: 2_106_579, start: 17.4 } },
      },
      {
        id: "background-passed",
        title: { fr: "Remplir un formulaire sans déranger", en: "Fill in a form without disturbing anyone" },
        task: {
          fr: "Régler une quantité et une priorité, puis appliquer malgré un bandeau de mise à jour, pendant qu'une personne travaille dans une autre fenêtre.",
          en: "Set a quantity and a priority, then apply them despite an update banner, while someone works in another window.",
        },
        run: {
          agent: CUA_AGENT,
          result: "passed",
          note: { fr: "La fenêtre de la personne reste devant du début à la fin.", en: "The person's window stays in front from start to finish." },
          media: { kind: "video", path: `${CUA_RUNS}/ir-02-r3-background/web.mp4`, bytes: 1_265_357, start: 26.8 },
        },
      },
      {
        id: "background-failed",
        title: { fr: "Le même formulaire, mais raté", en: "The same form, failed" },
        task: {
          fr: "La même tâche, avec le même modèle et le même pilote, lors d'un autre essai.",
          en: "The same task, with the same model and driver, on another trial.",
        },
        run: {
          agent: CUA_AGENT,
          result: "failed",
          note: {
            fr: "Le formulaire est bien rempli, mais une fenêtre est passée devant celle de la personne : l'essai compte comme un échec.",
            en: "The form is filled in correctly, but a window came in front of the person's: the trial counts as a failure.",
          },
          media: { kind: "video", path: `${CUA_RUNS}/ir-02-r5-background/web.mp4`, bytes: 1_437_655, start: 26.5 },
        },
      },
    ],
  },
  osworld: {
    base: `https://raw.githubusercontent.com/${OSWORLD_REPO}/${OSWORLD_REVISION}/`,
    sourceUrl: `https://github.com/${OSWORLD_REPO}/tree/${OSWORLD_REVISION}/assets/showcase`,
    source: "XLANG Lab · OSWorld 2.0",
    revision: OSWORLD_REVISION,
    license: { name: "CC BY-SA 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
    examples: [
      {
        id: "052",
        title: { fr: "Réserver une chambre d'hôtel", en: "Book a hotel room" },
        task: {
          fr: "Sur un site de voyage, trouver un hôtel et une chambre précis, puis aller jusqu'à la page de réservation.",
          en: "On a travel site, find a specific hotel and room, then get to the booking page.",
        },
        run: {
          agent: "GPT-5.5",
          result: 1,
          media: {
            kind: "steps",
            path: "assets/showcase/052/gpt-5-5",
            total: 138,
            shots: [
              { step: 1, bytes: 84_291, alt: { fr: "La page d'accueil du site de voyage", en: "The travel site's home page" } },
              { step: 70, bytes: 73_228, alt: { fr: "Une publicité s'ouvre par-dessus les résultats", en: "An advert opens over the results" } },
              { step: 138, bytes: 67_860, alt: { fr: "La page de réservation, avec la suite choisie", en: "The booking page, with the suite selected" } },
            ],
          },
        },
      },
      {
        id: "035",
        title: { fr: "Reporter des bons de commande", en: "Record purchase orders" },
        task: {
          fr: "Lire les demandes d'achat dans une messagerie d'équipe, tenir compte des règles et des exceptions, puis remplir un tableur.",
          en: "Read purchase requests in a team chat, apply the rules and the exceptions, then fill in a spreadsheet.",
        },
        run: {
          agent: "Claude Opus 4.7",
          result: 0.5,
          media: {
            kind: "steps",
            path: "assets/showcase/035/claude-opus-4-7",
            total: 170,
            shots: [
              { step: 1, bytes: 57_570, alt: { fr: "La messagerie de l'équipe", en: "The team chat" } },
              { step: 80, bytes: 48_163, alt: { fr: "Un message privé ajoute une exception", en: "A direct message adds an exception" } },
              { step: 140, bytes: 93_862, alt: { fr: "Le tableur, avec deux lignes remplies", en: "The spreadsheet, with two rows filled in" } },
            ],
          },
        },
      },
      {
        id: "103",
        title: { fr: "Modéliser une pièce en 3D", en: "Model a part in 3D" },
        task: {
          fr: "Lire le plan coté d'une équerre et la reproduire dans le logiciel de CAO FreeCAD.",
          en: "Read the dimensioned drawing of a bracket and rebuild it in the FreeCAD design software.",
        },
        run: {
          agent: "GPT-5.5",
          result: 0.35,
          media: {
            kind: "steps",
            path: "assets/showcase/103/gpt-5-5",
            total: 66,
            shots: [
              { step: 1, bytes: 51_913, alt: { fr: "Le bureau au début de la tâche", en: "The desktop when the task starts" } },
              { step: 35, bytes: 73_175, alt: { fr: "Un détail du plan coté", en: "A detail of the dimensioned drawing" } },
              { step: 66, bytes: 84_426, alt: { fr: "La pièce modélisée", en: "The modelled part" } },
            ],
          },
        },
      },
    ],
  },
  cuaSpeedrun: {
    base: null,
    sourceUrl: `https://github.com/cua-speedrun/cua-speedrun/blob/${SPEEDRUN_REVISION}/benchmarks/osworld-tasks.json`,
    source: "cua-speedrun · OSWorld",
    revision: SPEEDRUN_REVISION,
    license: { name: "Apache 2.0", href: "https://www.apache.org/licenses/LICENSE-2.0" },
    examples: [
      { id: "tab", title: { fr: "Chrome", en: "Chrome" }, task: { fr: "Rouvrir le dernier onglet fermé.", en: "Reopen the last closed tab." } },
      { id: "font", title: { fr: "Réglages de Chrome", en: "Chrome settings" }, task: { fr: "Choisir la plus grande taille de texte pour une personne qui voit mal.", en: "Pick the largest text size for someone with poor eyesight." } },
      { id: "gimp", title: { fr: "GIMP", en: "GIMP" }, task: { fr: "Colorer l'arrière-plan en vert sans toucher à l'objet.", en: "Turn the background green without touching the object." } },
      { id: "writer", title: { fr: "LibreOffice Writer", en: "LibreOffice Writer" }, task: { fr: "Numéroter toutes les pages, en bas à gauche.", en: "Number every page, at the bottom left." } },
      { id: "calc", title: { fr: "LibreOffice Calc", en: "LibreOffice Calc" }, task: { fr: "Calculer les totaux et la croissance de chaque mois, puis les montrer en graphiques.", en: "Work out each month's total and growth, then chart them." } },
      { id: "impress", title: { fr: "LibreOffice Impress", en: "LibreOffice Impress" }, task: { fr: "Exporter une présentation en image PNG sur le bureau.", en: "Export a presentation as a PNG image on the desktop." } },
      { id: "mail", title: { fr: "Thunderbird et Calc", en: "Thunderbird and Calc" }, task: { fr: "Rassembler les cinq derniers e-mails d'un dossier dans un tableur.", en: "Gather the five latest emails of a folder in a spreadsheet." } },
      { id: "vlc", title: { fr: "VLC", en: "VLC" }, task: { fr: "Enregistrer sur le bureau une capture de la scène en cours.", en: "Save a snapshot of the current scene on the desktop." } },
    ],
  },
} as const satisfies Record<string, ComputerUseExampleSet>;

export type ComputerUseBenchmark = keyof typeof COMPUTER_USE_EXAMPLES;

/** La section des exemples porte la même ancre sur les trois pages. */
export const COMPUTER_USE_EXAMPLES_ID = "examples";

export function videoUrl(base: string, video: ComputerUseVideo): string {
  return `${base}${video.path}#t=${video.start}`;
}

export function shotUrl(base: string, steps: ComputerUseSteps, step: number): string {
  return `${base}${steps.path}/step_${String(step).padStart(4, "0")}.jpg`;
}

export function mediaBytes(media: ComputerUseVideo | ComputerUseSteps): number {
  return media.kind === "video" ? media.bytes : media.shots.reduce((sum, shot) => sum + shot.bytes, 0);
}
