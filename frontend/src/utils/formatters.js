export const CATEGORY_STYLES = {
  concert: "bg-teal-50 text-teal-900 border-teal-200",
  conference: "bg-sky-50 text-sky-900 border-sky-200",
  sports: "bg-amber-50 text-amber-900 border-amber-200",
  theatre: "bg-rose-50 text-rose-900 border-rose-200",
};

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
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function isEventUpcoming(isoString) {
  const timestamp = new Date(isoString).getTime();
  return Number.isFinite(timestamp) && timestamp > Date.now();
}
