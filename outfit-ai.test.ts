import { describe, expect, it } from "vitest";
import {
  ALMATY_COORDS,
  OUTFIT_STYLIST_PROMPT,
  describeWmoWeather,
  parseGeminiOutfitJson,
  pickFallbackOutfitByWeather,
} from "@/lib/outfit-ai";
import { ALMATY_WEATHER_PRESETS, INITIAL_WARDROBE } from "@/lib/rewear-data";

describe("Step 5: Open-Meteo Almaty weather & Gemini AI stylist", () => {
  it("uses exact Almaty coordinates and Step 5 stylist prompt fields", () => {
    expect(ALMATY_COORDS).toEqual({ latitude: 43.2389, longitude: 76.8897 });
    expect(OUTFIT_STYLIST_PROMPT).toContain('"top_id"');
    expect(OUTFIT_STYLIST_PROMPT).toContain('"bottom_id"');
    expect(OUTFIT_STYLIST_PROMPT).toContain('"shoes_id"');
    expect(OUTFIT_STYLIST_PROMPT).toContain('"outerwear_id"');
    expect(OUTFIT_STYLIST_PROMPT).toContain('"explanation"');
  });

  it("maps Open-Meteo WMO codes to Russian Almaty weather descriptions", () => {
    const snow = describeWmoWeather(73, 1.4, -4.2);
    expect(snow.tempC).toBe(-4);
    expect(snow.label).toBe("Снег");
    expect(snow.isCold).toBe(true);
    expect(snow.isWet).toBe(true);

    const warmClear = describeWmoWeather(0, 0, 21.6);
    expect(warmClear.tempC).toBe(22);
    expect(warmClear.isCold).toBe(false);
    expect(warmClear.isWet).toBe(false);
  });

  it("parses strict Gemini JSON and rejects IDs not in user wardrobe", () => {
    const validIds = new Set(["w1", "w2", "w4", "w6"]);
    const parsed = parseGeminiOutfitJson(
      JSON.stringify({
        top_id: "w2",
        bottom_id: "w4",
        shoes_id: "w6",
        outerwear_id: "w1",
        explanation: "Тёплый и удобный комплект для учёбы в прохладную погоду Алматы.",
      }),
      validIds,
    );
    expect(parsed.itemIds).toEqual(["w2", "w4", "w1", "w6"]);
    expect(parsed.pick.outerwear_id).toBe("w1");

    const noOuter = parseGeminiOutfitJson(
      '{"top_id":"w2","bottom_id":"w4","shoes_id":"w6","outerwear_id":null,"explanation":"Лёгкий образ."}',
      validIds,
    );
    expect(noOuter.itemIds).toEqual(["w2", "w4", "w6"]);

    expect(() =>
      parseGeminiOutfitJson(
        '{"top_id":"unknown_id","bottom_id":"w4","shoes_id":"w6","outerwear_id":null,"explanation":"..."}',
        validIds,
      ),
    ).toThrow();
  });

  it("picks a weather-appropriate fallback outfit when AI does not respond", () => {
    const wardrobe = INITIAL_WARDROBE.map(({ id, name, type, color, style, season, notWornLong }) => ({
      id,
      name,
      type,
      color,
      style,
      season,
      notWornLong,
    }));
    const coldWeather = ALMATY_WEATHER_PRESETS.find((w) => w.id === "snow")!;
    const warmWeather = ALMATY_WEATHER_PRESETS.find((w) => w.id === "sunny-mild")!;

    const coldPick = pickFallbackOutfitByWeather({ wardrobe, weather: coldWeather, event: "Учёба" });
    expect(coldPick.pick.outerwear_id).not.toBeNull();
    expect(coldPick.itemIds).toHaveLength(4);

    const warmPick = pickFallbackOutfitByWeather({ wardrobe, weather: warmWeather, event: "Прогулка" });
    expect(warmPick.pick.outerwear_id).toBeNull();
    expect(warmPick.itemIds).toHaveLength(3);

    const altColdPick = pickFallbackOutfitByWeather({
      wardrobe,
      weather: coldWeather,
      event: "Учёба",
      excludeItemIds: coldPick.itemIds,
    });
    expect([...altColdPick.itemIds].sort()).not.toEqual([...coldPick.itemIds].sort());
  });
});