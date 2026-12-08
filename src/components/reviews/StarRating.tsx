"use client";

import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  size?: "sm" | "md" | "lg";
  /** When true, stars are buttons the user can click. */
  interactive?: boolean;
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

function StarIcon({
  filled,
  className,
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={cn(className, filled ? "text-gold-500" : "text-navy-200")}
      fill="currentColor"
      aria-hidden
    >
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  );
}

export function StarRating({
  value,
  onChange,
  size = "md",
  interactive = false,
  className,
  label,
}: StarRatingProps) {
  const rounded = Math.round(value * 2) / 2;

  return (
    <div
      className={cn("inline-flex items-center gap-0.5", className)}
      role={interactive ? "radiogroup" : "img"}
      aria-label={label ?? `${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = rounded >= star;
        if (interactive && onChange) {
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} star${star === 1 ? "" : "s"}`}
              onClick={() => onChange(star)}
              className="rounded p-0.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-400"
            >
              <StarIcon filled={filled} className={sizeClasses[size]} />
            </button>
          );
        }
        return <StarIcon key={star} filled={filled} className={sizeClasses[size]} />;
      })}
    </div>
  );
}

export function RatingSummary({
  rating,
  ratingCount,
  size = "sm",
  className,
}: {
  rating: number;
  ratingCount: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  if (ratingCount === 0) {
    return (
      <p className={cn("text-sm text-navy-500", className)}>No ratings yet</p>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <StarRating value={rating} size={size} label={`${rating.toFixed(1)} average`} />
      <span className="text-sm text-navy-700">
        <span className="font-semibold text-navy-900">{rating.toFixed(1)}</span>
        {" "}
        ({ratingCount} review{ratingCount === 1 ? "" : "s"})
      </span>
    </div>
  );
}
