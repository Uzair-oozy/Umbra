const fs = require("node:fs");

function envFromFile() {
  if (!fs.existsSync(".env")) return {};
  return Object.fromEntries(
    fs
      .readFileSync(".env", "utf8")
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}

const env = envFromFile();
Object.assign(process.env, env);

module.exports = {
  testDir: "./e2e",
  timeout: 45_000,
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:18080",
    trace: "retain-on-failure",
  },
  reporter: [
    ["line"],
    ["json", { outputFile: "evidence/e2e-results.json" }],
    ["html", { open: "never", outputFolder: "evidence/playwright-report" }],
  ],
};
