import {
  RECOGNITION_PROMPT,
  mapRecognitionToWardrobe,
  parseGeminiClothingJson,
  type ClothingRecognitionResult,
} from "./clothing-recognition";
import { callGeminiJson } from "./gemini.server";

export type SupportedImageMimeType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export async function recognizeClothingWithGemini(params: {
  imageBase64: string;
  mimeType: SupportedImageMimeType;
}): Promise<ClothingRecognitionResult> {
  const rawText = await callGeminiJson({
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: params.mimeType,
              data: params.imageBase64,
            },
          },
          { type: "text", text: RECOGNITION_PROMPT },
        ],
      },
    ],
    logLabel: "Recognition",
    emptyError: "ИИ вернул пустой ответ. Попробуйте другое фото.",
    fallbackError: "Не удалось распознать вещь через Claude AI. Попробуйте ещё раз.",
  });

  const raw = parseGeminiClothingJson(rawText);
  const mapped = mapRecognitionToWardrobe(raw);

  return { raw, mapped };
}
