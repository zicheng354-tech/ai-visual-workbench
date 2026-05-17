import "./App.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { EXAMPLE_PRODUCT_FORM } from "@/lib/taskSlots";
import {
  apiBatchGenerateImages,
  apiCheckHealth,
  apiGenerateImage,
  apiGeneratePrompts,
  apiGetHistoryPack,
  apiUpdatePackQa,
  taskFromDto,
  taskToDto,
} from "@/api";
import type { ApiHealthDto } from "@/api/healthClient";
import { HistoryPanel } from "@/components/HistoryPanel";
import type { GeneratedAsset, ProductForm, PromptTask } from "@/types/workbench";
import { DEFAULT_BODY_TEMPLATE } from "@/workflow/config";

const BODY_TEMPLATE_LS = "ai-visual-workbench-body-json-v5";

type AppView = "workbench" | "history";

const QA_ITEMS = [
  "产品外观与参考图一致",
  "无虚假 Logo / 水印",
  "文字区域留白合理、无乱码",
  "场景与目标市场匹配",
  "规格/参数信息可读",
] as const;

function loadStoredBodyTemplate(): string {
  try {
    const s = localStorage.getItem(BODY_TEMPLATE_LS);
    return s?.trim()?.length ? s : DEFAULT_BODY_TEMPLATE;
  } catch {
    return DEFAULT_BODY_TEMPLATE;
  }
}

function Ico({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function App() {
  const fileRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<AppView>("workbench");
  const [dark, setDark] = useState(false);
  const [form, setForm] = useState<ProductForm>(() => ({
    ...EXAMPLE_PRODUCT_FORM,
    productName: "",
    productType: "厨房电器",
    targetAudience: "",
    platform: "",
    scene: "",
    sellingPoints: "",
    style: "",
    prohibited: "",
  }));
  const [ratio] = useState("1:1");
  const [productPreviewUrl, setProductPreviewUrl] = useState<string | null>(null);
  const [productImageBase64, setProductImageBase64] = useState("");
  const [productImageMime, setProductImageMime] = useState("");
  const [bodyTemplateJson, setBodyTemplateJson] = useState(loadStoredBodyTemplate);
  const [negativeAppend, setNegativeAppend] = useState("");
  const [taskPackId, setTaskPackId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<PromptTask[]>([]);
  const [reworkNotes, setReworkNotes] = useState<Record<string, string>>({});
  const [batchRunning, setBatchRunning] = useState(false);
  const [promptPackLoading, setPromptPackLoading] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [qaChecked, setQaChecked] = useState<Record<string, boolean>>({});
  const [apiHealth, setApiHealth] = useState<ApiHealthDto | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    void apiCheckHealth()
      .then(setApiHealth)
      .catch(() => setApiHealth(null));
  }, []);

  useEffect(() => {
    if (!taskPackId) return;
    const timer = window.setTimeout(() => {
      void apiUpdatePackQa(taskPackId, qaChecked).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [taskPackId, qaChecked]);

  const productInput = useMemo(
    () => ({
      form,
      productImageBase64,
      productImageMime,
    }),
    [form, productImageBase64, productImageMime],
  );

  const patchForm = (patch: Partial<ProductForm>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const onPickProductImage = async (file: File | null) => {
    if (productPreviewUrl) URL.revokeObjectURL(productPreviewUrl);
    setProductPreviewUrl(null);
    setProductImageBase64("");
    setProductImageMime("");
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setLastError("参考图仅支持 JPG / PNG / WEBP");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setLastError("参考图不能超过 10MB");
      return;
    }
    setLastError(null);
    setProductImageMime(file.type || "image/png");
    setProductPreviewUrl(URL.createObjectURL(file));
    const b64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const res = typeof r.result === "string" ? r.result : "";
        const comma = res.indexOf(",");
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      r.onerror = () => reject(new Error("read fail"));
      r.readAsDataURL(file);
    });
    setProductImageBase64(b64);
  };

  const generateTaskPack = () => {
    void (async () => {
      setPromptPackLoading(true);
      setLastError(null);
      try {
        const data = await apiGeneratePrompts({
          product: productInput,
          config: { ratio, negativeAppend },
          bodyTemplateJson,
        });
        setTaskPackId(data.taskPackId);
        setTasks(data.tasks.map(taskFromDto));
      } catch (e) {
        setLastError(e instanceof Error ? e.message : String(e));
      } finally {
        setPromptPackLoading(false);
      }
    })();
  };

  const updateTask = (id: string, patch: Partial<PromptTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const runTaskById = async (taskId: string, rework = false) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || !taskPackId) return;
    setLastError(null);
    updateTask(taskId, { status: "running", error: undefined });
    try {
      const { imageUrl } = await apiGenerateImage({
        taskPackId,
        product: productInput,
        config: { ratio, negativeAppend, bodyTemplateJson },
        task: taskToDto(task),
        rework,
        reworkNote: rework ? reworkNotes[taskId] : undefined,
      });
      updateTask(taskId, { status: "completed", imageUrl });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      updateTask(taskId, { status: "failed", error: msg });
      setLastError(msg);
    }
  };

  const runBatchGenerate = async () => {
    const pending = tasks.filter((t) => t.status === "pending" || t.status === "failed");
    if (!pending.length || !taskPackId) return;
    setBatchRunning(true);
    setLastError(null);
    const pendingIds = new Set(pending.map((t) => t.id));
    pending.forEach((t) => updateTask(t.id, { status: "running", error: undefined }));

    try {
      const { results } = await apiBatchGenerateImages({
        taskPackId,
        product: productInput,
        config: { ratio, negativeAppend, bodyTemplateJson },
        tasks: tasks.map(taskToDto),
      });
      for (const r of results) {
        if (!pendingIds.has(r.taskId)) continue;
        if (r.status === "completed" && r.imageUrl) {
          updateTask(r.taskId, { status: "completed", imageUrl: r.imageUrl });
        } else {
          updateTask(r.taskId, { status: "failed", error: r.error ?? "生成失败" });
          setLastError(r.error ?? "批量生成失败");
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      pending.forEach((t) => updateTask(t.id, { status: "failed", error: msg }));
      setLastError(msg);
    }
    setBatchRunning(false);
  };

  const assets: GeneratedAsset[] = useMemo(
    () =>
      tasks
        .filter((t) => t.imageUrl)
        .map((t) => ({
          taskId: t.id,
          kind: t.kind,
          title: `${t.kind} / ${t.label}`,
          fileName: t.fileName,
          imageUrl: t.imageUrl!,
          status: t.status === "completed" ? "live" : "failed",
        })),
    [tasks],
  );

  const exportJson = () => {
    const payload = {
      taskPackId,
      product: form,
      tasks,
      assets,
      qa: qaChecked,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `codex-task-pack-${taskPackId ?? "draft"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const persistBodyTemplate = (v: string) => {
    setBodyTemplateJson(v);
    try {
      localStorage.setItem(BODY_TEMPLATE_LS, v);
    } catch {
      /* ignore */
    }
  };

  const startNewTask = () => {
    if (productPreviewUrl) URL.revokeObjectURL(productPreviewUrl);
    setProductPreviewUrl(null);
    setProductImageBase64("");
    setProductImageMime("");
    setTasks([]);
    setTaskPackId(null);
    setQaChecked({});
    setReworkNotes({});
    setLastError(null);
    setForm({
      ...EXAMPLE_PRODUCT_FORM,
      productName: "",
      productType: "厨房电器",
      targetAudience: "",
      platform: "",
      scene: "",
      sellingPoints: "",
      style: "",
      prohibited: "",
    });
    setView("workbench");
  };

  const openPackFromHistory = (packId: string) => {
    void (async () => {
      setLastError(null);
      try {
        const d = await apiGetHistoryPack(packId);
        if (productPreviewUrl) URL.revokeObjectURL(productPreviewUrl);
        setForm(d.form);
        setProductImageBase64(d.productImageBase64);
        setProductImageMime(d.productImageMime);
        setProductPreviewUrl(
          d.productImageBase64 ?
            `data:${d.productImageMime};base64,${d.productImageBase64}`
          : null,
        );
        setBodyTemplateJson(d.config.bodyTemplateJson);
        setNegativeAppend(d.config.negativeAppend);
        setTaskPackId(d.taskPackId);
        setTasks(d.tasks.map(taskFromDto));
        setQaChecked(d.qa);
        setReworkNotes({});
        setView("workbench");
      } catch (e) {
        setLastError(e instanceof Error ? e.message : String(e));
      }
    })();
  };

  const statusLabel = (s: PromptTask["status"]) => {
    switch (s) {
      case "completed":
        return "Completed";
      case "running":
        return "Running";
      case "failed":
        return "Failed";
      default:
        return "Pending";
    }
  };

  return (
    <div className="codex-app">
      <header className="codex-topbar">
        <div className="codex-topbar__left">
          <h1 className="codex-topbar__title">CODEX IMAGE SOP 电商详情页生图工作台</h1>
          <div className="codex-badges">
            <span
              className={`badge-pill ${apiHealth?.prompts.configured && apiHealth?.images.configured ? "badge-pill--live" : ""}`}
            >
              {apiHealth?.prompts.configured && apiHealth?.images.configured ? "API 已接通" : "API 未配置"}
            </span>
            <span className="badge-pill badge-pill--prompt">
              Prompt: {apiHealth?.prompts.model ?? "—"}
            </span>
            <span className="badge-pill">Image: {apiHealth?.images.model ?? "—"}</span>
          </div>
        </div>
        <div className="codex-topbar__right">
          <button type="button" className="btn-ghost" onClick={() => setDark((d) => !d)}>
            {dark ? "浅色" : "Dark"}
          </button>
          <button type="button" className="btn-ghost">
            User Guide
          </button>
          <button type="button" className="btn-blue" onClick={() => window.location.reload()}>
            Restart to Update
          </button>
        </div>
      </header>

      <div className="codex-body">
        <aside className="codex-sidebar" aria-label="导航">
          <button
            type="button"
            className={`sb-item ${view === "workbench" ? "sb-item--on" : ""}`}
            onClick={() => setView("workbench")}
          >
            <Ico d="M4 5h16v4H4V5zm0 6h10v10H4V11zm12 6h8v10h-8V17z" />
            工作台
          </button>
          <button
            type="button"
            className={`sb-item ${view === "history" ? "sb-item--on" : ""}`}
            onClick={() => setView("history")}
          >
            <Ico d="M12 8v4l3 3M12 2a10 10 0 100 16 10 10 0 000-16z" />
            任务历史
          </button>
          <button type="button" className="sb-item" disabled>
            <Ico d="M4 4h16v16H4V4zm2 10h5v5H6v-5zm0-8h12v7H6V6z" />
            资产中心
          </button>
          <button type="button" className="sb-item" disabled>
            <Ico d="M12 8a4 4 0 114 4 4 4 0 01-4-4zm8 7v2h-4v-2a8 8 0 01-16 0v2H4v-2a10 10 0 1020 0z" />
            设置
          </button>

          <p className="codex-sidebar__section">Quick Access</p>
          <button type="button" className="sb-item" onClick={startNewTask}>
            <Ico d="M12 5v14M5 12h14" />
            新建任务
          </button>
        </aside>

        <main className="codex-main">
          {lastError ? <div className="alert-error">{lastError}</div> : null}

          {view === "history" ? (
            <HistoryPanel onOpenPack={openPackFromHistory} />
          ) : (
          <div className="codex-columns">
            {/* 01 产品资料 */}
            <section className="col-panel">
              <div className="col-panel__head">
                <h2>01 产品资料</h2>
                <button type="button" className="btn-sm" onClick={() => setForm(EXAMPLE_PRODUCT_FORM)}>
                  填入示例
                </button>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="pname">产品名称</label>
                  <input
                    id="pname"
                    value={form.productName}
                    onChange={(e) => patchForm({ productName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="ptype">产品类型</label>
                  <input
                    id="ptype"
                    value={form.productType}
                    onChange={(e) => patchForm({ productType: e.target.value })}
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="aud">目标人群</label>
                  <input
                    id="aud"
                    value={form.targetAudience}
                    onChange={(e) => patchForm({ targetAudience: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="plat">售卖平台</label>
                  <input
                    id="plat"
                    value={form.platform}
                    onChange={(e) => patchForm({ platform: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="scene">使用场景</label>
                <textarea
                  id="scene"
                  rows={2}
                  className="field-textarea--compact"
                  value={form.scene}
                  onChange={(e) => patchForm({ scene: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="sell">核心卖点</label>
                <textarea
                  id="sell"
                  rows={2}
                  className="field-textarea--compact"
                  value={form.sellingPoints}
                  onChange={(e) => patchForm({ sellingPoints: e.target.value })}
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="style">视觉风格</label>
                  <textarea
                    id="style"
                    rows={2}
                    className="field-textarea--compact"
                    value={form.style}
                    onChange={(e) => patchForm({ style: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="proh">禁止项</label>
                  <textarea
                    id="proh"
                    rows={2}
                    className="field-textarea--compact"
                    value={form.prohibited}
                    onChange={(e) => patchForm({ prohibited: e.target.value })}
                  />
                </div>
              </div>

              <div className="count-row">
                <div className="count-box field">
                  <label htmlFor="mc">主图</label>
                  <input
                    id="mc"
                    type="number"
                    min={0}
                    max={12}
                    value={form.mainCount}
                    onChange={(e) => patchForm({ mainCount: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="count-box field">
                  <label htmlFor="sc">规格图</label>
                  <input
                    id="sc"
                    type="number"
                    min={0}
                    max={12}
                    value={form.specCount}
                    onChange={(e) => patchForm({ specCount: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="count-box field">
                  <label htmlFor="dc">详情图</label>
                  <input
                    id="dc"
                    type="number"
                    min={0}
                    max={20}
                    value={form.detailCount}
                    onChange={(e) => patchForm({ detailCount: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="field">
                <label>上传产品参考图</label>
                <input
                  ref={fileRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void onPickProductImage(e.target.files?.[0] ?? null)}
                />
                <button type="button" className="upload-box" onClick={() => fileRef.current?.click()}>
                  {productPreviewUrl ? (
                    <img src={productPreviewUrl} alt="参考图" />
                  ) : (
                    <>
                      <Ico d="M7 18a4 4 0 019.33-3M16 17a4 4 0 10-4-7M12 12v9M9 15l3-3 3 3" />
                      <span className="upload-box__meta">支持 JPG / PNG / WEBP，最大 10MB</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                className="btn-blue btn-blue--lg"
                disabled={promptPackLoading}
                onClick={generateTaskPack}
              >
                {promptPackLoading ? "gpt-5.5 撰写 Prompt 中…" : "生成任务包（gpt-5.5）"}
              </button>

              <details className="dev-fold">
                <summary>开发者 · Image2 请求体</summary>
                <div className="field" style={{ marginTop: 10 }}>
                  <label htmlFor="neg">追加负面词</label>
                  <input
                    id="neg"
                    value={negativeAppend}
                    onChange={(e) => setNegativeAppend(e.target.value)}
                    placeholder="与库内 negative 合并"
                  />
                </div>
                <textarea
                  className="textarea-dev"
                  spellCheck={false}
                  value={bodyTemplateJson}
                  onChange={(e) => persistBodyTemplate(e.target.value)}
                />
              </details>
            </section>

            {/* 02 Prompt Pack */}
            <section className="col-panel">
              <div className="col-panel__head">
                <h2>02 Prompt Pack</h2>
                <button
                  type="button"
                  className="btn-sm btn-sm--primary"
                  disabled={!tasks.length || batchRunning}
                  onClick={() => void runBatchGenerate()}
                >
                  {batchRunning ? "批量生成中…" : "Batch Generate"}
                </button>
              </div>

              {taskPackId ? (
                <div className="pack-meta">
                  <div>
                    <strong>Task ID:</strong> {taskPackId}
                  </div>
                  <br />
                  <strong>Counts:</strong> 主图 {form.mainCount} · 规格图 {form.specCount} · 详情图 {form.detailCount}
                  <br />
                  <strong>Prompt:</strong> gpt-5.5 根据左侧产品信息生成
                </div>
              ) : null}

              {!tasks.length ? (
                <p className="pack-empty">填写左侧产品资料后点击「生成任务包」</p>
              ) : (
                tasks.map((task) => (
                  <article key={task.id} className="task-card">
                    <div className="task-card__top">
                      <span className="task-card__kind">
                        {task.kind} · {task.label}
                      </span>
                      <span className={`status-badge status-badge--${task.status}`}>{statusLabel(task.status)}</span>
                    </div>
                    <dl className="meta-grid">
                      <div>
                        <dt>File Name</dt>
                        <dd>{task.fileName}</dd>
                      </div>
                      <div>
                        <dt>Dimensions</dt>
                        <dd>{task.dimensions}</dd>
                      </div>
                      <div>
                        <dt>Usage</dt>
                        <dd>{task.usage}</dd>
                      </div>
                    </dl>
                    <textarea
                      className="prompt-box"
                      value={task.prompt}
                      onChange={(e) => updateTask(task.id, { prompt: e.target.value })}
                    />
                    <div className="task-actions">
                      <button
                        type="button"
                        className="btn-sm btn-sm--primary"
                        disabled={task.status === "running" || batchRunning}
                        onClick={() => void runTaskById(task.id)}
                      >
                        生成此张
                      </button>
                      <input
                        placeholder="返工说明（可选）"
                        value={reworkNotes[task.id] ?? ""}
                        onChange={(e) =>
                          setReworkNotes((n) => ({
                            ...n,
                            [task.id]: e.target.value,
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="btn-sm"
                        disabled={task.status === "running" || batchRunning}
                        onClick={() => void runTaskById(task.id, true)}
                      >
                        单张返工
                      </button>
                    </div>
                    {task.error ? (
                      <p style={{ fontSize: 11, color: "#dc2626", margin: "8px 0 0" }}>{task.error}</p>
                    ) : null}
                  </article>
                ))
              )}
            </section>

            {/* 03 质检与返工 */}
            <section className="col-panel">
              <div className="col-panel__head">
                <h2>03 质检与返工</h2>
                <button type="button" className="btn-sm" onClick={exportJson} disabled={!tasks.length}>
                  Export JSON
                </button>
              </div>

              <ul className="qa-checklist">
                {QA_ITEMS.map((item) => (
                  <li key={item}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!qaChecked[item]}
                        onChange={(e) =>
                          setQaChecked((q) => ({
                            ...q,
                            [item]: e.target.checked,
                          }))
                        }
                      />
                      {item}
                    </label>
                  </li>
                ))}
              </ul>

              {!assets.length ? (
                <p className="pack-empty">生成完成后，结果会出现在此列表</p>
              ) : (
                <div className="asset-list">
                  {assets.map((a) => (
                    <div key={a.taskId} className="asset-row">
                      <img className="asset-row__thumb" src={a.imageUrl} alt="" />
                      <div className="asset-row__body">
                        <p className="asset-row__title">{a.title}</p>
                        <p className="asset-row__meta">{a.fileName}</p>
                      </div>
                      <div className="asset-row__actions">
                        <span className="live-dot">live</span>
                        <a className="link-open" href={a.imageUrl} target="_blank" rel="noreferrer">
                          Open File
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          )}
        </main>
      </div>
    </div>
  );
}
