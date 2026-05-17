/**
 * 生产启动入口：node / tsx server/start.ts
 * 部署在 https://dabanzi.ai/token/ 时设置 APP_BASE_PATH=/token
 */
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createProductionApp } from "../src/server/createProductionApp";
import { loadMiddlewareEnv } from "../src/server/loadMiddlewareEnv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const envFile = process.env as Record<string, string>;
const basePath = (envFile.APP_BASE_PATH ?? "/token").replace(/\/$/, "");
const port = Number(envFile.PORT || 8789);
const host = envFile.HOST?.trim() || "0.0.0.0";

const app = createProductionApp({
  projectRoot,
  basePath,
  middlewareEnv: loadMiddlewareEnv(envFile),
});

http.createServer(app).listen(port, host, () => {
  const publicPath = basePath ? `${basePath}/` : "/";
  console.log(`[workbench] CODEX IMAGE SOP`);
  console.log(`[workbench] listen http://${host}:${port}${publicPath}`);
  console.log(`[workbench] APP_BASE_PATH=${basePath || "(root)"}`);
});
