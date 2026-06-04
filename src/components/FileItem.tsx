import { AlertCircle, Check, Download, Image, LoaderCircle, RotateCcw, Trash2, Video } from "lucide-react";
import { ExtractionResult } from "../core/extractLastFrame";
import { formatBytes, formatDuration } from "../utils/format";

export type FileStatus = "queued" | "processing" | "done" | "error";

export interface VideoItem {
  id: string;
  file: File;
  status: FileStatus;
  progress: number;
  previewUrl?: string;
  result?: ExtractionResult;
  error?: string;
  warning?: string;
}

interface FileItemProps {
  item: VideoItem;
  onSave: (item: VideoItem) => void;
  onPreview: (item: VideoItem) => void;
  onRetry: (item: VideoItem) => void;
  onRemove: (item: VideoItem) => void;
}

export function FileItem({ item, onSave, onPreview, onRetry, onRemove }: FileItemProps) {
  const result = item.status === "done" ? item.result : undefined;
  const statusLabel = getStatusLabel(item);

  return (
    <article className={`file-item file-item--${item.status}`} data-testid="file-item">
      <div className="file-item__preview">
        {item.previewUrl ? (
          <button
            className="preview-button"
            type="button"
            onClick={() => onPreview(item)}
            aria-label={`查看原图 ${item.file.name}`}
          >
            <img src={item.previewUrl} alt={`${item.file.name} 尾帧预览`} />
          </button>
        ) : (
          <Video aria-hidden="true" size={28} />
        )}
      </div>

      <div className="file-item__body">
        <div className="file-item__topline">
          <h2 title={item.file.name}>{item.file.name}</h2>
          <span className="file-item__size">{formatBytes(item.file.size)}</span>
        </div>

        <p className="file-item__meta">
          {result ? (
            <>
              {result.width} x {result.height} · PNG 无损 · {formatDuration(result.duration)}
            </>
          ) : (
            statusLabel
          )}
        </p>

        {item.warning && <p className="file-item__warning">{item.warning}</p>}
        {item.error && <p className="file-item__error">{item.error}</p>}

        {item.status === "processing" && (
          <div className="progress" aria-label="处理进度">
            <span style={{ width: `${Math.max(8, Math.round(item.progress * 100))}%` }} />
          </div>
        )}
      </div>

      <div className="file-item__actions">
        {item.status === "done" && (
          <Check className="status-icon status-icon--done" aria-label="处理完成" size={26} />
        )}
        {item.status === "processing" && (
          <LoaderCircle className="status-icon status-icon--spin" aria-label="处理中" size={25} />
        )}
        {item.status === "error" && (
          <AlertCircle className="status-icon status-icon--error" aria-label="处理失败" size={25} />
        )}

        {item.status === "done" ? (
          <button className="primary-action" type="button" onClick={() => onSave(item)}>
            <Download aria-hidden="true" size={20} />
            保存
          </button>
        ) : item.status === "error" ? (
          <button className="icon-action" type="button" onClick={() => onRetry(item)} aria-label="重试">
            <RotateCcw aria-hidden="true" size={20} />
          </button>
        ) : (
          <span className="file-item__pending">
            <Image aria-hidden="true" size={20} />
          </span>
        )}

        <button className="icon-action" type="button" onClick={() => onRemove(item)} aria-label="移除">
          <Trash2 aria-hidden="true" size={19} />
        </button>
      </div>
    </article>
  );
}

function getStatusLabel(item: VideoItem): string {
  if (item.status === "queued") {
    return "等待处理";
  }

  if (item.status === "processing") {
    return `正在定位尾帧 ${Math.round(item.progress * 100)}%`;
  }

  if (item.status === "error") {
    return "未能提取";
  }

  return "PNG 无损";
}
