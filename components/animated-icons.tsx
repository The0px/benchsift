/*
 * Les icônes dessinées pour BenchSift : un même trait, une même teinte de fond,
 * et des pièces nommées (`data-a`) qui jouent leur sujet quand on survole,
 * focalise ou presse ce qui les porte. Le mouvement est dans « Icon motion »
 * (src/styles/icon-motion.css) ; au repos, chaque icône est un dessin fixe.
 */
import { useId, type ReactNode } from "react";
import type { RuneIcon } from "@/components/icons";

const TONE = { fill: "currentColor", fillOpacity: 0.18, stroke: "none" } as const;
const SOLID = { fill: "currentColor", stroke: "none" } as const;

/*
 * `body` reçoit un identifiant propre à chaque exemplaire, pour les masques :
 * une pièce qui passe derrière une autre y est découpée, au lieu de se voir
 * à travers sa teinte.
 */
/* @__NO_SIDE_EFFECTS__ */
function drawn(name: string, body: ReactNode | ((id: string) => ReactNode)): RuneIcon {
  const Drawn: RuneIcon = function DrawnIcon({ size = 24, ...props }) {
    const id = useId().replace(/:/g, "");
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        data-anim={name}
        {...props}
      >
        {typeof body === "function" ? body(id) : body}
      </svg>
    );
  };
  Drawn.displayName = `DrawnIcon(${name})`;
  return Drawn;
}

/** Disque gravé, deux reflets opposés autour de l’étiquette. */
export const VinylIcon = drawn("vinyl", <>
  <circle cx="12" cy="12" r="9.5" {...TONE} />
  <circle cx="12" cy="12" r="9.5" />
  <circle cx="12" cy="12" r="3" {...SOLID} />
  <g data-a="grooves">
    <path d="M5.5 12A6.5 6.5 0 0 1 12 5.5M18.5 12a6.5 6.5 0 0 1-6.5 6.5" />
  </g>
</>);

/** Texte : le A s'écrit, le a se pose. */
export const TextIcon = drawn("text", <>
  <path data-a="A" pathLength={1} d="M3 19 8 5l5 14" />
  <path data-a="bar" pathLength={1} d="M5.2 14h5.6" />
  <g data-a="a">
    <circle cx="17.25" cy="15.5" r="3.25" {...TONE} />
    <circle cx="17.25" cy="15.5" r="3.25" />
    <path d="M20.5 12.25V19" />
  </g>
</>);

/** Image : le soleil se lève derrière les collines. */
export const PictureIcon = drawn("picture", (id) => <>
  <defs>
    {/* Le ciel : l'intérieur du cadre moins les collines, qui bougent avec elles. */}
    <mask id={`${id}-sky`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="white" />
      <path data-a="hills" d="M2 16.8 8 11l4 4 2.5-2.5L22 20v2H2Z" fill="black" />
    </mask>
  </defs>
  <rect x="3" y="4" width="18" height="16" rx="3" />
  <g mask={`url(#${id}-sky)`}>
    <circle data-a="sun" cx="15.5" cy="9" r="1.8" {...SOLID} />
  </g>
  <g data-a="hills">
    <path d="M3.5 16.5 8 12l4 4 2.5-2.5 5 5H5.5Z" {...TONE} />
    <path d="M3.2 16.8 8 12l4 4 2.5-2.5 5 5" />
  </g>
</>);

/** Vidéo : le clap s'ouvre et claque. */
export const ClapperIcon = drawn("clapper", <>
  <g data-a="body">
    <rect x="3" y="10" width="18" height="10" rx="2" {...TONE} />
    <rect x="3" y="10" width="18" height="10" rx="2" />
  </g>
  <g data-a="stick">
    <rect x="3" y="5.5" width="18" height="4.5" rx="1" />
    <path d="m8.5 5.5-2 4.5M13.5 5.5l-2 4.5M18.5 5.5l-2 4.5" />
  </g>
  <path data-a="hit" d="M22.4 4.2 23.6 3M22.8 7.4h1.2" />
</>);

/** Synthèse vocale : les barres de l'onde dansent. */
export const WaveIcon = drawn("wave", <>
  <path data-a="b1" d="M4 10v4" />
  <path data-a="b2" d="M8 7v10" />
  <path data-a="b3" d="M12 4v16" />
  <path data-a="b4" d="M16 8v8" />
  <path data-a="b5" d="M20 10.5v3" />
</>);

/** Transcription : la parole s'écrit dans la bulle. */
export const TranscriptIcon = drawn("transcript", <>
  <path d="M5 4.5h14A2 2 0 0 1 21 6.5v9a2 2 0 0 1-2 2h-7.5L7 21v-3.5H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" {...TONE} />
  <path d="M5 4.5h14A2 2 0 0 1 21 6.5v9a2 2 0 0 1-2 2h-7.5L7 21v-3.5H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" />
  <path data-a="l1" pathLength={1} d="M7 9h10" />
  <path data-a="l2" pathLength={1} d="M7 13h5.5" />
  <path data-a="caret" d="M15 11.6v2.8" />
</>);

/** Voix : le micro vibre et la parole en sort par ondes. */
export const MicIcon = drawn("mic", <>
  <g data-a="cap">
    <rect x="9" y="3" width="6" height="11" rx="3" {...TONE} />
    <rect x="9" y="3" width="6" height="11" rx="3" />
  </g>
  <path d="M6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6" />
  <path data-a="w1" d="M6.6 4.6Q5.2 6.8 6.6 9M17.4 4.6Q18.8 6.8 17.4 9" />
  <path data-a="w2" d="M4.2 3Q1.8 6.8 4.2 10.6M19.8 3Q22.2 6.8 19.8 10.6" />
</>);

/** Général, le score BenchSift : l'étoile tourne, les petites scintillent. */
export const SparkleIcon = drawn("sparkle", <>
  <g data-a="big">
    <path d="M10 5.5q.8 6.7 7.5 7.5-6.7.8-7.5 7.5-.8-6.7-7.5-7.5 6.7-.8 7.5-7.5Z" {...TONE} />
    <path d="M10 5.5q.8 6.7 7.5 7.5-6.7.8-7.5 7.5-.8-6.7-7.5-7.5 6.7-.8 7.5-7.5Z" />
  </g>
  <path data-a="small" d="M18.5 2.5q.3 2.2 2.5 2.5-2.2.3-2.5 2.5-.3-2.2-2.5-2.5 2.2-.3 2.5-2.5Z" />
  <circle data-a="dot" cx="20" cy="18.5" r="1" {...SOLID} />
</>);

/** Code : les chevrons s'écartent, la barre fait un tour. */
export const CodeIcon = drawn("code", <>
  <path data-a="l" d="M8.5 7.5 4 12l4.5 4.5" />
  <path data-a="r" d="M15.5 7.5 20 12l-4.5 4.5" />
  <path data-a="s" d="m13.5 5.5-3 13" />
</>);

/** Maths : la courbe se trace, son point d'arrivée se pose. */
export const CurveIcon = drawn("curve", <>
  <path d="M4 4v16h16" />
  <path data-a="curve" pathLength={1} d="M6.5 17.5c4 0 5-11 13-11.5" />
  <circle data-a="dot" cx="19.5" cy="6" r="1.6" {...SOLID} />
</>);

/** Vitesse : l'aiguille part de zéro et monte en flèche. */
export const GaugeIcon = drawn("gauge", <>
  <path d="M4.5 17.5a8.5 8.5 0 1 1 15 0" />
  <path d="M12 6.6V8M6.7 8.8l1 1M17.3 8.8l-1 1" />
  <path data-a="needle" d="M12 13.5 15.6 9.4" />
  <circle cx="12" cy="13.5" r="1.6" {...SOLID} />
</>);

/** Prix : l'étiquette se balance sur son œillet. */
export const PriceTagIcon = drawn("tag", <>
  <g data-a="tag">
    <path d="M12.4 3.5h7.1a1 1 0 0 1 1 1v7.1a1 1 0 0 1-.3.7l-8.4 8.4a1.4 1.4 0 0 1-2 0l-6.5-6.5a1.4 1.4 0 0 1 0-2l8.4-8.4a1 1 0 0 1 .7-.3Z" {...TONE} />
    <path d="M12.4 3.5h7.1a1 1 0 0 1 1 1v7.1a1 1 0 0 1-.3.7l-8.4 8.4a1.4 1.4 0 0 1-2 0l-6.5-6.5a1.4 1.4 0 0 1 0-2l8.4-8.4a1 1 0 0 1 .7-.3Z" />
    <circle cx="16.5" cy="7.5" r="1.4" />
  </g>
</>);

/** Sécurité : le bouclier encaisse, la coche se trace. */
export const ShieldIcon = drawn("shield", <>
  <g data-a="shield">
    <path d="M12 3 19 6v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6Z" {...TONE} />
    <path d="M12 3 19 6v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6Z" />
  </g>
  <path data-a="check" pathLength={1} d="m9 12 2.2 2.2L15.2 10" />
</>);

/** Organisation vérifiée : le sceau se pose, la coche se trace. */
export const SealIcon = drawn("seal", <>
  <g data-a="seal">
    <path d="M19.48 15.1A3.1 3.1 0 0 1 15.1 19.48A3.1 3.1 0 0 1 8.9 19.48A3.1 3.1 0 0 1 4.52 15.1A3.1 3.1 0 0 1 4.52 8.9A3.1 3.1 0 0 1 8.9 4.52A3.1 3.1 0 0 1 15.1 4.52A3.1 3.1 0 0 1 19.48 8.9A3.1 3.1 0 0 1 19.48 15.1Z" {...TONE} />
    <path d="M19.48 15.1A3.1 3.1 0 0 1 15.1 19.48A3.1 3.1 0 0 1 8.9 19.48A3.1 3.1 0 0 1 4.52 15.1A3.1 3.1 0 0 1 4.52 8.9A3.1 3.1 0 0 1 8.9 4.52A3.1 3.1 0 0 1 15.1 4.52A3.1 3.1 0 0 1 19.48 8.9A3.1 3.1 0 0 1 19.48 15.1Z" />
  </g>
  <path data-a="check" pathLength={1} d="m8.9 12.2 2.1 2.1 4.1-4.3" />
</>);

/** Computer use : le pointeur parcourt l'écran, revient sur sa cible et clique. */
export const ComputerIcon = drawn("computer", <>
  <rect x="3" y="4" width="18" height="12.5" rx="2.5" {...TONE} />
  <rect x="3" y="4" width="18" height="12.5" rx="2.5" />
  <path d="M12 16.5v3.5M8.5 20h7" />
  <circle data-a="click" cx="9.5" cy="7.8" r="2.6" strokeWidth={1.2} />
  <path data-a="pointer" d="m9.5 7.8 6.2 2.3-2.7 1.2-1.2 2.7Z" fill="currentColor" strokeWidth={1} />
</>);

/** Retouche : les curseurs glissent chacun à leur tour. */
export const SlidersIcon = drawn("sliders", <>
  <path d="M4 7h16M4 12h16M4 17h16" strokeOpacity={0.45} />
  <circle data-a="k1" cx="9" cy="7" r="2.1" {...SOLID} />
  <circle data-a="k2" cx="15" cy="12" r="2.1" {...SOLID} />
  <circle data-a="k3" cx="11" cy="17" r="2.1" {...SOLID} />
</>);

/** Image vers vidéo : le cercle se boucle, la lecture démarre. */
export const PlayIcon = drawn("play", <>
  {/* Un chemin qui part du haut : un attribut transform serait repris par le transform-origin du CSS et décalerait l'anneau. */}
  <path data-a="ring" pathLength={1} d="M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18" />
  <g data-a="tri">
    <path d="M10 8.5v7l5.5-3.5Z" {...TONE} />
    <path d="M10 8.5v7l5.5-3.5Z" />
  </g>
</>);

/** Lecture : le triangle part. */
export const StartIcon = drawn("start", <g data-a="tri">
  <path d="M8 5.25v13.5L19 12Z" {...TONE} />
  <path d="M8 5.25v13.5L19 12Z" />
</g>);

/** Pause : les deux barres se dressent l'une après l'autre. */
export const PauseIcon = drawn("pause", <>
  <g data-a="b1">
    <rect x="6" y="5" width="4.25" height="14" rx="1.5" {...TONE} />
    <rect x="6" y="5" width="4.25" height="14" rx="1.5" />
  </g>
  <g data-a="b2">
    <rect x="13.75" y="5" width="4.25" height="14" rx="1.5" {...TONE} />
    <rect x="13.75" y="5" width="4.25" height="14" rx="1.5" />
  </g>
</>);

/** Arrêt : le carré encaisse. */
export const StopIcon = drawn("stop", <g data-a="block">
  <rect x="6" y="6" width="12" height="12" rx="2.75" {...TONE} />
  <rect x="6" y="6" width="12" height="12" rx="2.75" />
</g>);

const speaker = <>
  <path d="M4 9.5h3.25L12 5.5v13l-4.75-4H4Z" {...TONE} />
  <path d="M4 9.5h3.25L12 5.5v13l-4.75-4H4Z" />
</>;

/** Volume fort : les deux ondes partent du haut-parleur. */
export const SpeakerHighIcon = drawn("speaker", <>
  {speaker}
  <path data-a="w1" pathLength={1} d="M15.25 9.5a3.5 3.5 0 0 1 0 5" />
  <path data-a="w2" pathLength={1} d="M17.75 6.75a7.25 7.25 0 0 1 0 10.5" />
</>);

/** Volume faible : une seule onde. */
export const SpeakerLowIcon = drawn("speaker", <>
  {speaker}
  <path data-a="w1" pathLength={1} d="M15.25 9.5a3.5 3.5 0 0 1 0 5" />
</>);

/** Son coupé : la croix se trace. */
export const SpeakerOffIcon = drawn("speaker", <>
  {speaker}
  <path data-a="w1" pathLength={1} d="m15.75 9.5 5 5" />
  <path data-a="w2" pathLength={1} d="m20.75 9.5-5 5" />
</>);

/** Chant de l'oiseau : les deux notes sautent. */
export const NotesIcon = drawn("notes", <g data-a="notes">
  <circle cx="6.75" cy="17.5" r="2.5" {...TONE} />
  <circle cx="16.75" cy="15.5" r="2.5" {...TONE} />
  <circle cx="6.75" cy="17.5" r="2.5" />
  <circle cx="16.75" cy="15.5" r="2.5" />
  <path d="M9.25 17.5V6.5l10-2v11" />
  <path d="m9.25 10.25 10-2" />
</g>);

/** Agent vocal : le chemin se trace jusqu'à son but. */
export const RouteIcon = drawn("route", <>
  <circle cx="4.5" cy="18.5" r="2" />
  <path data-a="road" pathLength={1} d="M6.5 18.5h8a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6h8" />
  <circle data-a="pin" cx="19.5" cy="6.5" r="2" {...SOLID} />
</>);

/** Classement : le podium monte, troisième, deuxième, premier, puis l'étoile. */
export const PodiumIcon = drawn("podium", <>
  <path d="M3 20.5h18" />
  <g data-a="p2"><rect x="4" y="12" width="5.5" height="8.5" rx="1" {...TONE} /><rect x="4" y="12" width="5.5" height="8.5" rx="1" /></g>
  <g data-a="p1"><rect x="9.5" y="7.5" width="5" height="13" rx="1" {...TONE} /><rect x="9.5" y="7.5" width="5" height="13" rx="1" /></g>
  <g data-a="p3"><rect x="14.5" y="14.5" width="5.5" height="6" rx="1" {...TONE} /><rect x="14.5" y="14.5" width="5.5" height="6" rx="1" /></g>
  <path data-a="star" d="M12 2.2q.25 1.55 1.8 1.8-1.55.25-1.8 1.8-.25-1.55-1.8-1.8 1.55-.25 1.8-1.8Z" {...SOLID} />
</>);

/** Comparer : le fléau penche d'un côté puis de l'autre. */
export const ScalesIcon = drawn("scales", <>
  <path d="M12 6v14M8.5 20h7" />
  <g data-a="beam">
    <path d="M5 7.5h14" />
    <circle cx="12" cy="5.2" r="1.2" {...SOLID} />
  </g>
  <g data-a="panL">
    <path d="M5 7.5 2.8 13.5M5 7.5l2.2 6" />
    <path d="M2.5 13.5a2.5 2.5 0 0 0 5 0Z" {...TONE} />
    <path d="M2.5 13.5a2.5 2.5 0 0 0 5 0Z" />
  </g>
  <g data-a="panR">
    <path d="M19 7.5l-2.2 6M19 7.5l2.2 6" />
    <path d="M16.5 13.5a2.5 2.5 0 0 0 5 0Z" {...TONE} />
    <path d="M16.5 13.5a2.5 2.5 0 0 0 5 0Z" />
  </g>
</>);

/** Exemples : les tirages se déploient comme un éventail. */
export const GalleryIcon = drawn("gallery", (id) => <>
  <defs>
    {/* Le tirage du fond est découpé par celui de devant, qui bouge avec lui. */}
    <mask id={`${id}-under`} maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
      <rect x="-4" y="-4" width="32" height="32" fill="white" />
      <rect data-a="front" x="1.8" y="6.8" width="16.4" height="14.4" rx="3" fill="black" />
    </mask>
  </defs>
  <g mask={`url(#${id}-under)`}>
    <rect data-a="back" x="7" y="3" width="14" height="11" rx="2" />
  </g>
  <g data-a="front">
    <rect x="3" y="8" width="14" height="12" rx="2" {...TONE} />
    <rect x="3" y="8" width="14" height="12" rx="2" />
    <path d="m5 17.5 3.2-3.2 2.8 2.8 1.6-1.6 2.6 2.6" />
  </g>
</>);

/** Tous les benchmarks, affichage en cartes : les tuiles se posent en tournant. */
export const TilesIcon = drawn("tiles", <>
  <g data-a="t1"><rect x="4" y="4" width="7" height="7" rx="2" {...TONE} /><rect x="4" y="4" width="7" height="7" rx="2" /></g>
  <rect data-a="t2" x="13" y="4" width="7" height="7" rx="2" />
  <rect data-a="t3" x="13" y="13" width="7" height="7" rx="2" />
  <rect data-a="t4" x="4" y="13" width="7" height="7" rx="2" />
</>);

/** À propos : le point tombe sur le i, qui s'écrit. */
export const InfoIcon = drawn("info", <>
  <circle cx="12" cy="12" r="9" {...TONE} />
  <circle cx="12" cy="12" r="9" />
  <path data-a="stem" pathLength={1} d="M12 11v5.5" />
  <circle data-a="dot" cx="12" cy="7.8" r="1.1" {...SOLID} />
</>);

/** Avis : quelqu'un écrit, les trois points ondulent. */
export const ChatIcon = drawn("chat", <>
  <path d="M12 4c5 0 9 3.4 9 7.5S17 19 12 19c-1.2 0-2.4-.2-3.4-.6L4 20l1.2-3.7C3.8 15 3 13.3 3 11.5 3 7.4 7 4 12 4Z" {...TONE} />
  <path d="M12 4c5 0 9 3.4 9 7.5S17 19 12 19c-1.2 0-2.4-.2-3.4-.6L4 20l1.2-3.7C3.8 15 3 13.3 3 11.5 3 7.4 7 4 12 4Z" />
  <circle data-a="d1" cx="8.5" cy="11.5" r="1.1" {...SOLID} />
  <circle data-a="d2" cx="12" cy="11.5" r="1.1" {...SOLID} />
  <circle data-a="d3" cx="15.5" cy="11.5" r="1.1" {...SOLID} />
</>);

/** Café : la vapeur monte de la tasse. */
export const CoffeeIcon = drawn("coffee", <>
  <path d="M5 10h11v4.5a5.5 5.5 0 0 1-5.5 5.5A5.5 5.5 0 0 1 5 14.5Z" {...TONE} />
  <path d="M5 10h11v4.5a5.5 5.5 0 0 1-5.5 5.5A5.5 5.5 0 0 1 5 14.5ZM16 11.5h1.5a2.5 2.5 0 0 1 0 5H16" />
  <path data-a="s1" pathLength={1} d="M8.5 7.5c-1-1 1-2 0-3.5" />
  <path data-a="s2" pathLength={1} d="M12.5 7.5c-1-1 1-2 0-3.5" />
</>);

/** Recherche : la loupe balaie, son reflet tourne. */
export const SearchIcon = drawn("search", <>
  <g data-a="lens">
    <circle cx="10.5" cy="10.5" r="6.5" {...TONE} />
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 5 5" />
    <path data-a="glint" d="M7.6 9.2a3.4 3.4 0 0 1 1.9-2" />
  </g>
</>);

/** Thème clair : les rayons s'étirent en tournant. */
export const SunIcon = drawn("sun", <>
  <g data-a="core">
    <circle cx="12" cy="12" r="4" {...TONE} />
    <circle cx="12" cy="12" r="4" />
  </g>
  <path data-a="rays" d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
</>);

/** Thème sombre : la lune se balance, les étoiles s'allument. */
export const MoonIcon = drawn("moon", <>
  <g data-a="moon">
    <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z" {...TONE} />
    <path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z" />
  </g>
  <path data-a="s1" d="M17 3q.25 1.5 1.75 1.75-1.5.25-1.75 1.75-.25-1.5-1.75-1.75Q16.75 4.5 17 3Z" {...SOLID} />
  <circle data-a="s2" cx="20.5" cy="9" r=".9" {...SOLID} />
</>);

/** Langue : le globe tourne sur son axe. */
export const GlobeIcon = drawn("globe", <>
  <circle cx="12" cy="12" r="9" {...TONE} />
  <circle cx="12" cy="12" r="9" />
  <path d="M3 12h18" />
  <ellipse data-a="m1" cx="12" cy="12" rx="4" ry="9" />
  <path data-a="m2" d="M12 3v18" />
</>);

/** Ajouter à la comparaison : la croix tourne en place. */
export const PlusDrawn = drawn("plus", <path data-a="plus" d="M12 5v14M5 12h14" />);

/** Comparé : la coche se trace. */
export const CheckDrawn = drawn("check", <path data-a="check" pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />);

/** Spéciaux, accès réservé : la clé entre et tourne. */
export const KeyIcon = drawn("key", <>
  <g data-a="key">
    <circle cx="7.5" cy="12" r="4" {...TONE} />
    <circle cx="7.5" cy="12" r="4" />
    <path d="M11.5 12H21" />
    <path data-a="bit" d="M17 12v3M20 12v2.5" />
  </g>
</>);

/** Trophée : la coupe se soulève et oscille, un éclat brille au-dessus. */
export const TrophyIcon = drawn("trophy", <>
  <g data-a="cup">
    <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z" {...TONE} />
    <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z" />
    <path d="M7.5 6H5v1.25a3 3 0 0 0 3 3M16.5 6H19v1.25a3 3 0 0 1-3 3" />
  </g>
  <path d="M12 14v3.5M9.5 17.5h5M8 20.5h8" />
  <path data-a="shine" d="M20 1.75v2.5M18.75 3h2.5" />
</>);

/** Lien sortant : la flèche file hors du cadre puis revient. */
export const ExternalIcon = drawn("external", <>
  <path d="M12 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19h11a1.5 1.5 0 0 0 1.5-1.5V12" />
  <g data-a="arrow">
    <path d="M14.5 4.5h5v5" />
    <path d="m19.5 4.5-8 8" />
  </g>
</>);

/** Nouvel An : la fusée éclate, ses traînées partent du centre. */
export const FireworkIcon = drawn("firework", <>
  <circle cx="12" cy="9.5" r="6" fill="currentColor" stroke="none" opacity=".12" />
  <path data-a="rays" d="M12 6.5V3M14.6 7.4l2.4-2.4M15 10.5h3.5M14.6 12.4l2.2 2.2M9.4 12.4l-2.2 2.2M9 10.5H5.5M9.4 7.4 7 5" />
  <path data-a="trail" d="M12 21v-7.5" />
</>);

/** Noël : le sapin se balance, son étoile scintille. */
export const FirIcon = drawn("fir", <>
  <g data-a="tree">
    <path d="M12 5.5 7.5 11H10l-4.5 6.5h13L14 11h2.5z" {...TONE} />
    <path d="M12 5.5 7.5 11H10l-4.5 6.5h13L14 11h2.5zM12 17.5V21" />
  </g>
  <path data-a="star" d="M12 1.5v3M10.5 3h3" />
</>);
