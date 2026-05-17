export interface Gpt55ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface Gpt55ChatRequest {
  messages: Gpt55ChatMessage[];
  temperature?: number;
  response_format?: { type: "json_object" };
}

export interface Gpt55UpstreamEnv {
  baseUrl?: string;
  apiKey?: string;
  model: string;
}
