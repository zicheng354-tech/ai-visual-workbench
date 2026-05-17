import type { ApiResponse } from "@/api/types";
import { appPath } from "@/lib/appPath";

export interface ApiHealthDto {
  prompts: { configured: boolean; model: string; proxy: string };
  images: { configured: boolean; model: string; proxy: string };
}

/** 检查 Prompt / 生图 API 是否已在服务端配置。 */
export async function apiCheckHealth(): Promise<ApiHealthDto> {
  const res = await fetch(appPath("/api/v1/health"));
  const json = (await res.json()) as ApiResponse<ApiHealthDto>;
  if (!json.ok) {
    throw new Error(json.error || "健康检查失败");
  }
  return json.data;
}
