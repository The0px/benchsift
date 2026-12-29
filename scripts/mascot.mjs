// The site may receive the small web edition only. Read committed objects from
// the private checkout so unreviewed working files never follow the export.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { lstatSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const output = join(root, "public/mascot")
const manifest = join(root, "docs/mascot-export.json")
const repository = "The0px/benchsift-kingfisher"
const names = [
  "LICENSE.txt",
  "kingfisher-call.mp3",
  "kingfisher-poses.json",
  "needle-and-wing.m4a",
  "borrowed-light.m4a",
  "needle-and-wing.mp3",
  "borrowed-light.mp3",
  "turntable-a.webp",
  "turntable-b.webp",
  "turntable-lift.webp",
  "turntable.json",
  ...["flight", "perched", "watching"].flatMap((pose) => [
    `kingfisher-${pose}.webp`,
    `kingfisher-${pose}-parts.webp`,
  ]),
].sort()
const mode = process.argv[2] ?? "--check"
const sync = mode === "--sync"
if (!sync && mode !== "--check") throw Error("Use --check or --sync [private checkout]")
const checkout = resolve(process.argv[3] ?? join(root, "../benchsift-kingfisher"))
/** @param {...string} args */
const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { maxBuffer: 2_000_000 })
/** @param {string} file */
const read = (file) => readFileSync(file, "utf8")
/** @param {Buffer} data */
const digest = (data) => createHash("sha256").update(data).digest("hex")
const previous = sync ? null : JSON.parse(read(manifest))
if (sync) {
  const origin = git("remote", "get-url", "origin").toString().trim().replace(/\.git$/, "")
  if (![`https://github.com/${repository}`, `git@github.com:${repository}`].includes(origin)) {
    throw Error("Expected the private BenchSift kingfisher checkout")
  }
}
// During a local proof, name the commit the work was based on without
// attributing the uncommitted masters to it. Sync always reads HEAD.
const proof = !sync && Object.hasOwn(previous, "baseRevision")
const revision = sync ? git("rev-parse", "HEAD").toString().trim()
  : proof ? previous.baseRevision : previous.revision
if (!/^[a-f0-9]{40}$/.test(revision)) throw Error("Invalid character revision")

if (!lstatSync(output).isDirectory()) throw Error("Expected a web assets directory")
for (const name of readdirSync(output)) {
  if (name === ".DS_Store") continue
  if (!names.includes(name) || !lstatSync(join(output, name)).isFile()) {
    throw Error(`Unexpected file in public/mascot: ${name}`)
  }
}

const assets = new Map()
/** @type {Record<string, { bytes: number, sha256: string }>} */
const files = {}
for (const name of names) {
  const data = sync ? git("show", `${revision}:web/${name}`) : readFileSync(join(output, name))
  if (data.length === 0 || data.length > 1_000_000) throw Error(`Unexpected size for ${name}`)
  if (name.endsWith(".webp") && data.toString("ascii", 8, 12) !== "WEBP") throw Error(name)
  if (name.endsWith(".m4a") && data.toString("ascii", 4, 8) !== "ftyp") throw Error(name)
  if (name.endsWith(".json")) JSON.parse(data.toString())
  if (name === "LICENSE.txt" && !data.includes("All rights reserved")) throw Error(name)
  assets.set(name, data)
  files[name] = { bytes: data.length, sha256: digest(data) }
}
const record = { repository, ...(proof ? { baseRevision: revision } : { revision }), files }
if (sync) {
  /** @param {string} path @param {Buffer | string} data */
  const replace = (path, data) => {
    const next = path + ".tmp"
    writeFileSync(next, data, { flag: "wx" })
    renameSync(next, path)
  }
  for (const [name, data] of assets) replace(join(output, name), data)
  replace(manifest, JSON.stringify(record, null, 2) + "\n")
} else if (JSON.stringify(previous) !== JSON.stringify(record)) {
  throw Error("The web export does not match docs/mascot-export.json")
}
console.log(`${sync ? "Imported" : "Verified"} ${assets.size} web files ${proof ? "based on" : "at"} ${revision}`)
