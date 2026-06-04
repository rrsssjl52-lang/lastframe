import { ChangeEvent, DragEvent, useRef, useState } from "react";
import { Download, UploadCloud } from "lucide-react";
import { SUPPORTED_EXTENSIONS } from "../utils/validate";

interface DropZoneProps {
  onFiles: (files: File[]) => void;
}

export function DropZone({ onFiles }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList?.length) {
      return;
    }

    onFiles(Array.from(fileList));
  };

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
    event.target.value = "";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  return (
    <section
      className={`drop-zone ${isDragging ? "is-dragging" : ""}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) {
          setIsDragging(false);
        }
      }}
      onDrop={onDrop}
      data-testid="drop-zone"
    >
      <input
        ref={inputRef}
        className="file-input"
        type="file"
        accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm"
        multiple
        onChange={onInputChange}
      />

      <button
        className="drop-zone__button"
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label="选择视频文件"
      >
        <UploadCloud aria-hidden="true" size={44} strokeWidth={1.5} />
      </button>

      <p className="drop-zone__title">
        拖入视频文件，或{" "}
        <button type="button" onClick={() => inputRef.current?.click()}>
          点击选择
        </button>
      </p>
      <p className="drop-zone__subline">按浏览器渲染尾帧导出 PNG</p>

      <div className="format-list" aria-label="支持格式">
        {SUPPORTED_EXTENSIONS.map((extension) => (
          <span key={extension}>{extension}</span>
        ))}
      </div>

      <Download className="drop-zone__ghost" aria-hidden="true" size={24} />
    </section>
  );
}
