/** OpenAI Images 默认模型（可被 .env IMAGE_MODEL 覆盖，经 runtimeEnv 注入请求体）。 */
export const IMAGE15_MODEL = "gpt-image-1";

/** Prompt 默认模型（可被 .env GPT55_MODEL 覆盖）。 */
export const GPT55_MODEL = "gpt-4o";

export const DEFAULT_BODY_TEMPLATE = `{
  "model": "${IMAGE15_MODEL}",
  "prompt": "Use the uploaded reference image as the exact product reference. Preserve the product shape, structure, material, color, and key details. Do not invent a different product. {{prompt}}\\n\\nNegative prompt: {{negativePrompt}}",
  "imageBase64": "{{productImageBase64}}",
  "imageMime": "{{productImageMime}}",
  "n": 1,
  "size": "1024x1024"
}`;
