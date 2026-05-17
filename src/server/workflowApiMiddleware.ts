import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect } from "vite";
import { HISTORY_API, WORKFLOW_API } from "@/api/routes";
import type { ApiResponse } from "@/api/types";
import { setGpt55Invoker } from "@/lib/gpt55";
import { setImage2Invoker } from "@/lib/image2";
import { initDatabase } from "@/server/db/init";
import {
  handleDeleteHistoryPack,
  handleGetHistoryPack,
  handleListHistory,
  handleUpdatePackQa,
} from "@/server/historyHandlers";
import { handleApiHealth } from "@/server/healthHandlers";
import type { OpenAiServiceConfig } from "@/server/openaiCredentials";
import { setRuntimeEnv } from "@/server/runtimeEnv";
import { invokeGpt55Chat } from "@/server/gpt55ProxyCore";
import type { Image2UpstreamEnv } from "@/server/image2ProxyCore";
import { invokeImage2Upstream } from "@/server/image2Upstream";
import type { Gpt55UpstreamEnv } from "@/types/gpt55";
import {
  handleBatchGenerateImages,
  handleGenerateImage,
  handleGeneratePrompts,
  workflowErrorMessage,
} from "@/server/workflowHandlers";

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(text) as T;
}

function sendJson<T>(res: ServerResponse, status: number, payload: ApiResponse<T>): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function matchHistoryPackId(pathname: string): string | null {
  const prefix = "/api/v1/history/packs/";
  if (!pathname.startsWith(prefix)) return null;
  const rest = pathname.slice(prefix.length);
  const segment = rest.split("/")[0];
  return segment ? decodeURIComponent(segment) : null;
}

/**
 * 注册工作流 + 任务历史 REST API。
 */
export function createWorkflowApiMiddleware(
  projectRoot: string,
  image2Env: Image2UpstreamEnv,
  gpt55Env: Gpt55UpstreamEnv,
  openai: OpenAiServiceConfig,
  dbPath?: string,
): Connect.NextHandleFunction {
  initDatabase(projectRoot, dbPath);
  setRuntimeEnv({ promptModel: openai.promptModel, imageModel: openai.imageModel });
  setImage2Invoker((body) => invokeImage2Upstream(image2Env, body));
  setGpt55Invoker((req) => invokeGpt55Chat(gpt55Env, req));

  return async (req, res, next) => {
    if (!req.url) {
      next();
      return;
    }

    const pathname = req.url.split("?")[0] ?? req.url;
    const method = req.method ?? "GET";

    try {
      if (method === "POST" && pathname === WORKFLOW_API.promptsGenerate) {
        const body = await readJsonBody<Parameters<typeof handleGeneratePrompts>[0]>(req);
        const data = await handleGeneratePrompts(body);
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === "POST" && pathname === WORKFLOW_API.imagesGenerate) {
        const body = await readJsonBody<Parameters<typeof handleGenerateImage>[0]>(req);
        const data = await handleGenerateImage(body);
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === "POST" && pathname === WORKFLOW_API.imagesBatch) {
        const body = await readJsonBody<Parameters<typeof handleBatchGenerateImages>[0]>(req);
        const data = await handleBatchGenerateImages(body);
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === "GET" && pathname === "/api/v1/health") {
        const data = handleApiHealth(gpt55Env, image2Env);
        sendJson(res, 200, { ok: true, data });
        return;
      }

      if (method === "GET" && pathname === HISTORY_API.list) {
        const data = handleListHistory();
        sendJson(res, 200, { ok: true, data });
        return;
      }

      const packId = matchHistoryPackId(pathname);
      if (packId) {
        if (method === "GET" && pathname === HISTORY_API.pack(packId)) {
          const data = handleGetHistoryPack(packId);
          sendJson(res, 200, { ok: true, data });
          return;
        }
        if (method === "DELETE" && pathname === HISTORY_API.pack(packId)) {
          const data = handleDeleteHistoryPack(packId);
          sendJson(res, 200, { ok: true, data });
          return;
        }
        if (method === "PATCH" && pathname === HISTORY_API.packQa(packId)) {
          const body = await readJsonBody<{ qa: Record<string, boolean> }>(req);
          const data = handleUpdatePackQa(packId, body.qa);
          sendJson(res, 200, { ok: true, data });
          return;
        }
      }
    } catch (e) {
      sendJson(res, 400, { ok: false, error: workflowErrorMessage(e) });
      return;
    }

    next();
  };
}
