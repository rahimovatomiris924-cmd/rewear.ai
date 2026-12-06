import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ClothingRecognitionResult } from "./clothing-recognition";
import { recognizeClothingWithGemini, type SupportedImageMimeType } from "./recognize-clothing.server";

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/;
const MAX_BASE64_LENGTH = 6 * 1024 * 1024;

const recognizeInputSchema = z.object({
  imageDataUrl: z.string().min(1, "Изображение не передано"),
});

export type RecognizeClothingResponse =
  | { ok: true; data: ClothingRecognitionResult }
  | { ok: false; error: string };

export const recognizeClothingItem = createServerFn({ method: "POST" })
  .inputValidator((input) => recognizeInputSchema.parse(input))
  .handler(async ({ data }): Promise<RecognizeClothingResponse> => {
    const match = DATA_URL_REGEX.exec(data.imageDataUrl.trim());
    const rawMime = match?.[1];
    const base64 = match?.[2];
    if (!rawMime || !base64) {
      return {
        ok: false,
        error: "Поддерживаются только изображения JPG, PNG или WebP.",
      };
    }

    if (base64.length > MAX_BASE64_LENGTH) {
      return {
        ok: false,
        error: "Фото слишком большое для распознавания. Выберите изображение меньшего размера.",
      };
    }

    const mimeType: SupportedImageMimeType =
      rawMime === "image/jpg" ? "image/jpeg" : (rawMime as SupportedImageMimeType);

    try {
      const result = await recognizeClothingWithGemini({
        imageBase64: base64,
        mimeType,
      });
      return { ok: true, data: result };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Ошибка распознавания изображения.",
      };
    }
  });