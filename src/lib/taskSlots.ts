import type { ProductForm, TaskKind } from "@/types/workbench";

export const EXAMPLE_PRODUCT_FORM: ProductForm = {
  productName: "单缸电炸锅",
  productType: "厨房电器",
  targetAudience: "拉美家庭用户",
  platform: "Mercado Libre",
  scene: "• 现代厨房台面\n• 家庭早餐备餐\n• 小户型公寓烹饪",
  sellingPoints: "• 3L 容量\n• 温控加热\n• 不锈钢炸篮易清洗\n• 小巧省空间",
  style: "美客多风格，干净白底，商业级布光",
  prohibited: "无水印、无虚假 Logo、不变形产品外观",
  mainCount: 1,
  specCount: 1,
  detailCount: 4,
};

export interface TaskSlot {
  kind: TaskKind;
  index: number;
  fileName: string;
  usage: string;
  dimensions: string;
}

function slugFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
}

function buildUsage(kind: TaskKind, form: ProductForm): string {
  if (kind === "主图") {
    return `平台首屏主图 — ${form.platform || "电商"}`;
  }
  if (kind === "规格图") {
    return `规格/参数模块 — 目标人群：${form.targetAudience || "通用"}`;
  }
  return `详情页模块 — ${form.style || "电商详情"}`;
}

/** 按左侧数量配置生成任务槽位（不含 prompt，由 gpt-5.5 填写）。 */
export function buildTaskSlots(form: ProductForm): TaskSlot[] {
  const slug = slugFileName(form.productName || "product");
  const slots: TaskSlot[] = [];

  const push = (kind: TaskKind, count: number, kindEn: string) => {
    for (let i = 0; i < count; i++) {
      slots.push({
        kind,
        index: i + 1,
        fileName: `${slug}_${kindEn}_${i + 1}.png`,
        dimensions: "1024x1024",
        usage: buildUsage(kind, form),
      });
    }
  };

  push("主图", Math.max(0, form.mainCount), "main");
  push("规格图", Math.max(0, form.specCount), "spec");
  push("详情图", Math.max(0, form.detailCount), "detail");

  return slots;
}

export function slotToLabel(slot: TaskSlot): string {
  return `${slot.kind} ${slot.index}`;
}
