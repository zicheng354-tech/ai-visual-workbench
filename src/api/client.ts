import { WORKFLOW_API } from "@/api/routes";
import { appPath } from "@/lib/appPath";
import type {
  ApiFailure,
  ApiResponse,
  ApiSuccess,
  BatchGenerateImagesRequest,
  BatchGenerateImagesResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  GeneratePromptsRequest,
  GeneratePromptsResponse,
} from "@/api/types";

async function parseApiResponse<T>(res: Response): Promise<ApiResponse<T>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new Error(text.slice(0, 300) || `HTTP ${res.status}`);
  }
}

async function postJson<TReq, TRes>(url: string, body: TReq): Promise<TRes> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await parseApiResponse<TRes>(res);
  if (!json.ok) {
    throw new Error((json as ApiFailure).error || `API ${url} failed (${res.status})`);
  }
  return (json as ApiSuccess<TRes>).data;
}

/** API-1：原图 + 产品信息 → gpt 写 prompt-pack。 */
export function apiGeneratePrompts(body: GeneratePromptsRequest): Promise<GeneratePromptsResponse> {
  return postJson(appPath(WORKFLOW_API.promptsGenerate), body);
}

/** API-2a：单张生图（含返工）。 */
export function apiGenerateImage(body: GenerateImageRequest): Promise<GenerateImageResponse> {
  return postJson(appPath(WORKFLOW_API.imagesGenerate), body);
}

/** API-2b：批量生图。 */
export function apiBatchGenerateImages(
  body: BatchGenerateImagesRequest,
): Promise<BatchGenerateImagesResponse> {
  return postJson(appPath(WORKFLOW_API.imagesBatch), body);
}
