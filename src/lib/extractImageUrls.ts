const URL_LIKE =
  /https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|gif)(?:\?[^\s"'<>]*)?/gi;

function pushB64Json(target: string[], value: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  if (trimmed.startsWith("data:image/")) {
    target.push(trimmed);
    return;
  }
  target.push(`data:image/png;base64,${trimmed}`);
}

/**
 * 从 Image2 / OpenAI Images 响应中提取可展示的图片地址（含 data URL）。
 */
export function extractImageUrlsFromPayload(data: unknown): string[] {
  const urls: string[] = [];
  const raw = JSON.stringify(data);
  const hits = raw.match(URL_LIKE) ?? [];
  urls.push(...hits);

  const walk = (v: unknown): void => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const item of v) {
        if (item && typeof item === "object") {
          const row = item as Record<string, unknown>;
          if (typeof row.url === "string" && row.url.trim()) {
            urls.push(row.url.trim());
          }
          if (typeof row.b64_json === "string") {
            pushB64Json(urls, row.b64_json);
          }
        }
        walk(item);
      }
      return;
    }
    for (const val of Object.values(v as Record<string, unknown>)) {
      if (typeof val === "string" && val.startsWith("data:image/")) {
        urls.push(val);
      } else if (val && typeof val === "object") {
        walk(val);
      }
    }
  };

  walk(data);
  return [...new Set(urls)];
}

/** 从单次 API 响应中取第一张图。 */
export function extractFirstImageUrl(data: unknown): string | undefined {
  return extractImageUrlsFromPayload(data)[0];
}
