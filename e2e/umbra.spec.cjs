const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");

const base = process.env.BASE_URL || "http://127.0.0.1:18080";

async function login(page, role) {
  await page.goto(base);
  await page.getByLabel("Console").selectOption(role);
  const password =
    process.env[`${role.toUpperCase()}_PASSWORD`] || `${role}-local`;
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(new RegExp(`UMBRA / ${role}`))).toBeVisible();
}

async function openCampaign(page, campaign) {
  const input = page.getByLabel("Campaign");
  await input.fill(campaign);
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByText(new RegExp(campaign))).toBeVisible();
}

async function apiLogin(role) {
  const response = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: role,
      password:
        process.env[`${role.toUpperCase()}_PASSWORD`] || `${role}-local`,
    }),
  });
  if (!response.ok) throw new Error(`login ${role}: ${await response.text()}`);
  return (await response.json()).token;
}

async function apiRequest(path, token, body) {
  const response = await fetch(`${base}/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(data));
  return data;
}

async function setupLiveCampaign(campaign) {
  const director = await apiLogin("director");
  const observer = await apiLogin("observer");
  const path = `api/night/${campaign}`;
  let state = await apiRequest(path, director);
  const search = await apiRequest("api/search", director);
  state = await apiRequest(path, director, {
    action: "plan",
    key: crypto.randomUUID(),
    version: state.version,
    sites: search.sites,
  });
  state = await apiRequest(path, director, {
    action: "lock",
    key: crypto.randomUUID(),
    version: state.version,
  });
  return { director, observer, state };
}

test("director save-lock journey at desktop width", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const campaign = `browser-director-${Date.now().toString().slice(-8)}`;
  await login(page, "director");
  await openCampaign(page, campaign);
  await page.getByRole("button", { name: "Optimise" }).click();
  await expect(
    page.getByText(/No saved sites|credits|stations/i).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Lock saved plan" }).click();
  await page.waitForTimeout(500);
  await expect(page.getByText(/Live/)).toBeVisible();
  await page.screenshot({
    path: `evidence/screenshots/${campaign}-desktop.png`,
    fullPage: true,
  });
});

test("observer submit-revise journey at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const campaign = `browser-observer-${Date.now().toString().slice(-8)}`;
  await setupLiveCampaign(campaign);
  await login(page, "observer");
  await openCampaign(page, campaign);
  await page.getByRole("link", { name: "Observe" }).click();
  await page.getByLabel("Station").selectOption({ index: 0 });
  await page.getByLabel("Signal").selectOption("MISS");
  await page.getByRole("button", { name: /Submit revision 1/ }).click();
  await expect(page.locator("p[role=status]")).toContainText(
    /Pending|Accepted|Rejected/,
  );
  await page.screenshot({
    path: `evidence/screenshots/${campaign}-phone.png`,
    fullPage: true,
  });
});

test("analyst history-preview journey at desktop width", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const campaign = `browser-analyst-${Date.now().toString().slice(-8)}`;
  await setupLiveCampaign(campaign);
  await login(page, "analyst");
  await openCampaign(page, campaign);
  await page.getByRole("link", { name: "Reconstruct" }).click();
  await expect(page.getByText(/Evidence at v/)).toBeVisible();
  await page.getByLabel("Evidence set").selectOption("");
  await expect(
    page.getByRole("link", { name: "Export publication" }),
  ).toBeVisible();
  await expect(page.getByText(/Assessment · Inconclusive/)).toBeVisible();
  await page.screenshot({
    path: `evidence/screenshots/${campaign}-desktop.png`,
    fullPage: true,
  });
});
