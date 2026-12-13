import { z } from "zod";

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
