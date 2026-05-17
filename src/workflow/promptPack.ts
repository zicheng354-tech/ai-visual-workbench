import { WorkflowError } from "@/workflow/errors";
import { generatePromptPackWithGpt55 } from "@/workflow/gptPromptPack";
import type { ProductInput, PromptPackResult, WorkbenchWorkflowDeps } from "@/workflow/types";

/**
 * 校验「原图 + 产品信息」是否满足生成 prompt-pack 的前置条件。
 */
export function validateProductInput(input: ProductInput): void {
  if (!input.form.productName.trim()) {
    throw new WorkflowError("请填写产品名称");
  }
  if (!input.productImageBase64.trim()) {
    throw new WorkflowError("请先上传产品原图（参考图）");
  }
  const total = input.form.mainCount + input.form.specCount + input.form.detailCount;
  if (total <= 0) {
    throw new WorkflowError("请设置至少 1 张主图 / 规格图 / 详情图数量");
  }
}

/**
 * 步骤 1：原图 + 产品信息 -> gpt-5.5 生成 prompt-pack。
 */
export async function autoGeneratePromptPack(
  deps: WorkbenchWorkflowDeps,
  input: ProductInput,
): Promise<PromptPackResult> {
  validateProductInput(input);

  const tasks = await generatePromptPackWithGpt55(
    input.form,
    deps.config.ratio,
    deps.config.negativeAppend,
  );

  if (!tasks.length) {
    throw new WorkflowError("未能生成任何任务，请检查数量设置");
  }

  return {
    taskPackId: `tp-${Date.now()}`,
    tasks,
  };
}
