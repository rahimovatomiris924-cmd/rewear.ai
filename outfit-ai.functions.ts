import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { ALMATY_WEATHER_PRESETS, type AlmatyWeather } from "./rewear-data";
import { pickFallbackOutfitByWeather, type AiOutfitResult, type WardrobeItemSummary } from "./outfit-ai";
import {
  fetchAlmatyWeatherFromOpenMeteo,
  fetchUserWardrobeFromDb,
  pickOutfitWithGemini,
} from "./outfit-ai.server";

export type AlmatyWeatherResponse = {
  weather: AlmatyWeather;
  source: "open-meteo" | "fallback";
  updatedAt: string;
};

export const getAlmatyWeather = createServerFn({ method: "GET" }).handler(
  async (): Promise<AlmatyWeatherResponse> => {
    try {
      const weather = await fetchAlmatyWeatherFromOpenMeteo();
      return {
        weather,
        source: "open-meteo",
        updatedAt: new Date().toISOString(),
      };
    } catch (err) {
      console.error("[Open-Meteo] Failed to fetch Almaty weather:", err);
      return {
        weather: ALMATY_WEATHER_PRESETS[0]!,
        source: "fallback",
        updatedAt: new Date().toISOString(),
      };
    }
  },
);

const wardrobeItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(["Верх", "Низ", "Верхняя одежда", "Обувь"]),
  color: z.enum(["Белый", "Бежевый", "Серый", "Чёрный", "Синий", "Голубой", "Оливковый", "Бордовый"]),
  style: z.enum(["Кэжуал", "Смарт-кэжуал", "Деловой", "Спорт"]),
  season: z.enum(["Зима", "Демисезон", "Лето", "Всесезонный"]),
  notWornLong: z.boolean(),
});

const pickOutfitInputSchema = z.object({
  event: z.enum(["Учёба", "Прогулка", "Мероприятие"]),
  weather: z.object({
    id: z.string(),
    label: z.string(),
    tempC: z.number(),
    precipitation: z.string(),
    isCold: z.boolean(),
    isWet: z.boolean(),
  }),
  fallbackItems: z.array(wardrobeItemSchema),
  excludeItemIds: z.array(z.string()).optional(),
});

export type PickOutfitAiResponse =
  | {
      ok: true;
      data: AiOutfitResult;
      source: "database" | "preview";
      usedFallback: boolean;
      fallbackReason?: string;
    }
  | { ok: false; error: string };

export const pickOutfitWithAi = createServerFn({ method: "POST" })
  .inputValidator((input) => pickOutfitInputSchema.parse(input))
  .handler(async ({ data }): Promise<PickOutfitAiResponse> => {
    const authHeader = getRequestHeader("authorization") ?? null;
    const dbWardrobe = await fetchUserWardrobeFromDb(authHeader);
    const wardrobe: WardrobeItemSummary[] = dbWardrobe ?? data.fallbackItems;
    const source: "database" | "preview" = dbWardrobe ? "database" : "preview";

    const hasTop = wardrobe.some((i) => i.type === "Верх");
    const hasBottom = wardrobe.some((i) => i.type === "Низ");
    const hasShoes = wardrobe.some((i) => i.type === "Обувь");

    if (!hasTop || !hasBottom || !hasShoes) {
      return {
        ok: false,
        error: "Добавьте в гардероб хотя бы по одной вещи: верх, низ и обувь.",
      };
    }

    try {
      const result = await pickOutfitWithGemini({
        wardrobe,
        weather: data.weather,
        event: data.event,
        ...(data.excludeItemIds ? { excludeItemIds: data.excludeItemIds } : {}),
      });
      return { ok: true, data: result, source, usedFallback: false };
    } catch (err) {
      const fallbackReason =
        err instanceof Error && err.message ? err.message : "Нейросеть временно не ответила.";
      console.warn("[Outfit stylist] Falling back to weather-based picker:", fallbackReason);
      const fallbackResult = pickFallbackOutfitByWeather({
        wardrobe,
        weather: data.weather,
        event: data.event,
        ...(data.excludeItemIds ? { excludeItemIds: data.excludeItemIds } : {}),
      });
      return {
        ok: true,
        data: fallbackResult,
        source,
        usedFallback: true,
        fallbackReason,
      };
    }
  });