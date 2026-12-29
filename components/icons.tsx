// Phosphor Icons (MIT), voir public/licenses/phosphor-icons.txt.
// Un seul point d'entrée : les noms historiques du site pointent vers Phosphor, en duotone pour les objets, au trait pour les gestes.
import { forwardRef, type ComponentType, type SVGProps } from "react";
import { paths } from "./phosphor-paths";

export type RuneIconProps = SVGProps<SVGSVGElement> & { size?: number | string };
export type RuneIcon = ComponentType<RuneIconProps>;

// Les icônes qui jouent leur sujet au survol sont dessinées pour le site.
export { ChatIcon as MessageSquarePlus, ClapperIcon as Video, CodeIcon, CoffeeIcon as Coffee, ComputerIcon as Desktop, InfoIcon as Info, MoonIcon as Moon, PictureIcon as ImageIcon, PodiumIcon as Ranking, ScalesIcon as GitCompareArrows, SearchIcon as Search, ShieldIcon as Shield, SlidersIcon as SlidersHorizontal, SparkleIcon as Sparkle, SunIcon as Sun, TextIcon as Type, TilesIcon as Boxes, TilesIcon as PanelsTopLeft, TranscriptIcon as Captions, WaveIcon as AudioLines, CurveIcon, GaugeIcon, PriceTagIcon, PlayIcon as PlayCircle, RouteIcon as RoutePath, GalleryIcon, MicIcon as Mic, GlobeIcon, KeyIcon, PlusDrawn, CheckDrawn, TrophyIcon as Trophy, ExternalIcon as ExternalLink, FirIcon, FireworkIcon, VinylIcon } from "@/components/animated-icons";

/* @__NO_SIDE_EFFECTS__ */
function icon(name: keyof typeof paths): RuneIcon {
  const [path, shade] = paths[name];
  const Wrapped = forwardRef<SVGSVGElement, RuneIconProps>(function SiteIcon(
    { size = 24, color = "currentColor", children, ...props }, ref,
  ) {
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size}
        fill={color} viewBox="0 0 256 256" aria-hidden="true" focusable="false" {...props}>
        {children}
        {shade && <path d={shade} opacity={0.2} />}
        <path d={path} />
      </svg>
    );
  });
  Wrapped.displayName = `Icon(${name})`;
  return Wrapped;
}

export const Link2 = icon("LinkSimple");
export const Play = icon("Play");
export const Pause = icon("Pause");
export const SpeakerHigh = icon("SpeakerHigh");
export const SpeakerLow = icon("SpeakerLow");
export const SpeakerSlash = icon("SpeakerSlash");
export const MusicNotes = icon("MusicNotes");
export const Stop = icon("Stop");
export const ArrowRight = icon("ArrowRight");
export const ArrowUp = icon("ArrowUp");
export const ArrowUpDown = icon("ArrowsDownUp");
export const BarChart3 = icon("ChartBar");
export const Blocks = icon("PuzzlePiece");
export const BookOpen = icon("BookOpenText");
export const Brain = icon("Brain");
export const Check = icon("Check");
export { Check as CheckIcon };
export const ChevronDown = icon("CaretDown");
export { ChevronDown as ChevronDownIcon };
export const ChevronLeft = icon("CaretLeft");
export const ChevronRight = icon("CaretRight");
export const ChevronUpIcon = icon("CaretUp");
export const CircleDollarSign = icon("Coins");
export const Cpu = icon("Cpu");
export const DollarSign = icon("CurrencyDollar");
export const Gauge = icon("Gauge");
export const Heart = icon("Heart");
export const Home = icon("House");
export const Loader2 = icon("CircleNotch");
export const Lock = icon("LockSimple");
export const Menu = icon("List");
export const Plus = icon("Plus");
export const RefreshCw = icon("ArrowsClockwise");
export const Route = icon("Path");
export const TrendingUp = icon("TrendUp");
export const TriangleAlert = icon("Warning");
export const Unlock = icon("LockSimpleOpen");
export const X = icon("X");
export const Zap = icon("Lightning");
export const Eye = icon("Eye");
