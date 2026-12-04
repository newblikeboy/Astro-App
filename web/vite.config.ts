import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

/** compressedAssets emits static gzip variants during builds, avoiding request-time compression work. */
function compressedAssets(): Plugin {
  let outputDirectory = "";
  return {
    name: "precompressed-public-assets",
    apply: "build",
    /** configResolved follows Vite's configured output directory instead of assuming a working directory. */
    configResolved(config) { outputDirectory = resolve(config.root, config.build.outDir); },
    /** closeBundle runs after Vite replaces preload/CSS placeholders and writes the final files. */
    async closeBundle() {
      /** compressDirectory writes gzip sidecars of final public text files, never provisional bundle objects. */
      async function compressDirectory(directory: string): Promise<void> {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
          const path = join(directory, entry.name);
          if (entry.isDirectory()) await compressDirectory(path);
          else if (/\.(?:js|css|json|svg)$/.test(entry.name)) {
            const source = await readFile(path);
            if (source.length >= 1024) await writeFile(path + ".gz", gzipSync(source, { level: 9 }));
          }
        }
      }
      await compressDirectory(outputDirectory);
    },
  };
}

/** sourceRevision identifies the published source of this build, including builds from source archives. */
function sourceRevision(): string {
  const revision = process.env.SOURCE_REVISION || execFileSync(
    "git", ["rev-parse", "HEAD"],
    { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" },
  ).trim();
  if (!/^[a-f0-9]{40}$/.test(revision)) {
    throw new Error("SOURCE_REVISION must be the full published Git commit SHA.");
  }
  return revision;
}

export default defineConfig({
  plugins: [react(), compressedAssets()],
  define: { __APP_SOURCE_REVISION__: JSON.stringify(sourceRevision()) },
  server: {
    // OneDrive/formatters can briefly expose an empty file during a save.
    watch: { awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 50 } },
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/fonts/noto.ttf": "http://127.0.0.1:8080",
    },
  },
});
