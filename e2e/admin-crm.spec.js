import { expect, test } from "@playwright/test";
import { statusPresets } from "../src/model.js";

function workspace(role = "admin") {
  const session = {
    role,
    userId: "u",
    name: "Test user",
    email: "test@example.org",
  };
  return {
    session,
    admin: session,
    leads: [],
    staff: [],
    campaigns: [],
    events: [],
    imports: [],
    settings: {
      companyName: "Test workspace",
      statuses: statusPresets.filter((x) => x.system),
      leadSources: [],
    },
  };
}

test("requires credentials, then shows an empty workspace with no demo controls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let signedIn = false;
  const data = workspace();
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === "/api/auth/login") {
      expect(req.postDataJSON()).toEqual({
        role: "admin",
        identifier: "test@example.org",
        password: "test-password",
      });
      signedIn = true;
      return route.fulfill({ json: { session: data.session } });
    }
    if (path === "/api/workspace")
      return route.fulfill(
        signedIn
          ? { json: data }
          : { status: 401, json: { error: { message: "Unauthorized" } } },
      );
    if (path === "/api/settings" && req.method() === "PATCH") {
      Object.assign(data.settings, req.postDataJSON());
      return route.fulfill({ json: data.settings });
    }
    return route.abort();
  });
  await page.goto("/");
  const email = page.getByLabel("Email or Employee ID");
  await expect(email).toHaveValue("");
  await expect(page.locator("input[type=password]")).toHaveValue("");
  await email.fill("test@example.org");
  await page.locator("input[type=password]").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("No telecallers yet.")).toBeVisible();
  await expect(page.getByText("No imports yet.")).toBeVisible();
  for (const section of [
    "leads",
    "assignment",
    "import",
    "team",
    "follow-ups",
    "reports",
    "activity",
    "settings",
  ]) {
    await page.goto("/#/" + section);
    await expect(page.locator(".sidebarNav a.active")).toHaveAttribute(
      "href",
      "#/" + section,
    );
    await expect(page.locator("main")).not.toContainText(/demo|simulat/i);
  }
  await expect(page.getByText("Export JSON snapshot")).toBeVisible();
  await page
    .getByLabel("Company / CRM workspace name")
    .fill("Updated workspace");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Workspace settings saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Company / CRM workspace name")).toHaveValue(
    "Updated workspace",
  );
  expect(errors).toEqual([]);
});

test("a restored telecaller session cannot use admin routes", async ({
  page,
}) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ json: workspace("telecaller") }),
  );
  await page.goto("/#/overview");
  await expect(page.getByText("Access Restricted (403)")).toBeVisible();
  await expect(page.getByText("Switch to Administrator account")).toHaveCount(
    0,
  );
  await expect(page.getByRole("link", {name:"Agent Login"})).toHaveAttribute("href","https://agent.crm.nexitytec.cloud/login");
  await page.goto("/#/telecaller");
  await expect(page.getByText("Access Restricted (403)")).toBeVisible();
});

test("a service outage never falls back to sample records", async ({
  page,
}) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { message: "Service unavailable" } },
    }),
  );
  await page.goto("/");
  await expect(page.getByText("Service unavailable")).toBeVisible();
  await expect(page.getByText("Operations Overview")).toHaveCount(0);
});

test("PDF import uses only the parsed file rows", async ({ page }) => {
  const db = workspace();
  const row = { Name: "From upload", Phone: "9876543210" };
  let commit;
  await page.route("**/api/**", (route) => {
    const req = route.request();
    switch (new URL(req.url()).pathname) {
      case "/api/workspace":
        return route.fulfill({ json: db });
      case "/api/imports/parse":
        return route.fulfill({
          json: {
            file: "contacts.pdf",
            pdf: true,
            headers: Object.keys(row),
            map: { name: "Name", phone: "Phone" },
            data: [row],
          },
        });
      case "/api/imports/commit":
        commit = req.postDataJSON();
        return route.fulfill({
          json: {
            batch: {
              id: "batch",
              batchName: "contacts",
              success: 1,
              invalid: 0,
              excluded: 0,
              failed: 0,
              duplicates: 0,
            },
          },
        });
      default:
        return route.abort();
    }
  });
  await page.goto("/#/import");
  await page
    .getByLabel("Upload lead file")
    .setInputFiles({
      name: "contacts.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF"),
    });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Choose campaign").selectOption("new");
  await page.getByPlaceholder("Enter campaign name").fill("New contacts");
  await page.getByRole("button", { name: "Confirm & import leads" }).click();
  await expect(page.getByText("View imported leads")).toBeVisible();
  expect(commit.rows).toHaveLength(1);
  expect(commit.rows[0]).toMatchObject({ name: row.Name, phone: row.Phone });
});
