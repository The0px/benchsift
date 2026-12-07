import type { Lang } from "@/lib/i18n";
import type { LLMModel } from "@/lib/model-types";

/**
 * Sample outputs a model's creator publishes in its official Hugging Face
 * repository. Hugging Face has no structured field for them on base-model
 * repositories, only loose files a model card points at, so this list is
 * curated by hand: each file was opened, is cited by the repository's own
 * card as an output of the model, and is suitable for every audience.
 *
 * Each set is pinned to a commit, so a later change in the repository cannot
 * put an unreviewed file on a model's page. Files are linked, never copied:
 * they stay under the repository's licence.
 */
export interface ModelExampleItem {
  kind: "image" | "audio";
  /** Path in the repository at the pinned revision. */
  path: string;
  /** Size of the file, so a set's weight stays bounded. */
  bytes: number;
  width?: number;
  height?: number;
  /** What the file shows, described by BenchSift: not the prompt, which the sources do not publish. */
  alt: Record<Lang, string>;
  /** Text the audio reads, as the repository publishes it. */
  text?: string;
}

export interface ModelExampleSet {
  /** Official repository, `owner/name`. */
  repo: string;
  /** Commit the files were reviewed at. */
  revision: string;
  /** Licence identifier the repository declares. */
  license: string;
  /**
   * Catalogue slugs of the model, for entries the catalogue does not link to
   * their repository. A model whose `huggingface_id` is the repository needs none.
   */
  slugs?: readonly string[];
  items: readonly ModelExampleItem[];
}

/** One visit to a model page never asks Hugging Face for more than this. */
export const EXAMPLE_SET_BUDGET_BYTES = 8 * 1024 * 1024;

export const MODEL_EXAMPLE_SETS: readonly ModelExampleSet[] = [
  {
    repo: "black-forest-labs/FLUX.2-klein-4B",
    revision: "e7b7dc27f91deacad38e78976d1f2b499d76a294",
    license: "apache-2.0",
    items: [
      {
        kind: "image",
        path: "realism.jpg",
        bytes: 2855711,
        width: 2127,
        height: 1400,
        alt: {
          fr: "Mosaïque de douze images photoréalistes : portraits, scènes de rue, animaux et paysages.",
          en: "Mosaic of twelve photorealistic images: portraits, street scenes, animals and landscapes.",
        },
      },
      {
        kind: "image",
        path: "others.jpg",
        bytes: 3386946,
        width: 2127,
        height: 1400,
        alt: {
          fr: "Mosaïque de douze images stylisées : anime, pâte à modeler, peinture et illustration.",
          en: "Mosaic of twelve stylised images: anime, claymation, painting and illustration.",
        },
      },
    ],
  },
  {
    repo: "stabilityai/stable-diffusion-xl-base-1.0",
    revision: "462165984030d82259a11f4367a4eed129e94a7b",
    license: "openrail++",
    slugs: ["stable-diffusion-xl-1-0"],
    items: [
      {
        kind: "image",
        path: "01.png",
        bytes: 4608613,
        width: 2432,
        height: 1440,
        alt: {
          fr: "Six images : une femme tenant un globe lumineux, un chien courant sur une plage, un couple dansant dans une salle de bal, un chiot, un tigre et un panda en combinaison d'astronaute.",
          en: "Six images: a woman holding a glowing orb, a dog running on a beach, a couple dancing in a ballroom, a puppy, a tiger and a panda in astronaut suits.",
        },
      },
    ],
  },
  {
    repo: "Tongyi-MAI/Z-Image-Turbo",
    revision: "f332072aa78be7aecdf3ee76d5c247082da564a6",
    license: "apache-2.0",
    slugs: ["alibaba_z-image-turbo"],
    items: [
      {
        kind: "image",
        path: "assets/showcase_realistic.png",
        bytes: 6256136,
        width: 2354,
        height: 1428,
        alt: {
          fr: "Mosaïque de huit photos réalistes : une voyageuse dans un train, un match de rugby, une boutique de jouets, un stade, une montagne au crépuscule et un feu d'artifice.",
          en: "Mosaic of eight realistic photos: a traveller on a train, a rugby match, a toy shop, a stadium, a mountain at dusk and fireworks.",
        },
      },
    ],
  },
  {
    repo: "Qwen/Qwen-Image-2.1-Turbo",
    revision: "fc13ba1986fcb905854dc8de2f52eee395f49b5b",
    license: "qwen-research",
    items: [
      {
        kind: "image",
        path: "assets/turbo-poster.png",
        bytes: 5771548,
        width: 1776,
        height: 2368,
        alt: {
          fr: "Affiche publicitaire pour des chips « Lumière » : un sachet bleu surmonté de la tour Eiffel, de macarons et de petits personnages, avec du texte en chinois et en anglais.",
          en: "Advertising poster for “Lumière” crisps: a blue bag topped by the Eiffel Tower, macarons and small figures, with text in Chinese and English.",
        },
      },
    ],
  },
  {
    repo: "MiniMaxAI/MiniMax-H3-Image",
    revision: "8ced60068623def5b74b4d10558117cb61d6482d",
    license: "minimax-h3-image-community-license-agreement",
    items: [
      {
        kind: "image",
        path: "assets/showcase/scene.jpg",
        bytes: 1393763,
        width: 3000,
        height: 1690,
        alt: {
          fr: "Quatre décors : un théâtre antique envahi par la forêt, un dragon sur une falaise rouge, une gare abandonnée et des navires pris dans la glace.",
          en: "Four environments: an ancient theatre overgrown by forest, a dragon on a red cliff, an abandoned railway station and ships caught in ice.",
        },
      },
      {
        kind: "image",
        path: "assets/showcase/art.jpg",
        bytes: 985509,
        width: 3000,
        height: 988,
        alt: {
          fr: "Quatre peintures et illustrations : des canards mandarins dans un étang de lotus, un jardin à l'aquarelle, une carte de tarot « The Moon » avec un lapin et un pélican devant un miroir.",
          en: "Four paintings and illustrations: mandarin ducks in a lotus pond, a watercolour garden, a “The Moon” tarot card with a rabbit and a pelican in front of a mirror.",
        },
      },
      {
        kind: "image",
        path: "assets/showcase/char.jpg",
        bytes: 436793,
        width: 3000,
        height: 698,
        alt: {
          fr: "Personnages et accessoires : un soldat casqué, une créature à nageoires rouges dans une forêt, un casque d'astronaute sur Mars et une planche de personnage en trois vues.",
          en: "Characters and props: a helmeted soldier, a red-finned creature in a forest, an astronaut helmet on Mars and a three-view character sheet.",
        },
      },
    ],
  },
  {
    repo: "nvidia/Cosmos3-Super-Text2Image",
    revision: "daef826ba0d99799eba26d18da93ed4141c13096",
    license: "openmdw1.1-license",
    items: [
      {
        kind: "image",
        path: "assets/example_image.png",
        bytes: 1251108,
        width: 1184,
        height: 880,
        alt: {
          fr: "Deux mains façonnant un vase en argile sur un tour de potier.",
          en: "Two hands shaping a clay vase on a potter's wheel.",
        },
      },
      {
        kind: "image",
        path: "assets/more_images.jpg",
        bytes: 4250717,
        width: 4766,
        height: 2660,
        alt: {
          fr: "Mosaïque de douze images : un drone agricole, des bras robotisés, des robots humanoïdes, une autoroute au crépuscule, des dominos et un atelier de verrier.",
          en: "Mosaic of twelve images: a farming drone, robot arms, humanoid robots, a motorway at dusk, dominoes and a glassblower's workshop.",
        },
      },
    ],
  },
  {
    repo: "HiDream-ai/HiDream-I1-Dev",
    revision: "0fad2ea0ccf9a80ddf019ea777eedb27c1ccb232",
    license: "mit",
    slugs: ["hidream-i1-dev"],
    items: [
      {
        kind: "image",
        path: "demo.jpg",
        bytes: 3020682,
        width: 5130,
        height: 2485,
        alt: {
          fr: "Mosaïque de sept images : un écureuil en veste en jean, un graffiti « HiDream.ai », deux portraits de femmes, un loup boxeur, un t-shirt imprimé et un paysage à l'encre.",
          en: "Mosaic of seven images: a squirrel in a denim jacket, “HiDream.ai” graffiti, two portraits of women, a boxing wolf, a printed T-shirt and an ink landscape.",
        },
      },
    ],
  },
  {
    repo: "hexgrad/Kokoro-82M",
    revision: "f3ff3571791e39611d31c381e3a41a3af07b4987",
    license: "apache-2.0",
    slugs: ["kokoro-82m-v1-0"],
    items: [
      {
        kind: "audio",
        path: "samples/HEARME.wav",
        bytes: 996044,
        alt: {
          fr: "Échantillon audio : une voix anglaise lit une présentation de Kokoro.",
          en: "Audio sample: an English voice reads an introduction to Kokoro.",
        },
        text: "Kokoro is an open-weight TTS model with 82 million parameters. Despite its lightweight architecture, it delivers comparable quality to larger models while being significantly faster and more cost-efficient. With Apache-licensed weights, Kokoro can be deployed anywhere from production environments to personal projects.",
      },
    ],
  },
];

const HUGGING_FACE = "https://huggingface.co";

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export interface ModelExamples {
  repo: string;
  /** The repository as it stood at the pinned commit. */
  repoUrl: string;
  revision: string;
  license: string;
  items: ReadonlyArray<ModelExampleItem & { url: string }>;
}

/** The examples of a catalogue model, or `null` when its creator publishes none that were reviewed. */
export function modelExamples(model: Pick<LLMModel, "slug" | "alias_slugs" | "huggingface_id">): ModelExamples | null {
  const repoId = model.huggingface_id?.toLowerCase();
  const slugs = new Set([model.slug, ...(model.alias_slugs ?? [])]);
  const set = MODEL_EXAMPLE_SETS.find(
    (entry) => (repoId != null && entry.repo.toLowerCase() === repoId) || entry.slugs?.some((slug) => slugs.has(slug)),
  );
  if (!set) return null;
  return {
    repo: set.repo,
    repoUrl: `${HUGGING_FACE}/${set.repo}/tree/${set.revision}`,
    revision: set.revision,
    license: set.license,
    items: set.items.map((item) => ({ ...item, url: `${HUGGING_FACE}/${set.repo}/resolve/${set.revision}/${encodePath(item.path)}` })),
  };
}

/** A catalogue model with examples, as the gallery lists it. */
export interface ExampleModel {
  slug: string;
  name: string;
  creator: { name: string; slug: string };
  provider_icon_url?: string;
  examples: ModelExamples;
}

/** One catalogue model per reviewed set, in the order of the list: several rows can share a repository. */
export function exampleModels(
  models: ReadonlyArray<Pick<LLMModel, "slug" | "alias_slugs" | "huggingface_id" | "name" | "model_creator" | "provider_icon_url">>,
): ExampleModel[] {
  const byRepo = new Map<string, ExampleModel>();
  for (const model of models) {
    const examples = modelExamples(model);
    if (!examples || byRepo.has(examples.repo)) continue;
    byRepo.set(examples.repo, {
      slug: model.slug,
      name: model.name,
      creator: { name: model.model_creator.name, slug: model.model_creator.slug },
      ...(model.provider_icon_url ? { provider_icon_url: model.provider_icon_url } : {}),
      examples,
    });
  }
  return MODEL_EXAMPLE_SETS.flatMap((set) => byRepo.get(set.repo) ?? []);
}
