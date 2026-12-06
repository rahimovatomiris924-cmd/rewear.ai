import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (rating: number) => void;
  size?: "sm" | "md";
  label?: string;
}

export function StarRating({ value, onChange, size = "md", label = "Оценка образа" }: StarRatingProps) {
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <div className="inline-flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`Оценка ${star} из 5`}
            disabled={!onChange}
            onClick={() => onChange?.(star)}
            className={cn(
              "rounded-sm p-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              onChange ? "cursor-pointer hover:scale-110" : "cursor-default",
            )}
          >
            <Star
              className={cn(
                iconSize,
                active ? "fill-warm-foreground text-warm-foreground" : "text-border",
              )}
            />
          </button>
        );
      })}
      <span className="ml-1.5 text-sm font-medium text-muted-foreground">{value}/5</span>
    </div>
  );
}