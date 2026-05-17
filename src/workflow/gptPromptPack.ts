import { chatGpt55 } from "@/lib/gpt55";
import { buildTaskSlots, slotToLabel, type TaskSlot } from "@/lib/taskSlots";
import type { ProductForm, PromptTask } from "@/types/workbench";
import { getRuntimeEnv } from "@/server/runtimeEnv";
import { WorkflowError } from "@/workflow/errors";

interface GptTaskItem {
  kind: string;
  index: number;
  label?: string;
  prompt: string;
  negativePrompt?: string;
  usage?: string;
  dimensions?: string;
}

interface GptPackResponse {
  tasks: GptTaskItem[];
}

const SYSTEM_PROMPT = `你是电商详情页商业视觉 Prompt 专家。根据用户提供的产品资料，为每张待生成图片撰写英文 image-generation prompt（适合 gpt-image-1.5 图生图，会附带产品参考原图）。

要求：
1. 严格按用户给出的任务清单数量与 kind/index 一一对应，不得增减任务。
2. prompt 英文，具体描述构图、场景、光线、卖点呈现；强调保留参考图产品外观不变。
3. negativePrompt 英文，合并用户禁止项，避免水印、乱码、变形、虚假 Logo。
4. 主图：高转化首屏；规格图：参数/尺寸可读；详情图：场景化卖点叙事，各张角度要有差异。
5. 只输出 JSON 对象，格式：{"tasks":[{"kind":"主图|规格图|详情图","index":1,"label":"...","prompt":"...","negativePrompt":"...","usage":"...","dimensions":"1024x1024"}]}`;

function buildUserMessage(form: ProductForm, slots: TaskSlot[], ratio: string, negativeAppend: string): string {
  const slotList = slots
    .map((s) => `- ${s.kind} #${s.index}（${slotToLabel(s)}）用途：${s.usage}`)
    .join("\n");

  return `请为以下电商产品生成 ${slots.length} 条生图 prompt。

## 产品信息
- 产品名称：${form.productName}
- 产品类型：${form.productType}
- 目标人群：${form.targetAudience}
- 售卖平台：${form.platform}
- 使用场景：
${form.scene}
- 核心卖点：
${form.sellingPoints}
- 视觉风格：${form.style}
- 禁止项：${form.prohibited}
- 画幅比例：${ratio}
- 追加负面词：${negativeAppend || "无"}

## 任务清单（必须全部覆盖）
${slotList}`;
}

function parseGptPackJson(raw: string): GptPackResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new WorkflowError("gpt-5.5 返回的内容不是合法 JSON");
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as GptPackResponse).tasks)) {
    throw new WorkflowError("gpt-5.5 JSON 缺少 tasks 数组");
  }
  return parsed as GptPackResponse;
}

/**
 * 调用 gpt-5.5，根据产品资料为每个任务槽位生成 prompt。
 */
export async function generatePromptPackWithGpt55(
  form: ProductForm,
  ratio: string,
  negativeAppend: string,
): Promise<PromptTask[]> {
  const slots = buildTaskSlots(form);
  if (!slots.length) {
    throw new WorkflowError("请设置至少 1 张主图 / 规格图 / 详情图数量");
  }

  const content = await chatGpt55({
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserMessage(form, slots, ratio, negativeAppend) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.4,
  });

  const pack = parseGptPackJson(content);
  const itemsByKey = new Map<string, GptTaskItem>();
  for (const item of pack.tasks) {
    if (!item.kind || typeof item.index !== "number") continue;
    itemsByKey.set(`${item.kind}-${item.index}`, item);
  }

  const baseId = Date.now();
  const tasks: PromptTask[] = slots.map((slot, seq) => {
    const item = itemsByKey.get(`${slot.kind}-${slot.index}`);
    if (!item?.prompt?.trim()) {
      throw new WorkflowError(`gpt-5.5 未为 ${slotToLabel(slot)} 生成 prompt`);
    }
    return {
      id: `task-${baseId}-${seq}`,
      kind: slot.kind,
      label: item.label?.trim() || slotToLabel(slot),
      prompt: item.prompt.trim(),
      negativePrompt: item.negativePrompt?.trim() || form.prohibited,
      status: "pending" as const,
      fileName: slot.fileName,
      dimensions: item.dimensions?.trim() || slot.dimensions,
      usage: item.usage?.trim() || slot.usage,
    };
  });

  return tasks;
}

/** 供日志/调试展示当前 prompt 模型名。 */
export function getPromptModelName(): string {
  return getRuntimeEnv().promptModel;
}
