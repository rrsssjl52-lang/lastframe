import { useCallback, useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { DropZone } from "./components/DropZone";
import { FileList } from "./components/FileList";
import { VideoItem } from "./components/FileItem";
import { extractLastFrame } from "./core/extractLastFrame";
import { baseName } from "./utils/format";
import { downloadBlob } from "./utils/download";
import { validateVideoFile } from "./utils/validate";
import { createZip, ZipEntryInput } from "./utils/zip";

type ItemPatch = Partial<VideoItem> | ((item: VideoItem) => Partial<VideoItem>);

function App() {
  const [items, setItems] = useState<VideoItem[]>([]);
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(null);
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const itemsRef = useRef<VideoItem[]>([]);
  const queueRef = useRef(Promise.resolve());

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedPreviewId(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateItem = useCallback((id: string, patch: ItemPatch) => {
    setItems((currentItems) =>
      currentItems.map((item) => {
        if (item.id !== id) {
          return item;
        }

        const nextPatch = typeof patch === "function" ? patch(item) : patch;
        return { ...item, ...nextPatch };
      })
    );
  }, []);

  const processItem = useCallback(
    async (id: string, file: File) => {
      updateItem(id, {
        status: "processing",
        progress: 0.02,
        error: undefined
      });

      try {
        const result = await extractLastFrame(file, {
          onProgress: (progress) => updateItem(id, { progress })
        });

        const previewUrl = URL.createObjectURL(result.blob);
        updateItem(id, (item) => {
          if (item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
          }

          return {
            status: "done",
            progress: 1,
            result,
            previewUrl,
            error: undefined
          };
        });
      } catch (error) {
        updateItem(id, {
          status: "error",
          progress: 0,
          error: error instanceof Error ? error.message : "处理失败。"
        });
      }
    },
    [updateItem]
  );

  const enqueueItems = useCallback(
    (nextItems: VideoItem[]) => {
      const runnableItems = nextItems.filter((item) => item.status === "queued");
      queueRef.current = queueRef.current.then(async () => {
        for (const item of runnableItems) {
          await processItem(item.id, item.file);
        }
      });
    },
    [processItem]
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      const nextItems = files.map((file) => {
        const validation = validateVideoFile(file);
        return {
          id: createId(),
          file,
          status: validation.ok ? "queued" : "error",
          progress: 0,
          error: validation.reason,
          warning: validation.warning
        } satisfies VideoItem;
      });

      setItems((currentItems) => [...nextItems, ...currentItems]);
      enqueueItems(nextItems);
    },
    [enqueueItems]
  );

  const handleSave = useCallback((item: VideoItem) => {
    if (!item.result) {
      return;
    }

    downloadBlob(item.result.blob, `${baseName(item.file.name)}-last-frame.png`);
  }, []);

  const handleBatchSave = useCallback(async () => {
    const doneItems = itemsRef.current.filter((item) => item.status === "done" && item.result);
    if (!doneItems.length) {
      return;
    }

    setIsBatchSaving(true);
    try {
      const usedNames = new Set<string>();
      const entries: ZipEntryInput[] = doneItems.map((item) => ({
        name: createUniqueFilename(`${baseName(item.file.name)}-last-frame.png`, usedNames),
        blob: item.result!.blob
      }));
      const zipBlob = await createZip(entries);
      downloadBlob(zipBlob, `lastframe-${formatDateForFilename(new Date())}.zip`);
    } finally {
      setIsBatchSaving(false);
    }
  }, []);

  const handleRetry = useCallback(
    (item: VideoItem) => {
      const validation = validateVideoFile(item.file);
      if (!validation.ok) {
        updateItem(item.id, {
          status: "error",
          progress: 0,
          error: validation.reason
        });
        return;
      }

      updateItem(item.id, {
        status: "queued",
        progress: 0,
        error: undefined,
        warning: validation.warning
      });
      enqueueItems([{ ...item, status: "queued", error: undefined, warning: validation.warning }]);
    },
    [enqueueItems, updateItem]
  );

  const handleRemove = useCallback((item: VideoItem) => {
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }

    setItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== item.id));
    setSelectedPreviewId((currentId) => (currentId === item.id ? null : currentId));
  }, []);

  const doneCount = items.filter((item) => item.status === "done" && item.result).length;
  const selectedPreview = items.find((item) => item.id === selectedPreviewId && item.previewUrl);

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">LastFrame</p>
          <h1>视频末帧提取</h1>
        </div>
      </header>

      <DropZone onFiles={handleFiles} />

      {items.length > 0 && (
        <section className="list-toolbar" aria-label="批量操作">
          <span>
            已完成 {doneCount} / {items.length}
          </span>
          <button
            className="secondary-action"
            type="button"
            onClick={handleBatchSave}
            disabled={!doneCount || isBatchSaving}
          >
            <Download aria-hidden="true" size={18} />
            {isBatchSaving ? "打包中" : "批量保存"}
          </button>
        </section>
      )}

      <FileList
        items={items}
        onSave={handleSave}
        onPreview={(item) => setSelectedPreviewId(item.id)}
        onRetry={handleRetry}
        onRemove={handleRemove}
      />

      <footer className="app-footer">
        <span>本地处理</span>
        <span>PNG 原尺寸</span>
        <span>以当前浏览器渲染画面为准</span>
      </footer>

      {selectedPreview?.previewUrl && selectedPreview.result && (
        <div className="image-modal" role="dialog" aria-modal="true" aria-label="尾帧原图">
          <button
            className="image-modal__backdrop"
            type="button"
            onClick={() => setSelectedPreviewId(null)}
            aria-label="关闭原图预览"
          />
          <div className="image-modal__panel">
            <header className="image-modal__header">
              <div>
                <h2>{selectedPreview.file.name}</h2>
                <p>
                  {selectedPreview.result.width} x {selectedPreview.result.height} · PNG 原图
                </p>
              </div>
              <button
                className="icon-action"
                type="button"
                onClick={() => setSelectedPreviewId(null)}
                aria-label="关闭"
              >
                <X aria-hidden="true" size={21} />
              </button>
            </header>
            <img src={selectedPreview.previewUrl} alt={`${selectedPreview.file.name} 尾帧原图`} />
          </div>
        </div>
      )}
    </main>
  );
}

function createId(): string {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createUniqueFilename(filename: string, usedNames: Set<string>): string {
  const sanitizedName = filename.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").trim() || "last-frame.png";
  const dotIndex = sanitizedName.lastIndexOf(".");
  const name = dotIndex > 0 ? sanitizedName.slice(0, dotIndex) : sanitizedName;
  const extension = dotIndex > 0 ? sanitizedName.slice(dotIndex) : "";

  let candidate = sanitizedName;
  let index = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${name}-${index}${extension}`;
    index += 1;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function formatDateForFilename(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours()
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export default App;
