import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { cpSync } from "node:fs";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", {
  recursive: true,
  filter: (path) => !path.includes("mask_tracker"),
});
export default defineConfig({
  plugins: [tailwind()],
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
