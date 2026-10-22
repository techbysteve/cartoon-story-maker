import { defineConfig } from "vite";

// Builds the story player (port of data/player.swf) as one classic script so saved stories
// work when opened from disk. Output goes into the program files copied next to every story.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "src-tauri/resources/app/data/player",
    emptyOutDir: false,
    lib: {
      entry: "src/player/main.ts",
      formats: ["iife"],
      name: "CSMPlayer",
      fileName: () => "player.js",
    },
  },
});
