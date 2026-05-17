import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import type { Connect } from "vite";
import { loadMiddlewareEnv, type ServerMiddlewareEnv } from "./src/server/loadMiddlewareEnv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveAppBase(envFile: Record<string, string>): string {
  const raw = envFile.APP_BASE_PATH?.trim() || envFile.VITE_BASE_PATH?.trim() || "/";
  if (raw === "/") return "/";
  return raw.endsWith("/") ? raw : `${raw}/`;
}

async function mountServerMiddlewares(
  server: ViteDevServer | PreviewServer,
  projectRoot: string,
  env: ServerMiddlewareEnv,
): Promise<void> {
  const mod = await server.ssrLoadModule("/src/server/registerMiddlewares.ts");
  const register = mod.registerWorkflowMiddlewares as (
    app: Connect.Server,
    root: string,
    middlewareEnv: ServerMiddlewareEnv,
  ) => void;
  register(server.middlewares, projectRoot, env);
}

export default defineConfig(({ mode }) => {
  const envFile = loadEnv(mode, process.cwd(), "");
  const base = resolveAppBase(envFile);
  const middlewareEnv = loadMiddlewareEnv(envFile);

  return {
    base,
    plugins: [
      react(),
      {
        name: "workflow-gpt55-image2",
        async configureServer(server) {
          await mountServerMiddlewares(server, __dirname, middlewareEnv);
        },
        async configurePreviewServer(server) {
          await mountServerMiddlewares(server, __dirname, middlewareEnv);
        },
      },
    ],
    resolve: { alias: { "@": path.resolve(__dirname, "src") } },
    server: {
      host: envFile.VITE_DEV_HOST?.trim() || "127.0.0.1",
      port: Number(envFile.VITE_DEV_PORT || 8788),
      strictPort: true,
    },
    preview: {
      host: envFile.VITE_PREVIEW_HOST?.trim() || "0.0.0.0",
      port: Number(envFile.VITE_PREVIEW_PORT || 8789),
      strictPort: true,
    },
  };
});
