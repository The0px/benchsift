// Phosphor Icons (MIT), voir public/licenses/phosphor-icons.txt.
// Un seul point d'entrée : les noms historiques du site pointent vers Phosphor, en duotone pour les objets, au trait pour les gestes.
import { forwardRef, type ComponentType, type SVGProps } from "react";
import type { Icon as PhosphorIcon, IconWeight } from "@phosphor-icons/react";
import {
  ArrowRight as PhArrowRight,
  ArrowUp as PhArrowUp,
  ArrowsClockwise as PhArrowsClockwise,
  ArrowsDownUp as PhArrowsDownUp,
  BookOpenText as PhBookOpenText,
  Books as PhBooks,
  Brain as PhBrain,
  CaretDown as PhCaretDown,
  CaretLeft as PhCaretLeft,
  CaretRight as PhCaretRight,
  CaretUp as PhCaretUp,
  ChartBar as PhChartBar,
  Check as PhCheck,
  CircleNotch as PhCircleNotch,
  Coins as PhCoins,
  Cpu as PhCpu,
  CurrencyDollar as PhCurrencyDollar,
  Desktop as PhDesktop,
  Eye as PhEye,
  Gauge as PhGauge,
  Heart as PhHeart,
  House as PhHouse,
  Lightning as PhLightning,
  LinkSimple as PhLinkSimple,
  List as PhList,
  LockSimple as PhLockSimple,
  LockSimpleOpen as PhLockSimpleOpen,
  Path as PhPath,
  Pause as PhPause,
  Play as PhPlay,
  Plus as PhPlus,
  PuzzlePiece as PhPuzzlePiece,
  SortAscending as PhSortAscending,
  SortDescending as PhSortDescending,
  Timer as PhTimer,
  TrendUp as PhTrendUp,
  Warning as PhWarning,
  X as PhX,
} from "@phosphor-icons/react/dist/ssr";

export type RuneIconProps = SVGProps<SVGSVGElement> & { size?: number | string; weight?: IconWeight };
export type RuneIcon = ComponentType<RuneIconProps>;

// Les icônes qui jouent leur sujet au survol sont dessinées pour le site.
export { ChatIcon as MessageSquarePlus, ClapperIcon as Video, CodeIcon, CoffeeIcon as Coffee, InfoIcon as Info, MoonIcon as Moon, PictureIcon as ImageIcon, PodiumIcon as Ranking, ScalesIcon as GitCompareArrows, SearchIcon as Search, ShieldIcon as Shield, SlidersIcon as SlidersHorizontal, SparkleIcon as Sparkle, SunIcon as Sun, TableIcon, TextIcon as Type, TilesIcon as Boxes, TilesIcon as PanelsTopLeft, TranscriptIcon as Captions, WaveIcon as AudioLines, CurveIcon, GaugeIcon, PriceTagIcon, PlayIcon as PlayCircle, RouteIcon as RoutePath, GalleryIcon, MicIcon as Mic, GlobeIcon, KeyIcon, DownloadIcon as Download, PlusDrawn, CheckDrawn, TrophyIcon as Trophy, ExternalIcon as ExternalLink, FirIcon, FireworkIcon } from "@/components/animated-icons";

function icon(Source: PhosphorIcon, weight: IconWeight): RuneIcon {
  const Wrapped = forwardRef<SVGSVGElement, RuneIconProps>(function SiteIcon({ size = 24, weight: chosen, ...props }, ref) {
    return (
      <Source ref={ref} size={size} weight={chosen ?? weight} aria-hidden="true" focusable="false" {...(props as object)} />
    );
  });
  Wrapped.displayName = `Icon(${Source.displayName ?? "Phosphor"})`;
  return Wrapped as RuneIcon;
}

export const Link2 = icon(PhLinkSimple, "regular");
export const Play = icon(PhPlay, "duotone");
export const Pause = icon(PhPause, "duotone");
export const ArrowRight = icon(PhArrowRight, "regular");
export const ArrowUp = icon(PhArrowUp, "regular");
export const ArrowUpDown = icon(PhArrowsDownUp, "regular");
export const SortDescending = icon(PhSortDescending, "regular");
export const SortAscending = icon(PhSortAscending, "regular");
export const BarChart3 = icon(PhChartBar, "duotone");
export const Blocks = icon(PhPuzzlePiece, "duotone");
export const BookOpen = icon(PhBookOpenText, "duotone");
export const Brain = icon(PhBrain, "duotone");
export const Desktop = icon(PhDesktop, "duotone");
export const Check = icon(PhCheck, "regular");
export const CheckIcon = icon(PhCheck, "regular");
export const ChevronDown = icon(PhCaretDown, "regular");
export const ChevronDownIcon = icon(PhCaretDown, "regular");
export const ChevronLeft = icon(PhCaretLeft, "regular");
export const ChevronRight = icon(PhCaretRight, "regular");
export const ChevronUpIcon = icon(PhCaretUp, "regular");
export const CircleDollarSign = icon(PhCoins, "duotone");
export const Cpu = icon(PhCpu, "duotone");
export const DollarSign = icon(PhCurrencyDollar, "duotone");
export const Gauge = icon(PhGauge, "duotone");
export const Heart = icon(PhHeart, "duotone");
export const Home = icon(PhHouse, "duotone");
export const LibraryBig = icon(PhBooks, "duotone");
export const Loader2 = icon(PhCircleNotch, "regular");
export const Lock = icon(PhLockSimple, "duotone");
export const Menu = icon(PhList, "regular");
export const Plus = icon(PhPlus, "regular");
export const RefreshCw = icon(PhArrowsClockwise, "regular");
export const Route = icon(PhPath, "duotone");
export const Timer = icon(PhTimer, "duotone");
export const TrendingUp = icon(PhTrendUp, "duotone");
export const TriangleAlert = icon(PhWarning, "duotone");
export const Unlock = icon(PhLockSimpleOpen, "duotone");
export const X = icon(PhX, "regular");
export const Zap = icon(PhLightning, "duotone");
export const Eye = icon(PhEye, "duotone");
