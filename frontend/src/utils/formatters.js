export const EVENT_CATEGORIES = [
  "Movies",
  "Concert",
  "Sports",
  "Conference",
  "Theatre",
  "Comedy",
];

export const CATEGORY_STYLES = {
  movies: "bg-indigo-50 text-indigo-900 border-indigo-200",
  concert: "bg-teal-50 text-teal-900 border-teal-200",
  sports: "bg-amber-50 text-amber-900 border-amber-200",
  conference: "bg-sky-50 text-sky-900 border-sky-200",
  theatre: "bg-rose-50 text-rose-900 border-rose-200",
  comedy: "bg-orange-50 text-orange-900 border-orange-200",
};

export function normalizeCategory(value, fallback = "Concert") {
  if (!value) {
    return fallback;
  }
  const normalized = value.trim().toLowerCase();
  const match = EVENT_CATEGORIES.find(
    (category) => category.toLowerCase() === normalized
  );
  return match || value.trim() || fallback;
}

export function formatPrice(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `$${num.toFixed(2)}` : "$0.00";
}

export function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isEventUpcoming(isoString) {
  const timestamp = new Date(isoString).getTime();
  return Number.isFinite(timestamp) && timestamp > Date.now();
}
