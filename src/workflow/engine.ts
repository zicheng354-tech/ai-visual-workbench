import { batchExecuteImage15 } from "@/workflow/batch";
import { executeImage15Task } from "@/workflow/image15";
import { autoGeneratePromptPack } from "@/workflow/promptPack";
import type {
  BatchProgressCallbacks,
  Image15ExecuteResult,
  ProductInput,
  PromptPackResult,
  WorkbenchWorkflowDeps,
  WorkflowConfig,
} from "@/workflow/types";
import type { PromptTask } from "@/types/workbench";

/**
 * 电商详情页生图工作流引擎。
 *
 * 1. 原图 + 产品信息 -> gpt-5.5 生成 prompt-pack
 * 2. prompt-pack -> gpt-image-1.5 批量/单张生图
 * 3. 单张返工 -> 带 reworkNote 重新生图
 */
export class WorkbenchWorkflow {
  private readonly deps: WorkbenchWorkflowDeps;

  constructor(config: WorkflowConfig) {
    this.deps = { config };
  }

  /** 原图 + 产品信息 -> gpt-5.5 自动生成 prompt-pack。 */
  async generatePromptPack(input: ProductInput): Promise<PromptPackResult> {
    return autoGeneratePromptPack(this.deps, input);
  }

  async batchGenerate(input: ProductInput, tasks: PromptTask[], callbacks: BatchProgressCallbacks): Promise<void> {
    await batchExecuteImage15(this.deps, input, tasks, callbacks);
  }

  async generateOne(input: ProductInput, task: PromptTask): Promise<Image15ExecuteResult> {
    return executeImage15Task(this.deps, input, task);
  }

  async reworkOne(
    input: ProductInput,
    task: PromptTask,
    reworkNote: string,
  ): Promise<Image15ExecuteResult> {
    return executeImage15Task(this.deps, input, task, { reworkNote });
  }
}
