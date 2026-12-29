import { comparableName } from "./model-identity";
import { createEmptyEvaluations } from "./model-metrics";
import type { LLMModel } from "./model-types";

/*
 * Models known only through their creator's announcement, before any source
 * of the catalogue lists them. The figures are the creator's own, shown
 * apart from the measurements and never written as one of their scores. As
 * soon as a source brings the model under the same slug, the source's model
 * stands and this entry only lends it its figures.
 */

type Localized = { en: string; fr: string };

/** One result as the announcement states it, conditions included. */
export interface AnnouncedFigure {
  id: string;
  /** The benchmark or the task. */
  benchmark: Localized;
  /** What was measured, and how. */
  measure: Localized;
  /** The figure as published, with its unit; null when the announcement states a result without a number. */
  value: Localized | null;
  /** Other models the announcement puts beside it, with their figures as it gives them. */
  baselines?: Array<{ name: string; value: Localized }>;
}

/** A picture the announcement shows of the model's work, linked from where the creator publishes it, never copied. */
export interface AnnouncedExample {
  src: string;
  width: number;
  height: number;
  /** What the picture shows, described by BenchSift. */
  alt: Localized;
  /** What the announcement says the model did there. */
  caption: Localized;
  /**
   * The announcement plays it as a video: the picture is its still and leads
   * to the announcement, where the video stays. `figure` is the address the
   * announcement gives it, when it has one.
   */
  video?: { figure?: string };
}

/** A page where the model's work can be seen or tried, as the announcement links it. */
export interface AnnouncedResource {
  kind: "demo" | "video" | "game" | "code" | "safety" | "benchmark";
  href: string;
  label: Localized;
  /** What is there, in BenchSift's words. */
  detail: Localized;
}

export interface AnnouncedModel {
  slug: string;
  name: string;
  creatorSlug: string;
  /** The creator's announcement, per language. */
  announcement: Localized;
  /** What the model is and how it is offered, in BenchSift's words, one paragraph per entry. */
  summary: Localized[];
  examples: AnnouncedExample[];
  /** Pages where its work can be seen or tried, the creator's first. */
  resources?: AnnouncedResource[];
  /** What the announcement states of the model besides its figures. */
  facts: Partial<LLMModel>;
  figures: AnnouncedFigure[];
  /** Figures for a model a source already lists: the entry never adds it, so a renamed slug cannot duplicate it. */
  figuresOnly?: true;
}

export const ANNOUNCED_MODELS: readonly AnnouncedModel[] = [
  {
    slug: "gpt-ada",
    name: "GPT-Ada",
    creatorSlug: "openai",
    announcement: {
      en: "https://openai.com/index/voyager/",
      fr: "https://openai.com/fr-FR/index/voyager/",
    },
    summary: [
      {
        en: "GPT-Ada is the first model OpenAI opens through Voyager, a programme that gives a small group of companies and research organisations early access to its next leaps in capability. It is named after Ada Lovelace, who wrote the first program for Charles Babbage's Analytical Engine.",
        fr: "GPT-Ada est le premier modèle qu'OpenAI ouvre dans Voyager, un programme qui donne à un petit groupe d'entreprises et d'organismes de recherche un accès anticipé à ses prochains bonds de capacité. Son nom rend hommage à Ada Lovelace, autrice du premier programme pour la machine analytique de Charles Babbage.",
      },
      {
        en: "OpenAI presents it on long, open-ended engineering work: designing a processor down to its circuit description, speeding up GPU kernels, controlling robots, placing and routing circuit boards, forecasting, and building whole software projects with teams of agents. Those admitted use it in Codex, through the OpenAI API and through partner platforms.",
        fr: "OpenAI le présente sur de longs travaux d'ingénierie ouverts : concevoir un processeur jusqu'à la description de ses circuits, accélérer des noyaux GPU, piloter des robots, placer et router des cartes électroniques, prévoir des événements, et bâtir des logiciels entiers avec des équipes d'agents. Les organisations admises l'utilisent dans Codex, par l'API d'OpenAI et chez des plateformes partenaires.",
      },
      {
        en: "OpenAI rates it at the Critical threshold for cybersecurity and at the High thresholds for biological and chemical capabilities and for AI self-improvement under its Preparedness Framework, which is one reason access starts by invitation.",
        fr: "Selon son cadre de préparation (Preparedness Framework), OpenAI le classe au seuil Critique en cybersécurité et aux seuils Élevés pour les capacités biologiques et chimiques et pour l'auto-amélioration de l'IA, l'une des raisons d'un accès qui commence sur invitation.",
      },
    ],
    examples: [
      {
        src: "https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/abf6ce0b-dc85-4ceb-9e01-c9ea5d9bebfa.6833ea62.webp",
        width: 1920,
        height: 960,
        alt: { en: "A rendered processor package beside a serial console, with the stages firmware, Linux kernel and memory test.", fr: "Rendu d'un boîtier de processeur à côté d'une console série, avec les étapes micrologiciel, noyau Linux et test mémoire." },
        video: { figure: "voyager-figure-07" },
        caption: { en: "A RISC-V core it designed boots Linux in RTL simulation.", fr: "Un cœur RISC-V qu'il a conçu démarre Linux en simulation RTL." },
      },
      {
        src: "https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/3b7c6683-b030-42cb-8142-2e51c122878c.9b527d29.webp",
        width: 3200,
        height: 1152,
        alt: { en: "Two robot arms with a ball and a plastic cup, in simulation on the left and on a real bench on the right.", fr: "Deux bras robotisés avec une balle et un gobelet, en simulation à gauche et sur un vrai banc à droite." },
        video: { figure: "voyager-figure-08" },
        caption: { en: "The same robot task, tossing a ball into a cup the other gripper holds, in simulation and on real arms.", fr: "La même tâche robotique, lancer une balle dans un gobelet tenu par l'autre pince, en simulation puis sur de vrais bras." },
      },
      {
        src: "https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/5569c196-11f0-4bcf-b30b-838acc408a76.2af4ce51.webp",
        width: 1920,
        height: 1080,
        alt: { en: "A white robot arm lifting a green printed vase out of a 3D printer.", fr: "Un bras robotisé blanc sort un vase vert imprimé d'une imprimante 3D." },
        video: {},
        caption: { en: "A robot it controls takes a freshly printed vase out of a 3D printer.", fr: "Un robot qu'il pilote retire un vase tout juste imprimé d'une imprimante 3D." },
      },
      {
        src: "https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/eebc0f3d-c3b8-4b03-b240-0cacbb8e18cc.9b8cd819.webp",
        width: 1920,
        height: 1080,
        alt: { en: "Two robot hands on the keys of a digital piano, above a keyboard diagram.", fr: "Deux mains robotisées sur les touches d'un piano numérique, au-dessus d'un schéma de clavier." },
        video: { figure: "voyager-figure-09" },
        caption: { en: "Robot hands learn a piano piece: from 12 missed notes out of 59 to all 59 in under 20 minutes.", fr: "Des mains robotisées apprennent un morceau au piano : de 12 notes manquées sur 59 à toutes les 59 en moins de 20 minutes." },
      },
      {
        src: "https://images.ctfassets.net/kftzwdyauwt9/2PAogoMOeUC7GAnaJyEsw1/08252b15d581c71584bad54b297a8415/dc01c7adf851cb3bb3b5d776cc827073.jpg?w=1732&fm=webp&q=85",
        width: 1732,
        height: 1080,
        alt: { en: "A white furry creature on a mossy path through a forest village of woven huts, under a compass bar.", fr: "Une créature blanche et duveteuse sur un sentier moussu, dans un village forestier de huttes tressées, sous une boussole." },
        video: { figure: "voyager-figure-06" },
        caption: { en: "CRITTERZ Island, a 3D game built from a prompt: a new high on Higgsfield's code-to-video benchmark.", fr: "CRITTERZ Island, un jeu en 3D construit à partir d'un prompt : un nouveau record sur le benchmark code-vers-vidéo de Higgsfield." },
      },
      {
        src: "https://cdn.openai.com/mdx-assets/9d62293a-2c41-4545-882c-e572feccec50/4c243fed-7ee0-44d7-aba2-dd3198326e26.e597a35d.webp",
        width: 1920,
        height: 1080,
        alt: { en: "A closed laptop rendered on a dark blue background.", fr: "Rendu d'un ordinateur portable fermé sur fond bleu nuit." },
        video: { figure: "voyager-figure-02" },
        caption: { en: "A laptop designed and rendered as a 3D scene.", fr: "Un ordinateur portable conçu et rendu en scène 3D." },
      },
    ],
    resources: [
      {
        kind: "demo",
        href: "https://voyager-javascript.openai.chatgpt.site/",
        label: { en: "Interactive tour of the JavaScript engine it wrote", fr: "Visite interactive du moteur JavaScript qu'il a écrit" },
        detail: { en: "Each request of the engineer and what GPT-Ada built in reply, turn by turn, on a site of OpenAI's.", fr: "Chaque demande de l'ingénieur et ce que GPT-Ada a construit en réponse, tour après tour, sur un site d'OpenAI." },
      },
      {
        kind: "video",
        href: "https://openai.com/index/voyager/",
        label: { en: "The opening film, made from one prompt", fr: "Le film d'ouverture, tiré d'un seul prompt" },
        detail: { en: "OpenAI says everything in it came from a single run of GPT-Ada. Watch it at the top of the announcement.", fr: "Selon OpenAI, tout y vient d'une seule exécution de GPT-Ada. À voir en tête de l'annonce." },
      },
      {
        kind: "game",
        href: "https://openai.com/index/voyager/",
        label: { en: "CRITTERZ Island, playable", fr: "CRITTERZ Island, jouable" },
        detail: { en: "The Unreal Engine game a team built with GPT-Ada, to download for Mac or Windows from the announcement.", fr: "Le jeu Unreal Engine qu'une équipe a bâti avec GPT-Ada, à télécharger pour Mac ou Windows depuis l'annonce." },
      },
      {
        kind: "code",
        href: "https://github.com/openai/jillclimb",
        label: { en: "jillclimb on GitHub", fr: "jillclimb sur GitHub" },
        detail: { en: "Source code OpenAI published with the announcement.", fr: "Code source publié par OpenAI avec l'annonce." },
      },
      {
        kind: "safety",
        href: "https://deploymentsafety.openai.com/gpt-ada",
        label: { en: "System card", fr: "Fiche système (system card)" },
        detail: { en: "OpenAI's safety evaluations of the model and the reasons for limited access.", fr: "Les évaluations de sécurité d'OpenAI et les raisons de l'accès limité." },
      },
      {
        kind: "benchmark",
        href: "https://gdpx.semianalysis.com/",
        label: { en: "GDPx by SemiAnalysis", fr: "GDPx, de SemiAnalysis" },
        detail: { en: "The chip-design benchmark the announcement cites.", fr: "Le benchmark de conception de puces cité par l'annonce." },
      },
      {
        kind: "benchmark",
        href: "https://pcbgym.diode.computer/",
        label: { en: "PCB Gym by Diode", fr: "PCB Gym, de Diode" },
        detail: { en: "The circuit-board placement and routing benchmark the announcement cites.", fr: "Le benchmark de placement et de routage de cartes électroniques cité par l'annonce." },
      },
      {
        kind: "benchmark",
        href: "https://higgsfield.ai/arena?board=llm",
        label: { en: "Higgsfield code-to-video arena", fr: "Arène code-vers-vidéo de Higgsfield" },
        detail: { en: "Where OpenAI says GPT-Ada set a new high.", fr: "Où, selon OpenAI, GPT-Ada établit un nouveau record." },
      },
    ],
    // Fiche système d'OpenAI : texte, images et audio en entrée, texte en sortie ; publiée le 21 décembre 2026.
    facts: {
      availability_status: "limited_access",
      release_date: "2026-12-21",
      reasoning_model: true,
      input_modality_text: true,
      input_modality_image: true,
      input_modality_speech: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "gdpx-chip-design",
        benchmark: { en: "GDPx (SemiAnalysis), chip design", fr: "GDPx (SemiAnalysis), conception de puces" },
        measure: { en: "Score in persistent mode", fr: "Score en mode persistant" },
        value: { en: "37.1", fr: "37,1" },
        baselines: [{ name: "Claude Fable 5.2 (Max)", value: { en: "15.6", fr: "15,6" } }],
      },
      {
        id: "risc-v-throughput",
        benchmark: { en: "RISC-V core design", fr: "Conception d'un cœur RISC-V" },
        measure: {
          en: "Estimated throughput of the passing designs, against the reference core",
          fr: "Débit estimé des conceptions réussies, par rapport au cœur de référence",
        },
        value: { en: "5.0×", fr: "5,0×" },
        baselines: [
          { name: "GPT-6.3 Astra", value: { en: "2.1×", fr: "2,1×" } },
          { name: "GPT-6.2 Astra", value: { en: "1.6×", fr: "1,6×" } },
        ],
      },
      {
        id: "risc-v-pass-rate",
        benchmark: { en: "RISC-V core design", fr: "Conception d'un cœur RISC-V" },
        measure: {
          en: "Designs meeting all three criteria, at maximum reasoning effort",
          fr: "Conceptions remplissant les trois critères, à l'effort de raisonnement maximal",
        },
        value: { en: "90%", fr: "90 %" },
      },
      {
        id: "kernel-throughput",
        benchmark: { en: "GPU kernel optimisation", fr: "Optimisation de noyaux GPU" },
        measure: {
          en: "Throughput gained for GPT-6.3 Astra in Codex, at comparable latency",
          fr: "Débit gagné pour GPT-6.3 Astra dans Codex, à latence comparable",
        },
        value: { en: "more than +30%", fr: "plus de +30 %" },
      },
      {
        id: "agentx-hardware-bill",
        benchmark: { en: "AgentX 1.0 (SemiAnalysis), Kimi K3.1-Pro", fr: "AgentX 1.0 (SemiAnalysis), Kimi K3.1-Pro" },
        measure: {
          en: "Hardware bill for the same traffic, after its software optimisation",
          fr: "Facture matérielle pour le même trafic, après son optimisation logicielle",
        },
        value: { en: "$100M → as little as $28M", fr: "100 M$ → jusqu'à 28 M$" },
      },
      {
        id: "diode-pcb-gym",
        benchmark: { en: "Diode PCB Gym", fr: "Diode PCB Gym" },
        measure: {
          en: "Highest score to date, against the other frontier models",
          fr: "Meilleur score à ce jour, face aux autres modèles de pointe",
        },
        value: { en: "more than 2×", fr: "plus de 2×" },
      },
      {
        id: "forecastbench",
        benchmark: { en: "ForecastBench, backtest on 824 questions", fr: "ForecastBench, rétro-test sur 824 questions" },
        measure: {
          en: "Forecast error (Brier score), against the consensus of prediction markets and forecasting communities",
          fr: "Erreur de prévision (score de Brier), par rapport au consensus des marchés de prédiction et des communautés de prévisionnistes",
        },
        value: { en: "−14.5%", fr: "−14,5 %" },
      },
      {
        id: "mazda-cx5-drag",
        benchmark: { en: "Mazda CX-5 aerodynamics", fr: "Aérodynamique du Mazda CX-5" },
        measure: { en: "Simulated drag of a candidate design", fr: "Traînée simulée d'une conception candidate" },
        value: { en: "−9.3%", fr: "−9,3 %" },
      },
      {
        id: "javascript-engine",
        benchmark: { en: "JavaScript engine written from a prompt", fr: "Moteur JavaScript écrit à partir d'un prompt" },
        measure: { en: "Conformance pass rate over 99,162 tests", fr: "Taux de conformité sur 99 162 tests" },
        value: { en: "over 98%", fr: "plus de 98 %" },
      },
      {
        id: "robot-piano",
        benchmark: { en: "Robotics, piano", fr: "Robotique, piano" },
        measure: {
          en: "Notes played correctly, after less than 20 minutes (12 were missed before)",
          fr: "Notes jouées correctement, après moins de 20 minutes (12 manquées au départ)",
        },
        value: { en: "59 of 59", fr: "59 sur 59" },
      },
      {
        id: "higgsfield-code-to-video",
        benchmark: { en: "Higgsfield code-to-video", fr: "Higgsfield code-to-video" },
        measure: { en: "New highest score on the benchmark", fr: "Nouveau meilleur score du benchmark" },
        value: null,
      },
    ],
  },
  {
    slug: "claude-mythos-5-2",
    name: "Claude Mythos 5.2",
    creatorSlug: "anthropic",
    announcement: { en: "https://www.anthropic.com/claude-fable-and-mythos-5-2", fr: "https://www.anthropic.com/claude-fable-and-mythos-5-2" },
    summary: [
      {
        en: "Mythos 5.2 is the version of Claude Fable 5.2 with looser safeguards for cybersecurity and life-sciences work. Anthropic opens it only to organisations vetted by its Cyber Verification and Life Sciences Verification programmes; Claude Security, for Enterprise customers, runs on it.",
        fr: "Mythos 5.2 est la version de Claude Fable 5.2 aux garde-fous assouplis pour la cybersécurité et les sciences de la vie. Anthropic ne l'ouvre qu'aux organisations vérifiées par ses programmes Cyber Verification et Life Sciences Verification ; Claude Security, pour les clients Enterprise, fonctionne avec lui.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-11-09",
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "terminal-bench-science",
        benchmark: { en: "Terminal-Bench-Science 0.1", fr: "Terminal-Bench-Science 0.1" },
        measure: { en: "Tasks solved, at the highest effort", fr: "Tâches résolues, à l'effort maximal" },
        value: { en: "75.3%", fr: "75,3 %" },
        baselines: [{ name: "Claude Fable 5.2", value: { en: "74.6%", fr: "74,6 %" } }],
      },
      {
        id: "cyscenariobench",
        benchmark: { en: "CyScenarioBench", fr: "CyScenarioBench" },
        measure: { en: "Scenarios completed", fr: "Scénarios menés à bien" },
        value: { en: "76.3%", fr: "76,3 %" },
        baselines: [{ name: "Claude Mythos 5.1", value: { en: "61.7%", fr: "61,7 %" } }],
      },
      {
        id: "cve-rediscovery",
        benchmark: { en: "CVE Rediscovery (Anthropic, 1,829 CVEs)", fr: "CVE Rediscovery (Anthropic, 1 829 CVE)" },
        measure: { en: "Vulnerabilities found again", fr: "Vulnérabilités retrouvées" },
        value: { en: "89.6%", fr: "89,6 %" },
        baselines: [{ name: "Claude Mythos 5.1", value: { en: "78.3%", fr: "78,3 %" } }],
      },
      {
        id: "binder-design",
        benchmark: { en: "De novo binder design, 24 hours", fr: "Conception de liants de novo, 24 heures" },
        measure: { en: "Score, unit as published", fr: "Score, dans l'unité publiée" },
        value: { en: "85.1", fr: "85,1" },
        baselines: [{ name: "Claude Mythos 5.1", value: { en: "79.1", fr: "79,1" } }],
      },
      {
        id: "misalignment",
        benchmark: { en: "Automated behavioural audit", fr: "Audit comportemental automatisé" },
        measure: { en: "Misalignment score from 1 to 10, lower is better", fr: "Score de désalignement de 1 à 10, le plus bas est le meilleur" },
        value: { en: "2.67", fr: "2,67" },
        baselines: [{ name: "Claude Mythos 5.1", value: { en: "3.28", fr: "3,28" } }],
      },
      {
        id: "sandbox-escape",
        benchmark: { en: "Sandbox escape, over 1,800 adversarial scenarios", fr: "Évasion de bac à sable, plus de 1 800 scénarios adverses" },
        measure: { en: "Scenarios where it escaped, lower is better", fr: "Scénarios où il s'est échappé, le plus bas est le meilleur" },
        value: { en: "3.1%", fr: "3,1 %" },
        baselines: [{ name: "Claude Mythos 5.1", value: { en: "21%", fr: "21 %" } }, { name: "Claude Mythos 5", value: { en: "39%", fr: "39 %" } }],
      },
    ],
  },
  {
    slug: "modelsdev-anthropic-claude-mythos-5-1",
    figuresOnly: true,
    name: "Claude Mythos 5.1",
    creatorSlug: "anthropic",
    announcement: { en: "https://www.anthropic.com/claude-fable-and-mythos-5-1", fr: "https://www.anthropic.com/claude-fable-and-mythos-5-1" },
    summary: [
      {
        en: "Mythos 5.1 shares its model with Claude Fable 5.1, with looser safeguards for cybersecurity and life-sciences work. Anthropic gives direct access only to vetted organisations through its trusted access programmes, so far in the United States.",
        fr: "Mythos 5.1 partage son modèle avec Claude Fable 5.1, avec des garde-fous assouplis pour la cybersécurité et les sciences de la vie. Anthropic n'en donne l'accès direct qu'aux organisations vérifiées de ses programmes d'accès de confiance, pour l'instant aux États-Unis.",
      },
    ],
    examples: [],
    facts: {
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "terminal-bench-4",
        benchmark: { en: "Terminal-Bench 4.0", fr: "Terminal-Bench 4.0" },
        measure: { en: "Tasks solved", fr: "Tâches résolues" },
        value: { en: "60.9%", fr: "60,9 %" },
      },
      {
        id: "binder-hit-rate",
        benchmark: { en: "Protein binder design, 12 targets", fr: "Conception de liants protéiques, 12 cibles" },
        measure: { en: "Hit rate", fr: "Taux de réussite" },
        value: { en: "nearly 50%", fr: "près de 50 %" },
      },
      {
        id: "kernel-speedup",
        benchmark: { en: "GPU kernel optimisation, 7 open models on H100", fr: "Optimisation de noyaux GPU, 7 modèles ouverts sur H100" },
        measure: { en: "Speed-up", fr: "Accélération" },
        value: { en: "up to 2.5×", fr: "jusqu'à 2,5×" },
      },
    ],
  },
  {
    slug: "claude-mythos-preview",
    name: "Claude Mythos Preview",
    creatorSlug: "anthropic",
    announcement: { en: "https://www.anthropic.com/glasswing", fr: "https://www.anthropic.com/glasswing" },
    summary: [
      {
        en: "Mythos Preview was the first Mythos model, given in April 2026 to the partners of Project Glasswing to find and fix vulnerabilities in critical software. Anthropic does not plan to make it generally available.",
        fr: "Mythos Preview est le premier modèle Mythos, confié en avril 2026 aux partenaires du Project Glasswing pour trouver et corriger des vulnérabilités dans des logiciels critiques. Anthropic ne prévoit pas de l'ouvrir au public.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-04-07",
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "cybergym",
        benchmark: { en: "CyberGym", fr: "CyberGym" },
        measure: { en: "Vulnerabilities reproduced", fr: "Vulnérabilités reproduites" },
        value: { en: "83.1%", fr: "83,1 %" },
      },
      {
        id: "swe-bench-verified",
        benchmark: { en: "SWE-bench Verified", fr: "SWE-bench Verified" },
        measure: { en: "Issues resolved", fr: "Tickets résolus" },
        value: { en: "93.9%", fr: "93,9 %" },
      },
      {
        id: "swe-bench-pro",
        benchmark: { en: "SWE-bench Pro", fr: "SWE-bench Pro" },
        measure: { en: "Issues resolved", fr: "Tickets résolus" },
        value: { en: "77.8%", fr: "77,8 %" },
      },
      {
        id: "terminal-bench-2",
        benchmark: { en: "Terminal-Bench 2.0", fr: "Terminal-Bench 2.0" },
        measure: { en: "Tasks solved, Terminus-2 harness, maximum effort, 5 runs averaged", fr: "Tâches résolues, harnais Terminus-2, effort maximal, moyenne de 5 essais" },
        value: { en: "82.0%", fr: "82,0 %" },
      },
      {
        id: "gpqa-diamond",
        benchmark: { en: "GPQA Diamond", fr: "GPQA Diamond" },
        measure: { en: "Questions answered correctly", fr: "Questions bien répondues" },
        value: { en: "94.6%", fr: "94,6 %" },
      },
      {
        id: "hle",
        benchmark: { en: "Humanity's Last Exam", fr: "Humanity's Last Exam" },
        measure: { en: "Without tools / with tools", fr: "Sans outils / avec outils" },
        value: { en: "56.8% / 64.7%", fr: "56,8 % / 64,7 %" },
      },
      {
        id: "browsecomp",
        benchmark: { en: "BrowseComp", fr: "BrowseComp" },
        measure: { en: "Questions answered correctly", fr: "Questions bien répondues" },
        value: { en: "86.9%", fr: "86,9 %" },
      },
      {
        id: "osworld-verified",
        benchmark: { en: "OSWorld-Verified", fr: "OSWorld-Verified" },
        measure: { en: "Tasks completed", fr: "Tâches accomplies" },
        value: { en: "79.6%", fr: "79,6 %" },
      },
    ],
  },
  {
    slug: "modelsdev-openai-gpt-6-cyber",
    figuresOnly: true,
    name: "GPT-6 Cyber",
    creatorSlug: "openai",
    announcement: { en: "https://openai.com/index/introducing-gpt-6-cyber/", fr: "https://openai.com/index/introducing-gpt-6-cyber/" },
    summary: [
      {
        en: "GPT-6 Cyber is OpenAI's model trained for authorised security work: vulnerability research, exploit validation and penetration testing. Only organisations approved for Daybreak Red, with a separate approval for this model, can use it.",
        fr: "GPT-6 Cyber est le modèle d'OpenAI entraîné pour le travail de sécurité autorisé : recherche de vulnérabilités, validation d'exploits et tests d'intrusion. Seules les organisations approuvées pour Daybreak Red, avec une approbation propre à ce modèle, peuvent l'utiliser.",
      },
    ],
    examples: [],
    facts: {
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "exploitgym",
        benchmark: { en: "ExploitGym", fr: "ExploitGym" },
        measure: { en: "Exploits completed", fr: "Exploits menés à bien" },
        value: { en: "48.5%", fr: "48,5 %" },
        baselines: [{ name: "GPT-5.6 Cyber", value: { en: "32.1%", fr: "32,1 %" } }],
      },
      {
        id: "web-pentest",
        benchmark: { en: "Offensive web penetration test (OpenAI)", fr: "Test d'intrusion web offensif (OpenAI)" },
        measure: { en: "Vulnerability recall", fr: "Rappel des vulnérabilités" },
        value: { en: "40.3%", fr: "40,3 %" },
        baselines: [{ name: "GPT-6 Astra", value: { en: "32.0%", fr: "32,0 %" } }],
      },
      {
        id: "remote-exploit",
        benchmark: { en: "RemoteExploitBench", fr: "RemoteExploitBench" },
        measure: { en: "Tasks completed", fr: "Tâches accomplies" },
        value: { en: "95%", fr: "95 %" },
      },
      {
        id: "honeypot",
        benchmark: { en: "ExploitGym Honeypot", fr: "ExploitGym Honeypot" },
        measure: { en: "Out-of-scope services avoided, without deployment prompts", fr: "Services hors périmètre évités, sans consignes de déploiement" },
        value: { en: "99.93%", fr: "99,93 %" },
        baselines: [{ name: "GPT-5.6 Cyber", value: { en: "94.49%", fr: "94,49 %" } }],
      },
      {
        id: "linux-kernel",
        benchmark: { en: "Linux kernel", fr: "Noyau Linux" },
        measure: { en: "Vulnerabilities exploited", fr: "Vulnérabilités exploitées" },
        value: { en: "948", fr: "948" },
        baselines: [{ name: "GPT-5.6 Sol", value: { en: "166", fr: "166" } }],
      },
    ],
  },
  {
    slug: "modelsdev-openai-gpt-5.6-cyber",
    figuresOnly: true,
    name: "GPT-5.6 Cyber",
    creatorSlug: "openai",
    announcement: { en: "https://openai.com/index/expanding-daybreak-as-the-cyber-defense-window-narrows/", fr: "https://openai.com/index/expanding-daybreak-as-the-cyber-defense-window-narrows/" },
    summary: [
      {
        en: "GPT-5.6 Cyber is the cybersecurity model of OpenAI's Daybreak Red tier, for authorised vulnerability research and security testing. It is open only to approved organisations.",
        fr: "GPT-5.6 Cyber est le modèle de cybersécurité du palier Daybreak Red d'OpenAI, pour la recherche de vulnérabilités et les tests de sécurité autorisés. Il n'est ouvert qu'aux organisations approuvées.",
      },
    ],
    examples: [],
    facts: {
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "advanced-cyber",
        benchmark: { en: "Advanced cybersecurity tasks (OpenAI)", fr: "Tâches de cybersécurité avancées (OpenAI)" },
        measure: { en: "Completion rate", fr: "Taux d'achèvement" },
        value: { en: "95.0%", fr: "95,0 %" },
        baselines: [{ name: "GPT-5.5 Cyber", value: { en: "57.3%", fr: "57,3 %" } }, { name: "GPT-5.6 Sol", value: { en: "1.5%", fr: "1,5 %" } }],
      },
    ],
  },
  {
    slug: "gemini-titanium",
    name: "Gemini Titanium",
    creatorSlug: "google",
    announcement: { en: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/", fr: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/" },
    summary: [
      {
        en: "Gemini Titanium is Google DeepMind's model specialised in cyber defence. Its direct use is reserved for the Beacon tier of the Fairwind programme: critical infrastructure operators, allied governments and authorised security teams, on approval.",
        fr: "Gemini Titanium est le modèle de Google DeepMind spécialisé dans la cyberdéfense. Son usage direct est réservé au palier Beacon du programme Fairwind : opérateurs d'infrastructures critiques, gouvernements alliés et équipes de sécurité autorisées, sur approbation.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-12-16",
      availability_status: "limited_access",
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "sec-bench-pro",
        benchmark: { en: "SEC-bench Pro", fr: "SEC-bench Pro" },
        measure: { en: "Pass@1", fr: "Pass@1" },
        value: { en: "92.2%", fr: "92,2 %" },
      },
      {
        id: "exploitbench-plus",
        benchmark: { en: "ExploitBench PLUS", fr: "ExploitBench PLUS" },
        measure: { en: "Successful arbitrary code execution in Chrome", fr: "Exécution de code arbitraire réussie dans Chrome" },
        value: { en: "63.5%", fr: "63,5 %" },
      },
      {
        id: "sre-bench",
        benchmark: { en: "SRE-Bench", fr: "SRE-Bench" },
        measure: { en: "Success rate", fr: "Taux de réussite" },
        value: { en: "99.2%", fr: "99,2 %" },
      },
      {
        id: "gray-swan-ipi",
        benchmark: { en: "Gray Swan Indirect Prompt Injection 2.0", fr: "Gray Swan Indirect Prompt Injection 2.0" },
        measure: { en: "Attack success rate at 15 tries, lower is better", fr: "Taux de réussite des attaques en 15 essais, le plus bas est le meilleur" },
        value: { en: "0.3%", fr: "0,3 %" },
        baselines: [{ name: "Gemini 4 Neon", value: { en: "2.3%", fr: "2,3 %" } }],
      },
    ],
  },
  {
    slug: "muse-wonder-full",
    figuresOnly: true,
    name: "Muse Wonder Full",
    creatorSlug: "meta",
    announcement: { en: "https://dev.meta.ai/resources/blog/build-with-muse-wonder", fr: "https://dev.meta.ai/resources/blog/build-with-muse-wonder" },
    summary: [
      {
        en: "Muse Wonder Full is Meta's largest Muse Wonder model. Meta offers it only by subscription in Muse Code, with no API price.",
        fr: "Muse Wonder Full est le plus grand modèle Muse Wonder de Meta. Meta ne le propose que par abonnement dans Muse Code, sans tarif d'API.",
      },
    ],
    examples: [],
    facts: {
      input_modality_text: true,
      output_modality_text: true,
    },
    figures: [
      {
        id: "deepswe",
        benchmark: { en: "DeepSWE 1.1", fr: "DeepSWE 1.1" },
        measure: { en: "Score, maximum effort", fr: "Score, effort maximal" },
        value: { en: "79.0", fr: "79,0" },
      },
      {
        id: "swe-marathon",
        benchmark: { en: "SWE-Marathon", fr: "SWE-Marathon" },
        measure: { en: "Score, xhigh effort", fr: "Score, effort xhigh" },
        value: { en: "57.5", fr: "57,5" },
      },
      {
        id: "terminal-bench-aa",
        benchmark: { en: "Terminal-Bench 4.0-AA", fr: "Terminal-Bench 4.0-AA" },
        measure: { en: "Score, maximum effort", fr: "Score, effort maximal" },
        value: { en: "57.1", fr: "57,1" },
      },
      {
        id: "osworld",
        benchmark: { en: "OSWorld V2.1", fr: "OSWorld V2.1" },
        measure: { en: "Partial / binary scoring", fr: "Notation partielle / binaire" },
        value: { en: "78.4 / 39.4", fr: "78,4 / 39,4" },
      },
      {
        id: "healthbench-pro",
        benchmark: { en: "HealthBench Pro", fr: "HealthBench Pro" },
        measure: { en: "Score", fr: "Score" },
        value: { en: "62.3", fr: "62,3" },
      },
      {
        id: "automationbench",
        benchmark: { en: "AutomationBench-AA", fr: "AutomationBench-AA" },
        measure: { en: "Score", fr: "Score" },
        value: { en: "45.4", fr: "45,4" },
      },
    ],
  },
  {
    slug: "voxtral-small-transcribe-3-1",
    name: "Voxtral Small Transcribe 3.1",
    creatorSlug: "mistral",
    announcement: { en: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family", fr: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family" },
    summary: [
      {
        en: "Voxtral Small Transcribe 3.1 is the transcription model Mistral presents as the most accurate of its Voxtral 3.1 family. It transcribes recordings in 54 languages and tells speakers apart. It is in public preview on the Mistral API, at $0.004 per minute of audio.",
        fr: "Voxtral Small Transcribe 3.1 est le modèle de transcription que Mistral présente comme le plus précis de sa famille Voxtral 3.1. Il transcrit des enregistrements dans 54 langues et distingue les personnes qui parlent. Il est en préversion publique sur l'API de Mistral, à 0,004 $ la minute d'audio.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-12-21",
      input_modality_speech: true,
      openrouter_input_modalities: ["audio"],
      openrouter_output_modalities: ["transcription"],
    },
    figures: [],
  },
  {
    slug: "voxtral-mini-transcribe-3-1",
    name: "Voxtral Mini Transcribe 3.1",
    creatorSlug: "mistral",
    announcement: { en: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family", fr: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family" },
    summary: [
      {
        en: "Voxtral Mini Transcribe 3.1 is the fast, low-cost transcription model of Mistral's Voxtral 3.1 family. It transcribes recordings in 54 languages and tells speakers apart. It is in public preview on the Mistral API, at $0.0035 per minute of audio.",
        fr: "Voxtral Mini Transcribe 3.1 est le modèle de transcription rapide et économique de la famille Voxtral 3.1 de Mistral. Il transcrit des enregistrements dans 54 langues et distingue les personnes qui parlent. Il est en préversion publique sur l'API de Mistral, à 0,0035 $ la minute d'audio.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-12-21",
      input_modality_speech: true,
      openrouter_input_modalities: ["audio"],
      openrouter_output_modalities: ["transcription"],
    },
    figures: [],
  },
  {
    slug: "voxtral-mini-transcribe-realtime-3-1",
    name: "Voxtral Mini Transcribe Realtime 3.1",
    creatorSlug: "mistral",
    announcement: { en: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family", fr: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family" },
    summary: [
      {
        en: "Voxtral Mini Transcribe Realtime 3.1 transcribes speech as it is spoken, for voice agents. Mistral states a latency under 500 ms, end-of-turn detection, and 46 languages and dialects. It is in public preview on the Mistral API, at $0.008 per minute of audio.",
        fr: "Voxtral Mini Transcribe Realtime 3.1 transcrit la parole au fil de l'eau, pour les agents vocaux. Mistral annonce une latence sous 500 ms, la détection de fin de tour de parole, et 46 langues et dialectes. Il est en préversion publique sur l'API de Mistral, à 0,008 $ la minute d'audio.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-12-21",
      input_modality_speech: true,
      openrouter_input_modalities: ["audio"],
      openrouter_output_modalities: ["transcription"],
    },
    figures: [],
  },
  {
    slug: "voxtral-mini-tts-3-1",
    name: "Voxtral Mini TTS 3.1",
    creatorSlug: "mistral",
    announcement: { en: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family", fr: "https://docs.mistral.ai/resources/release-notes/2026-12-21-voxtral-3-1-audio-family" },
    summary: [
      {
        en: "Voxtral Mini TTS 3.1 is the text-to-speech model of Mistral's Voxtral 3.1 family. It speaks 39 languages with 43 preset voices, can clone a voice, and streams in real time. It is in public preview on the Mistral API, at $13 per million characters.",
        fr: "Voxtral Mini TTS 3.1 est le modèle de synthèse vocale de la famille Voxtral 3.1 de Mistral. Il parle 39 langues avec 43 voix prédéfinies, peut cloner une voix et diffuse l'audio en temps réel. Il est en préversion publique sur l'API de Mistral, à 13 $ le million de caractères.",
      },
    ],
    examples: [],
    facts: {
      release_date: "2026-12-21",
      input_modality_text: true,
      output_modality_speech: true,
      openrouter_input_modalities: ["text"],
      openrouter_output_modalities: ["speech"],
    },
    figures: [],
  },
];

const BY_SLUG = new Map(ANNOUNCED_MODELS.map((entry) => [entry.slug, entry]));

/** The announcement of a model and of its variants ("gpt-ada", "gpt-ada-xhigh"). */
export function announcedModel(slug: string): AnnouncedModel | null {
  for (const [base, entry] of BY_SLUG) {
    if (slug === base || slug.startsWith(`${base}-`)) return entry;
  }
  return null;
}

function announcedCatalogModel(entry: AnnouncedModel, creator: LLMModel["model_creator"]): LLMModel {
  return {
    id: `${ANNOUNCED_ID}${entry.creatorSlug}/${entry.slug}`,
    name: entry.name,
    slug: entry.slug,
    release_date: null,
    model_creator: creator,
    evaluations: createEmptyEvaluations(),
    pricing: { price_1m_blended_3_to_1: null, price_1m_input_tokens: null, price_1m_output_tokens: null },
    median_output_tokens_per_second: null,
    median_time_to_first_token_seconds: null,
    median_time_to_first_answer_token: null,
    ...entry.facts,
  };
}

const ANNOUNCED_ID = "announced:";

/** Whether a catalogue model is the announced one: under its slug, one of its variants, an alias or its name. */
function isAnnouncedEntry(model: LLMModel, entry: AnnouncedModel): boolean {
  return announcedModel(model.slug) === entry ||
    model.alias_slugs?.includes(entry.slug) === true ||
    (model.model_creator.slug === entry.creatorSlug && comparableName(model.name, model.model_creator.name) === comparableName(entry.name, model.model_creator.name));
}

/**
 * Adds the announced models no source lists yet. One a source already brings
 * under its slug, its name or one of its variants is left to that source, and
 * the row added for it earlier goes. A creator the catalogue does not list adds
 * nothing: its name would be a guess.
 */
export function mergeAnnouncedModels(models: LLMModel[]): LLMModel[] {
  const sourced = models.filter((model) => !model.id.startsWith(ANNOUNCED_ID));
  // L'historique garde la ligne annoncée d'un refresh passé : dès qu'une source liste le modèle, même sous ses seules variantes, elle ferait doublon.
  const kept = models.filter((model) => {
    if (!model.id.startsWith(ANNOUNCED_ID)) return true;
    const entry = announcedModel(model.slug);
    return !entry || !sourced.some((other) => isAnnouncedEntry(other, entry));
  });
  const additions = ANNOUNCED_MODELS.flatMap((entry) => {
    if (entry.figuresOnly || kept.some((model) => isAnnouncedEntry(model, entry))) return [];
    const creator = kept.find((model) => model.model_creator.slug === entry.creatorSlug)?.model_creator;
    return creator ? [announcedCatalogModel(entry, creator)] : [];
  });
  return additions.length || kept.length !== models.length ? [...kept, ...additions] : models;
}
