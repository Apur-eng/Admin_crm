import { chromium } from "@playwright/test";
import { preview, build } from "vite";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
import { randomBytes } from "node:crypto";

// Use exclusively with the disposable loopback API in password_qa.py.
const secret = process.env.QA_SECRET;
assert(secret && process.env.APP_ORIGIN === "http://127.0.0.1:18422");
delete process.env.QA_SECRET;
delete process.env.PGPASSWORD;
const base = process.env.APP_ORIGIN + "/api";
process.env.VITE_API_BASE_URL = base;
const servers = [];
let browser,
  stage = "build";
const email = "employee@example.org";
async function serve(root, port, folder) {
  const config = {
    root,
    configLoader: "native",
    cacheDir: resolve(".qa/cache-" + folder),
    build: { outDir: resolve(".qa/" + folder) },
    logLevel: "error",
    preview: { host: "127.0.0.1", port, strictPort: true },
  };
  await build(config);
  servers.push(await preview(config));
}
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function open(port) {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);

  p.on("pageerror", (err) => {
    console.error("Browser error", err.name);
    process.exitCode = 1;
  });
  await p.goto("http://127.0.0.1:" + port + "/login");
  return p;
}
async function login(p, user, pw, expected = 200) {
  await p.locator("form input").first().fill(user);
  await p.locator("input[type=password]").fill(pw);
  const response = p.waitForResponse(
    (r) =>
      r.url() === base + (user === email ? "/session" : "/auth/login") &&
      r.request().method() === "POST",
  );
  await button(p, "Sign in").click();
  assert.equal((await response).status(), expected);
  if (expected === 200)
    await p.waitForURL((url) =>
      user === email
        ? url.pathname === "/dashboard"
        : url.hash === "#/overview",
    );
}
try {
  await serve(process.cwd(), 18420, "admin");
  await serve(
    resolve(process.env.AGENT_ROOT || "../../admin crm/CRM_dashboard"),
    18421,
    "agent",
  );
  browser = await chromium.launch({ channel: "chrome" });
  stage = "admin login";
  const p = await open(18420);
  await login(p, "admin@example.org", secret);
  await p.goto("http://127.0.0.1:18420/login#/team");
  const dialog = p.locator("dialog");
  const fillPair = async (pw, confirmation = pw) => {
    await dialog.locator("#password").fill(pw);
    await dialog.locator("#confirmation").fill(confirmation);
  };
  const create = async (id) => {
    await button(p, "Add telecaller").click();
    await dialog.getByPlaceholder("Employee ID").fill(id);
    await dialog.getByPlaceholder("Full name").fill("QA Employee");
    await dialog.getByPlaceholder("10-digit mobile number").fill("9876543210");
    await dialog.getByPlaceholder("Work email").fill(email);
  };
  stage = "password validation and mobile layout";
  await p.setViewportSize({ width: 360, height: 740 });
  await create("QA-1");
  assert(
    await dialog.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.querySelector(".modalBody").scrollWidth <=
          el.querySelector(".modalBody").clientWidth,
    ),
  );
  const submit = button(dialog, "Create account");
  for (const n of [11, 257]) {
    await fillPair("x".repeat(n));
    await submit.click();
    await dialog
      .getByRole("alert")
      .getByText("Use 12 to 256 characters.")
      .waitFor();
  }
  await fillPair(randomBytes(16).toString("hex"), "different");
  await submit.click();
  await dialog.getByText("Passwords do not match.").waitFor();
  await button(dialog, "Generate password").click();
  await button(dialog, "Show initial password").click();
  const old = await dialog.locator("#password").inputValue();
  assert(
    old.length === 32 &&
      old === (await dialog.locator("#confirmation").inputValue()),
  );
  await button(dialog, "Hide initial password").click();
  stage = "create and double submission";
  let count = 0;
  p.on("request", (r) => {
    if (r.url() === base + "/telecallers" && r.method() === "POST") count++;
  });
  const created = p.waitForResponse(
    (r) => r.url() === base + "/telecallers" && r.request().method() === "POST",
  );
  await dialog.locator("form").evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  const res = await created;
  assert.equal(res.status(), 201);
  assert(!("confirmation" in res.request().postDataJSON()));
  assert(!JSON.stringify(await res.json()).includes(old));
  await dialog.waitFor({ state: "hidden" });
  assert.equal(count, 1);
  console.log(
    "PASS create, generation, length, mismatch, mobile layout and double submission",
  );
  stage = "duplicate email";
  await p.setViewportSize({ width: 1440, height: 900 });
  await create("QA-2");
  await fillPair(randomBytes(16).toString("hex"));
  await submit.click();
  await dialog
    .getByText(/Email address or employee ID already in use/)
    .waitFor();
  await button(dialog, "Cancel").click();
  stage = "table action and field clearing";
  await button(p, "Change Password").click();
  await fillPair(randomBytes(16).toString("hex"));
  await p.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await button(p, "Change Password").click();
  assert(
    !(await dialog.locator("#password").inputValue()) &&
      !(await dialog.locator("#confirmation").inputValue()),
  );
  await button(dialog, "Cancel").click();
  console.log("PASS duplicate email, list action, cancel and clear");
  stage = "agent portal login twice";
  const agents = [await open(18421), await open(18421)];
  for (const a of agents) await login(a, email, old);
  stage = "profile change";
  await p.getByRole("link", { name: "Profile", exact: true }).click();
  await button(p, "Change Password").click();
  await dialog.getByText("QA Employee", { exact: true }).waitFor();
  const fresh = randomBytes(20).toString("hex");
  await fillPair(fresh);
  const changed = p.waitForResponse(
    (r) =>
      r.url() === base + "/telecallers/QA-1/password" &&
      r.request().method() === "PATCH",
  );
  await button(dialog, "Save").click();
  const patch = await changed;
  assert.equal(patch.status(), 200);
  assert.deepEqual(Object.keys(patch.request().postDataJSON()), ["password"]);
  assert((await patch.json()).ok === true);
  await dialog.waitFor({ state: "hidden" });
  stage = "session invalidation";
  for (const a of agents) {
    await a.reload();
    await a.waitForURL("**/login");
    await a.getByText("Agent Login", { exact: true }).waitFor();
  }
  stage = "old password rejected and new password accepted";
  await login(agents[0], email, old, 401);
  await agents[0].getByRole("alert").waitFor();
  await login(agents[0], email, fresh);
  console.log(
    "PASS real agent login, profile change, two sessions revoked, old rejected, new accepted",
  );
  stage = "audit and lead operations";
  const write = async (path, data, method = "POST") =>
    p.evaluate(
      async ({ url, method, data }) => {
        const res = await fetch(url, {
          credentials: "include",
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw Error("request failed " + res.status);
        return res.json();
      },
      { url: base + path, method, data },
    );
  const batch = await write("/imports/commit", {
    rows: [{ name: "QA Customer", phone: "9123456789" }],
    name: "QA Campaign",
    file: "qa.csv",
  });
  const id = batch.ids[0];
  assert(id);
  await write("/leads/assign", {
    assignments: [{ id, owner: "QA-1", previous: null }],
  });
  await p.goto("http://127.0.0.1:18420/#/leads");
  await p.reload();
  await p.getByText("QA Customer", { exact: true }).first().waitFor();
  const workspace = await p.evaluate(
    async (url) => (await fetch(url, { credentials: "include" })).json(),
    base + "/workspace",
  );
  assert(
    workspace.events.some(
      (e) =>
        e.type === "Telecaller password changed" &&
        e.employee === "QA-1" &&
        e.actorId === workspace.session.userId,
    ),
  );
  assert(![old, fresh].some((pw) => JSON.stringify(workspace).includes(pw)));
  assert(workspace.leads.some((l) => l.id === id && l.owner === "QA-1"));
  await write("/telecallers/QA-1/status", { active: false }, "PATCH");
  await p.goto("http://127.0.0.1:18420/#/team");
  stage = "network failure and expired admin session";
  await button(p, "Change Password").click();
  await fillPair(randomBytes(24).toString("hex"));
  await p.context().setOffline(true);
  await button(dialog, "Save").click();
  await dialog.getByText(/Network connection lost/).waitFor();
  await p.context().setOffline(false);
  await p.context().clearCookies();
  await button(dialog, "Save").click();
  await p.getByText(/administrator session expired/).waitFor();
  assert((await dialog.count()) === 0);
  console.log("PASS network failure and admin session expiration");
  console.log("PASS audit, lead import, assignment, list and deactivation");
} catch (err) {
  console.error(
    "FAIL",
    stage,
    err.name,
    err.message.includes("strict mode violation") ? "locator ambiguity" : "",
    err.stack.match(/password.integration.mjs:\d+:\d+/g),
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  for (const server of servers) await server.close();
}
