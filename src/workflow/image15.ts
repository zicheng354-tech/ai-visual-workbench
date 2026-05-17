import { extractFirstImageUrl } from "@/lib/extractImageUrls";
import { buildImage2Body, postImage2 } from "@/lib/image2";
import { buildInterpolationVars } from "@/lib/productVars";
import { getRuntimeEnv } from "@/server/runtimeEnv";
import type { Image15ExecuteResult, ProductInput, WorkbenchWorkflowDeps } from "@/workflow/types";
import type { PromptTask } from "@/types/workbench";
import { WorkflowError } from "@/workflow/errors";

export interface ExecuteImage15Options {
  reworkNote?: string;
}

function applyReworkToPrompt(basePrompt: string, reworkNote?: string): string {
  const note = reworkNote?.trim();
  if (!note) return basePrompt;
  return `${basePrompt.trim()}\n\n[Rework] ${note}`;
}

/**
 * 对单条任务调用 gpt-image-1.5（经 Image2 代理，携带原图）。
 */
export async function executeImage15Task(
  deps: WorkbenchWorkflowDeps,
  input: ProductInput,
  task: PromptTask,
  options?: ExecuteImage15Options,
): Promise<Image15ExecuteResult> {
  if (!input.productImageBase64.trim()) {
    throw new WorkflowError("请先上传产品原图（参考图）");
  }

  const finalPrompt = applyReworkToPrompt(task.prompt, options?.reworkNote);
  const negativePrompt = task.negativePrompt?.trim() || input.form.prohibited;
  const negativePromptAppend =
    options?.reworkNote?.trim() ?
      [deps.config.negativeAppend, options.reworkNote.trim()].filter(Boolean).join(", ")
    : deps.config.negativeAppend;

  const vars = buildInterpolationVars({
    form: input.form,
    ratio: deps.config.ratio,
    prompt: finalPrompt,
    negativePrompt,
    negativePromptAppend,
    productImageBase64: input.productImageBase64,
    productImageMime: input.productImageMime,
  });

  const body = buildImage2Body({
    bodyTemplateJson: deps.config.bodyTemplateJson,
    vars,
    entryFragment: { model: getRuntimeEnv().imageModel },
  });

  const rawResponse = await postImage2(body);
  const imageUrl = extractFirstImageUrl(rawResponse);
  if (!imageUrl) {
    throw new WorkflowError("生图接口未返回图片（检查 IMAGE_MODEL 与 OpenAI 响应格式）");
  }

  return { imageUrl, rawResponse };
}
