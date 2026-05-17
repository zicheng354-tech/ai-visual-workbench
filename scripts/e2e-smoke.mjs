/**
 * 端到端冒烟：生成 Prompt 包 → 单张生图 → 查历史
 * 用法：node scripts/e2e-smoke.mjs
 */

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:8789/token").replace(/\/$/, "");

/** 1x1 PNG */
const PRODUCT_IMAGE_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const form = {
  productName: "单缸电炸锅（联调）",
  productType: "厨房电器",
  targetAudience: "拉美家庭用户",
  platform: "Mercado Libre",
  scene: "现代厨房台面，家庭早餐",
  sellingPoints: "3L容量，温控加热，易清洗",
  style: "美客多风格，干净白底，商业布光",
  prohibited: "无水印、无虚假Logo",
  mainCount: 1,
  specCount: 0,
  detailCount: 0,
};

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json.data;
}

async function get(path) {
  const res = await fetch(`${BASE}${path}`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json.data;
}

function preview(s, max = 120) {
  if (!s) return "(empty)";
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

async function main() {
  console.log("=== 1. Health ===");
  const health = await get("/api/v1/health");
  console.log(JSON.stringify(health, null, 2));

  console.log("\n=== 2. Generate prompts (gpt-4o) ===");
  const t0 = Date.now();
  const pack = await post("/api/v1/workflow/prompts/generate", {
    product: {
      form,
      productImageBase64: PRODUCT_IMAGE_BASE64,
      productImageMime: "image/png",
    },
    config: { ratio: "1:1", negativeAppend: "" },
    bodyTemplateJson: JSON.stringify({
      model: health.images.model,
      prompt:
        "Use the uploaded reference image as the exact product reference. {{prompt}}\\n\\nNegative: {{negativePrompt}}",
      imageBase64: "{{productImageBase64}}",
      imageMime: "{{productImageMime}}",
      n: 1,
      size: "1024x1024",
    }),
  });
  console.log(`taskPackId: ${pack.taskPackId} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  console.log(`tasks: ${pack.tasks.length}`);
  for (const t of pack.tasks) {
    console.log(`  - [${t.kind}] ${t.label}`);
    console.log(`    prompt: ${preview(t.prompt, 160)}`);
  }

  const task = pack.tasks[0];
  if (!task) throw new Error("无任务");

  console.log("\n=== 3. Generate image (gpt-image-1) ===");
  const t1 = Date.now();
  const img = await post("/api/v1/workflow/images/generate", {
    taskPackId: pack.taskPackId,
    product: {
      form,
      productImageBase64: PRODUCT_IMAGE_BASE64,
      productImageMime: "image/png",
    },
    config: {
      ratio: "1:1",
      negativeAppend: "",
      bodyTemplateJson: JSON.stringify({
        model: health.images.model,
        prompt:
          "Use the uploaded reference image as the exact product reference. {{prompt}}\\n\\nNegative: {{negativePrompt}}",
        imageBase64: "{{productImageBase64}}",
        imageMime: "{{productImageMime}}",
        n: 1,
        size: "1024x1024",
      }),
    },
    task,
  });
  const elapsed = ((Date.now() - t1) / 1000).toFixed(1);
  const isDataUrl = img.imageUrl?.startsWith("data:image/");
  console.log(`taskId: ${img.taskId} (${elapsed}s)`);
  console.log(`imageUrl: ${isDataUrl ? `data:image/… (${img.imageUrl.length} chars)` : preview(img.imageUrl, 80)}`);

  console.log("\n=== 4. History ===");
  const history = await get("/api/v1/history/packs");
  const row = history.packs.find((p) => p.id === pack.taskPackId);
  console.log(`packs in DB: ${history.packs.length}`);
  console.log(
    row ?
      `this pack: ${row.productName} · ${row.completedCount}/${row.taskCount} completed`
    : "this pack: NOT FOUND",
  );

  console.log("\n✅ E2E smoke passed");
}

main().catch((e) => {
  console.error("\n❌ E2E failed:", e.message);
  process.exit(1);
});
