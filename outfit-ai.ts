import type { AlmatyWeather, ItemColor, ItemSeason, ItemStyle, ItemType, OutfitEvent } from "./rewear-data";

export const ALMATY_COORDS = {
  latitude: 43.2389,
  longitude: 76.8897,
} as const;

export const OUTFIT_STYLIST_PROMPT = `Ты — персональный ИИ-стилист приложения ReWear AI для студентов Алматы. На основе переданного JSON-списка вещей из гардероба пользователя, текущей погоды в Алматы и выбранного события подбери один цельный, практичный и стильный образ. Выбирай вещи строго из переданного гардероба (обязательно: верх, низ и обувь; при прохладной или холодной погоде добавь верхнюю одежду, если она есть в списке). Верни ответ строго в формате JSON без markdown-обёрток со следующими полями:
- "top_id": id выбранного верха,
- "bottom_id": id выбранного низа,
- "shoes_id": id выбранной обуви,
- "outerwear_id": id верхней одежды или null,
- "explanation": краткое понятное пояснение на русском языке (2–3 предложения), почему этот комплект подходит под погоду в Алматы и выбранное событие.`;

export interface WardrobeItemSummary {
  id: string;
  name: string;
  type: ItemType;
  color: ItemColor;
  style: ItemStyle;
  season: ItemSeason;
  notWornLong: boolean;
}

export interface AiOutfitPick {
  top_id: string;
  bottom_id: string;
  shoes_id: string;
  outerwear_id: string | null;
  explanation: string;
}

export interface AiOutfitResult {
  itemIds: string[];
  explanation: string;
  pick: AiOutfitPick;
}

export function describeWmoWeather(code: number, precipitationMm: number, tempC: number): AlmatyWeather {
  const roundedTemp = Math.round(tempC);
  const isCold = roundedTemp <= 12;

  if (code === 0) {
    return {
      id: roundedTemp >= 16 ? "sunny-mild" : "clear-cool",
      label: roundedTemp >= 16 ? "Ясно и тепло" : "Ясно",
      tempC: roundedTemp,
      precipitation: precipitationMm > 0 ? `Осадки ${precipitationMm.toFixed(1)} мм` : "Без осадков",
      isCold,
      isWet: precipitationMm > 0,
    };
  }
  if (code >= 1 && code <= 3) {
    return {
      id: "clear-cool",
      label: code === 3 ? "Пасмурно" : "Переменная облачность",
      tempC: roundedTemp,
      precipitation: precipitationMm > 0 ? `Осадки ${precipitationMm.toFixed(1)} мм` : "Без осадков",
      isCold,
      isWet: precipitationMm > 0,
    };
  }
  if (code === 45 || code === 48) {
    return {
      id: "clear-cool",
      label: "Туман",
      tempC: roundedTemp,
      precipitation: "Высокая влажность",
      isCold,
      isWet: true,
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      id: "snow",
      label: "Снег",
      tempC: roundedTemp,
      precipitation: precipitationMm > 0 ? `Снег, ${precipitationMm.toFixed(1)} мм` : "Снег",
      isCold: true,
      isWet: true,
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return {
      id: "rain",
      label: code >= 95 ? "Гроза и дождь" : "Дождь",
      tempC: roundedTemp,
      precipitation: precipitationMm > 0 ? `Дождь, ${precipitationMm.toFixed(1)} мм` : "Дождь",
      isCold,
      isWet: true,
    };
  }
  return {
    id: "clear-cool",
    label: "Облачно",
    tempC: roundedTemp,
    precipitation: precipitationMm > 0 ? `Осадки ${precipitationMm.toFixed(1)} мм` : "Без осадков",
    isCold,
    isWet: precipitationMm > 0,
  };
}

export function parseGeminiOutfitJson(text: string, validIds: Set<string>): AiOutfitResult {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const jsonCandidate =
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;

  const parsed: unknown = JSON.parse(jsonCandidate);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Модель вернула некорректный JSON-формат образа.");
  }

  const obj = parsed as Record<string, unknown>;
  const topId = typeof obj["top_id"] === "string" ? obj["top_id"].trim() : "";
  const bottomId = typeof obj["bottom_id"] === "string" ? obj["bottom_id"].trim() : "";
  const shoesId = typeof obj["shoes_id"] === "string" ? obj["shoes_id"].trim() : "";
  const rawOuter = obj["outerwear_id"];
  const outerwearId =
    typeof rawOuter === "string" && rawOuter.trim().length > 0 && rawOuter.trim().toLowerCase() !== "null"
      ? rawOuter.trim()
      : null;
  const explanation = typeof obj["explanation"] === "string" ? obj["explanation"].trim() : "";

  if (!topId || !validIds.has(topId)) {
    throw new Error("ИИ не выбрал существующий верх из вашего гардероба.");
  }
  if (!bottomId || !validIds.has(bottomId)) {
    throw new Error("ИИ не выбрал существующий низ из вашего гардероба.");
  }
  if (!shoesId || !validIds.has(shoesId)) {
    throw new Error("ИИ не выбрал существующую обувь из вашего гардероба.");
  }
  const validOuterId = outerwearId && validIds.has(outerwearId) ? outerwearId : null;

  const orderedIds = Array.from(
    new Set([topId, bottomId, ...(validOuterId ? [validOuterId] : []), shoesId]),
  );

  return {
    itemIds: orderedIds,
    explanation:
      explanation || "Комплект подобран с учётом текущей погоды в Алматы и выбранного события.",
    pick: {
      top_id: topId,
      bottom_id: bottomId,
      shoes_id: shoesId,
      outerwear_id: validOuterId,
      explanation:
        explanation || "Комплект подобран с учётом текущей погоды в Алматы и выбранного события.",
    },
  };
}

export function buildStylistUserPayload(params: {
  event: OutfitEvent;
  weather: AlmatyWeather;
  wardrobe: WardrobeItemSummary[];
  excludeItemIds?: string[];
}): string {
  const payload = {
    city: "Алматы",
    event: params.event,
    weather: {
      temperature_c: params.weather.tempC,
      condition: params.weather.label,
      precipitation: params.weather.precipitation,
    },
    ...(params.excludeItemIds && params.excludeItemIds.length > 0
      ? { avoid_exact_combination_ids: params.excludeItemIds }
      : {}),
    wardrobe: params.wardrobe,
  };
  return JSON.stringify(payload, null, 2);
}

const FALLBACK_EVENT_STYLES: Record<OutfitEvent, ItemStyle[]> = {
  Учёба: ["Кэжуал", "Смарт-кэжуал"],
  Прогулка: ["Кэжуал", "Спорт", "Смарт-кэжуал"],
  Мероприятие: ["Деловой", "Смарт-кэжуал"],
};

function scoreFallbackItem(item: WardrobeItemSummary, event: OutfitEvent, weather: AlmatyWeather): number {
  let score = 0;
  if (FALLBACK_EVENT_STYLES[event].includes(item.style)) score += 4;
  if (item.notWornLong) score += 3;
  if (weather.isCold && (item.season === "Зима" || item.season === "Демисезон" || item.season === "Всесезонный")) {
    score += 3;
  }
  if (!weather.isCold && (item.season === "Лето" || item.season === "Демисезон" || item.season === "Всесезонный")) {
    score += 3;
  }
  if (weather.isWet && item.type === "Обувь" && item.color !== "Белый") score += 3;
  return score;
}

export function pickFallbackOutfitByWeather(params: {
  wardrobe: WardrobeItemSummary[];
  weather: AlmatyWeather;
  event: OutfitEvent;
  excludeItemIds?: string[];
}): AiOutfitResult {
  const byType = (type: ItemType) =>
    params.wardrobe
      .filter((item) => item.type === type)
      .sort((a, b) => scoreFallbackItem(b, params.event, params.weather) - scoreFallbackItem(a, params.event, params.weather));

  const tops = byType("Верх");
  const bottoms = byType("Низ");
  const shoes = byType("Обувь");
  const needsOuterwear = params.weather.isCold || params.weather.isWet;
  const outerwears = needsOuterwear ? byType("Верхняя одежда") : [];

  if (tops.length === 0 || bottoms.length === 0 || shoes.length === 0) {
    throw new Error("Добавьте в гардероб хотя бы по одной вещи: верх, низ и обувь.");
  }

  const candidates: { top: WardrobeItemSummary; bottom: WardrobeItemSummary; shoes: WardrobeItemSummary; outer: WardrobeItemSummary | null }[] = [];
  for (const top of tops.slice(0, 3)) {
    for (const bottom of bottoms.slice(0, 3)) {
      for (const shoe of shoes.slice(0, 3)) {
        if (outerwears.length > 0) {
          for (const outer of outerwears.slice(0, 2)) {
            candidates.push({ top, bottom, shoes: shoe, outer });
          }
        } else {
          candidates.push({ top, bottom, shoes: shoe, outer: null });
        }
      }
    }
  }

  const excludedKey = params.excludeItemIds?.length ? [...params.excludeItemIds].sort().join("|") : "";
  const chosen =
    candidates.find((c) => {
      const ids = [c.top.id, c.bottom.id, ...(c.outer ? [c.outer.id] : []), c.shoes.id].sort().join("|");
      return ids !== excludedKey;
    }) ?? candidates[0]!;

  const itemIds = [
    chosen.top.id,
    chosen.bottom.id,
    ...(chosen.outer ? [chosen.outer.id] : []),
    chosen.shoes.id,
  ];

  const tempText = params.weather.tempC > 0 ? `+${params.weather.tempC}°C` : `${params.weather.tempC}°C`;
  const weatherLine = params.weather.isWet
    ? `С учётом погоды в Алматы (${tempText}, ${params.weather.precipitation.toLowerCase()}) выбраны практичные вещи${chosen.outer ? " и верхний слой для защиты от осадков" : ""}.`
    : params.weather.isCold
      ? `При температуре ${tempText} в Алматы комплект дополнен тёплым слоем для комфорта на улице и в помещении.`
      : `Для тёплой погоды в Алматы (${tempText}) подобран лёгкий комплект без лишней верхней одежды.`;

  const explanation = `Резервный подбор для события «${params.event}»: ${chosen.top.name.toLowerCase()}, ${chosen.bottom.name.toLowerCase()} и ${chosen.shoes.name.toLowerCase()}. ${weatherLine}`;

  return {
    itemIds,
    explanation,
    pick: {
      top_id: chosen.top.id,
      bottom_id: chosen.bottom.id,
      shoes_id: chosen.shoes.id,
      outerwear_id: chosen.outer ? chosen.outer.id : null,
      explanation,
    },
  };
}