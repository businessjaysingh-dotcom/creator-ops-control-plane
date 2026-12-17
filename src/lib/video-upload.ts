import { z } from "zod";

export const maxPosterBytes = 250 * 1024;
export const posterSize = z.number().int().positive().max(maxPosterBytes);
export const maxVideoBytes = 250 * 1024 * 1024;
export const videoTypes = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;
export const videoSpec = z.object({
  type: z.enum(videoTypes),
  size: z.number().int().positive().max(maxVideoBytes),
});

// Only decode the creator's local file. Neither decoding nor JPEG upload is required for intake.
export function capturePoster(file: File, onDuration: (seconds: number) => void, onPoster: (blob: Blob) => void) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(file);
  const timeout = setTimeout(cleanup, 5000);
  let closed = false;
  function cleanup() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    video.onloadedmetadata = video.onloadeddata = video.onseeked = video.onerror = null;
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
  video.onerror = cleanup;
  video.onloadedmetadata = () => {
    const seconds = Math.round(video.duration);
    if (seconds >= 3 && seconds <= 600) onDuration(seconds);
  };
  video.onloadeddata = () => {
    // Wait for a decoded frame past the opening fade, including on mobile WebKit.
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.onseeked = draw;
      try {
        video.currentTime = Math.min(1, video.duration / 2);
        return;
      } catch {
        video.onseeked = null;
      }
    }
    draw();
  };
  function draw() {
    try {
      const { videoWidth: width, videoHeight: height } = video;
      const canvas = document.createElement("canvas");
      canvas.width = 360;
      canvas.height = 640;
      const ctx = canvas.getContext("2d");
      if (!width || !height || !ctx) return cleanup();
      const scale = Math.max(canvas.width / width, canvas.height / height);
      const w = canvas.width / scale, h = canvas.height / scale;
      ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => {
        if (!closed && blob?.type === "image/jpeg" && posterSize.safeParse(blob.size).success) onPoster(blob);
        cleanup();
      }, "image/jpeg", 0.82);
    } catch {
      cleanup();
    }
  }
  video.src = url;
  return cleanup;
}

export async function uploadPoster(url: string, blob: Blob) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      method: "PUT", headers: { "Content-Type": "image/jpeg", "If-None-Match": "*" },
      signal: controller.signal, body: blob, referrerPolicy: "no-referrer",
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
