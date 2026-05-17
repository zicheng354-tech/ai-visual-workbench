/**
 * 从 Vite loadEnv 结果解析 OpenAI 凭据与模型（生图 + 写 Prompt 共用）。
 */
export interface OpenAiServiceConfig {
  baseUrl: string;
  apiKey: string;
  promptModel: string;
  imageModel: string;
}

function stripBearer(value: string): string {
  return value.replace(/^Bearer\s+/i, "").trim();
}

export function resolveOpenAiConfig(envFile: Record<string, string>): OpenAiServiceConfig {
  const rawKey =
    envFile.OPENAI_API_KEY?.trim() ||
    envFile.IMAGE2_AUTH_VALUE?.trim() ||
    "";

  const apiKey = stripBearer(rawKey);
  if (!apiKey) {
    console.warn("[workbench] 未配置 OPENAI_API_KEY / IMAGE2_AUTH_VALUE，生图与 Prompt API 将不可用");
  }

  return {
    baseUrl: envFile.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1",
    apiKey,
    promptModel: envFile.GPT55_MODEL?.trim() || envFile.OPENAI_PROMPT_MODEL?.trim() || "gpt-4o",
    imageModel: envFile.IMAGE_MODEL?.trim() || envFile.IMAGE15_MODEL?.trim() || "gpt-image-1",
  };
}
