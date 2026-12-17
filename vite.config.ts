import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `base` is relative so the built site works from any path,
// including GitHub Pages at /language-learn/.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
