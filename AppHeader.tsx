import { Link } from "@tanstack/react-router";
import { BookmarkCheck, Shirt, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReWear } from "@/lib/rewear-context";

const NAV_ITEMS = [
  { to: "/" as const, label: "Подобрать образ", shortLabel: "Образ", icon: Sparkles },
  { to: "/wardrobe" as const, label: "Мой гардероб", shortLabel: "Гардероб", icon: Shirt },
  { to: "/history" as const, label: "Сохранённые образы", shortLabel: "История", icon: BookmarkCheck },
];

export function AppHeader() {
  const { user } = useReWear();

  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-foreground">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>ReWear AI</span>
        </Link>

        <nav aria-label="Основная навигация" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:bg-accent [&.active]:text-accent-foreground"
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>

        <Button asChild variant={user ? "secondary" : "outline"} size="sm" className="shrink-0">
          <Link to="/auth">
            <User className="mr-1.5 h-4 w-4" />
            {user ? user.name : "Войти"}
          </Link>
        </Button>
      </div>

      <nav aria-label="Мобильная навигация" className="grid grid-cols-3 border-t bg-card md:hidden">
        {NAV_ITEMS.map(({ to, shortLabel, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium text-muted-foreground transition-colors [&.active]:bg-accent/60 [&.active]:text-accent-foreground"
          >
            <Icon className="h-4 w-4" />
            {shortLabel}
          </Link>
        ))}
      </nav>
    </header>
  );
}