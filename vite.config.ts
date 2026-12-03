import path from "path";
import { fileURLToPath } from "url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Faster minifier
    minify: 'esbuild',
    // Skip sourcemaps in production (saves significant build time)
    sourcemap: false,
    // Larger chunks to reduce module overhead
    chunkSizeWarningLimit: 1000,
    // Optimize rollup options
    rollupOptions: {
      output: {
        // Single chunk for faster loading
        manualChunks: undefined,
      },
    },
  },
  // Optimize dependency pre-bundling
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
});