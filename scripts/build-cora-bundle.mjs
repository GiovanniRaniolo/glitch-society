import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const distDir = join(root, "dist");
const fnDir = join(root, "fn");
const outDir = join(root, "dist-cora");

if (!existsSync(distDir)) {
  throw new Error("dist/ missing — run npm run build first.");
}
if (!existsSync(join(fnDir, "server.js"))) {
  throw new Error("fn/server.js missing.");
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(distDir, outDir, { recursive: true });
cpSync(fnDir, join(outDir, "fn"), { recursive: true });

writeFileSync(
  join(outDir, "function.json"),
  JSON.stringify(
    {
      image: "node:22-alpine",
      command: ["node", "fn/server.js"],
      artifacts: ["progetti/glitch-society/*"],
      embeds: ["e2jyuVd9GHKM4fxwi6fBXQ5F"],
    },
    null,
    2
  ) + "\n",
  "utf8"
);

console.log(`Cora dynamic site bundle ready in ${outDir}`);
