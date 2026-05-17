import type { ProductForm, PromptTask } from "@/types/workbench";

/** 工作流运行时配置。 */
export interface WorkflowConfig {
  bodyTemplateJson: string;
  ratio: string;
  negativeAppend: string;
}

/** 原图 + 产品资料，作为整条链路的输入。 */
export interface ProductInput {
  form: ProductForm;
  productImageBase64: string;
  productImageMime: string;
}

export interface PromptPackResult {
  taskPackId: string;
  tasks: PromptTask[];
}

export interface Image15ExecuteResult {
  imageUrl: string;
  rawResponse: unknown;
}

/** 批量执行时每个任务的状态回调。 */
export interface BatchProgressCallbacks {
  onTaskStart: (taskId: string) => void;
  onTaskSuccess: (taskId: string, imageUrl: string) => void;
  onTaskError: (taskId: string, message: string) => void;
}

export interface WorkbenchWorkflowDeps {
  config: WorkflowConfig;
}
