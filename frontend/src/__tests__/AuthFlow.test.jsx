import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { apiRequest, setUnauthorizedHandler } from "../api/client";
import { Navbar } from "../components/Navbar";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";

const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

function AuthProbe() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? "yes" : "no"}</span>
      <span data-testid="admin-status">{isAdmin ? "yes" : "no"}</span>
      <span data-testid="user-email">{user?.email ?? "none"}</span>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe("API Client", () => {
  it("attaches Bearer token from localStorage and invokes unauthorized handler on 401", async () => {
    localStorage.setItem("auth_token", "jwt-secret-token");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Token expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })
      );

    const data = await apiRequest("/api/events");
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/events",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-secret-token",
        }),
      })
    );

    await expect(apiRequest("/api/bookings/me")).rejects.toThrow("Token expired");
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe("AuthContext & Navbar RBAC", () => {
  it("hides Admin Panel for standard users and shows it for admins", () => {
    localStorage.setItem("auth_token", "user-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 2, name: "Demo User", email: "user@incubyte.co", role: "user" })
    );

    const { unmount } = render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <Navbar />
          <AuthProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("auth-status")).toHaveTextContent("yes");
    expect(screen.getByTestId("admin-status")).toHaveTextContent("no");
    expect(screen.getByRole("link", { name: /events/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /admin panel/i })).not.toBeInTheDocument();
    expect(screen.getByText("Demo User")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^logout$/i })).toBeInTheDocument();

    unmount();

    localStorage.setItem("auth_token", "admin-jwt");
    localStorage.setItem(
      "auth_user",
      JSON.stringify({ id: 1, name: "Demo Admin", email: "admin@incubyte.co", role: "admin" })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE}>
        <AuthProvider>
          <Navbar />
          <AuthProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("admin-status")).toHaveTextContent("yes");
    expect(screen.getByRole("link", { name: /admin panel/i })).toBeInTheDocument();
  });
});

describe("LoginPage", () => {
  it("supports Fill Demo User and Fill Demo Admin buttons and persists login", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "admin-token-123",
          token_type: "bearer",
          user: { id: 1, name: "Demo Admin", email: "admin@incubyte.co", role: "admin" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/events" element={<div>Events Page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByText(/curated live events, reserved in seconds\./i)
    ).toBeInTheDocument();
    expect(screen.getByText(/interactive cinema seat selection/i)).toBeInTheDocument();
    expect(screen.getAllByTestId("brand-logo-mark").length).toBeGreaterThanOrEqual(1);

    const passwordInput = screen.getByLabelText(/password/i);
    expect(passwordInput).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: /show entered characters/i }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: /fill demo user/i }));
    expect(screen.getByLabelText(/email/i)).toHaveValue("user@incubyte.co");
    expect(passwordInput).toHaveValue("User@123");

    await user.click(screen.getByRole("button", { name: /fill demo admin/i }));
    expect(screen.getByLabelText(/email/i)).toHaveValue("admin@incubyte.co");
    expect(screen.getByLabelText(/password/i)).toHaveValue("Admin@123");

    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Events Page")).toBeInTheDocument();
    });
    expect(localStorage.getItem("auth_token")).toBe("admin-token-123");
  });

  it("displays an error banner when login fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Invalid email or password." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), "wrong@example.com");
    await user.type(screen.getByLabelText(/password/i), "badpass");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  });
});

describe("RegisterPage", () => {
  it("submits registration and redirects to login on success", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ id: 5, name: "New User", email: "new@example.com", role: "user" }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={["/register"]}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<div>Login Destination</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "New User");
    await user.type(screen.getByLabelText(/email/i), "new@example.com");
    await user.type(screen.getByLabelText(/password/i), "Secret123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText("Login Destination")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/auth/register",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("shows API error feedback when registration fails", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Email is already registered." }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <MemoryRouter future={ROUTER_FUTURE} initialEntries={["/register"]}>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "Dup User");
    await user.type(screen.getByLabelText(/email/i), "dup@example.com");
    await user.type(screen.getByLabelText(/password/i), "Secret123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email is already registered.");
  });
});
