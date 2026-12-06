import { createFileRoute, Link } from "@tanstack/react-router";
import { Calendar, Cloud, CloudSun, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StarRating } from "@/components/StarRating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useReWear } from "@/lib/rewear-context";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Сохранённые образы — ReWear AI" },
      { name: "description", content: "История подобранных образов с погодой в Алматы, событием и вашей оценкой." },
      { property: "og:title", content: "Сохранённые образы — ReWear AI" },
      { property: "og:description", content: "История подобранных образов с погодой в Алматы, событием и вашей оценкой." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function formatRuDate(iso: string) {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function HistoryPage() {
  const { savedOutfits, user, rateOutfit, deleteOutfit } = useReWear();

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Сохранённые образы</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            История ваших образов с датой, событием, погодой в Алматы и оценкой.
          </p>
        </div>
        <span className="text-sm font-medium text-muted-foreground">Всего: {savedOutfits.length}</span>
      </div>

      {!user && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-accent/50 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-accent-foreground">
            <Cloud className="h-4 w-4 shrink-0" />
            Войдите, чтобы сохранять историю образов и оценки между устройствами.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/auth">Войти</Link>
          </Button>
        </div>
      )}

      {savedOutfits.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed bg-card p-10 text-center">
          <p className="text-base font-medium text-foreground">Пока нет сохранённых образов</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Подберите образ на главной странице и сохраните его с оценкой.
          </p>
          <Button asChild className="mt-5">
            <Link to="/">Подобрать образ</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {savedOutfits.map((outfit) => (
            <Card key={outfit.id} className="overflow-hidden border bg-card">
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge variant="default">{outfit.event}</Badge>
                    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      {formatRuDate(outfit.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-fresh px-2.5 py-0.5 text-xs font-medium text-fresh-foreground">
                      <CloudSun className="h-3.5 w-3.5" />
                      Алматы · {outfit.tempC > 0 ? `+${outfit.tempC}` : outfit.tempC}°C · {outfit.precipitation}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StarRating
                      value={outfit.rating}
                      size="sm"
                      onChange={async (r) => {
                        try {
                          await rateOutfit(outfit.id, r);
                          toast.success(`Оценка обновлена: ${r} из 5`);
                        } catch {
                          toast.error("Не удалось обновить оценку");
                        }
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Удалить образ"
                      onClick={async () => {
                        try {
                          await deleteOutfit(outfit.id);
                          toast.success("Образ удалён из истории");
                        } catch {
                          toast.error("Не удалось удалить образ");
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {outfit.itemsSnapshot.map((item) => (
                    <div key={item.id} className="overflow-hidden rounded-xl border bg-surface-subtle">
                      <div className="aspect-[4/5] w-full overflow-hidden">
                        <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="bg-card px-2.5 py-2">
                        <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground">{item.type}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{outfit.explanation}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}