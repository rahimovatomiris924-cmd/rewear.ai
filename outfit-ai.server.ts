import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AlmatyWeather, ItemColor, ItemSeason, ItemStyle, ItemType, OutfitEvent } from "./rewear-data";
import {
  ALMATY_COORDS,
  OUTFIT_STYLIST_PROMPT,
  buildStylistUserPayload,
  describeWmoWeather,
  parseGeminiOutfitJson,
  type AiOutfitResult,
  type WardrobeItemSummary,
} from "./outfit-ai";
import { callGeminiJson } from "./gemini.server";

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    precipitation?: number;
  };
}

export async function fetchAlmatyWeatherFromOpenMeteo(): Promise<AlmatyWeather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${ALMATY_COORDS.latitude}&longitude=${ALMATY_COORDS.longitude}&current=temperature_2m,weather_code,precipitation&timezone=Asia%2FAlmaty`;
  const response = await fetch(url, { method: "GET" });
  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }
  const data = (await response.json()) as OpenMeteoResponse;
  const current = data.current;
  if (!current || typeof current.temperature_2m !== "number") {
    throw new Error("Некорректный ответ Open-Meteo");
  }
  return describeWmoWeather(
    typeof current.weather_code === "number" ? current.weather_code : 0,
    typeof current.precipitation === "number" ? current.precipitation : 0,
    current.temperature_2m,
  );
}

export async function fetchUserWardrobeFromDb(authHeader: string | null): Promise<WardrobeItemSummary[] | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || token.split(".").length !== 3) return null;

  const supabaseUrl = process.env["SUPABASE_URL"];
  const supabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!supabaseUrl || !supabaseKey) return null;

  const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, key) => headers.set(key, value));
        }
        if (supabaseKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", supabaseKey);
        return fetch(input, { ...init, headers });
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) return null;

  const { data: rows, error } = await supabase
    .from("wardrobe_items")
    .select("id, name, type, color, style, season, not_worn_long")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error || !rows) return null;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type as ItemType,
    color: row.color as ItemColor,
    style: row.style as ItemStyle,
    season: row.season as ItemSeason,
    notWornLong: row.not_worn_long,
  }));
}

export async function pickOutfitWithGemini(params: {
  wardrobe: WardrobeItemSummary[];
  weather: AlmatyWeather;
  event: OutfitEvent;
  excludeItemIds?: string[];
}): Promise<AiOutfitResult> {
  const userPayload = buildStylistUserPayload({
    event: params.event,
    weather: params.weather,
    wardrobe: params.wardrobe,
    ...(params.excludeItemIds ? { excludeItemIds: params.excludeItemIds } : {}),
  });

  const rawText = await callGeminiJson({
    messages: [
      {
        role: "user",
        content: `${OUTFIT_STYLIST_PROMPT}\n\nВходные данные:\n${userPayload}`,
      },
    ],
    logLabel: "Outfit stylist",
    emptyError: "ИИ вернул пустой ответ. Попробуйте ещё раз.",
    fallbackError: "Не удалось подобрать образ через Claude AI. Попробуйте ещё раз.",
  });

  const validIds = new Set(params.wardrobe.map((item) => item.id));
  return parseGeminiOutfitJson(rawText, validIds);
}
