import fs from "node:fs";
import path from "node:path";
import type { Connect } from "vite";
import connect from "connect";
import sirv from "sirv";
import type { ServerMiddlewareEnv } from "@/server/loadMiddlewareEnv";
import { registerWorkflowMiddlewares } from "@/server/registerMiddlewares";

export interface ProductionAppOptions {
  projectRoot: string;
  distDir?: string;
  /** 对外路径前缀，如 /token（不含尾部斜杠） */
  basePath?: string;
  middlewareEnv: ServerMiddlewareEnv;
}

/**
 * 生产环境 Connect 应用：API 中间件 + SPA 静态资源。
 */
export function createProductionApp(opts: ProductionAppOptions): Connect.Server {
  const app = connect();
  const base = (opts.basePath ?? "").replace(/\/$/, "");
  const distDir = opts.distDir ?? path.join(opts.projectRoot, "dist");

  if (!fs.existsSync(distDir)) {
    throw new Error(`dist 目录不存在，请先执行 npm run build：${distDir}`);
  }

  if (base) {
    app.use((req, _res, next) => {
      if (req.url?.startsWith(base)) {
        req.url = req.url.slice(base.length) || "/";
      }
      next();
    });
  }

  registerWorkflowMiddlewares(app, opts.projectRoot, opts.middlewareEnv);

  app.use(
    sirv(distDir, {
      dev: false,
      single: true,
      setHeaders(res, pathname) {
        if (pathname.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );

  return app;
}
