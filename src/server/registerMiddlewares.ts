import type { Connect } from "vite";
import { createGpt55ProxyMiddleware } from "@/server/gpt55ProxyMiddleware";
import { createImage2ProxyMiddleware } from "@/server/image2ProxyMiddleware";
import type { ServerMiddlewareEnv } from "@/server/loadMiddlewareEnv";
import { createWorkflowApiMiddleware } from "@/server/workflowApiMiddleware";

/**
 * 挂载工作流 API、gpt-5.5 / Image2 代理（dev / production 共用）。
 */
export function registerWorkflowMiddlewares(
  app: Connect.Server,
  projectRoot: string,
  env: ServerMiddlewareEnv,
): void {
  app.use(createWorkflowApiMiddleware(projectRoot, env.image2, env.gpt55, env.openai, env.dbPath));
  app.use(createImage2ProxyMiddleware(env.image2));
  app.use(createGpt55ProxyMiddleware(env.gpt55));
}
