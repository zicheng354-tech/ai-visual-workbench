import {
  deleteTaskPack,
  getTaskPackDetail,
  listTaskPacks,
  updatePackQa,
} from "@/server/db/taskPackRepo";

export function handleListHistory() {
  return { packs: listTaskPacks(100) };
}

export function handleGetHistoryPack(packId: string) {
  const detail = getTaskPackDetail(packId);
  if (!detail) {
    throw new Error("任务包不存在");
  }
  return detail;
}

export function handleDeleteHistoryPack(packId: string) {
  if (!deleteTaskPack(packId)) {
    throw new Error("任务包不存在");
  }
  return { ok: true as const };
}

export function handleUpdatePackQa(packId: string, qa: Record<string, boolean>) {
  updatePackQa(packId, qa);
  return { ok: true as const };
}
