export const SUPPORTED_EXTENSIONS = ["MP4", "MOV", "M4V", "WebM"];

const SUPPORTED_EXTENSION_SET = new Set(
  SUPPORTED_EXTENSIONS.map((extension) => extension.toLowerCase())
);

export interface ValidationResult {
  ok: boolean;
  reason?: string;
  warning?: string;
}

export function validateVideoFile(file: File): ValidationResult {
  const extension = getExtension(file.name);

  if (!extension || !SUPPORTED_EXTENSION_SET.has(extension)) {
    return {
      ok: false,
      reason: "第一版在线演示优先支持 MP4、MOV、M4V、WebM。"
    };
  }

  if (file.size > 500 * 1024 * 1024) {
    return {
      ok: true,
      warning: "文件超过 500 MB，浏览器处理可能较慢。"
    };
  }

  return { ok: true };
}

function getExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf(".");
  return dotIndex >= 0 ? filename.slice(dotIndex + 1).toLowerCase() : "";
}
