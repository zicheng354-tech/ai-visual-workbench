import type { ProductForm } from "@/types/workbench";

/** 生图请求体插值变量（prompt 已由 gpt-5.5 写好）。 */
export function buildInterpolationVars(opts: {
  form: ProductForm;
  ratio: string;
  prompt: string;
  negativePrompt: string;
  negativePromptAppend?: string;
  productImageBase64: string;
  productImageMime: string;
}): Record<string, string> {
  const sellingJoined = opts.form.sellingPoints
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .join("；");

  const neg = [opts.negativePrompt, opts.negativePromptAppend].filter(Boolean).join(", ");

  return {
    product_name: opts.form.productName,
    productName: opts.form.productName,
    category: opts.form.productType,
    type: opts.form.productType,
    market: opts.form.platform,
    platform: opts.form.platform,
    audience: opts.form.targetAudience,
    targetAudience: opts.form.targetAudience,
    scene: opts.form.scene.replace(/\n/g, ", "),
    sellingPoints: sellingJoined,
    selling_points: sellingJoined,
    features: sellingJoined,
    style: opts.form.style,
    prohibited: opts.form.prohibited,
    ratio: opts.ratio,
    negativePrompt: neg,
    prompt: opts.prompt,
    text: opts.prompt,
    productImageBase64: opts.productImageBase64,
    productImageMime: opts.productImageMime,
  };
}
