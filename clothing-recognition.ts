import type { ItemColor, ItemSeason, ItemStyle, ItemType } from "./rewear-data";

export const RECOGNITION_PROMPT = `Промпт 3.1 — Распознавание одежды

Ты — ИИ-помощник проекта ReWear AI. Твоя задача — анализировать загруженные фотографии одежды.

Определи:

1. Тип одежды (футболка, джинсы, юбка, платье, куртка и т.д.).

2. Основной цвет.

3. Стиль (casual, classic, sport, streetwear, elegant и т.д.).

4. Сезон (весна, лето, осень, зима или всесезонная).

Правила:

* Анализируй только то, что действительно видно на фотографии.

* Не придумывай детали, которые невозможно определить.

* Если характеристику нельзя определить, укажи «неизвестно».

* Выбирай один основной тип, цвет, стиль и сезон.

* Ответ должен быть точным и кратким.

Верни результат строго в формате JSON:

{
  "type": "тип одежды",
  "color": "основной цвет",
  "style": "стиль",
  "season": "сезон"
}`;

export interface RawClothingRecognition {
  type: string;
  color: string;
  style: string;
  season: string;
}

export interface MappedClothingRecognition {
  name: string | null;
  type: ItemType | null;
  color: ItemColor | null;
  style: ItemStyle | null;
  season: ItemSeason | null;
}

export interface ClothingRecognitionResult {
  raw: RawClothingRecognition;
  mapped: MappedClothingRecognition;
}

function cleanField(value: unknown): string {
  if (typeof value !== "string") return "неизвестно";
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : "неизвестно";
}

function isUnknown(value: string): boolean {
  const v = value.trim().toLowerCase();
  return !v || v === "неизвестно" || v === "unknown" || v === "н/д";
}

export function parseGeminiClothingJson(text: string): RawClothingRecognition {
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
    throw new Error("Некорректный JSON-ответ от модели");
  }
  const obj = parsed as Record<string, unknown>;
  return {
    type: cleanField(obj["type"]),
    color: cleanField(obj["color"]),
    style: cleanField(obj["style"]),
    season: cleanField(obj["season"]),
  };
}

function matchByKeywords<T extends string>(value: string, rules: Array<[T, string[]]>): T | null {
  if (isUnknown(value)) return null;
  const normalized = value.toLowerCase();
  for (const [target, keywords] of rules) {
    if (keywords.some((kw) => normalized.includes(kw))) {
      return target;
    }
  }
  return null;
}

const TYPE_RULES: Array<[ItemType, string[]]> = [
  ["Верхняя одежда", ["куртк", "пальто", "тренч", "пуховик", "ветровк", "плащ", "шуб", "дублён", "дублен", "парк", "бомбер", "косух", "пиджак", "жакет", "блейзер", "жилет", "верхняя", "coat", "jacket", "trench", "parka", "blazer"]],
  ["Обувь", ["кроссовк", "кед", "ботинк", "сапог", "туфл", "лофер", "челси", "сандал", "босонож", "мокасин", "балетк", "угг", "берц", "обув", "sneaker", "boot", "shoe", "loafer"]],
  ["Низ", ["джинс", "брюк", "штан", "юбк", "шорт", "леггинс", "лосин", "джоггер", "кюлот", "чинос", "jeans", "trousers", "pants", "skirt", "shorts"]],
  ["Верх", ["футболк", "рубашк", "свитер", "джемпер", "худи", "толстовк", "свитшот", "блуз", "топ", "лонгслив", "водолазк", "поло", "майк", "кардиган", "плать", "сарафан", "комбинезон", "верх", "shirt", "sweater", "hoodie", "blouse", "dress", "top"]],
];

const COLOR_RULES: Array<[ItemColor, string[]]> = [
  ["Белый", ["бел", "молочн", "айвори", "кремов", "слонов", "white", "cream", "ivory"]],
  ["Бежевый", ["беж", "песочн", "кэмел", "коричн", "карамел", "нюд", "пудров", "жёлт", "желт", "оранжев", "горчич", "beige", "camel", "tan", "brown", "sand"]],
  ["Серый", ["сер", "графит", "серебр", "антрацит", "пепельн", "стальн", "grey", "gray", "charcoal", "silver"]],
  ["Чёрный", ["чёрн", "черн", "black"]],
  ["Голубой", ["голуб", "бирюз", "небесн", "мятн", "light blue", "sky", "cyan"]],
  ["Синий", ["син", "деним", "индиго", "navy", "blue", "indigo", "фиолетов", "сиренев"]],
  ["Оливковый", ["оливк", "зелён", "зелен", "хаки", "изумруд", "фисташк", "болотн", "olive", "green", "khaki"]],
  ["Бордовый", ["борд", "вишнёв", "вишнев", "винн", "красн", "алый", "терракот", "розов", "марсал", "burgundy", "red", "maroon", "wine", "pink"]],
];

const STYLE_RULES: Array<[ItemStyle, string[]]> = [
  ["Спорт", ["sport", "спорт", "athleisure", "фитнес", "трениров"]],
  ["Смарт-кэжуал", ["smart", "смарт", "preppy", "преппи", "минимализм", "minimal"]],
  ["Деловой", ["classic", "классик", "классическ", "business", "office", "делов", "офисн", "строг", "formal", "elegant", "элегант", "вечерн"]],
  ["Кэжуал", ["casual", "кэжуал", "повседневн", "streetwear", "стрит", "уличн", "гранж", "оверсайз", "бохо", "винтаж"]],
];

const SEASON_RULES: Array<[ItemSeason, string[]]> = [
  ["Всесезонный", ["всесезон", "круглогодич", "all-season", "all season", "универсал"]],
  ["Зима", ["зим", "winter"]],
  ["Лето", ["лет", "summer"]],
  ["Демисезон", ["весн", "осен", "демисезон", "межсезон", "spring", "autumn", "fall"]],
];

function capitalize(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function mapRecognitionToWardrobe(raw: RawClothingRecognition): MappedClothingRecognition {
  const type = matchByKeywords(raw.type, TYPE_RULES);
  const color = matchByKeywords(raw.color, COLOR_RULES);
  const style = matchByKeywords(raw.style, STYLE_RULES);
  const season = matchByKeywords(raw.season, SEASON_RULES);

  let name: string | null = null;
  if (!isUnknown(raw.type)) {
    name = !isUnknown(raw.color)
      ? `${capitalize(raw.type)} (${raw.color.toLowerCase()})`
      : capitalize(raw.type);
  }

  return { name, type, color, style, season };
}