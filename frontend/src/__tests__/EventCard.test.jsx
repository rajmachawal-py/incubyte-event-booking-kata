import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { EventCard } from "../components/EventCard";
import { EventFilters } from "../components/EventFilters";
import { AuthProvider } from "../context/AuthContext";
import { EventsDashboard } from "../pages/EventsDashboard";

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };
const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const PAST_DATE = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const baseEvent = {
  id: 1,
  event_code: "CONC-2026-02",
  name: "Indie Synthwave Night",
  venue: "Skyline Amphitheatre",
  category: "Concert",
  date_time: FUTURE_DATE,
  ticket_price: "49.99",
  seats_available: 120,
  total_seats: 150,
};

describe("EventCard", () => {
  it("renders event details, remaining/total capacity, urgency badge, and distinguishes card inspect vs Book Tickets", async () => {
    const user = userEvent.setup();
    const onBook = vi.fn();
    const onInspect = vi.fn();
    const lowSeatEvent = { ...baseEvent, seats_available: 2, total_seats: 120 };

    render(<EventCard event={lowSeatEvent} onBook={onBook} onInspect={onInspect} />);

    expect(screen.getByText("CONC-2026-02")).toBeInTheDocument();
    expect(screen.getByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(screen.getByText("Skyline Amphitheatre")).toBeInTheDocument();
    expect(screen.getByText("Concert")).toBeInTheDocument();
    expect(screen.getByText(/49\.99/)).toBeInTheDocument();
    expect(screen.getByText("2 / 120 seats remaining")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "120");
    expect(screen.getByText(/only 2 left/i)).toBeInTheDocument();
    expect(screen.getByText(/click card for full details/i)).toBeInTheDocument();

    // Clicking the card title/body opens inspection without triggering direct booking
    await user.click(screen.getByText("Indie Synthwave Night"));
    expect(onInspect).toHaveBeenCalledWith(lowSeatEvent);
    expect(onBook).not.toHaveBeenCalled();

    const bookButton = screen.getByRole("button", { name: /^book tickets$/i });
    expect(bookButton).toBeEnabled();

    await user.click(bookButton);
    expect(onBook).toHaveBeenCalledWith(lowSeatEvent);
    expect(onInspect).toHaveBeenCalledTimes(1);
  });

  it("disables Book button and shows 0 / total seats remaining when sold out", () => {
    render(
      <EventCard
        event={{ ...baseEvent, category: "Theatre", seats_available: 0, total_seats: 80 }}
        onBook={vi.fn()}
      />
    );

    expect(screen.getByText("0 / 80 seats remaining")).toBeInTheDocument();
    const soldOutButton = screen.getByRole("button", { name: /sold out/i });
    expect(soldOutButton).toBeDisabled();
  });

  it("disables Book button and labels it Event Started when date_time is in the past", () => {
    render(
      <EventCard
        event={{ ...baseEvent, date_time: PAST_DATE, seats_available: 40 }}
        onBook={vi.fn()}
      />
    );

    const startedButton = screen.getByRole("button", { name: /event started/i });
    expect(startedButton).toBeDisabled();
  });
});

describe("EventFilters", () => {
  it("submits expected query parameters for standardized categories and resets filters cleanly", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onReset = vi.fn();

    render(<EventFilters onSearch={onSearch} onReset={onReset} />);

    const categorySelect = screen.getByLabelText(/category/i);
    expect(
      Array.from(categorySelect.options).map((opt) => opt.text)
    ).toEqual([
      "All Categories",
      "Movies",
      "Concert",
      "Sports",
      "Conference",
      "Theatre",
      "Comedy",
    ]);

    await user.type(screen.getByLabelText(/event name/i), "Synthwave");
    await user.type(screen.getByLabelText(/venue/i), "Skyline");
    await user.selectOptions(categorySelect, "Concert");
    await user.type(screen.getByLabelText(/min price/i), "20");
    await user.type(screen.getByLabelText(/max price/i), "100");
    await user.type(screen.getByLabelText(/start date/i), "2026-12-01");
    await user.type(screen.getByLabelText(/end date/i), "2026-12-31");

    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    expect(onSearch).toHaveBeenCalledWith({
      name: "Synthwave",
      venue: "Skyline",
      category: "Concert",
      min_price: "20",
      max_price: "100",
      start_date: "2026-12-01",
      end_date: "2026-12-31",
    });

    await user.click(screen.getByRole("button", { name: /reset filters/i }));
    expect(screen.getByLabelText(/event name/i)).toHaveValue("");
    expect(categorySelect).toHaveValue("");
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe("EventsDashboard", () => {
  it("loads upcoming events, supports quick category pills, and queries /api/events/search", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );
    const user = userEvent.setup();

    const movieEvent = {
      ...baseEvent,
      id: 2,
      event_code: "MOVI-2026-01",
      name: "Interstellar IMAX 70mm Special",
      category: "Movies",
    };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([baseEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([movieEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([baseEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <EventsDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:8000/api/events",
      expect.any(Object)
    );

    const allPill = screen.getByRole("button", { name: /^all$/i });
    const moviesPill = screen.getByRole("button", { name: /^movies$/i });
    expect(allPill).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^comedy$/i })).toBeInTheDocument();

    await user.click(moviesPill);
    expect(await screen.findByText("Interstellar IMAX 70mm Special")).toBeInTheDocument();
    expect(moviesPill).toHaveAttribute("aria-pressed", "true");

    await waitFor(() => {
      const searchUrl = fetchMock.mock.calls[1][0];
      expect(searchUrl).toBe("http://localhost:8000/api/events/search?category=Movies");
    });

    await user.click(allPill);
    expect(await screen.findByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "http://localhost:8000/api/events",
      expect.any(Object)
    );
  });

  it("keeps detailed filters collapsed by default, shows active count badge, and resets cleanly", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );
    const user = userEvent.setup();

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([baseEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([baseEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([baseEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <EventsDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Synthwave Night")).toBeInTheDocument();

    // Detailed filter inputs are collapsed by default
    const filtersToggle = screen.getByRole("button", { name: /^filters$/i });
    expect(filtersToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText(/event name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();

    // Expand filter panel
    await user.click(filtersToggle);
    expect(filtersToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText(/event name/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), "Synthwave");
    await user.type(screen.getByLabelText(/min price/i), "20");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => {
      const searchUrl = fetchMock.mock.calls[1][0];
      expect(searchUrl).toContain("http://localhost:8000/api/events/search?");
      expect(searchUrl).toContain("name=Synthwave");
      expect(searchUrl).toContain("min_price=20");
    });

    // Panel collapses after applying and toggle displays active count badge
    expect(screen.queryByLabelText(/event name/i)).not.toBeInTheDocument();
    const activeToggle = screen.getByRole("button", { name: /filters \(2\)/i });
    expect(activeToggle).toHaveAttribute("aria-expanded", "false");

    // Reopen and reset filters
    await user.click(activeToggle);
    expect(screen.getByLabelText(/event name/i)).toHaveValue("Synthwave");
    expect(screen.getByLabelText(/min price/i)).toHaveValue(20);

    await user.click(screen.getByRole("button", { name: /reset filters/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        3,
        "http://localhost:8000/api/events",
        expect.any(Object)
      );
    });
    expect(screen.queryByLabelText(/event name/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^filters$/i })).toBeInTheDocument();
  });

  it("shows empty and error states gracefully", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Failed to load events" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <EventsDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load events");
  });

  it("opens EventDetailsModal when clicking an event card and transitions to BookingModal", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );
    const user = userEvent.setup();

    const movieEvent = {
      id: 7,
      event_code: "MOVI-2026-01",
      name: "Interstellar IMAX 70mm Special",
      venue: "IMAX Grand Cinema",
      category: "Movies",
      date_time: FUTURE_DATE,
      ticket_price: "18.50",
      seats_available: 10,
      total_seats: 12,
    };

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([movieEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            event_id: 7,
            category: "Movies",
            total_seats: 12,
            seats_available: 10,
            booked_seats: ["A1"],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <EventsDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Interstellar IMAX 70mm Special")).toBeInTheDocument();

    // Click card venue to open EventDetailsModal
    await user.click(screen.getByText("IMAX Grand Cinema"));

    const detailsDialog = await screen.findByRole("dialog");
    expect(detailsDialog).toHaveTextContent("MOVI-2026-01");
    expect(detailsDialog).toHaveTextContent("10 / 12 seats remaining");
    expect(detailsDialog).toHaveTextContent(/imax/i);

    const selectSeatsCta = screen.getByRole("button", { name: /select seats & book/i });
    await user.click(selectSeatsCta);

    // Seamless transition to BookingModal cinema seat map
    expect(await screen.findByText("SCREEN")).toBeInTheDocument();
  });
});
