const fs = require("node:fs");
const { chromium } = require("playwright");

function loadEnv(file = ".env") {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}

async function run() {
  const env = loadEnv();
  const query = encodeURIComponent('up{job="umbra"}');
  const response = await fetch(
    `http://127.0.0.1:19090/api/v1/query?query=${query}`,
  );
  const metrics = await response.json();
  fs.writeFileSync(
    "evidence/prometheus-up.json",
    JSON.stringify(metrics, null, 2),
  );

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  await page.goto("http://127.0.0.1:13100/login");
  await page.waitForTimeout(1500);
  await page.getByLabel("Email or username").fill("admin");
  await page
    .getByTestId("data-testid Password input field")
    .fill(env.GRAFANA_PASSWORD || "admin");
  await page.getByRole("button", { name: /Log in/i }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "evidence/grafana.png", fullPage: true });
  await browser.close();
  console.log(
    JSON.stringify({
      prometheus: response.status,
      grafanaScreenshot: "evidence/grafana.png",
    }),
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
