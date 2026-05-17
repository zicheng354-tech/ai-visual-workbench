export type TaskKind = "主图" | "规格图" | "详情图";

export type TaskStatus = "pending" | "running" | "completed" | "failed";

/** 02 Prompt Pack 单条任务（prompt 由 gpt-5.5 生成）。 */
export interface PromptTask {
  id: string;
  kind: TaskKind;
  label: string;
  prompt: string;
  negativePrompt?: string;
  status: TaskStatus;
  fileName: string;
  dimensions: string;
  usage: string;
  imageUrl?: string;
  error?: string;
}

export interface ProductForm {
  productName: string;
  productType: string;
  targetAudience: string;
  platform: string;
  scene: string;
  sellingPoints: string;
  style: string;
  prohibited: string;
  mainCount: number;
  specCount: number;
  detailCount: number;
}

export interface GeneratedAsset {
  taskId: string;
  kind: TaskKind;
  title: string;
  fileName: string;
  imageUrl: string;
  status: "live" | "failed";
}
