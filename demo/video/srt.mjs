// Writes out/demo.srt from the narration cues of src/Demo.tsx (same timeline arithmetic).
// Usage: node srt.mjs   (esbuild comes with @remotion/bundler)
import { build } from "esbuild";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const out = await build({
  entryPoints: ["src/Demo.tsx"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  external: ["remotion", "react", "react/jsx-runtime"],
  jsx: "automatic",
});
mkdirSync("out", { recursive: true });
writeFileSync("out/_cues.mjs", out.outputFiles[0].text);
const mod = await import(pathToFileURL("out/_cues.mjs").href);
rmSync("out/_cues.mjs");
const ts = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000), 2)}:${p(Math.floor(ms / 60000) % 60, 2)}:${p(Math.floor(ms / 1000) % 60, 2)},${p(ms % 1000, 3)}`;
};
const srt = mod.CUES.map((c, k) => `${k + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join("\n");
writeFileSync("out/demo.srt", srt);
console.log(`out/demo.srt: ${mod.CUES.length} cues, video ${(mod.TOTAL / 30).toFixed(1)} s`);
