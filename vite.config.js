import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** The full texts of all licences: the end of the imprint links to them. */
const LICENCES = "licenses.txt";

/** Vite collects the licences of everything that comes as JavaScript. This adds those that come as styles and fonts. */
const licencesOfStyles = {
  name: "licences-of-styles",
  apply: "build",
  writeBundle({ dir }) {
    for (const name of ["@fontsource-variable/baloo-2", "@fontsource/press-start-2p", "tailwindcss"]) {
      const text = readFileSync(new URL(`node_modules/${name}/LICENSE`, import.meta.url), "utf8");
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
  build: { license: { fileName: LICENCES } },
  plugins: [react(), tailwindcss(), licencesOfStyles],
});
