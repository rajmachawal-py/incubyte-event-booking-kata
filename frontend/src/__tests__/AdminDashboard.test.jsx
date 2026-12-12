import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../context/AuthContext";
import { AdminDashboard } from "../pages/AdminDashboard";

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };
const FUTURE_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const PAST_DATE = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const adminEvents = [
  {
    id: 1,
    event_code: "CONC-2026-01",
    name: "Indie Synthwave Night",
    venue: "Skyline Amphitheatre",
    category: "concert",
    date_time: FUTURE_DATE,
    ticket_price: "49.99",
    seats_available: 100,
    total_seats: 150,
  },
  {
    id: 2,
    event_code: "THTR-2026-04",
    name: "The Midnight Playwright",
    venue: "Royal Grand Theatre",
    category: "Theatre",
    date_time: FUTURE_DATE,
    ticket_price: "65.00",
    seats_available: 0,
    total_seats: 80,
  },
  {
    id: 3,
    event_code: "COMD-2026-00",
    name: "Winter Comedy Gala",
    venue: "Heritage Opera House",
    category: "Comedy",
    date_time: PAST_DATE,
    ticket_price: "55.00",
    seats_available: 25,
    total_seats: 100,
  },
];

function setupAdminSession() {
  localStorage.setItem("auth_token", "admin-jwt");
  localStorage.setItem(
    "auth_user",
    JSON.stringify({ id: 1, name: "Demo Admin", email: "admin@incubyte.co", role: "admin" })
  );
}

describe("AdminDashboard", () => {
  it("renders KPI cards and supports creating, editing, adding seats, and deleting events", async () => {
    setupAdminSession();
    const user = userEvent.setup();

    const createdEvent = {
      id: 4,
      event_code: "CONF-2026-09",
      name: "Cloud Native Day",
      venue: "Tech Center",
      category: "conference",
      date_time: FUTURE_DATE,
      ticket_price: "120.00",
      seats_available: 80,
      total_seats: 80,
    };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      // 1. Initial GET /api/events/search
      .mockResolvedValueOnce(
        new Response(JSON.stringify(adminEvents), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      // 2. Create POST /api/events
      .mockResolvedValueOnce(
        new Response(JSON.stringify(createdEvent), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        })
      )
      // 3. Edit PUT /api/events/4
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...createdEvent, name: "Cloud Native Summit" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 4. Add Seats POST /api/events/2/add-seats
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ...adminEvents[1], seats_available: 30, total_seats: 110 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 5. Delete DELETE /api/events/3
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(screen.getByText("100 / 150")).toBeInTheDocument();
    expect(screen.getByText("Sold Out (0 / 80)")).toBeInTheDocument();

    // Verify 4 KPI cards
    expect(within(screen.getByTestId("kpi-total-events")).getByText("3")).toBeInTheDocument();
    expect(within(screen.getByTestId("kpi-upcoming-events")).getByText("2")).toBeInTheDocument();
    expect(within(screen.getByTestId("kpi-total-seats")).getByText("125")).toBeInTheDocument();
    expect(within(screen.getByTestId("kpi-sold-out")).getByText("1")).toBeInTheDocument();

    // Create new event
    await user.click(screen.getByRole("button", { name: /\+ add event/i }));
    const dialog = screen.getByRole("dialog");
    const categorySelect = within(dialog).getByLabelText(/category/i);
    expect(
      Array.from(categorySelect.options).map((opt) => opt.text)
    ).toEqual(["Movies", "Concert", "Sports", "Conference", "Theatre", "Comedy"]);

    await user.type(within(dialog).getByLabelText(/event code/i), "CONF-2026-09");
    await user.type(within(dialog).getByLabelText(/event name/i), "Cloud Native Day");
    await user.type(within(dialog).getByLabelText(/venue/i), "Tech Center");
    await user.selectOptions(categorySelect, "Conference");
    await user.type(within(dialog).getByLabelText(/date & time/i), "2027-01-15T18:00");
    await user.type(within(dialog).getByLabelText(/ticket price/i), "120");
    await user.type(within(dialog).getByLabelText(/seats available/i), "80");
    await user.click(within(dialog).getByRole("button", { name: /create event/i }));

    expect(await screen.findByText("Cloud Native Day")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:8000/api/events",
      expect.objectContaining({ method: "POST" })
    );

    // Edit the newly created event
    const createdRow = screen.getByText("Cloud Native Day").closest("tr");
    await user.click(within(createdRow).getByRole("button", { name: /edit/i }));
    const editDialog = screen.getByRole("dialog");
    const nameInput = within(editDialog).getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Cloud Native Summit");
    await user.click(within(editDialog).getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("Cloud Native Summit")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "http://localhost:8000/api/events/4",
      expect.objectContaining({ method: "PUT" })
    );

    // Add seats to sold-out event
    const soldOutRow = screen.getByText("The Midnight Playwright").closest("tr");
    await user.click(within(soldOutRow).getByRole("button", { name: /add seats/i }));
    const seatsDialog = screen.getByRole("dialog");
    const seatsInput = within(seatsDialog).getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, "30");
    await user.click(within(seatsDialog).getByRole("button", { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        4,
        "http://localhost:8000/api/events/2/add-seats",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ seats: 30 }),
        })
      );
    });
    expect(within(screen.getByTestId("kpi-sold-out")).getByText("0")).toBeInTheDocument();

    // Delete past event
    const pastRow = screen.getByText("Winter Comedy Gala").closest("tr");
    await user.click(within(pastRow).getByRole("button", { name: /delete/i }));
    const confirmDeleteBtn = await screen.findByRole("button", { name: /confirm delete/i });
    await user.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        5,
        "http://localhost:8000/api/events/3",
        expect.objectContaining({ method: "DELETE" })
      );
    });
    expect(screen.queryByText("Winter Comedy Gala")).not.toBeInTheDocument();
  });

  it("normalizes legacy lowercase category when editing and displays 409 conflict error", async () => {
    setupAdminSession();
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(adminEvents), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ detail: "Event with code 'CONC-2026-01' already exists." }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <AdminDashboard />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Indie Synthwave Night")).toBeInTheDocument();
    expect(screen.getByText("100 / 150")).toBeInTheDocument();
    expect(screen.getByText("Sold Out (0 / 80)")).toBeInTheDocument();

    // Edit legacy lowercase "concert" event -> must pre-select "Concert"
    const legacyRow = screen.getByText("Indie Synthwave Night").closest("tr");
    await user.click(within(legacyRow).getByRole("button", { name: /edit/i }));
    const editDialog = screen.getByRole("dialog");
    expect(within(editDialog).getByLabelText(/category/i)).toHaveValue("Concert");
    await user.click(within(editDialog).getByRole("button", { name: /cancel/i }));

    await user.click(screen.getByRole("button", { name: /\+ add event/i }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/event code/i), "CONC-2026-01");
    await user.type(within(dialog).getByLabelText(/event name/i), "Duplicate Show");
    await user.type(within(dialog).getByLabelText(/venue/i), "Arena");
    await user.selectOptions(within(dialog).getByLabelText(/category/i), "Concert");
    await user.type(within(dialog).getByLabelText(/date & time/i), "2027-02-01T19:00");
    await user.type(within(dialog).getByLabelText(/ticket price/i), "40");
    await user.type(within(dialog).getByLabelText(/seats available/i), "50");
    await user.click(within(dialog).getByRole("button", { name: /create event/i }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Event with code 'CONC-2026-01' already exists."
    );
  });
});
