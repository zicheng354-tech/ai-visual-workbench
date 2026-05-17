import { appPath } from "@/lib/appPath";
import { deepMerge } from "@/lib/deepMerge";
import { interpolate } from "@/lib/interpolate";

const PROXY_PATH = appPath("/__/image2");

type Image2Invoker = (body: Record<string, unknown>) => Promise<unknown>;

/** Node API 中间件注入的上游调用（浏览器环境为 null）。 */
let serverInvoker: Image2Invoker | null = null;

/**
 * 由 Vite 工作流 API 插件在启动时注册，使引擎在服务端走直连上游。
 */
export function setImage2Invoker(invoker: Image2Invoker | null): void {
  serverInvoker = invoker;
}

export interface BuildImage2BodyParams {
  bodyTemplateJson: string;
  vars: Record<string, string>;
  entryFragment?: Record<string, unknown>;
}

/**
 * Builds the POST JSON body: interpolate template string, parse JSON, merge entry fragment.
 */
function escapeForJsonString(value: string): string {
  return JSON.stringify(value).slice(1, -1);
}

export function buildImage2Body(params: BuildImage2BodyParams): Record<string, unknown> {
  const jsonSafeVars = Object.fromEntries(
    Object.entries(params.vars).map(([key, value]) => [key, escapeForJsonString(value)]),
  );
  const interpolated = interpolate(params.bodyTemplateJson, jsonSafeVars);
  let parsed: unknown;
  try {
    parsed = JSON.parse(interpolated) as unknown;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`请求体 JSON 无效（检查占位符是否破坏了 JSON）: ${msg}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("请求体模板解析后必须是 JSON 对象");
  }
  let body = parsed as Record<string, unknown>;
  if (params.entryFragment) {
    body = deepMerge(body, params.entryFragment);
  }
  return body;
}

/**
 * POSTs to the Vite dev proxy (keeps API key out of the browser bundle).
 */
export async function postImage2(body: Record<string, unknown>): Promise<unknown> {
  if (serverInvoker) {
    return serverInvoker(body);
  }

  const res = await fetch(PROXY_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    data = { _raw: text };
  }
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    if (data && typeof data === "object" && "error" in data) {
      const err = (data as { error: unknown }).error;
      if (typeof err === "string") {
        errMsg = err;
      } else if (err && typeof err === "object" && "message" in err) {
        const message = (err as { message?: unknown }).message;
        if (typeof message === "string") errMsg = message;
      }
    }
    throw new Error(errMsg);
  }
  return data;
}
