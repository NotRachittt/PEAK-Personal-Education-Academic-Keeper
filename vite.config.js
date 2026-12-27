import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const stampSwCache = () => ({
  name: "stamp-sw-cache",
  closeBundle() {
    const swPath = path.resolve("dist/sw.js");
    if (fs.existsSync(swPath)) {
      const content = fs.readFileSync(swPath, "utf8");
      fs.writeFileSync(
        swPath,
        content.replace("__PEAK_BUILD_ID__", String(Date.now()))
      );
    }
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), stampSwCache()],
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "firebase-firestore",
              test: /node_modules[\\/]@firebase[\\/]firestore[\\/]/,
              priority: 25,
            },
            {
              name: "firebase-core",
              test: /node_modules[\\/](?:firebase|@firebase)[\\/]/,
              priority: 20,
            },
            {
              name: "gsap",
              test: /node_modules[\\/]gsap[\\/]/,
              priority: 15,
            },
            {
              name: "react-vendor",
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              priority: 10,
            },
            {
              name: "icons",
              test: /node_modules[\\/]lucide-react[\\/]/,
              priority: 5,
            },
          ],
        },
      },
    },
  },
});
