import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** The full texts of all licences: the end of the imprint links to them. */
const LICENCES = "licenses.txt";

/** Vite collects the licences of what comes as JavaScript. This adds those of the fonts, the styles and a word list. */
const otherLicences = {
  name: "other-licences",
  apply: "build",
  writeBundle({ dir }) {
    const packages = ["@fontsource-variable/baloo-2", "@fontsource/press-start-2p", "tailwindcss"];
    const files = [
      ...packages.map((name) => [name, `node_modules/${name}/LICENSE`]),
      ["@2toad/profanity", "src/data/unwantedWords.license.txt"],
    ];
    for (const [name, file] of files) {
      const text = readFileSync(new URL(file, import.meta.url), "utf8");
      appendFileSync(join(dir, LICENCES), `\n## ${name}\n\n${text.trim()}\n`);
    }
  },
};

export default defineConfig({
  // Relative base so the build works under any path (GitHub Pages project
  // subpath, a custom domain, or local preview). Hash routing means no
  // server-side rewrites are needed for deep links.
  base: "./",
  // Bind to all interfaces so phones on the same Wi-Fi can open the app via the
  // machine's LAN IP (Vite prints the Network URL) — needed for the buzzer QR.
  server: { host: true },
  preview: { host: true },
  build: {
    license: { fileName: LICENCES },
    // Small files go right into the sheet or script that needs them. Not the fonts: a browser only loads those of the
    // alphabets that are on the page, but what is in the style sheet everybody has to load.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  plugins: [react(), tailwindcss(), otherLicences],
  // A test that loads its modules on the way may take a while on a busy machine.
  test: { testTimeout: 20_000, hookTimeout: 20_000 },
});
