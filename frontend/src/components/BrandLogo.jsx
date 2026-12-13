import { useId } from "react";

const SIZE_MAP = {
  sm: { box: "h-8 w-8", text: "text-base" },
  md: { box: "h-9 w-9", text: "text-lg" },
  lg: { box: "h-10 w-10", text: "text-xl" },
};

export function BrandLogo({ variant = "dark", size = "md", showTagline = false }) {
  const gradId = useId();
  const dimensions = SIZE_MAP[size] || SIZE_MAP.md;
  const wordmarkClass =
    variant === "light" ? "text-white" : "text-ink";
  const taglineClass =
    variant === "light" ? "text-emerald-300/80" : "text-slate-500";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        data-testid="brand-logo-mark"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`${dimensions.box} shrink-0 drop-shadow-sm`}
      >
        <defs>
          <linearGradient id={gradId} x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f766e" />
            <stop offset="55%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="9" fill={`url(#${gradId})`} />
        <rect
          x="2.75"
          y="2.75"
          width="30.5"
          height="30.5"
          rx="8.25"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        {/* Interlocking geometric ticket-stub outline */}
        <path
          d="M8.5 11.5C8.5 10.3954 9.39543 9.5 10.5 9.5H25.5C26.6046 9.5 27.5 10.3954 27.5 11.5V15.2C26.3954 15.2 25.5 16.0954 25.5 17.2V18.8C25.5 19.9046 26.3954 20.8 27.5 20.8V24.5C27.5 25.6046 26.6046 26.5 25.5 26.5H10.5C9.39543 26.5 8.5 25.6046 8.5 24.5V20.8C9.60457 20.8 10.5 19.9046 10.5 18.8V17.2C10.5 16.0954 9.60457 15.2 8.5 15.2V11.5Z"
          stroke="white"
          strokeOpacity="0.35"
          strokeWidth="1.35"
        />
        {/* Precision pulse-wave monogram */}
        <path
          d="M7 18.2H12.2L14.9 12.2L18.8 24.2L22.2 15.2L24.4 18.2H29"
          stroke="white"
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="29" cy="18.2" r="1.6" fill="#A7F3D0" />
      </svg>

      <span className="flex flex-col leading-none">
        <span className={`font-semibold tracking-tight ${dimensions.text} ${wordmarkClass}`}>
          EventPulse
        </span>
        {showTagline && (
          <span className={`mt-0.5 text-[10px] font-medium tracking-wide ${taglineClass}`}>
            LIVE TICKETING
          </span>
        )}
      </span>
    </span>
  );
}
