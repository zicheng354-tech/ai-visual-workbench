/** 工作流 HTTP API 路径（Vite dev / preview 中间件提供）。 */
export const WORKFLOW_API = {
  promptsGenerate: "/api/v1/workflow/prompts/generate",
  imagesGenerate: "/api/v1/workflow/images/generate",
  imagesBatch: "/api/v1/workflow/images/batch",
} as const;

/** 任务历史 API */
export const HISTORY_API = {
  list: "/api/v1/history/packs",
  pack: (id: string) => `/api/v1/history/packs/${encodeURIComponent(id)}`,
  packQa: (id: string) => `/api/v1/history/packs/${encodeURIComponent(id)}/qa`,
} as const;
