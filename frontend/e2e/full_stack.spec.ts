import { expect, test, type Page } from "@playwright/test";

const FUTURE_DATE_A = (() => {
  const d = new Date(Date.now() + 5 * 86_400_000);
  d.setHours(19, 30, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
})();

const FUTURE_DATE_B = (() => {
  const d = new Date(Date.now() + 6 * 86_400_000);
  d.setHours(20, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
})();

function attachErrorListeners(page: Page, errors: string[]) {
  page.on("pageerror", (err) => errors.push(`PAGEERROR: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      // Allow offline font DNS failure when running inside isolated offline test environments
      if (!txt.includes("ERR_NAME_NOT_RESOLVED")) {
        errors.push(`CONSOLE_ERROR: ${txt}`);
      }
    }
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  expect(overflow).toBe(false);
}

test.describe.serial("Full-Stack Event Ticket Booking System E2E (React SPA + FastAPI)", () => {
  test("1. Hero experience, theme switch, and protected route redirect", async ({ page }) => {
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /events that move you/i })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "paper");
    await assertNoHorizontalOverflow(page);
    if (process.env.E2E_SCREENSHOT_DIR) {
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOT_DIR}/01_hero_paper.png` });
    }

    // Toggle theme to Void dark mode and verify persistence
    await page.getByRole("button", { name: /switch theme to dark void/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "void");
    await page.getByRole("button", { name: /switch theme to light paper/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "paper");

    // Protected route redirects unauthenticated users to /login
    await page.goto("/events");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: /access the events/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("2. Public user registration validation, live login, and invalid credentials guard", async ({ page }) => {
    await page.goto("/register");

    // Weak password blocked client-side before API call
    await page.getByLabel(/full name/i).fill("New User");
    await page.getByLabel(/email address/i).fill("e2e.newuser@anthropic.com");
    await page.getByLabel(/passphrase/i).fill("weak");
    await page.getByRole("button", { name: /issue pass/i }).click();
    await expect(page.getByText(/must satisfy all 5 rules/i)).toBeVisible();

    // Valid strong passphrase registers via POST /api/auth/register and signs in
    await page.getByLabel(/passphrase/i).fill("Strong$Pass99");
    await page.getByRole("button", { name: /issue pass/i }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole("heading", { name: /event index/i })).toBeVisible();

    // Logout & verify wrong credentials error envelope maps cleanly
    await page.getByRole("button", { name: /logout/i }).click();
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("e2e.newuser@anthropic.com");
    await page.getByRole("textbox", { name: /password/i }).fill("WrongPass$99");
    await page.getByRole("button", { name: /enter platform/i }).click();
    await expect(page.getByRole("heading", { name: /access denied/i })).toBeVisible();
  });

  test("3. Admin creates single & multi-date events, handles duplicate code, adds seats, edits, and deletes", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("prakash.e2e@google.com");
    await page.getByRole("textbox", { name: /password/i }).fill("Admin$Pass123");
    await page.getByRole("button", { name: /enter platform/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: /event control center/i })).toBeVisible();

    // Create single event EVENT 042 with 10 seats
    await page.getByRole("button", { name: /add event/i }).click();
    await page.getByLabel(/event code/i).fill("EVENT 042");
    await page.getByLabel(/category/i).selectOption("concert");
    await page.getByLabel(/event name/i).fill("BRUTAL SOUND SYSTEM LIVE");
    await page.getByLabel(/venue/i).fill("AHMEDABAD");
    await page.getByLabel(/ticket price/i).fill("799");
    await page.getByLabel(/seats available/i).fill("10");
    await page.getByLabel("Schedule date 1").fill(FUTURE_DATE_A);
    await page.getByRole("button", { name: /publish event/i }).click();

    await expect(page.getByText("BRUTAL SOUND SYSTEM LIVE")).toBeVisible();

    // Reject duplicate eventCode (BR-1: 409 DUPLICATE_EVENT_CODE)
    await page.getByRole("button", { name: /add event/i }).click();
    await page.getByLabel(/event code/i).fill("EVENT 042");
    await page.getByLabel(/event name/i).fill("DUPLICATE TEST");
    await page.getByLabel(/venue/i).fill("DELHI");
    await page.getByLabel("Schedule date 1").fill(FUTURE_DATE_B);
    await page.getByRole("button", { name: /publish event/i }).click();
    await expect(page.getByRole("heading", { name: /duplicate event code/i })).toBeVisible();

    // Close dialog & create 2-day Multi-Date Event EVENT 500
    await page.getByRole("button", { name: /close dialog/i }).click();
    await page.getByRole("button", { name: /add event/i }).click();
    await page.getByLabel(/event code/i).fill("EVENT 500");
    await page.getByLabel(/category/i).selectOption("conference");
    await page.getByLabel(/event name/i).fill("SYNTHWAVE WEEKENDER");
    await page.getByLabel(/venue/i).fill("PUNE");
    await page.getByLabel(/ticket price/i).fill("1000");
    await page.getByLabel(/seats available/i).fill("30");
    await page.getByLabel("Schedule date 1").fill(FUTURE_DATE_A);
    await page.getByRole("button", { name: /\+ add date/i }).click();
    await page.getByLabel("Schedule date 2").fill(FUTURE_DATE_B);
    await page.getByRole("button", { name: /publish event/i }).click();

    await expect(page.getByText("EVENT 500-1")).toBeVisible();
    await expect(page.getByText("EVENT 500-2")).toBeVisible();

    // Add 5 seats to EVENT 042 (10 -> 15)
    await page.getByRole("button", { name: /add seats to brutal sound system live/i }).click();
    await page.getByLabel(/add seats \(>= 1\)/i).fill("5");
    await expect(page.getByText("15")).toBeVisible();
    await page.getByRole("button", { name: /^add seats$/i }).click();

    // Edit EVENT 500-2
    const secondMultiRow = page.locator("tr", { hasText: "EVENT 500-2" });
    await secondMultiRow.getByRole("button", { name: /edit/i }).click();
    await page.getByLabel(/event name/i).fill("SYNTHWAVE CLOSING NIGHT");
    await page.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText("SYNTHWAVE CLOSING NIGHT")).toBeVisible();
    if (process.env.E2E_SCREENSHOT_DIR) {
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOT_DIR}/02_admin_control_center.png` });
    }

    // Delete SYNTHWAVE CLOSING NIGHT
    await page.getByRole("button", { name: /delete synthwave closing night/i }).click();
    await expect(page.getByRole("heading", { name: /delete event\?/i })).toBeVisible();
    await page.getByRole("button", { name: /^delete event$/i }).click();
    await expect(page.locator("table").getByText("SYNTHWAVE CLOSING NIGHT")).not.toBeVisible();
  });

  test("4. User discovers events, previews Event Detail, books with 402 check, and cancels booking restoring seats", async ({
    page,
  }) => {
    // Log in as seeded user (who also has 1 past event booking for tab verification)
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("prashant.seed@anthropic.com");
    await page.getByRole("textbox", { name: /password/i }).fill("User$Pass123");
    await page.getByRole("button", { name: /enter platform/i }).click();

    await expect(page).toHaveURL(/\/events$/);

    // Sold out event tile must show disabled SOLD OUT button
    const soldOutBtn = page.getByRole("button", { name: /sold out arena finals.*sold out/i });
    await expect(soldOutBtn).toBeDisabled();

    // Category filter chip for CONCERT shows EVENT 042
    await page.getByRole("button", { name: /\[ concert \]/i }).click();
    const titleLink = page.getByRole("link", { name: "BRUTAL SOUND SYSTEM LIVE" }).first();
    await expect(titleLink).toBeVisible();
    await expect(page.getByText(/15 SEATS LEFT/i)).toBeVisible();

    // Navigate to Event Detail Page (/events/:id)
    await titleLink.click();
    await expect(page).toHaveURL(/\/events\/.+/);
    await expect(page.getByRole("heading", { level: 1, name: "BRUTAL SOUND SYSTEM LIVE" })).toBeVisible();

    // Verify 402 PAYMENT_REQUIRED rejection when payment checkbox is unchecked
    const paymentCheckbox = page.getByRole("checkbox");
    await paymentCheckbox.uncheck();
    await page.getByRole("button", { name: /book tickets/i }).first().click();
    await expect(page.getByRole("heading", { name: /payment required/i })).toBeVisible();

    // Re-check payment, select 2 tickets, and complete booking
    await paymentCheckbox.check();
    await page.getByRole("button", { name: /increase ticket quantity/i }).click();
    await page.getByRole("button", { name: /book tickets/i }).first().click();

    await expect(page.getByRole("heading", { name: /access pass confirmed/i })).toBeVisible();
    await expect(page.getByText("[ CONFIRMED ]")).toBeVisible();
    await expect(page.getByText(/access pass verified/i)).toBeVisible();
    await page.waitForTimeout(250);
    if (process.env.E2E_SCREENSHOT_DIR) {
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOT_DIR}/03_booking_ticket_confirmed.png` });
    }

    // Navigate to My Bookings
    await page.getByRole("link", { name: /open my bookings/i }).click();
    await expect(page).toHaveURL(/\/bookings$/);

    // Past tab must contain the seeded past booking WITHOUT any Cancel button
    await page.getByRole("tab", { name: /past \(1\)/i }).click();
    await expect(page.getByText("PAST ARCHIVE STAGE")).toBeVisible();
    await expect(page.getByRole("button", { name: /cancel booking/i })).toHaveCount(0);

    // Upcoming tab shows our newly booked EVENT 042 pass -> Cancel Booking restores seats
    await page.getByRole("tab", { name: /upcoming \(1\)/i }).click();
    await expect(page.getByText("BRUTAL SOUND SYSTEM LIVE")).toBeVisible();
    await page.getByRole("button", { name: /cancel booking .* for brutal sound system live/i }).click();
    await expect(page.getByRole("heading", { name: /cancel booking\?/i })).toBeVisible();
    await page.getByRole("button", { name: /^cancel booking$/i }).click();

    // Booking moves to Cancelled tab and Event Index shows seats restored to 15
    await expect(page.getByRole("tab", { name: /cancelled \(1\)/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("link", { name: /^events$/i }).first().click();
    await expect(page.getByText(/15 SEATS LEFT/i)).toBeVisible();
  });

  test("5. Mobile viewport (375x812) renders cleanly with zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await assertNoHorizontalOverflow(page);

    // Open mobile navigation drawer & navigate to Login
    await page.getByRole("button", { name: /open navigation menu/i }).click();
    await page.getByRole("link", { name: /^login$/i }).click();
    await expect(page).toHaveURL(/\/login$/);
    await assertNoHorizontalOverflow(page);

    await page.getByLabel(/email/i).fill("prashant.seed@anthropic.com");
    await page.getByRole("textbox", { name: /password/i }).fill("User$Pass123");
    await page.getByRole("button", { name: /enter platform/i }).click();

    await expect(page).toHaveURL(/\/events$/);
    await assertNoHorizontalOverflow(page);
    if (process.env.E2E_SCREENSHOT_DIR) {
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOT_DIR}/04_mobile_event_index.png` });
    }

    // Open Mobile BottomSheet Filters
    await page.getByRole("button", { name: /filters/i }).click();
    await expect(page.getByRole("heading", { name: /search & filters/i })).toBeVisible();
  });
});
