import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { BookingModal } from "../components/BookingModal";
import { AuthProvider } from "../context/AuthContext";
import { EventsDashboard } from "../pages/EventsDashboard";

const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvent = {
  id: 10,
  event_code: "CONC-2026-01",
  name: "Indie Synthwave Night",
  venue: "Skyline Amphitheatre",
  category: "concert",
  date_time: FUTURE_DATE,
  ticket_price: "49.99",
  seats_available: 4,
  total_seats: 10,
};

describe("BookingModal", () => {
  it("enforces min 1 and max seats_available, updates live total, and submits booking", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 99,
          user_id: 2,
          event_id: 10,
          tickets: 3,
          total_price: "149.97",
          booked_at: new Date().toISOString(),
          status: "confirmed",
          event: { ...sampleEvent, seats_available: 1 },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <BookingModal event={sampleEvent} onClose={onClose} onSuccess={onSuccess} />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(screen.getByText(/4 \/ 10 seats remaining/i)).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    expect(qtyInput).toHaveAttribute("min", "1");
    expect(qtyInput).toHaveAttribute("max", "4");
    expect(screen.getByTestId("booking-total")).toHaveTextContent("$49.99");

    await user.clear(qtyInput);
    await user.type(qtyInput, "5");
    expect(screen.getByRole("button", { name: /confirm booking/i })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/between 1 and 4/i);

    await user.clear(qtyInput);
    await user.type(qtyInput, "3");
    expect(screen.getByTestId("booking-total")).toHaveTextContent("$149.97");

    const confirmBtn = screen.getByRole("button", { name: /confirm booking/i });
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "http://localhost:8000/api/events/10/book",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ tickets: 3 }),
        })
      );
    });

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/#99/)).toBeInTheDocument();
    expect(screen.getByText(/\$149\.97/)).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("displays backend error message if booking request fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ detail: "Insufficient seats available. Only 0 seat(s) remaining." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <BookingModal event={sampleEvent} onClose={vi.fn()} onSuccess={vi.fn()} />
    );

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Insufficient seats available. Only 0 seat(s) remaining."
    );
  });
});

describe("EventsDashboard booking integration", () => {
  it("opens BookingModal on Book click and updates seats_available after booking", async () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );

    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([sampleEvent]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 51,
            user_id: 2,
            event_id: 10,
            tickets: 2,
            total_price: "99.98",
            booked_at: new Date().toISOString(),
            status: "confirmed",
            event: { ...sampleEvent, seats_available: 2 },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <EventsDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("4 / 10 seats remaining")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^book tickets$/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /done/i }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("2 / 10 seats remaining")).toBeInTheDocument();
  });
});

describe("BookingModal Movies interactive seat map", () => {
  it("loads seat map, disables booked seats, toggles selection, and submits seat_numbers", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    const movieEvent = {
      id: 42,
      event_code: "MOVI-2026-01",
      name: "Interstellar IMAX 70mm Special",
      venue: "IMAX Grand Cinema",
      category: "Movies",
      date_time: FUTURE_DATE,
      ticket_price: "18.50",
      seats_available: 10,
      total_seats: 12,
    };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            event_id: 42,
            category: "Movies",
            total_seats: 12,
            seats_available: 10,
            booked_seats: ["A1", "A2"],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 101,
            user_id: 2,
            event_id: 42,
            tickets: 2,
            total_price: "37.00",
            booked_at: new Date().toISOString(),
            status: "confirmed",
            booked_seats: ["A3", "A4"],
            event: { ...movieEvent, seats_available: 8 },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<BookingModal event={movieEvent} onClose={vi.fn()} onSuccess={onSuccess} />);

    expect(await screen.findByText("SCREEN")).toBeInTheDocument();
    expect(screen.getByText("10 / 12 seats remaining")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("Selected")).toBeInTheDocument();
    expect(screen.getByText("Booked")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:8000/api/events/42/seats",
      expect.any(Object)
    );

    // Booked seats are disabled
    expect(screen.getByRole("button", { name: /^seat a1\b/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^seat a2\b/i })).toBeDisabled();

    // Number input should not be shown for interactive cinema map
    expect(screen.queryByLabelText(/number of tickets/i)).not.toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", { name: /confirm booking/i });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /^seat a3\b/i }));
    await user.click(screen.getByRole("button", { name: /^seat a4\b/i }));

    expect(screen.getByText(/selected:\s*a3,\s*a4/i)).toBeInTheDocument();
    expect(screen.getByTestId("booking-total")).toHaveTextContent("$37.00");
    expect(confirmBtn).toBeEnabled();

    await user.click(confirmBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        "http://localhost:8000/api/events/42/book",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ tickets: 2, seat_numbers: ["A3", "A4"] }),
        })
      );
    });

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/A3, A4/)).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
