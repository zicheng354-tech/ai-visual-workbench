/**
 * Image2 / OpenAI Images 上游转发（Vite /__/image2 与工作流 API 共用）。
 */

export interface Image2UpstreamEnv {
  baseUrlForProxy?: string;
  extraHeaders: Record<string, string>;
  authHeaderName: string;
  authHeaderValue?: string;
}

export function splitBaseUrl(full: string): { target: string; pathPrefix: string } {
  const u = new URL(full);
  const pathPrefix = u.pathname.replace(/\/$/, "") + (u.search || "");
  return {
    target: `${u.protocol}//${u.host}`,
    pathPrefix: pathPrefix || "/",
  };
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}

/** 含参考图时转为 OpenAI /edits 的 multipart。 */
export function buildOpenAiImageEditPayload(bodyJson: Record<string, unknown>, baseUrlForProxy: string) {
  const imageBase64 = pickString(bodyJson, [
    "imageBase64",
    "image_base64",
    "productImageBase64",
    "product_image_base64",
  ]);
  if (!imageBase64) return null;

  const mime =
    pickString(bodyJson, ["imageMime", "image_mime", "productImageMime", "product_image_mime"]) ||
    "image/png";
  const cleanBase64 = imageBase64.includes(",") ? imageBase64.split(",").pop()! : imageBase64;
  const imageBuffer = Buffer.from(cleanBase64, "base64");
  const form = new FormData();

  const prompt = pickString(bodyJson, ["prompt", "text"]);
  if (prompt) form.set("prompt", prompt);
  form.set("model", pickString(bodyJson, ["model"]) || "gpt-image-1.5");
  form.set("size", pickString(bodyJson, ["size"]) || "1024x1024");
  form.set("n", String(typeof bodyJson.n === "number" ? bodyJson.n : Number(bodyJson.n || 1)));
  const quality = pickString(bodyJson, ["quality"]);
  if (quality) form.set("quality", quality);
  const background = pickString(bodyJson, ["background"]);
  if (background) form.set("background", background);
  form.set("image", new Blob([imageBuffer], { type: mime }), `reference.${mime.split("/")[1] || "png"}`);

  const { target, pathPrefix } = splitBaseUrl(baseUrlForProxy);
  const editPath = pathPrefix.replace(/\/generations(?:\?.*)?$/, "/edits");
  return {
    url: `${target}${editPath.startsWith("/") ? "" : "/"}${editPath}`,
    body: form,
  };
}

/**
 * 转发 JSON 请求体至 Image2 上游，返回原始 fetch Response。
 */
export async function forwardImage2Json(
  env: Image2UpstreamEnv,
  bodyJson: Record<string, unknown>,
  contentType = "application/json",
): Promise<Response> {
  if (!env.baseUrlForProxy) {
    throw new Error("Missing IMAGE2_BASE_URL in .env");
  }

  const editPayload = buildOpenAiImageEditPayload(bodyJson, env.baseUrlForProxy);
  const { target, pathPrefix } = splitBaseUrl(env.baseUrlForProxy);

  const headers: Record<string, string> = editPayload
    ? { ...env.extraHeaders }
    : { "content-type": contentType, ...env.extraHeaders };

  if (env.authHeaderValue) {
    headers[env.authHeaderName] = env.authHeaderValue;
  }

  const url = editPayload?.url ?? `${target}${pathPrefix.startsWith("/") ? "" : "/"}${pathPrefix}`;
  return fetch(url, {
    method: "POST",
    headers,
    body: editPayload?.body ?? JSON.stringify(bodyJson),
  });
}
