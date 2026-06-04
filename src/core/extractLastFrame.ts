export type ExtractionMethod = "browser-canvas";

export interface ExtractionResult {
  blob: Blob;
  width: number;
  height: number;
  method: ExtractionMethod;
  duration: number;
  seekTime: number;
  colorNote: string;
}

export interface ExtractLastFrameOptions {
  onProgress?: (progress: number) => void;
}

const TAIL_DECODE_SECONDS = 2;
const METADATA_TIMEOUT_MS = 20_000;
const SEEK_TIMEOUT_MS = 12_000;
const PLAYBACK_TIMEOUT_MS = 30_000;

export async function extractLastFrame(
  file: File,
  options: ExtractLastFrameOptions = {}
): Promise<ExtractionResult> {
  const { onProgress } = options;
  const video = document.createElement("video");
  const objectUrl = URL.createObjectURL(file);

  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;
  video.style.position = "fixed";
  video.style.left = "-9999px";
  video.style.top = "0";
  video.style.width = "1px";
  video.style.height = "1px";
  video.style.opacity = "0";
  video.style.pointerEvents = "none";
  document.body.append(video);

  try {
    onProgress?.(0.08);
    await waitForMediaEvent(video, "loadedmetadata", METADATA_TIMEOUT_MS);

    const duration = await resolveDuration(video);
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("无法读取视频时长，请换一个浏览器可播放的视频。");
    }

    if (!video.videoWidth || !video.videoHeight) {
      await waitForMediaEvent(video, "loadeddata", METADATA_TIMEOUT_MS);
    }

    onProgress?.(0.28);
    const seekTime = await decodeTailToLastFrame(video, duration, onProgress);

    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("无法读取视频画面尺寸。");
    }

    onProgress?.(0.72);
    const blob = await drawVideoFrameToPng(video);

    onProgress?.(1);
    return {
      blob,
      width: video.videoWidth,
      height: video.videoHeight,
      method: "browser-canvas",
      duration,
      seekTime,
      colorNote: "PNG 来自当前浏览器渲染帧；未缩放、未滤镜、未二次有损压缩。"
    };
  } catch (error) {
    throw normalizeVideoError(error, video);
  } finally {
    video.pause();
    video.remove();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

async function decodeTailToLastFrame(
  video: HTMLVideoElement,
  duration: number,
  onProgress?: (progress: number) => void
): Promise<number> {
  const startTime = Math.max(0, duration - TAIL_DECODE_SECONDS);
  const tailDuration = Math.max(0.1, duration - startTime);

  await seekTo(video, startTime);
  await waitForPresentedFrame(video);
  onProgress?.(0.42);

  const onTimeUpdate = () => {
    const decodedRatio = Math.min(1, Math.max(0, (video.currentTime - startTime) / tailDuration));
    onProgress?.(0.42 + decodedRatio * 0.28);
  };

  video.addEventListener("timeupdate", onTimeUpdate);

  try {
    await video.play();
    await waitForMediaEvent(
      video,
      "ended",
      Math.min(PLAYBACK_TIMEOUT_MS, Math.max(6_000, tailDuration * 1_000 + 5_000))
    );
  } catch (error) {
    if (!isPlayInterruption(error)) {
      throw error;
    }
  } finally {
    video.removeEventListener("timeupdate", onTimeUpdate);
    video.pause();
  }

  await waitForPresentedFrame(video);
  onProgress?.(0.7);

  return Math.min(duration, Math.max(startTime, video.currentTime));
}

async function resolveDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }

  try {
    await probeDurationBySeeking(video);
  } catch {
    return video.duration;
  }

  if (Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }

  return Number.isFinite(video.currentTime) && video.currentTime > 0 ? video.currentTime : video.duration;
}

async function probeDurationBySeeking(video: HTMLVideoElement): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, 4_000);

    const onReady = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error("无法探测视频时长。"));
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener("durationchange", onReady);
      video.removeEventListener("seeked", onReady);
      video.removeEventListener("error", onError);
    };

    video.addEventListener("durationchange", onReady, { once: true });
    video.addEventListener("seeked", onReady, { once: true });
    video.addEventListener("error", onError, { once: true });

    try {
      video.currentTime = 24 * 60 * 60;
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

async function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  if (time === 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return;
  }

  const seeked = waitForMediaEvent(video, "seeked", SEEK_TIMEOUT_MS);
  video.currentTime = time;
  await seeked;
}

async function waitForPresentedFrame(video: HTMLVideoElement): Promise<void> {
  const videoWithCallback = video as HTMLVideoElement & {
    requestVideoFrameCallback?: (
      callback: (now: number, metadata: { mediaTime: number }) => void
    ) => number;
  };

  if (videoWithCallback.requestVideoFrameCallback) {
    await Promise.race([
      new Promise<void>((resolve) => {
        videoWithCallback.requestVideoFrameCallback?.(() => resolve());
      }),
      delay(350)
    ]);
  }

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function waitForMediaEvent(
  video: HTMLVideoElement,
  eventName: keyof HTMLMediaElementEventMap,
  timeoutMs: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error(`等待 ${eventName} 超时。`));
    }, timeoutMs);

    const onSuccess = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error("浏览器无法解码这个视频。"));
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener(eventName, onSuccess);
      video.removeEventListener("error", onError);
    };

    video.addEventListener(eventName, onSuccess, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function drawVideoFrameToPng(video: HTMLVideoElement): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const contextOptions = {
    alpha: false,
    colorSpace: "srgb"
  } as CanvasRenderingContext2DSettings;

  const context = canvas.getContext("2d", contextOptions);
  if (!context) {
    throw new Error("当前浏览器不支持 Canvas 2D。");
  }

  context.imageSmoothingEnabled = false;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("PNG 导出失败。"));
      }
    }, "image/png");
  });
}

function normalizeVideoError(error: unknown, video: HTMLVideoElement): Error {
  if (error instanceof Error) {
    return error;
  }

  const code = video.error?.code;
  if (code) {
    return new Error(`浏览器无法解码这个视频（MediaError ${code}）。`);
  }

  return new Error("视频处理失败。");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isPlayInterruption(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "AbortError" || error.name === "NotAllowedError" || error.name === "NotSupportedError")
  );
}
