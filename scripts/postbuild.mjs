import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.cwd(), "dist");
const cjsDir = path.join(distDir, "cjs");
const esmDir = path.join(distDir, "esm");

fs.writeFileSync(
  path.join(cjsDir, "package.json"),
  JSON.stringify({ type: "commonjs" }, null, 2) + "\n",
  "utf8"
);
fs.writeFileSync(
  path.join(esmDir, "package.json"),
  JSON.stringify({ type: "module" }, null, 2) + "\n",
  "utf8"
);

for (const file of fs.readdirSync(esmDir)) {
  if (!file.endsWith(".js")) continue;
  const fullPath = path.join(esmDir, file);
  const src = fs.readFileSync(fullPath, "utf8");
  const updated = src.replace(
    /(from\s+['"])(\.\/[^'"]+)(['"])/g,
    (match, prefix, spec, suffix) =>
      spec.endsWith(".js") ? match : `${prefix}${spec}.js${suffix}`
  );
  fs.writeFileSync(fullPath, updated, "utf8");
}
