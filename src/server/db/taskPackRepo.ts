import fs from "node:fs";
import type { PromptTaskDto, WorkflowConfigDto } from "@/api/types";
import { getDatabase, getReferenceImagePath } from "@/server/db/init";
import type { ProductForm, PromptTask, TaskStatus } from "@/types/workbench";

export interface TaskPackSummary {
  id: string;
  productName: string;
  platform: string;
  taskCount: number;
  completedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskPackDetail {
  taskPackId: string;
  form: ProductForm;
  productImageBase64: string;
  productImageMime: string;
  config: Pick<WorkflowConfigDto, "ratio" | "negativeAppend" | "bodyTemplateJson">;
  qa: Record<string, boolean>;
  tasks: PromptTask[];
  createdAt: string;
  updatedAt: string;
}

interface SavePackInput {
  taskPackId: string;
  form: ProductForm;
  productImageBase64: string;
  productImageMime: string;
  ratio: string;
  negativeAppend: string;
  bodyTemplateJson: string;
  tasks: PromptTaskDto[];
}

function nowMs(): number {
  return Date.now();
}

function touchPack(packId: string): void {
  getDatabase()
    .prepare("UPDATE task_packs SET updated_at = ? WHERE id = ?")
    .run(nowMs(), packId);
}

function dtoToRow(packId: string, dto: PromptTaskDto, sortOrder: number) {
  return {
    id: dto.id,
    pack_id: packId,
    kind: dto.kind,
    label: dto.label,
    prompt: dto.prompt,
    negative_prompt: dto.negativePrompt ?? null,
    status: dto.status,
    file_name: dto.fileName,
    dimensions: dto.dimensions,
    usage: dto.usage,
    image_url: dto.imageUrl ?? null,
    error: dto.error ?? null,
    sort_order: sortOrder,
  };
}

function rowToTask(row: Record<string, unknown>): PromptTask {
  return {
    id: String(row.id),
    kind: row.kind as PromptTask["kind"],
    label: String(row.label),
    prompt: String(row.prompt),
    negativePrompt: row.negative_prompt ? String(row.negative_prompt) : undefined,
    status: row.status as TaskStatus,
    fileName: String(row.file_name),
    dimensions: String(row.dimensions),
    usage: String(row.usage),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    error: row.error ? String(row.error) : undefined,
  };
}

/**
 * 创建任务包并写入参考图文件。
 */
export function saveTaskPack(input: SavePackInput): void {
  const db = getDatabase();
  const ts = nowMs();
  const form = input.form;

  const insertPack = db.prepare(`
    INSERT INTO task_packs (
      id, product_name, platform, form_json, product_image_mime,
      ratio, negative_append, body_template_json, qa_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?)
  `);

  const insertTask = db.prepare(`
    INSERT INTO pack_tasks (
      id, pack_id, kind, label, prompt, negative_prompt, status,
      file_name, dimensions, usage, image_url, error, sort_order
    ) VALUES (
      @id, @pack_id, @kind, @label, @prompt, @negative_prompt, @status,
      @file_name, @dimensions, @usage, @image_url, @error, @sort_order
    )
  `);

  const tx = db.transaction(() => {
    insertPack.run(
      input.taskPackId,
      form.productName,
      form.platform,
      JSON.stringify(form),
      input.productImageMime,
      input.ratio,
      input.negativeAppend,
      input.bodyTemplateJson,
      ts,
      ts,
    );
    input.tasks.forEach((t, i) => insertTask.run(dtoToRow(input.taskPackId, t, i)));
  });
  tx();

  fs.writeFileSync(getReferenceImagePath(input.taskPackId), Buffer.from(input.productImageBase64, "base64"));
}

/**
 * 更新单条任务状态（生图完成/失败）。
 */
export function updatePackTask(
  packId: string,
  taskId: string,
  patch: Partial<Pick<PromptTask, "status" | "imageUrl" | "prompt">> & { error?: string | null },
): void {
  const sets: string[] = [];
  const values: unknown[] = [];

  if (patch.status !== undefined) {
    sets.push("status = ?");
    values.push(patch.status);
  }
  if (patch.imageUrl !== undefined) {
    sets.push("image_url = ?");
    values.push(patch.imageUrl);
  }
  if ("error" in patch) {
    sets.push("error = ?");
    values.push(patch.error ?? null);
  }
  if (patch.prompt !== undefined) {
    sets.push("prompt = ?");
    values.push(patch.prompt);
  }

  if (!sets.length) return;

  values.push(taskId, packId);
  getDatabase()
    .prepare(`UPDATE pack_tasks SET ${sets.join(", ")} WHERE id = ? AND pack_id = ?`)
    .run(...values);
  touchPack(packId);
}

/**
 * 保存质检勾选状态。
 */
export function updatePackQa(packId: string, qa: Record<string, boolean>): void {
  getDatabase()
    .prepare("UPDATE task_packs SET qa_json = ?, updated_at = ? WHERE id = ?")
    .run(JSON.stringify(qa), nowMs(), packId);
}

/**
 * 任务历史列表（按更新时间倒序）。
 */
export function listTaskPacks(limit = 50): TaskPackSummary[] {
  const rows = getDatabase()
    .prepare(
      `
    SELECT
      p.id,
      p.product_name,
      p.platform,
      p.created_at,
      p.updated_at,
      COUNT(t.id) AS task_count,
      SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed_count
    FROM task_packs p
    LEFT JOIN pack_tasks t ON t.pack_id = p.id
    GROUP BY p.id
    ORDER BY p.updated_at DESC
    LIMIT ?
  `,
    )
    .all(limit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    productName: String(r.product_name),
    platform: String(r.platform),
    taskCount: Number(r.task_count) || 0,
    completedCount: Number(r.completed_count) || 0,
    createdAt: new Date(Number(r.created_at)).toISOString(),
    updatedAt: new Date(Number(r.updated_at)).toISOString(),
  }));
}

/**
 * 读取完整任务包（含参考图 base64）。
 */
export function getTaskPackDetail(packId: string): TaskPackDetail | null {
  const pack = getDatabase()
    .prepare("SELECT * FROM task_packs WHERE id = ?")
    .get(packId) as Record<string, unknown> | undefined;

  if (!pack) return null;

  const taskRows = getDatabase()
    .prepare("SELECT * FROM pack_tasks WHERE pack_id = ? ORDER BY sort_order ASC")
    .all(packId) as Array<Record<string, unknown>>;

  const imagePath = getReferenceImagePath(packId);
  let productImageBase64 = "";
  if (fs.existsSync(imagePath)) {
    productImageBase64 = fs.readFileSync(imagePath).toString("base64");
  }

  let qa: Record<string, boolean> = {};
  try {
    qa = JSON.parse(String(pack.qa_json)) as Record<string, boolean>;
  } catch {
    qa = {};
  }

  return {
    taskPackId: packId,
    form: JSON.parse(String(pack.form_json)) as ProductForm,
    productImageBase64,
    productImageMime: String(pack.product_image_mime),
    config: {
      ratio: String(pack.ratio),
      negativeAppend: String(pack.negative_append),
      bodyTemplateJson: String(pack.body_template_json),
    },
    qa,
    tasks: taskRows.map(rowToTask),
    createdAt: new Date(Number(pack.created_at)).toISOString(),
    updatedAt: new Date(Number(pack.updated_at)).toISOString(),
  };
}

/**
 * 删除任务包及参考图。
 */
export function deleteTaskPack(packId: string): boolean {
  const result = getDatabase().prepare("DELETE FROM task_packs WHERE id = ?").run(packId);
  const imagePath = getReferenceImagePath(packId);
  if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  return result.changes > 0;
}
