import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect } from "vite";
import {
  forwardImage2Json,
  type Image2UpstreamEnv,
} from "@/server/image2ProxyCore";

async function readRequestBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

/** 浏览器侧 POST /__/image2 代理（透传上游响应）。 */
export function createImage2ProxyMiddleware(env: Image2UpstreamEnv): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.method !== "POST" || req.url !== "/__/image2") {
      next();
      return;
    }
    if (!env.baseUrlForProxy) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: "Missing IMAGE2_BASE_URL in .env — set full POST endpoint URL for Image2.",
        }),
      );
      return;
    }

    const raw = await readRequestBody(req);
    let bodyJson: Record<string, unknown>;
    try {
      bodyJson = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
    } catch {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Invalid JSON body" }));
      return;
    }

    try {
      const contentType = req.headers["content-type"] ? String(req.headers["content-type"]) : "application/json";
      const upstream = await forwardImage2Json(env, bodyJson, contentType);

      upstream.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (lower === "transfer-encoding" || lower === "content-encoding") return;
        (res as ServerResponse).setHeader(key, value);
      });
      res.statusCode = upstream.status;
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch (e) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      const message = e instanceof Error ? e.message : String(e);
      res.end(JSON.stringify({ error: "Image2 proxy failed", detail: message }));
    }
  };
}
