import type { ProductForm, TaskKind, TaskStatus } from "@/types/workbench";

/** 统一 API 响应外壳 */
export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface ProductPayloadDto {
  form: ProductForm;
  productImageBase64: string;
  productImageMime: string;
}

export interface WorkflowConfigDto {
  ratio: string;
  negativeAppend: string;
  bodyTemplateJson: string;
}

export interface PromptTaskDto {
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

export interface GeneratePromptsRequest {
  product: ProductPayloadDto;
  config: Pick<WorkflowConfigDto, "ratio" | "negativeAppend">;
  /** 写入数据库，供历史恢复生图配置 */
  bodyTemplateJson?: string;
}

export interface GeneratePromptsResponse {
  taskPackId: string;
  tasks: PromptTaskDto[];
}

export interface GenerateImageRequest {
  taskPackId: string;
  product: ProductPayloadDto;
  config: WorkflowConfigDto;
  task: PromptTaskDto;
  rework?: boolean;
  reworkNote?: string;
}

export interface GenerateImageResponse {
  taskId: string;
  imageUrl: string;
}

export interface BatchGenerateImagesRequest {
  taskPackId: string;
  product: ProductPayloadDto;
  config: WorkflowConfigDto;
  tasks: PromptTaskDto[];
}

export interface BatchImageResultItem {
  taskId: string;
  status: "completed" | "failed";
  imageUrl?: string;
  error?: string;
}

export interface BatchGenerateImagesResponse {
  results: BatchImageResultItem[];
}

// —— 任务历史 ——

export interface TaskPackSummaryDto {
  id: string;
  productName: string;
  platform: string;
  taskCount: number;
  completedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListHistoryResponse {
  packs: TaskPackSummaryDto[];
}

export interface TaskPackDetailDto {
  taskPackId: string;
  form: ProductForm;
  productImageBase64: string;
  productImageMime: string;
  config: WorkflowConfigDto;
  qa: Record<string, boolean>;
  tasks: PromptTaskDto[];
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePackQaRequest {
  qa: Record<string, boolean>;
}
