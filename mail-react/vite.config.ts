import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const WORKER_ORIGIN = "http://127.0.0.1:8787";

const config = defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [
		devtools(),
		tailwindcss(),
		tanstackRouter({ target: "react", autoCodeSplitting: true }),
		viteReact(),
	],
	server: {
		proxy: {
			"/api": { target: WORKER_ORIGIN, changeOrigin: true },
			"/proxy": { target: WORKER_ORIGIN, changeOrigin: true },
			"/oss": { target: WORKER_ORIGIN, changeOrigin: true },
			"/static": { target: WORKER_ORIGIN, changeOrigin: true },
			"/attachments": { target: WORKER_ORIGIN, changeOrigin: true },
			"/realtime": { target: WORKER_ORIGIN, ws: true, changeOrigin: true },
		},
	},
});

export default config;
