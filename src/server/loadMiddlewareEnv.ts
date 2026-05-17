import { resolveOpenAiConfig } from "./openaiCredentials";
import type { Image2UpstreamEnv } from "./image2ProxyCore";
import type { Gpt55UpstreamEnv } from "../types/gpt55";

export interface ServerMiddlewareEnv {
  openai: ReturnType<typeof resolveOpenAiConfig>;
  image2: Image2UpstreamEnv;
  gpt55: Gpt55UpstreamEnv;
  dbPath?: string;
}

/**
 * 从 process.env / Vite loadEnv 结果构建中间件配置。
 */
export function loadMiddlewareEnv(envFile: Record<string, string>): ServerMiddlewareEnv {
  const extraHeaders = (() => {
    const raw = envFile.IMAGE2_EXTRA_HEADERS_JSON?.trim();
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, string>;
    } catch {
      console.warn("[workbench] IMAGE2_EXTRA_HEADERS_JSON is not valid JSON, ignoring.");
      return {};
    }
  })();

  const openai = resolveOpenAiConfig(envFile);
  const authHeaderValue =
    envFile.IMAGE2_AUTH_VALUE?.trim() ||
    (openai.apiKey ? `Bearer ${openai.apiKey}` : undefined);

  return {
    dbPath: envFile.DATABASE_PATH?.trim(),
    openai,
    image2: {
      baseUrlForProxy: envFile.IMAGE2_BASE_URL?.trim() || `${openai.baseUrl}/images/generations`,
      extraHeaders,
      authHeaderName: envFile.IMAGE2_AUTH_HEADER?.trim() || "Authorization",
      authHeaderValue,
    },
    gpt55: {
      baseUrl: openai.baseUrl,
      apiKey: openai.apiKey,
      model: openai.promptModel,
    },
  };
}
