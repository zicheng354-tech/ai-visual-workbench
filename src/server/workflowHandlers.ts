import { taskFromDto, taskToDto } from "@/api/serialize";
import type {
  BatchGenerateImagesRequest,
  BatchGenerateImagesResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  GeneratePromptsRequest,
  GeneratePromptsResponse,
} from "@/api/types";
import { saveTaskPack, updatePackTask } from "@/server/db/taskPackRepo";
import { WorkbenchWorkflow } from "@/workflow/engine";
import { WorkflowError } from "@/workflow/errors";
import type { ProductInput } from "@/workflow/types";

function toProductInput(dto: GeneratePromptsRequest["product"]): ProductInput {
  return {
    form: dto.form,
    productImageBase64: dto.productImageBase64,
    productImageMime: dto.productImageMime,
  };
}

/** API-1：gpt-5.5 根据产品信息生成 prompt-pack 并入库。 */
export async function handleGeneratePrompts(
  body: GeneratePromptsRequest,
): Promise<GeneratePromptsResponse> {
  const workflow = new WorkbenchWorkflow({
    bodyTemplateJson: "{}",
    ratio: body.config.ratio,
    negativeAppend: body.config.negativeAppend,
  });

  const result = await workflow.generatePromptPack(toProductInput(body.product));
  const tasks = result.tasks.map(taskToDto);

  saveTaskPack({
    taskPackId: result.taskPackId,
    form: body.product.form,
    productImageBase64: body.product.productImageBase64,
    productImageMime: body.product.productImageMime,
    ratio: body.config.ratio,
    negativeAppend: body.config.negativeAppend,
    bodyTemplateJson: body.bodyTemplateJson ?? "{}",
    tasks,
  });

  return {
    taskPackId: result.taskPackId,
    tasks,
  };
}

/** API-2：单张生图并更新数据库。 */
export async function handleGenerateImage(body: GenerateImageRequest): Promise<GenerateImageResponse> {
  const workflow = new WorkbenchWorkflow({
    bodyTemplateJson: body.config.bodyTemplateJson,
    ratio: body.config.ratio,
    negativeAppend: body.config.negativeAppend,
  });

  const product = toProductInput(body.product);
  const task = taskFromDto(body.task);
  const packId = body.taskPackId;

  updatePackTask(packId, task.id, { status: "running", error: null, prompt: task.prompt });

  try {
    const { imageUrl } =
      body.rework ?
        await workflow.reworkOne(product, task, body.reworkNote ?? "")
      : await workflow.generateOne(product, task);

    updatePackTask(packId, task.id, { status: "completed", imageUrl, error: null });
    return { taskId: task.id, imageUrl };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    updatePackTask(packId, task.id, { status: "failed", error: message });
    throw e;
  }
}

/** API-2 批量：串行生图并更新数据库。 */
export async function handleBatchGenerateImages(
  body: BatchGenerateImagesRequest,
): Promise<BatchGenerateImagesResponse> {
  const tasks = body.tasks.map(taskFromDto);
  const workflow = new WorkbenchWorkflow({
    bodyTemplateJson: body.config.bodyTemplateJson,
    ratio: body.config.ratio,
    negativeAppend: body.config.negativeAppend,
  });

  const product = toProductInput(body.product);
  const packId = body.taskPackId;
  const results: BatchGenerateImagesResponse["results"] = [];

  await workflow.batchGenerate(product, tasks, {
    onTaskStart: (taskId) => {
      updatePackTask(packId, taskId, { status: "running", error: null });
    },
    onTaskSuccess: (taskId, imageUrl) => {
      updatePackTask(packId, taskId, { status: "completed", imageUrl, error: null });
      results.push({ taskId, status: "completed", imageUrl });
    },
    onTaskError: (taskId, message) => {
      updatePackTask(packId, taskId, { status: "failed", error: message });
      results.push({ taskId, status: "failed", error: message });
    },
  });

  return { results };
}

export function workflowErrorMessage(e: unknown): string {
  if (e instanceof WorkflowError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}
