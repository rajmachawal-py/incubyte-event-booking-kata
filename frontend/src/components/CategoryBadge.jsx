import {
  Clapperboard,
  Laugh,
  Mic2,
  Music,
  Sparkles,
  Theater,
  Trophy,
} from "lucide-react";

import { CATEGORY_STYLES, normalizeCategory } from "../utils/formatters";

const CATEGORY_ICONS = {
  movies: Clapperboard,
  concert: Music,
  sports: Trophy,
  conference: Mic2,
  theatre: Theater,
  comedy: Laugh,
};

export function CategoryIcon({ category, className = "h-3.5 w-3.5" }) {
  const key = category?.trim().toLowerCase();
  const Icon = CATEGORY_ICONS[key] || Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}

export function CategoryBadge({ category }) {
  const label = normalizeCategory(category, "Event");
  const styleClass =
    CATEGORY_STYLES[label.toLowerCase()] ||
    "bg-gray-100 text-gray-800 border-gray-200";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styleClass}`}
    >
      <CategoryIcon category={label} className="h-3.5 w-3.5" />
      <span>{label}</span>
    </span>
  );
}
