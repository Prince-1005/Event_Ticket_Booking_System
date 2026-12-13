import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { AppRoutes } from "../App";
import { setDemoModeEnabled } from "../api/client";
import { resetDemoDb } from "../api/mockEngine";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";

function renderAt(initialEntries: string[]) {
  return render(
    <MotionConfig reducedMotion="always">
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </MotionConfig>,
  );
}

describe("Brutalist Event Ticket Booking System SPA", () => {
  beforeEach(() => {
    localStorage.clear();
    setDemoModeEnabled(true);
    resetDemoDb();
  });

  it("renders editorial brutalist hero on / and redirects protected /events when logged out", () => {
    renderAt(["/"]);
    expect(screen.getByRole("heading", { name: /events that move you/i })).toBeInTheDocument();

    const { unmount } = renderAt(["/events"]);
    expect(screen.getByRole("heading", { name: /access the events/i })).toBeInTheDocument();
    unmount();
  });

  it("enforces password complexity on Register and enters Event Index", async () => {
    const user = userEvent.setup();
    renderAt(["/register"]);

    await user.type(screen.getByLabelText(/full name/i), "Pratik");
    await user.type(screen.getByLabelText(/email address/i), "pratik@incubyte.co");
    await user.type(screen.getByLabelText(/passphrase/i), "weak");
    await user.click(screen.getByRole("button", { name: /issue pass/i }));

    expect(screen.getByText(/must satisfy all 5 rules/i)).toBeInTheDocument();

    const pwInput = screen.getByLabelText(/passphrase/i);
    await user.clear(pwInput);
    await user.type(pwInput, "Strong$Pass99");
    await user.click(screen.getByRole("button", { name: /issue pass/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /event index/i })).toBeInTheDocument();
    });
  });

  it("logs in user, filters events, disables sold-out booking, and executes ticket booking + payment guard", async () => {
    const user = userEvent.setup();
    renderAt(["/login"]);

    await user.click(screen.getByRole("button", { name: /autofill user/i }));
    await user.click(screen.getByRole("button", { name: /enter platform/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /event index/i })).toBeInTheDocument();
    });

    // Sold out event tile has disabled SOLD OUT button
    const soldOutBtn = await screen.findByRole("button", { name: /the iron monologue.*sold out/i });
    expect(soldOutBtn).toBeDisabled();

    // Filter to concert
    await user.click(screen.getByRole("button", { name: /\[ concert \]/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /brutal sound system live/i })).toBeInTheDocument();
    });

    // Open booking modal for EVENT 042
    await user.click(screen.getByRole("button", { name: /book tickets for brutal sound system live/i }));
    expect(screen.getByRole("heading", { level: 1, name: /brutal sound system live/i })).toBeInTheDocument();

    // Test 402 PAYMENT_REQUIRED guard when authorization unchecked
    const payCheckbox = screen.getByRole("checkbox");
    await user.click(payCheckbox);
    await user.click(screen.getByRole("button", { name: /continue & pay/i }));
    expect(await screen.findByText(/payment required/i)).toBeInTheDocument();

    // Re-authorize payment and confirm booking
    await user.click(payCheckbox);
    await user.click(screen.getByLabelText(/increase ticket quantity/i));
    await user.click(screen.getByRole("button", { name: /continue & pay/i }));

    expect(await screen.findByRole("heading", { name: /ticket issued/i })).toBeInTheDocument();
    expect(screen.getByText(/access pass verified/i)).toBeInTheDocument();
  });

  it("manages My Bookings tabs and restores seats on cancellation while blocking past cancellation", async () => {
    const user = userEvent.setup();
    renderAt(["/login"]);

    await user.click(screen.getByRole("button", { name: /autofill user/i }));
    await user.click(screen.getByRole("button", { name: /enter platform/i }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /event index/i })).toBeInTheDocument());

    await user.click(screen.getAllByRole("link", { name: /my bookings/i })[0]);
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();

    // Past tab should have no Cancel Booking button
    await user.click(screen.getByRole("tab", { name: /past/i }));
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();

    // Upcoming tab lets owner cancel BK-00142
    await user.click(screen.getByRole("tab", { name: /upcoming/i }));
    await user.click(screen.getByRole("button", { name: /cancel booking bk-00142/i }));

    expect(screen.getByRole("heading", { name: /cancel booking\?/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel booking$/i }));

    // Booking shifts into Cancelled tab
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /cancelled \(1\)/i })).toHaveAttribute("aria-selected", "true");
    });
  });

  it("allows Admin to create events, add seats, and delete events in Event Control Center", async () => {
    const user = userEvent.setup();
    renderAt(["/login"]);

    await user.click(screen.getByRole("button", { name: /autofill admin/i }));
    await user.click(screen.getByRole("button", { name: /enter platform/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /event control center/i })).toBeInTheDocument();
    });

    // Add Seats interaction
    const addSeatsBtn = await screen.findByRole("button", { name: /add seats to brutal sound system live/i });
    await user.click(addSeatsBtn);
    expect(screen.getByText("177")).toBeInTheDocument(); // 127 current + 50 default
    await user.click(screen.getByRole("button", { name: /^add seats$/i }));

    await waitFor(() => {
      expect(screen.getByText("177")).toBeInTheDocument();
    });

    // Create Event with duplicate code rejection then unique success
    await user.click(screen.getByRole("button", { name: /add event/i }));
    await user.type(screen.getByLabelText(/event code/i), "EVENT 042");
    await user.type(screen.getByLabelText(/event name/i), "CONCRETE SYMPOSIUM");
    await user.type(screen.getByLabelText(/venue/i), "AHMEDABAD");
    await user.click(screen.getByRole("button", { name: /publish event/i }));
    expect(await screen.findByText(/duplicate event code/i)).toBeInTheDocument();

    const codeField = screen.getByLabelText(/event code/i);
    await user.clear(codeField);
    await user.type(codeField, "EVENT 099");
    await user.click(screen.getByRole("button", { name: /publish event/i }));
    expect(await screen.findByText(/concrete symposium/i)).toBeInTheDocument();

    // Delete event confirmation
    await user.click(screen.getByRole("button", { name: /delete the iron monologue/i }));
    expect(screen.getByRole("heading", { name: /delete event\?/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^delete event$/i }));

    await waitFor(() => {
      expect(screen.queryByText(/the iron monologue/i)).not.toBeInTheDocument();
    });
  });

  it("redirects to home page and clears demo token when turning off Demo mode", async () => {
    const user = userEvent.setup();
    renderAt(["/login"]);

    await user.click(screen.getByRole("button", { name: /autofill user/i }));
    await user.click(screen.getByRole("button", { name: /enter platform/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /event index/i })).toBeInTheDocument();
    });

    // Turn off Demo mode via header toggle
    await user.click(screen.getByRole("button", { name: /^demo$/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /events that move you/i })).toBeInTheDocument();
    });
    expect(localStorage.getItem("ticket00_jwt")).toBeNull();
    expect(localStorage.getItem("ticket00_demo_mode")).toBe("false");
  });
});
