// Copy Poster Kit (and its TextureKit dependency) from design-catalog, the single source, into
// src/plugins/posterArt/vendor/. Usage: node scripts/sync-poster-kit.mjs [../design-catalog]
import fs from "fs"
import path from "path"
import { execFileSync } from "child_process"

const DC = path.resolve(process.argv[2] || "../design-catalog")
const OUT = path.resolve("src/plugins/posterArt/vendor")
let rev = "unknown"
try { rev = execFileSync("git", ["-C", DC, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim() } catch {}
for (const [from, to] of [["plugins/texture-kit/texture.js", "texture.js"], ["plugins/poster-kit/poster.js", "poster.js"]]) {
  const src = fs.readFileSync(path.join(DC, from), "utf8")
  const head = `/* eslint-disable */\n// Copied from azmok/design-catalog ${from} @ ${rev} by scripts/sync-poster-kit.mjs. Do not edit here.\n`
  fs.writeFileSync(path.join(OUT, to), head + src)
  console.log(`${from} -> src/plugins/posterArt/vendor/${to}`)
}
