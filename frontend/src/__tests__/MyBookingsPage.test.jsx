import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../context/AuthContext";
import { MyBookingsPage } from "../pages/MyBookingsPage";

const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const PAST_DATE = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const mockBookings = [
  {
    id: 101,
    user_id: 2,
    event_id: 1,
    tickets: 2,
    total_price: "99.98",
    booked_at: new Date().toISOString(),
    status: "confirmed",
    booked_seats: ["A3", "A4"],
    event: {
      id: 1,
      event_code: "MOVI-2026-01",
      name: "Upcoming Rock Show",
      venue: "Skyline Amphitheatre",
      category: "Movies",
      date_time: FUTURE_DATE,
      ticket_price: "49.99",
      seats_available: 118,
      total_seats: 120,
    },
  },
  {
    id: 102,
    user_id: 2,
    event_id: 2,
    tickets: 1,
    total_price: "65.00",
    booked_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    status: "cancelled",
    event: {
      id: 2,
      event_code: "THTR-2026-04",
      name: "Already Cancelled Play",
      venue: "Royal Theatre",
      category: "theatre",
      date_time: FUTURE_DATE,
      ticket_price: "65.00",
      seats_available: 10,
    },
  },
  {
    id: 103,
    user_id: 2,
    event_id: 3,
    tickets: 3,
    total_price: "165.00",
    booked_at: new Date(Date.now() - 7200 * 1000).toISOString(),
    status: "confirmed",
    event: {
      id: 3,
      event_code: "THTR-2026-00",
      name: "Past Classical Gala",
      venue: "Opera House",
      category: "theatre",
      date_time: PAST_DATE,
      ticket_price: "55.00",
      seats_available: 40,
    },
  },
];

describe("MyBookingsPage", () => {
  it("shows Cancel Booking only for confirmed future bookings and updates status on cancel", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );

    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(mockBookings), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ...mockBookings[0],
            status: "cancelled",
            event: { ...mockBookings[0].event, seats_available: 120 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Upcoming Rock Show")).toBeInTheDocument();
    expect(screen.getByText("MOVI-2026-01")).toBeInTheDocument();
    expect(screen.getByText(/seats:\s*a3,\s*a4/i)).toBeInTheDocument();
    expect(screen.getByText("$99.98")).toBeInTheDocument();
    expect(screen.getByText("Already Cancelled Play")).toBeInTheDocument();
    expect(screen.getByText("Past Classical Gala")).toBeInTheDocument();

    // Only the single confirmed future booking has a Cancel Booking button
    const cancelButtons = screen.getAllByRole("button", { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    const confirmBtn = await screen.findByRole("button", { name: /confirm cancellation/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        "http://localhost:8000/api/bookings/101/cancel",
        expect.objectContaining({ method: "POST" })
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
    });
  });

  it("shows an empty state when user has no bookings", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});
