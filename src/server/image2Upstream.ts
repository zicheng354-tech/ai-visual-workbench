import { forwardImage2Json, type Image2UpstreamEnv } from "@/server/image2ProxyCore";

export type { Image2UpstreamEnv };

/**
 * 工作流引擎用：JSON 请求体 → 解析后的上游响应。
 */
export async function invokeImage2Upstream(
  env: Image2UpstreamEnv,
  body: Record<string, unknown>,
): Promise<unknown> {
  const upstream = await forwardImage2Json(env, body);
  const text = await upstream.text();
  let data: unknown;
  try {
    data = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    data = { _raw: text };
  }

  if (!upstream.ok) {
    let errMsg = `HTTP ${upstream.status}`;
    if (data && typeof data === "object" && "error" in data) {
      const err = (data as { error: unknown }).error;
      if (typeof err === "string") errMsg = err;
    }
    throw new Error(errMsg);
  }

  return data;
}
