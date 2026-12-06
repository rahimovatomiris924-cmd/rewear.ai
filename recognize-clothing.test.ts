import { describe, expect, it } from "vitest";
import {
  RECOGNITION_PROMPT,
  mapRecognitionToWardrobe,
  parseGeminiClothingJson,
} from "@/lib/clothing-recognition";

describe("Gemini clothing recognition (Prompt 3.1)", () => {
  it("includes Prompt 3.1 rules and strict JSON keys", () => {
    expect(RECOGNITION_PROMPT).toContain("Промпт 3.1 — Распознавание одежды");
    expect(RECOGNITION_PROMPT).toContain("«неизвестно»");
    expect(RECOGNITION_PROMPT).toContain('"type"');
    expect(RECOGNITION_PROMPT).toContain('"color"');
    expect(RECOGNITION_PROMPT).toContain('"style"');
    expect(RECOGNITION_PROMPT).toContain('"season"');
  });

  it("parses strict JSON and maps values to wardrobe categories", () => {
    const raw = parseGeminiClothingJson(
      '{"type":"джинсы","color":"тёмно-синий","style":"casual","season":"всесезонная"}',
    );
    expect(raw).toEqual({
      type: "джинсы",
      color: "тёмно-синий",
      style: "casual",
      season: "всесезонная",
    });

    const mapped = mapRecognitionToWardrobe(raw);
    expect(mapped).toEqual({
      name: "Джинсы (тёмно-синий)",
      type: "Низ",
      color: "Синий",
      style: "Кэжуал",
      season: "Всесезонный",
    });
  });

  it("handles markdown-fenced JSON and неизвестно fields without guessing", () => {
    const raw = parseGeminiClothingJson(
      '```json\n{"type":"куртка","color":"неизвестно","style":"classic","season":"осень"}\n```',
    );
    expect(raw.color).toBe("неизвестно");

    const mapped = mapRecognitionToWardrobe(raw);
    expect(mapped).toEqual({
      name: "Куртка",
      type: "Верхняя одежда",
      color: null,
      style: "Деловой",
      season: "Демисезон",
    });
  });

  it("maps low-top sneakers to Обувь instead of Низ", () => {
    const mapped = mapRecognitionToWardrobe({
      type: "кеды (низкие кожаные кроссовки)",
      color: "белый",
      style: "casual",
      season: "всесезонная",
    });
    expect(mapped.type).toBe("Обувь");
  });
});