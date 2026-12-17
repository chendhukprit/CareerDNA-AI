import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [
        "**/backend/**",
        "**/.playwright/**",
        "**/*.local",
        "**/*.sqlite*",
        "**/*.pdf",
        "**/.env*",
        "**/*.{crt,pem}",
        "**/.git/**",
      ],
    },
    proxy: { "/api": "http://127.0.0.1:5000" },
  },
  plugins: [
    react({
      jsxRuntime: "automatic",
      include: /\.(jsx|tsx)$/,
    }),
  ],
});
