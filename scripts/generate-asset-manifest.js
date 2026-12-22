import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const html = readFileSync("dist/index.html", "utf-8");
const js = html.match(/src="(\/assets\/index-[\w-]+\.js)"/)?.[1];
const css = html.match(/href="(\/assets\/index-[\w-]+\.css)"/)?.[1];

if (!js || !css || !existsSync(`dist${js}`) || !existsSync(`dist${css}`)) {
  throw new Error("Vite entry assets referenced by dist/index.html are missing");
}

const manifest = JSON.stringify({ js, css });
writeFileSync("dist/asset-manifest.json", manifest);
// Vercel bundles middleware after the application build. Embed this build's entry paths.
mkdirSync(".tmp", { recursive: true });
writeFileSync(".tmp/middleware-assets.js", `export const assets = ${manifest};\n`);
console.log("Asset manifest written:", { js, css });
