import { appPath } from "@/lib/appPath";
import type { Gpt55ChatRequest } from "@/types/gpt55";

const PROXY_PATH = appPath("/__/gpt55");

type Gpt55Invoker = (req: Gpt55ChatRequest) => Promise<string>;

let serverInvoker: Gpt55Invoker | null = null;

/** Vite 工作流 API 启动时注册，服务端直连 OpenAI。 */
export function setGpt55Invoker(invoker: Gpt55Invoker | null): void {
  serverInvoker = invoker;
}

/**
 * 调用 gpt-5.5 Chat Completions，返回 assistant 文本。
 */
export async function chatGpt55(req: Gpt55ChatRequest): Promise<string> {
  if (serverInvoker) {
    return serverInvoker(req);
  }

  const res = await fetch(PROXY_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: string | { message?: string };
  };

  if (!res.ok) {
    const err = data.error;
    const msg =
      typeof err === "string" ? err
      : err && typeof err === "object" && typeof err.message === "string" ? err.message
      : `HTTP ${res.status}`;
    throw new Error(msg);
  }

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("gpt-5.5 未返回有效 content");
  }
  return content;
}
