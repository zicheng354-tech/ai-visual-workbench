import { getRuntimeEnv } from "@/server/runtimeEnv";
import type { Gpt55UpstreamEnv } from "@/types/gpt55";
import type { Image2UpstreamEnv } from "@/server/image2ProxyCore";

export interface ApiHealthResponse {
  prompts: { configured: boolean; model: string; proxy: string };
  images: { configured: boolean; model: string; proxy: string };
}

/**
 * 返回生图 / 写 Prompt 两条 API 链路的配置状态（不发起外网请求）。
 */
export function handleApiHealth(
  gpt55Env: Gpt55UpstreamEnv,
  image2Env: Image2UpstreamEnv,
): ApiHealthResponse {
  const runtime = getRuntimeEnv();
  return {
    prompts: {
      configured: Boolean(gpt55Env.apiKey?.trim() && gpt55Env.baseUrl?.trim()),
      model: runtime.promptModel,
      proxy: "/api/v1/workflow/prompts/generate",
    },
    images: {
      configured: Boolean(image2Env.baseUrlForProxy?.trim() && image2Env.authHeaderValue?.trim()),
      model: runtime.imageModel,
      proxy: "/api/v1/workflow/images/generate",
    },
  };
}
