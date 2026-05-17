import { HISTORY_API } from "@/api/routes";
import { appPath } from "@/lib/appPath";
import type {
  ApiResponse,
  ListHistoryResponse,
  TaskPackDetailDto,
  UpdatePackQaRequest,
} from "@/api/types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const json = (await res.json()) as ApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || `GET ${url} failed`);
  }
  return json.data;
}

async function sendJson<TReq, TRes>(method: string, url: string, body?: TReq): Promise<TRes> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as ApiResponse<TRes>;
  if (!json.ok) {
    throw new Error(json.error || `${method} ${url} failed`);
  }
  return json.data;
}

export function apiListHistory(): Promise<ListHistoryResponse> {
  return getJson(appPath(HISTORY_API.list));
}

export function apiGetHistoryPack(packId: string): Promise<TaskPackDetailDto> {
  return getJson(appPath(HISTORY_API.pack(packId)));
}

export function apiDeleteHistoryPack(packId: string): Promise<{ ok: true }> {
  return sendJson("DELETE", appPath(HISTORY_API.pack(packId)));
}

export function apiUpdatePackQa(packId: string, qa: UpdatePackQaRequest["qa"]): Promise<{ ok: true }> {
  return sendJson("PATCH", appPath(HISTORY_API.packQa(packId)), { qa });
}
