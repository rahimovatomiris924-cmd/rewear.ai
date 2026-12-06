import coatBeige from "@/assets/wardrobe/coat-beige.jpg";
import knitCream from "@/assets/wardrobe/knit-cream.jpg";
import jeansIndigo from "@/assets/wardrobe/jeans-indigo.jpg";
import shirtSky from "@/assets/wardrobe/shirt-sky.jpg";
import sneakersWhite from "@/assets/wardrobe/sneakers-white.jpg";
import trousersCharcoal from "@/assets/wardrobe/trousers-charcoal.jpg";
import bootsBlack from "@/assets/wardrobe/boots-black.jpg";

export type ItemType = "Верх" | "Низ" | "Верхняя одежда" | "Обувь";
export type ItemColor = "Белый" | "Бежевый" | "Серый" | "Чёрный" | "Синий" | "Голубой" | "Оливковый" | "Бордовый";
export type ItemStyle = "Кэжуал" | "Смарт-кэжуал" | "Деловой" | "Спорт";
export type ItemSeason = "Зима" | "Демисезон" | "Лето" | "Всесезонный";
export type OutfitEvent = "Учёба" | "Прогулка" | "Мероприятие";

export interface WardrobeItem {
  id: string;
  name: string;
  image: string;
  imagePath?: string;
  type: ItemType;
  color: ItemColor;
  style: ItemStyle;
  season: ItemSeason;
  notWornLong: boolean;
}

export interface AlmatyWeather {
  id: string;
  label: string;
  tempC: number;
  precipitation: string;
  isCold: boolean;
  isWet: boolean;
}

export interface SavedOutfit {
  id: string;
  createdAt: string;
  event: OutfitEvent;
  weatherLabel: string;
  tempC: number;
  precipitation: string;
  itemIds: string[];
  itemsSnapshot: Pick<WardrobeItem, "id" | "name" | "image" | "imagePath" | "type" | "color">[];
  explanation: string;
  rating: number;
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
}

export const ITEM_TYPES: ItemType[] = ["Верх", "Низ", "Верхняя одежда", "Обувь"];
export const ITEM_COLORS: ItemColor[] = ["Белый", "Бежевый", "Серый", "Чёрный", "Синий", "Голубой", "Оливковый", "Бордовый"];
export const ITEM_STYLES: ItemStyle[] = ["Кэжуал", "Смарт-кэжуал", "Деловой", "Спорт"];
export const ITEM_SEASONS: ItemSeason[] = ["Зима", "Демисезон", "Лето", "Всесезонный"];
export const OUTFIT_EVENTS: OutfitEvent[] = ["Учёба", "Прогулка", "Мероприятие"];

export const ALMATY_WEATHER_PRESETS: AlmatyWeather[] = [
  { id: "clear-cool", label: "Ясно, прохладно", tempC: 4, precipitation: "Без осадков", isCold: true, isWet: false },
  { id: "snow", label: "Небольшой снег", tempC: -3, precipitation: "Снег, 70%", isCold: true, isWet: true },
  { id: "rain", label: "Пасмурно, дождь", tempC: 9, precipitation: "Дождь, 80%", isCold: true, isWet: true },
  { id: "sunny-mild", label: "Солнечно и тепло", tempC: 18, precipitation: "Без осадков", isCold: false, isWet: false },
];

export const INITIAL_WARDROBE: WardrobeItem[] = [
  { id: "w1", name: "Бежевое шерстяное пальто", image: coatBeige, type: "Верхняя одежда", color: "Бежевый", style: "Смарт-кэжуал", season: "Демисезон", notWornLong: false },
  { id: "w2", name: "Молочный вязаный свитер", image: knitCream, type: "Верх", color: "Белый", style: "Кэжуал", season: "Зима", notWornLong: false },
  { id: "w3", name: "Голубая рубашка оверсайз", image: shirtSky, type: "Верх", color: "Голубой", style: "Смарт-кэжуал", season: "Всесезонный", notWornLong: true },
  { id: "w4", name: "Прямые тёмно-синие джинсы", image: jeansIndigo, type: "Низ", color: "Синий", style: "Кэжуал", season: "Всесезонный", notWornLong: false },
  { id: "w5", name: "Графитовые прямые брюки", image: trousersCharcoal, type: "Низ", color: "Серый", style: "Деловой", season: "Демисезон", notWornLong: true },
  { id: "w6", name: "Белые кожаные кроссовки", image: sneakersWhite, type: "Обувь", color: "Белый", style: "Кэжуал", season: "Демисезон", notWornLong: false },
  { id: "w7", name: "Чёрные ботинки челси", image: bootsBlack, type: "Обувь", color: "Чёрный", style: "Смарт-кэжуал", season: "Зима", notWornLong: true },
];

export const INITIAL_SAVED_OUTFITS: SavedOutfit[] = [
  {
    id: "o1",
    createdAt: "2026-11-28T09:15:00.000Z",
    event: "Учёба",
    weatherLabel: "Ясно, прохладно",
    tempC: 4,
    precipitation: "Без осадков",
    itemIds: ["w2", "w4", "w1", "w6"],
    itemsSnapshot: [
      { id: "w2", name: "Молочный вязаный свитер", image: knitCream, type: "Верх", color: "Белый" },
      { id: "w4", name: "Прямые тёмно-синие джинсы", image: jeansIndigo, type: "Низ", color: "Синий" },
      { id: "w1", name: "Бежевое шерстяное пальто", image: coatBeige, type: "Верхняя одежда", color: "Бежевый" },
      { id: "w6", name: "Белые кожаные кроссовки", image: sneakersWhite, type: "Обувь", color: "Белый" },
    ],
    explanation: "Спокойная светлая база из молочного свитера и бежевого пальто уравновешена тёмным денимом. Удобно для пары и дороги по городу в +4°C.",
    rating: 5,
  },
  {
    id: "o2",
    createdAt: "2026-11-24T17:40:00.000Z",
    event: "Мероприятие",
    weatherLabel: "Небольшой снег",
    tempC: -3,
    precipitation: "Снег, 70%",
    itemIds: ["w3", "w5", "w1", "w7"],
    itemsSnapshot: [
      { id: "w3", name: "Голубая рубашка оверсайз", image: shirtSky, type: "Верх", color: "Голубой" },
      { id: "w5", name: "Графитовые прямые брюки", image: trousersCharcoal, type: "Низ", color: "Серый" },
      { id: "w1", name: "Бежевое шерстяное пальто", image: coatBeige, type: "Верхняя одежда", color: "Бежевый" },
      { id: "w7", name: "Чёрные ботинки челси", image: bootsBlack, type: "Обувь", color: "Чёрный" },
    ],
    explanation: "Собранный силуэт в стиле смарт-кэжуал: голубая рубашка освежает графитовые брюки, а челси защищают от снега.",
    rating: 4,
  },
];

const EVENT_STYLES: Record<OutfitEvent, ItemStyle[]> = {
  Учёба: ["Кэжуал", "Смарт-кэжуал"],
  Прогулка: ["Кэжуал", "Спорт", "Смарт-кэжуал"],
  Мероприятие: ["Деловой", "Смарт-кэжуал"],
};

export interface GeneratedOutfit {
  items: WardrobeItem[];
  explanation: string;
  signature: string;
}

function scoreItem(item: WardrobeItem, event: OutfitEvent, weather: AlmatyWeather): number {
  let score = 0;
  if (EVENT_STYLES[event].includes(item.style)) score += 4;
  if (item.notWornLong) score += 3;
  if (weather.isCold && (item.season === "Зима" || item.season === "Демисезон" || item.season === "Всесезонный")) score += 2;
  if (!weather.isCold && (item.season === "Лето" || item.season === "Демисезон" || item.season === "Всесезонный")) score += 2;
  if (weather.isWet && item.type === "Обувь" && item.color !== "Белый") score += 3;
  return score;
}

export function generateOutfit(
  wardrobe: WardrobeItem[],
  event: OutfitEvent,
  weather: AlmatyWeather,
  excludeSignature?: string,
): GeneratedOutfit | null {
  const byType = (type: ItemType) =>
    wardrobe
      .filter((i) => i.type === type)
      .sort((a, b) => scoreItem(b, event, weather) - scoreItem(a, event, weather));

  const tops = byType("Верх");
  const bottoms = byType("Низ");
  const shoes = byType("Обувь");
  const outerwears = weather.isCold ? byType("Верхняя одежда") : [];

  const candidates: WardrobeItem[][] = [];
  const maxPick = 3;
  for (const top of tops.slice(0, maxPick)) {
    for (const bottom of bottoms.slice(0, maxPick)) {
      for (const shoe of shoes.slice(0, maxPick)) {
        if (outerwears.length > 0) {
          for (const outer of outerwears.slice(0, 2)) {
            candidates.push([top, bottom, outer, shoe]);
          }
        } else {
          candidates.push([top, bottom, shoe]);
        }
      }
    }
  }

  if (candidates.length === 0) return null;

  const pick =
    candidates.find((c) => c.map((i) => i.id).join("-") !== excludeSignature) ?? candidates[0];
  if (!pick) return null;

  const colors = Array.from(new Set(pick.map((i) => i.color.toLowerCase()))).slice(0, 3).join(", ");
  const revived = pick.filter((i) => i.notWornLong);
  const weatherNote = weather.isWet
    ? `Образ учитывает погоду в Алматы (${weather.tempC > 0 ? `+${weather.tempC}` : weather.tempC}°C, ${weather.precipitation.toLowerCase()}): практичная обувь и верхний слой защитят от влаги.`
    : weather.isCold
      ? `При температуре ${weather.tempC > 0 ? `+${weather.tempC}` : weather.tempC}°C в Алматы многослойность сохранит комфорт по дороге и в помещении.`
      : `Для тёплой погоды в Алматы (${weather.tempC}°C) подобран лёгкий комплект без лишнего верхнего слоя.`;
  const reviveNote =
    revived.length > 0
      ? ` В образ включена вещь со статусом «давно не носили» (${revived[0]?.name.toLowerCase()}), чтобы обновить ваш повседневный гардероб.`
      : "";

  return {
    items: pick,
    signature: pick.map((i) => i.id).join("-"),
    explanation: `Палитра (${colors}) гармонично сбалансирована и подходит под формат «${event}». ${weatherNote}${reviveNote}`,
  };
}