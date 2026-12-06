import { describe, expect, it } from "vitest";
import { ALMATY_WEATHER_PRESETS, INITIAL_WARDROBE, generateOutfit } from "@/lib/rewear-data";

describe("generateOutfit", () => {
  it("добавляет верхнюю одежду в холодную погоду Алматы и убирает в тёплую", () => {
    const coldWeather = ALMATY_WEATHER_PRESETS.find((w) => w.id === "clear-cool")!;
    const warmWeather = ALMATY_WEATHER_PRESETS.find((w) => w.id === "sunny-mild")!;

    const coldOutfit = generateOutfit(INITIAL_WARDROBE, "Учёба", coldWeather);
    const warmOutfit = generateOutfit(INITIAL_WARDROBE, "Прогулка", warmWeather);

    expect(coldOutfit?.items.some((i) => i.type === "Верхняя одежда")).toBe(true);
    expect(warmOutfit?.items.some((i) => i.type === "Верхняя одежда")).toBe(false);
  });

  it("приоритизирует вещи со статусом «давно не носили» и подбирает новый вариант при повторе", () => {
    const coldWeather = ALMATY_WEATHER_PRESETS.find((w) => w.id === "snow")!;
    const first = generateOutfit(INITIAL_WARDROBE, "Мероприятие", coldWeather);
    expect(first).not.toBeNull();
    expect(first?.items.some((i) => i.notWornLong)).toBe(true);

    const second = generateOutfit(INITIAL_WARDROBE, "Мероприятие", coldWeather, first?.signature);
    expect(second).not.toBeNull();
    expect(second?.signature).not.toBe(first?.signature);
  });

  it("возвращает null, если не хватает базовых категорий (верх, низ, обувь)", () => {
    const onlyTops = INITIAL_WARDROBE.filter((i) => i.type === "Верх");
    const weather = ALMATY_WEATHER_PRESETS[0]!;
    expect(generateOutfit(onlyTops, "Учёба", weather)).toBeNull();
  });
});