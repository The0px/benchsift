/** Set by vite.config.ts at build time; absent when a test loads the module directly. */
declare const __BENCHSIFT_BUILD__: string | undefined;

declare namespace NodeJS {
  interface ProcessEnv {
    ARTIFICIAL_ANALYSIS_API_KEY?: string;
    ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY?: string;
    ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_2?: string;
    ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_3?: string;
    ARTIFICIAL_ANALYSIS_FALLBACK_API_KEY_4?: string;
    OPENROUTER_API_KEY?: string;
    HUGGINGFACE_API_KEY?: string;
    HUGGING_FACE_API_KEY?: string;
    CRON_SECRET?: string;
    MODELS_CACHE_FILE?: string;
  }
}
