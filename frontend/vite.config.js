import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/uploads": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Put every lucide icon the app uses into one "icons" file. Without this, Vite splits
        // icons shared between pages into many tiny files, each its own request (15 on the landing page).
        manualChunks(id) {
          if (id.includes("node_modules/lucide-react")) return "icons";
        },
      },
    },
  },
});