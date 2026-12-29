import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "aangan-public-shell",
      apply: "build",
      writeBundle(options, bundle) {
        const dir = options.dir!;
        const files = [
          "index.html",
          "manifest.webmanifest",
          "sun.svg",
          "icon-180.png",
          "icon-192.png",
          "icon-512.png",
          "family.webp",
          "paper.webp",
          "terrace.webp",
          "courtyard.svg",
          "window.svg",
          ...Object.keys(bundle)
            .filter((file) => /^assets\/[^/]+\.(js|css|woff2)$/.test(file))
            .sort(),
        ];
        const worker = readFileSync("worker.js", "utf8");
        const hash = createHash("sha256")
          .update(worker)
          .update(JSON.stringify(files));
        for (const file of files) hash.update(readFileSync(join(dir, file)));
        const version = hash.digest("hex").slice(0, 16);
        writeFileSync(
          join(dir, "sw.js"),
          'const version="' +
            version +
            '", files=' +
            JSON.stringify(files) +
            ";\n" +
            worker,
        );
      },
    },
  ],
  base: "./",
});
