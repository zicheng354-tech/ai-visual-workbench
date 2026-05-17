/**
 * 应用部署子路径（如 https://dabanzi.ai/token/ → BASE_URL=/token/）。
 */
function normalizeBase(raw: string | undefined): string {
  if (!raw || raw === "/") return "";
  const withLead = raw.startsWith("/") ? raw : `/${raw}`;
  return withLead.replace(/\/$/, "");
}

function resolveAppBase(): string {
  const viteBase =
    typeof import.meta !== "undefined" && import.meta.env?.BASE_URL ?
      String(import.meta.env.BASE_URL)
    : "";
  if (viteBase) return normalizeBase(viteBase);

  const fromEnv = process.env.APP_BASE_PATH?.trim();
  if (fromEnv) {
    return normalizeBase(fromEnv.endsWith("/") ? fromEnv : `${fromEnv}/`);
  }
  return "";
}

export const APP_BASE = resolveAppBase();

/** 拼接同源 API / 静态资源路径。 */
export function appPath(pathname: string): string {
  const p = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return APP_BASE ? `${APP_BASE}${p}` : p;
}
