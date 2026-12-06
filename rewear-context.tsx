import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesUpdate } from "@/integrations/supabase/types";
import {
  INITIAL_SAVED_OUTFITS,
  INITIAL_WARDROBE,
  type AppUser,
  type ItemColor,
  type ItemSeason,
  type ItemStyle,
  type ItemType,
  type OutfitEvent,
  type SavedOutfit,
  type WardrobeItem,
} from "./rewear-data";

const STORAGE_PREFIX = "storage:";
const BUCKET = "wardrobe-photos";

interface ReWearContextValue {
  items: WardrobeItem[];
  savedOutfits: SavedOutfit[];
  user: AppUser | null;
  loading: boolean;
  addItem: (item: Omit<WardrobeItem, "id">, file?: File | null) => Promise<void>;
  updateItem: (id: string, patch: Partial<Omit<WardrobeItem, "id">>, file?: File | null) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  saveOutfit: (outfit: Omit<SavedOutfit, "id" | "createdAt">) => Promise<void>;
  rateOutfit: (id: string, rating: number) => Promise<void>;
  deleteOutfit: (id: string) => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const ReWearContext = createContext<ReWearContextValue | null>(null);

function extractStoragePath(raw: string): string | null {
  return raw.startsWith(STORAGE_PREFIX) ? raw.slice(STORAGE_PREFIX.length) : null;
}

async function resolveSignedUrls(rawValues: string[]): Promise<Map<string, string>> {
  const paths = Array.from(
    new Set(rawValues.map(extractStoragePath).filter((p): p is string => Boolean(p))),
  );
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (!data) return map;
  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      map.set(`${STORAGE_PREFIX}${entry.path}`, entry.signedUrl);
    }
  }
  return map;
}

async function uploadPhoto(userId: string, file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return `${STORAGE_PREFIX}${path}`;
}

export function ReWearProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<WardrobeItem[]>(INITIAL_WARDROBE);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>(INITIAL_SAVED_OUTFITS);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCloudData = useCallback(async (userId: string, email: string) => {
    const [profileRes, wardrobeRes, outfitsRes] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
      supabase.from("wardrobe_items").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      supabase.from("saved_outfits").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    ]);

    const displayName = profileRes.data?.display_name || email.split("@")[0] || "Студент";
    setUser({ id: userId, name: displayName, email });

    const rawWardrobe = wardrobeRes.data ?? [];
    const rawOutfits = outfitsRes.data ?? [];

    const allImageRefs: string[] = [];
    for (const row of rawWardrobe) allImageRefs.push(row.image_url);
    for (const row of rawOutfits) {
      const snap = Array.isArray(row.items_snapshot) ? (row.items_snapshot as Record<string, unknown>[]) : [];
      for (const s of snap) {
        if (typeof s["imagePath"] === "string") allImageRefs.push(s["imagePath"]);
        else if (typeof s["image"] === "string") allImageRefs.push(s["image"]);
      }
    }

    const signedMap = await resolveSignedUrls(allImageRefs);

    setItems(
      rawWardrobe.map((row) => ({
        id: row.id,
        name: row.name,
        image: signedMap.get(row.image_url) ?? row.image_url,
        imagePath: row.image_url,
        type: row.type as ItemType,
        color: row.color as ItemColor,
        style: row.style as ItemStyle,
        season: row.season as ItemSeason,
        notWornLong: row.not_worn_long,
      })),
    );

    setSavedOutfits(
      rawOutfits.map((row) => {
        const snap = Array.isArray(row.items_snapshot) ? (row.items_snapshot as Record<string, unknown>[]) : [];
        return {
          id: row.id,
          createdAt: row.created_at,
          event: row.event as OutfitEvent,
          weatherLabel: row.weather_label,
          tempC: row.temp_c,
          precipitation: row.precipitation,
          itemIds: row.item_ids ?? [],
          itemsSnapshot: snap.map((s) => {
            const ref = typeof s["imagePath"] === "string" ? s["imagePath"] : String(s["image"] ?? "");
            return {
              id: String(s["id"] ?? ""),
              name: String(s["name"] ?? ""),
              image: signedMap.get(ref) ?? String(s["image"] ?? ""),
              imagePath: ref,
              type: (s["type"] as ItemType) ?? "Верх",
              color: (s["color"] as ItemColor) ?? "Белый",
            };
          }),
          explanation: row.explanation,
          rating: row.rating,
        };
      }),
    );
  }, []);

  useEffect(() => {
    let active = true;
    const syncAuth = async () => {
      setLoading(true);
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (data.user) {
        await loadCloudData(data.user.id, data.user.email ?? "");
      } else {
        setUser(null);
        setItems(INITIAL_WARDROBE);
        setSavedOutfits(INITIAL_SAVED_OUTFITS);
      }
      if (active) setLoading(false);
    };

    void syncAuth();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (session?.user) {
        void loadCloudData(session.user.id, session.user.email ?? "");
      } else {
        setUser(null);
        setItems(INITIAL_WARDROBE);
        setSavedOutfits(INITIAL_SAVED_OUTFITS);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadCloudData]);

  const addItem = async (item: Omit<WardrobeItem, "id">, file?: File | null) => {
    if (!user) {
      setItems((prev) => [{ ...item, id: `local_${Date.now()}` }, ...prev]);
      return;
    }
    const storedImage = file ? await uploadPhoto(user.id, file) : item.imagePath ?? item.image;
    const { error } = await supabase.from("wardrobe_items").insert({
      user_id: user.id,
      name: item.name,
      image_url: storedImage,
      type: item.type,
      color: item.color,
      style: item.style,
      season: item.season,
      not_worn_long: item.notWornLong,
    });
    if (error) throw new Error(error.message);
    await loadCloudData(user.id, user.email);
  };

  const updateItem = async (id: string, patch: Partial<Omit<WardrobeItem, "id">>, file?: File | null) => {
    if (!user) {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
      return;
    }
    const updatePayload: TablesUpdate<"wardrobe_items"> = {
      updated_at: new Date().toISOString(),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.style !== undefined ? { style: patch.style } : {}),
      ...(patch.season !== undefined ? { season: patch.season } : {}),
      ...(patch.notWornLong !== undefined ? { not_worn_long: patch.notWornLong } : {}),
      ...(file ? { image_url: await uploadPhoto(user.id, file) } : {}),
    };

    const { error } = await supabase.from("wardrobe_items").update(updatePayload).eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    await loadCloudData(user.id, user.email);
  };

  const deleteItem = async (id: string) => {
    if (!user) {
      setItems((prev) => prev.filter((it) => it.id !== id));
      return;
    }
    const target = items.find((i) => i.id === id);
    const { error } = await supabase.from("wardrobe_items").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    const path = target?.imagePath ? extractStoragePath(target.imagePath) : null;
    if (path) await supabase.storage.from(BUCKET).remove([path]);
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const saveOutfit = async (outfit: Omit<SavedOutfit, "id" | "createdAt">) => {
    if (!user) {
      const created: SavedOutfit = { ...outfit, id: `local_${Date.now()}`, createdAt: new Date().toISOString() };
      setSavedOutfits((prev) => [created, ...prev]);
      return;
    }
    const snapshotPayload = outfit.itemsSnapshot.map((s) => ({
      id: s.id,
      name: s.name,
      image: s.imagePath ?? s.image,
      imagePath: s.imagePath ?? s.image,
      type: s.type,
      color: s.color,
    }));
    const { error } = await supabase.from("saved_outfits").insert({
      user_id: user.id,
      event: outfit.event,
      weather_label: outfit.weatherLabel,
      temp_c: outfit.tempC,
      precipitation: outfit.precipitation,
      item_ids: outfit.itemIds,
      items_snapshot: snapshotPayload as unknown as NonNullable<Json>,
      explanation: outfit.explanation,
      rating: Math.max(1, Math.min(5, Math.round(outfit.rating))),
    });
    if (error) throw new Error(error.message);
    await loadCloudData(user.id, user.email);
  };

  const rateOutfit = async (id: string, rating: number) => {
    const clamped = Math.max(1, Math.min(5, Math.round(rating)));
    if (!user) {
      setSavedOutfits((prev) => prev.map((o) => (o.id === id ? { ...o, rating: clamped } : o)));
      return;
    }
    const { error } = await supabase.from("saved_outfits").update({ rating: clamped }).eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    setSavedOutfits((prev) => prev.map((o) => (o.id === id ? { ...o, rating: clamped } : o)));
  };

  const deleteOutfit = async (id: string) => {
    if (!user) {
      setSavedOutfits((prev) => prev.filter((o) => o.id !== id));
      return;
    }
    const { error } = await supabase.from("saved_outfits").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw new Error(error.message);
    setSavedOutfits((prev) => prev.filter((o) => o.id !== id));
  };

  const updateDisplayName = async (name: string) => {
    if (!user) return;
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Укажите имя.");
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: trimmed, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (error) throw new Error(error.message);
    setUser((prev) => (prev ? { ...prev, name: trimmed } : prev));
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setUser(null);
    setItems(INITIAL_WARDROBE);
    setSavedOutfits(INITIAL_SAVED_OUTFITS);
  };

  return (
    <ReWearContext.Provider
      value={{
        items,
        savedOutfits,
        user,
        loading,
        addItem,
        updateItem,
        deleteItem,
        saveOutfit,
        rateOutfit,
        deleteOutfit,
        updateDisplayName,
        signOut,
      }}
    >
      {children}
    </ReWearContext.Provider>
  );
}

export function useReWear() {
  const ctx = useContext(ReWearContext);
  if (!ctx) throw new Error("useReWear must be used inside ReWearProvider");
  return ctx;
}