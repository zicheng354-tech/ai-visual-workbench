import type { Gpt55ChatRequest, Gpt55UpstreamEnv } from "@/types/gpt55";

export type { Gpt55ChatRequest, Gpt55UpstreamEnv };

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/$/, "");
}

/**
 * 调用 Chat Completions，返回 assistant 文本内容。
 */
export async function invokeGpt55Chat(env: Gpt55UpstreamEnv, req: Gpt55ChatRequest): Promise<string> {
  if (!env.baseUrl?.trim()) {
    throw new Error("Missing OPENAI_BASE_URL in .env");
  }
  if (!env.apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY in .env");
  }

  const url = `${normalizeBaseUrl(env.baseUrl)}/chat/completions`;
  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: env.apiKey.startsWith("Bearer ") ? env.apiKey : `Bearer ${env.apiKey}`,
    },
    body: JSON.stringify({
      model: env.model,
      messages: req.messages,
      temperature: req.temperature ?? 0.4,
      response_format: req.response_format,
    }),
  });

  const text = await upstream.text();
  let data: unknown;
  try {
    data = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    throw new Error(`gpt-5.5 响应非 JSON: ${text.slice(0, 200)}`);
  }

  if (!upstream.ok) {
    let errMsg = `HTTP ${upstream.status}`;
    if (data && typeof data === "object" && "error" in data) {
      const err = (data as { error: unknown }).error;
      if (typeof err === "string") errMsg = err;
      else if (err && typeof err === "object" && "message" in err) {
        const message = (err as { message?: unknown }).message;
        if (typeof message === "string") errMsg = message;
      }
    }
    throw new Error(errMsg);
  }

  const choices = (data as { choices?: Array<{ message?: { content?: string } }> }).choices;
  const content = choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("gpt-5.5 未返回有效 content");
  }
  return content;
}
