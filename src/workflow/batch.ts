import { executeImage15Task } from "@/workflow/image15";
import type { BatchProgressCallbacks, ProductInput, WorkbenchWorkflowDeps } from "@/workflow/types";
import type { PromptTask } from "@/types/workbench";

/**
 * 步骤 2：对 prompt-pack 中 pending / failed 任务依次调用 gpt-image-1.5（串行批量，避免并发压垮代理）。
 */
export async function batchExecuteImage15(
  deps: WorkbenchWorkflowDeps,
  input: ProductInput,
  tasks: PromptTask[],
  callbacks: BatchProgressCallbacks,
): Promise<void> {
  const queue = tasks.filter((t) => t.status === "pending" || t.status === "failed");
  for (const task of queue) {
    callbacks.onTaskStart(task.id);
    try {
      const { imageUrl } = await executeImage15Task(deps, input, task);
      callbacks.onTaskSuccess(task.id, imageUrl);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      callbacks.onTaskError(task.id, message);
    }
  }
}
