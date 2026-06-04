import { FileItem, VideoItem } from "./FileItem";

interface FileListProps {
  items: VideoItem[];
  onSave: (item: VideoItem) => void;
  onPreview: (item: VideoItem) => void;
  onRetry: (item: VideoItem) => void;
  onRemove: (item: VideoItem) => void;
}

export function FileList({ items, onSave, onPreview, onRetry, onRemove }: FileListProps) {
  if (!items.length) {
    return null;
  }

  return (
    <section className="file-list" aria-label="视频处理列表">
      {items.map((item) => (
        <FileItem
          key={item.id}
          item={item}
          onSave={onSave}
          onPreview={onPreview}
          onRetry={onRetry}
          onRemove={onRemove}
        />
      ))}
    </section>
  );
}
