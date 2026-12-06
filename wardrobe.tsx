import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Clock, Cloud, Loader2, Pencil, Plus, RotateCcw, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useReWear } from "@/lib/rewear-context";
import { recognizeClothingItem } from "@/lib/recognize-clothing.functions";
import type { RawClothingRecognition } from "@/lib/clothing-recognition";
import {
  ITEM_COLORS,
  ITEM_SEASONS,
  ITEM_STYLES,
  ITEM_TYPES,
  type ItemColor,
  type ItemSeason,
  type ItemStyle,
  type ItemType,
  type WardrobeItem,
} from "@/lib/rewear-data";

export const Route = createFileRoute("/wardrobe")({
  head: () => ({
    meta: [
      { title: "Мой гардероб — ReWear AI" },
      { name: "description", content: "Загружайте фото вещей, редактируйте параметры и фильтруйте гардероб." },
      { property: "og:title", content: "Мой гардероб — ReWear AI" },
      { property: "og:description", content: "Загружайте фото вещей, редактируйте параметры и фильтруйте гардероб." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WardrobePage,
});

interface ItemFormState {
  name: string;
  image: string;
  type: ItemType;
  color: ItemColor;
  style: ItemStyle;
  season: ItemSeason;
  notWornLong: boolean;
}

const EMPTY_FORM: ItemFormState = {
  name: "",
  image: "",
  type: "Верх",
  color: "Белый",
  style: "Кэжуал",
  season: "Демисезон",
  notWornLong: false,
};

async function prepareImageForRecognition(file: File, fallbackDataUrl: string): Promise<string> {
  if (typeof window === "undefined" || typeof document === "undefined") return fallbackDataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1024;
      const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(fallbackDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL("image/jpeg", 0.82);
      resolve(compressed.startsWith("data:image/") ? compressed : fallbackDataUrl);
    };
    img.onerror = () => resolve(fallbackDataUrl);
    img.src = fallbackDataUrl;
  });
}

function WardrobePage() {
  const { items, user, addItem, updateItem, deleteItem } = useReWear();
  const recognizeClothingFn = useServerFn(recognizeClothingItem);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [colorFilter, setColorFilter] = useState<string>("all");
  const [seasonFilter, setSeasonFilter] = useState<string>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemFormState>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>("");
  const [recognizing, setRecognizing] = useState(false);
  const [recognition, setRecognition] = useState<RawClothingRecognition | null>(null);
  const [recognitionError, setRecognitionError] = useState<string>("");

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (typeFilter !== "all" && item.type !== typeFilter) return false;
        if (colorFilter !== "all" && item.color !== colorFilter) return false;
        if (seasonFilter !== "all" && item.season !== seasonFilter) return false;
        return true;
      }),
    [items, typeFilter, colorFilter, seasonFilter],
  );

  const hasActiveFilters = typeFilter !== "all" || colorFilter !== "all" || seasonFilter !== "all";

  const openAddDialog = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setFormError("");
    setRecognizing(false);
    setRecognition(null);
    setRecognitionError("");
    setDialogOpen(true);
  };

  const openEditDialog = (item: WardrobeItem) => {
    setEditingId(item.id);
    setSelectedFile(null);
    setForm({
      name: item.name,
      image: item.image,
      type: item.type,
      color: item.color,
      style: item.style,
      season: item.season,
      notWornLong: item.notWornLong,
    });
    setFormError("");
    setRecognizing(false);
    setRecognition(null);
    setRecognitionError("");
    setDialogOpen(true);
  };

  const runRecognition = async (imageDataUrl: string) => {
    setRecognizing(true);
    setRecognitionError("");
    try {
      const response = await recognizeClothingFn({ data: { imageDataUrl } });
      if (!response.ok) {
        setRecognitionError(response.error);
        return;
      }
      const { raw, mapped } = response.data;
      setRecognition(raw);
      setForm((prev) => ({
        ...prev,
        name: mapped.name ?? prev.name,
        type: mapped.type ?? prev.type,
        color: mapped.color ?? prev.color,
        style: mapped.style ?? prev.style,
        season: mapped.season ?? prev.season,
      }));
      toast.success("Вещь распознана через Claude AI");
    } catch {
      setRecognitionError("Не удалось связаться с сервером распознавания.");
    } finally {
      setRecognizing(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Пожалуйста, выберите файл изображения (JPG, PNG или WebP).");
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      setForm((prev) => ({
        ...prev,
        image: result,
        name: prev.name || file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
      }));
      setFormError("");
      setRecognition(null);
      const prepared = await prepareImageForRecognition(file, result);
      await runRecognition(prepared);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError("Укажите название вещи.");
      return;
    }
    if (!form.image) {
      setFormError("Загрузите фото вещи.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateItem(editingId, { ...form, name: trimmedName }, selectedFile);
        toast.success(user ? "Параметры вещи сохранены в облаке" : "Обновлено в предпросмотре");
      } else {
        await addItem({ ...form, name: trimmedName }, selectedFile);
        toast.success(user ? "Вещь загружена в облачный гардероб" : "Добавлено в предпросмотр — войдите для синхронизации");
      }
      setDialogOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Не удалось сохранить вещь.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Мой гардероб</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            В гардеробе {items.length} вещей. Отмечайте те, что давно не носили — ReWear AI предложит их первыми.
          </p>
        </div>
        <Button onClick={openAddDialog} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Загрузить вещь
        </Button>
      </div>

      {!user && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-accent/50 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-accent-foreground">
            <Cloud className="h-4 w-4 shrink-0" />
            Войдите в аккаунт, чтобы сохранять фото и вещи гардероба между устройствами.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/auth">Войти</Link>
          </Button>
        </div>
      )}

      <section aria-label="Фильтры гардероба" className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Фильтр по типу">
            <SelectValue placeholder="Тип вещи" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все типы</SelectItem>
            {ITEM_TYPES.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={colorFilter} onValueChange={setColorFilter}>
          <SelectTrigger className="w-full sm:w-40" aria-label="Фильтр по цвету">
            <SelectValue placeholder="Цвет" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все цвета</SelectItem>
            {ITEM_COLORS.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={seasonFilter} onValueChange={setSeasonFilter}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Фильтр по сезону">
            <SelectValue placeholder="Сезон" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все сезоны</SelectItem>
            {ITEM_SEASONS.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setTypeFilter("all");
              setColorFilter("all");
              setSeasonFilter("all");
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Сбросить
          </Button>
        )}
      </section>

      {filteredItems.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed bg-card p-10 text-center">
          <p className="text-base font-medium text-foreground">По выбранным фильтрам вещей не найдено</p>
          <p className="mt-1 text-sm text-muted-foreground">Попробуйте сбросить фильтры или загрузите новую вещь.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => (
            <Card key={item.id} className="overflow-hidden border bg-card transition-shadow hover:shadow-md">
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-subtle">
                <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                {item.notWornLong && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-warm px-2.5 py-1 text-xs font-medium text-warm-foreground shadow-xs">
                    <Clock className="h-3 w-3" />
                    Давно не носили
                  </span>
                )}
              </div>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold leading-snug text-foreground">{item.name}</h2>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                    aria-label={`Редактировать ${item.name}`}
                    onClick={() => openEditDialog(item)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{item.type}</Badge>
                  <Badge variant="outline">{item.color}</Badge>
                  <Badge variant="outline">{item.style}</Badge>
                  <Badge variant="outline">{item.season}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Редактировать вещь" : "Загрузить новую вещь"}</DialogTitle>
            <DialogDescription>
              Загрузите фото — Claude AI автоматически определит тип, цвет, стиль и сезон, а вы сможете уточнить поля.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="item-photo">Фотография вещи</Label>
              <label
                htmlFor="item-photo"
                className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-input bg-surface-subtle p-4 transition-colors hover:bg-muted"
              >
                {form.image ? (
                  <img src={form.image} alt="Предпросмотр" className="h-40 w-36 rounded-lg object-cover" />
                ) : (
                  <div className="flex flex-col items-center py-3 text-center">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                    <span className="mt-2 text-sm font-medium text-foreground">Выберите фото с устройства</span>
                    <span className="mt-0.5 text-xs text-muted-foreground">JPG, PNG или WebP</span>
                  </div>
                )}
                <input id="item-photo" type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
              </label>
              {recognizing && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-accent-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Claude анализирует фото вещи...
                </p>
              )}
              {!recognizing && recognition && (
                <div className="mt-2 rounded-lg border bg-accent/40 px-3 py-2 text-xs text-accent-foreground">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Sparkles className="h-3.5 w-3.5" />
                      Распознано Claude AI
                    </span>
                    {form.image.startsWith("data:image/") && (
                      <button
                        type="button"
                        onClick={() => void runRecognition(form.image)}
                        className="underline hover:opacity-80"
                      >
                        Повторить
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Тип: {recognition.type} · Цвет: {recognition.color} · Стиль: {recognition.style} · Сезон: {recognition.season}
                  </p>
                </div>
              )}
              {!recognizing && recognitionError && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  <span>{recognitionError}</span>
                  {form.image.startsWith("data:image/") && (
                    <button
                      type="button"
                      onClick={() => void runRecognition(form.image)}
                      className="shrink-0 underline hover:opacity-80"
                    >
                      Повторить
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="item-name">Название</Label>
              <Input
                id="item-name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Например, Бежевый тренч"
                className="mt-1.5"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Тип</Label>
                <Select value={form.type} onValueChange={(v) => setForm((p) => ({ ...p, type: v as ItemType }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ITEM_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Цвет</Label>
                <Select value={form.color} onValueChange={(v) => setForm((p) => ({ ...p, color: v as ItemColor }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ITEM_COLORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Стиль</Label>
                <Select value={form.style} onValueChange={(v) => setForm((p) => ({ ...p, style: v as ItemStyle }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ITEM_STYLES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Сезон</Label>
                <Select value={form.season} onValueChange={(v) => setForm((p) => ({ ...p, season: v as ItemSeason }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ITEM_SEASONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-surface-subtle px-3.5 py-3">
              <div>
                <Label htmlFor="not-worn-switch" className="text-sm font-medium">Давно не носили</Label>
                <p className="text-xs text-muted-foreground">Помощник будет чаще предлагать эту вещь в образах</p>
              </div>
              <Switch
                id="not-worn-switch"
                checked={form.notWornLong}
                onCheckedChange={(checked) => setForm((p) => ({ ...p, notWornLong: checked }))}
              />
            </div>

            {formError && <p className="text-sm text-destructive">{formError}</p>}

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              {editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await deleteItem(editingId);
                      setDialogOpen(false);
                      toast.success("Вещь удалена из гардероба");
                    } catch {
                      toast.error("Не удалось удалить вещь");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <Trash2 className="mr-1.5 h-4 w-4" />
                  Удалить
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="ghost" disabled={saving} onClick={() => setDialogOpen(false)}>Отмена</Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Сохраняю..." : editingId ? "Сохранить" : "Добавить"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}