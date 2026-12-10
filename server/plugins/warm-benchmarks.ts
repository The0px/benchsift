import { definePlugin } from "nitro";
import { warmBenchmarkCaches } from "../../lib/benchmark-warmup";

/* A new container serves its first benchmark pages from memory rather than from their sources. */
export default definePlugin(() => {
  void warmBenchmarkCaches();
});
