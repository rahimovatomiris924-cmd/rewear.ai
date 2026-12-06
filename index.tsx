import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  BookmarkCheck,
  Check,
  Clock,
  CloudRain,
  CloudSnow,
  CloudSun,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { StarRating } from "@/components/StarRating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useReWear } from "@/lib/rewear-context";
import { getAlmatyWeather, pickOutfitWithAi } from "@/lib/outfit-ai.functions";
import { pickFallbackOutfitByWeather } from "@/lib/outfit-ai";
import {
  ALMATY_WEATHER_PRESETS,
  OUTFIT_EVENTS,
  type AlmatyWeather,
  type GeneratedOutfit,
  type OutfitEvent,
} from "@/lib/rewear-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Подобрать образ — ReWear AI" },
      { name: "description", content: "Умный подбор образа из вашего гардероба для учёбы, прогулки и мероприятий в Алматы." },
      { property: "og:title", content: "Подобрать образ — ReWear AI" },
      { property: "og:description", content: "Умный подбор образа из вашего гардероба для учёбы, прогулки и мероприятий в Алматы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OutfitBuilderPage,
});

function WeatherIcon({ weather }: { weather: AlmatyWeather }) {
  if (weather.id === "snow") return <CloudSnow className="h-7 w-7 text-primary" />;
  if (weather.id === "rain") return <CloudRain className="h-7 w-7 text-primary" />;
  if (weather.id === "sunny-mild") return <Sun className="h-7 w-7 text-warm-foreground" />;
  return <CloudSun className="h-7 w-7 text-primary" />;
}

function OutfitBuilderPage() {
  const { items, user, saveOutfit } = useReWear();
  const fetchWeatherFn = useServerFn(getAlmatyWeather);
  const pickOutfitFn = useServerFn(pickOutfitWithAi);

  const [selectedEvent, setSelectedEvent] = useState<OutfitEvent>("Учёба");
  const [weather, setWeather] = useState<AlmatyWeather>(ALMATY_WEATHER_PRESETS[0]!);
  const [weatherSource, setWeatherSource] = useState<"loading" | "open-meteo" | "fallback">("loading");
  const [currentOutfit, setCurrentOutfit] = useState<GeneratedOutfit | null>(null);
  const [usedFallback, setUsedFallback] = useState<boolean>(false);
  const [generating, setGenerating] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>("");
  const [rating, setRating] = useState<number>(5);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const loadWeather = async () => {
    setWeatherSource("loading");
    try {
      const res = await fetchWeatherFn();
      setWeather(res.weather);
      setWeatherSource(res.source);
    } catch {
      setWeatherSource("fallback");
    }
  };

  useEffect(() => {
    void loadWeather();
  }, []);

  const handleGenerate = async (avoidCurrent = false) => {
    setGenerating(true);
    setAiError("");
    const wardrobeSummary = items.map((i) => ({
      id: i.id,
      name: i.name,
      type: i.type,
      color: i.color,
      style: i.style,
      season: i.season,
      notWornLong: i.notWornLong,
    }));
    const excludeItemIds = avoidCurrent && currentOutfit ? currentOutfit.items.map((i) => i.id) : undefined;
    const itemMap = new Map(items.map((item) => [item.id, item]));

    const applyResult = (itemIds: string[], explanation: string, isFallback: boolean) => {
      const pickedItems = itemIds
        .map((id) => itemMap.get(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      if (pickedItems.length === 0) {
        setAiError("Не удалось сопоставить выбранные вещи с текущим гардеробом.");
        return false;
      }

      setCurrentOutfit({
        items: pickedItems,
        explanation,
        signature: pickedItems.map((i) => i.id).join("-"),
      });
      setUsedFallback(isFallback);
      setRating(5);
      setIsSaved(false);
      return true;
    };

    try {
      const response = await pickOutfitFn({
        data: {
          event: selectedEvent,
          weather,
          fallbackItems: wardrobeSummary,
          ...(excludeItemIds ? { excludeItemIds } : {}),
        },
      });

      if (!response.ok) {
        setAiError(response.error);
        toast.error(response.error);
        return;
      }

      if (applyResult(response.data.itemIds, response.data.explanation, response.usedFallback)) {
        if (response.usedFallback) {
          toast.info("Нейросеть не ответила — подобрали образ по погоде в Алматы");
        } else {
          toast.success("ИИ-стилист подобрал образ из вашего гардероба");
        }
      }
    } catch {
      try {
        const fallback = pickFallbackOutfitByWeather({
          wardrobe: wardrobeSummary,
          weather,
          event: selectedEvent,
          ...(excludeItemIds ? { excludeItemIds } : {}),
        });
        if (applyResult(fallback.itemIds, fallback.explanation, true)) {
          toast.info("Сервер ИИ не ответил — подобрали образ по погоде в Алматы");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Не удалось подобрать образ.";
        setAiError(msg);
        toast.error(msg);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!currentOutfit) return;
    setSaving(true);
    try {
      await saveOutfit({
        event: selectedEvent,
        weatherLabel: weather.label,
        tempC: weather.tempC,
        precipitation: weather.precipitation,
        itemIds: currentOutfit.items.map((i) => i.id),
        itemsSnapshot: currentOutfit.items.map((i) => ({
          id: i.id,
          name: i.name,
          image: i.image,
          ...(i.imagePath ? { imagePath: i.imagePath } : {}),
          type: i.type,
          color: i.color,
        })),
        explanation: currentOutfit.explanation,
        rating,
      });
      setIsSaved(true);
      toast.success(user ? "Образ сохранён в ваш аккаунт" : "Сохранено в предпросмотре — войдите для синхронизации");
    } catch {
      toast.error("Не удалось сохранить образ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Умный гардероб · Алматы
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Подобрать образ на сегодня
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Выберите событие, проверьте погоду в Алматы и получите готовое сочетание из ваших вещей.
            </p>
          </div>

          <Card className="border bg-card shadow-xs">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent">
                    <WeatherIcon weather={weather} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      <span>Погода в Алматы</span>
                    </div>
                    <p className="mt-0.5 text-2xl font-bold text-foreground">
                      {weather.tempC > 0 ? `+${weather.tempC}°C` : `${weather.tempC}°C`}
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="bg-fresh text-fresh-foreground">
                  {weather.precipitation}
                </Badge>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3.5">
                <span className="text-xs text-muted-foreground">
                  {weatherSource === "loading"
                    ? "Загружаем актуальную погоду Open-Meteo..."
                    : weatherSource === "open-meteo"
                      ? `${weather.label} · Open-Meteo`
                      : `${weather.label} · резервные данные`}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  disabled={weatherSource === "loading"}
                  onClick={() => void loadWeather()}
                >
                  <RefreshCw className={`mr-1 h-3 w-3 ${weatherSource === "loading" ? "animate-spin" : ""}`} />
                  Обновить
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <span className="block text-sm font-semibold text-foreground">Куда собираетесь?</span>
            <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Выбор события">
              {OUTFIT_EVENTS.map((ev) => {
                const active = selectedEvent === ev;
                return (
                  <button
                    key={ev}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedEvent(ev);
                    }}
                    className={`rounded-xl border px-3 py-3 text-sm font-medium transition-all ${
                      active
                        ? "border-primary bg-accent text-accent-foreground shadow-xs"
                        : "bg-card text-foreground hover:bg-secondary"
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
          </div>

          <Button size="lg" className="w-full" disabled={generating} onClick={() => void handleGenerate(false)}>
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ИИ-стилист подбирает образ...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Подобрать образ из моего гардероба
              </>
            )}
          </Button>

          {aiError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive">
              {aiError}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {generating && !currentOutfit ? (
            <Card className="border bg-card shadow-xs">
              <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="mt-3 text-base font-semibold text-foreground">ИИ-стилист изучает ваш гардероб</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Учитываем погоду в Алматы ({weather.tempC > 0 ? `+${weather.tempC}°C` : `${weather.tempC}°C`}, {weather.label.toLowerCase()}) и событие «{selectedEvent}».
                </p>
              </CardContent>
            </Card>
          ) : !currentOutfit ? (
            <Card className="border border-dashed bg-card">
              <CardContent className="p-10 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-primary" />
                <p className="mt-3 text-base font-semibold text-foreground">Готовы подобрать образ на сегодня?</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Нажмите «Подобрать образ из моего гардероба» — ИИ-стилист выберет комплект из ваших вещей с учётом погоды в Алматы.
                </p>
                {items.length < 3 && (
                  <Button asChild variant="outline" className="mt-5">
                    <Link to="/wardrobe">Перейти в гардероб</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden border bg-card shadow-xs">
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-foreground">Готовый образ · {selectedEvent}</h2>
                    <p className="text-xs text-muted-foreground">
                      {usedFallback
                        ? `Резервный подбор по погоде в Алматы (${currentOutfit.items.length} вещи)`
                        : `Подобран ИИ-стилистом из вашего гардероба (${currentOutfit.items.length} вещи)`}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" disabled={generating} onClick={() => void handleGenerate(true)}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
                    Другой вариант
                  </Button>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  {currentOutfit.items.map((item) => (
                    <div key={item.id} className="overflow-hidden rounded-xl border bg-surface-subtle">
                      <div className="relative aspect-[4/5] w-full overflow-hidden">
                        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                        {item.notWornLong && (
                          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-warm px-2 py-0.5 text-[10px] font-medium text-warm-foreground">
                            <Clock className="h-2.5 w-2.5" />
                            Давно не носили
                          </span>
                        )}
                      </div>
                      <div className="bg-card p-2.5">
                        <p className="truncate text-xs font-semibold text-foreground">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground">{item.type} · {item.color}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-xl bg-surface-subtle p-4">
                  <h3 className="text-sm font-semibold text-foreground">
                    {usedFallback ? "Почему этот комплект подходит по погоде" : "Пояснение ИИ-стилиста"}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {currentOutfit.explanation}
                  </p>
                </div>

                <div className="mt-5 flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="block text-xs font-medium text-muted-foreground">Оцените образ</span>
                    <div className="mt-1">
                      <StarRating value={rating} onChange={setRating} />
                    </div>
                  </div>
                  <Button onClick={handleSave} disabled={isSaved || saving} className="w-full sm:w-auto">
                    {isSaved ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Сохранено в историю
                      </>
                    ) : (
                      <>
                        <BookmarkCheck className="mr-2 h-4 w-4" />
                        {saving ? "Сохраняю..." : "Сохранить образ"}
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </section>
    </main>
  );
}
