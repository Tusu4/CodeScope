import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The backend allows http://localhost:5173 and http://127.0.0.1:5173 (see BACKEND_CORS_ORIGINS),
// so the dev server must stay on port 5173. strictPort makes it fail loudly instead of drifting.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
});
