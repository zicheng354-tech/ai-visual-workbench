import { useCallback, useEffect, useState } from "react";
import { apiDeleteHistoryPack, apiListHistory } from "@/api";
import type { TaskPackSummaryDto } from "@/api/types";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface HistoryPanelProps {
  onOpenPack: (packId: string) => void;
}

export function HistoryPanel({ onOpenPack }: HistoryPanelProps) {
  const [packs, setPacks] = useState<TaskPackSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiListHistory();
      setPacks(data.packs);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onDelete = async (id: string, name: string) => {
    if (!window.confirm(`删除任务包「${name}」？此操作不可恢复。`)) return;
    try {
      await apiDeleteHistoryPack(id);
      setPacks((prev) => prev.filter((p) => p.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="history-panel">
      <div className="history-panel__head">
        <h2>任务历史</h2>
        <button type="button" className="btn-sm" onClick={() => void refresh()} disabled={loading}>
          刷新
        </button>
      </div>

      {error ? <div className="alert-error">{error}</div> : null}
      {loading ? <p className="pack-empty">加载中…</p> : null}
      {!loading && !packs.length ? (
        <p className="pack-empty">暂无历史记录。在工作台生成任务包后会自动保存。</p>
      ) : null}

      <ul className="history-list">
        {packs.map((p) => (
          <li key={p.id} className="history-card">
            <button type="button" className="history-card__main" onClick={() => onOpenPack(p.id)}>
              <p className="history-card__title">{p.productName || "未命名产品"}</p>
              <p className="history-card__meta">
                {p.platform || "—"} · {p.completedCount}/{p.taskCount} 已完成 · {formatWhen(p.updatedAt)}
              </p>
              <p className="history-card__id">{p.id}</p>
            </button>
            <button
              type="button"
              className="btn-sm history-card__del"
              onClick={() => void onDelete(p.id, p.productName)}
            >
              删除
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

