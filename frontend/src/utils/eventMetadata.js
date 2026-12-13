const CATEGORY_DETAILS = {
  movies: {
    topBarClass: "from-indigo-500 via-indigo-400 to-violet-500",
    hoverGlowClass: "hover:border-indigo-300/90 hover:shadow-indigo-950/10",
    doorsOpen: "Doors open 20m prior",
    duration: "~2h 45m screening",
    description:
      "Auditorium screening with interactive row-and-seat selection. Reserve your preferred seats directly from the live cinema map.",
    highlights: [
      "Interactive Cinema Seat Map (exact row & seat assignment)",
      "Crystal-clear digital projection & calibrated surround sound",
      "Instant QR e-ticket & free cancellation before showtime",
    ],
  },
  concert: {
    topBarClass: "from-emerald-500 via-teal-500 to-emerald-400",
    hoverGlowClass: "hover:border-emerald-300/90 hover:shadow-emerald-950/10",
    doorsOpen: "Gates open 60m prior",
    duration: "~3h live set",
    description:
      "Live concert experience featuring full-stage audio engineering, curated support sets, and seamless venue entry.",
    highlights: [
      "Main stage general admission & arena concourse access",
      "Doors open 60 minutes prior with priority e-ticket scanning",
      "Locked ticket pricing & free cancellation before event start",
    ],
  },
  sports: {
    topBarClass: "from-amber-500 via-orange-400 to-amber-400",
    hoverGlowClass: "hover:border-amber-300/90 hover:shadow-amber-950/10",
    doorsOpen: "Gates open 90m prior",
    duration: "~2h 30m matchday",
    description:
      "High-stakes live sporting action with full stadium atmosphere, pre-match warmups, and digital gate entry.",
    highlights: [
      "Stadium entry open 90 minutes before kickoff",
      "Official mobile pass with locked-in matchday price",
      "Real-time seat inventory & instant cancellation refund",
    ],
  },
  conference: {
    topBarClass: "from-sky-500 via-cyan-500 to-sky-400",
    hoverGlowClass: "hover:border-sky-300/90 hover:shadow-sky-950/10",
    doorsOpen: "Check-in 45m prior",
    duration: "Full-day summit",
    description:
      "Curated technical keynotes, live engineering deep dives, and practitioner networking sessions.",
    highlights: [
      "Full access to keynotes, breakout tracks & Q&A halls",
      "Digital conference badge issued immediately upon booking",
      "Flexible pre-event cancellation if your schedule changes",
    ],
  },
  theatre: {
    topBarClass: "from-rose-500 via-pink-500 to-rose-400",
    hoverGlowClass: "hover:border-rose-300/90 hover:shadow-rose-950/10",
    doorsOpen: "Lobby opens 45m prior",
    duration: "~2h 15m (1 intermission)",
    description:
      "An intimate evening stage production with acoustic hall seating, live theatrical lighting, and intermission lounge access.",
    highlights: [
      "Reserved auditorium admittance with 45m lobby lounge access",
      "Guaranteed price snapshot protected against tier changes",
      "Hassle-free cancellation prior to curtain time",
    ],
  },
  comedy: {
    topBarClass: "from-violet-500 via-purple-500 to-fuchsia-400",
    hoverGlowClass: "hover:border-violet-300/90 hover:shadow-violet-950/10",
    doorsOpen: "Doors open 45m prior",
    duration: "~1h 45m showcase",
    description:
      "Stand-up headliners and surprise guest sets in an intimate comedy club setting with table-side lounge service.",
    highlights: [
      "Intimate club sightlines & pre-show lounge seating",
      "Fast mobile e-ticket check-in with zero hidden fees",
      "Free cancellation anytime before the show begins",
    ],
  },
};

const DEFAULT_DETAILS = {
  topBarClass: "from-teal-600 via-emerald-500 to-teal-400",
  hoverGlowClass: "hover:border-teal-300/90 hover:shadow-teal-950/10",
  doorsOpen: "Doors open 30m prior",
  duration: "~2h live session",
  description:
    "Live scheduled event backed by instant e-ticket confirmation, locked ticket pricing, and atomic seat availability.",
  highlights: [
    "Instant digital ticket confirmation upon checkout",
    "Transparent pricing locked at reservation time",
    "Free cancellation available before event start time",
  ],
};

export function getCategoryEventMetadata(category) {
  const key = String(category || "").trim().toLowerCase();
  return CATEGORY_DETAILS[key] || DEFAULT_DETAILS;
}
