import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect } from "vite";
import { invokeGpt55Chat, type Gpt55ChatRequest, type Gpt55UpstreamEnv } from "@/server/gpt55ProxyCore";

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(text) as T;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

/** 浏览器侧 POST /__/gpt55 → Chat Completions。 */
export function createGpt55ProxyMiddleware(env: Gpt55UpstreamEnv): Connect.NextHandleFunction {
  return async (req, res, next) => {
    if (req.method !== "POST" || req.url !== "/__/gpt55") {
      next();
      return;
    }

    try {
      const body = await readJsonBody<Gpt55ChatRequest>(req);
      const content = await invokeGpt55Chat(env, body);
      sendJson(res, 200, {
        choices: [{ message: { role: "assistant", content } }],
      });
    } catch (e) {
      sendJson(res, 502, {
        error: e instanceof Error ? e.message : String(e),
      });
    }
  };
}
