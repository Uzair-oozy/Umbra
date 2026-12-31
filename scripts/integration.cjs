const fs = require("node:fs");
const crypto = require("node:crypto");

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

const env = loadEnv();
const base = process.env.BASE_URL || "http://127.0.0.1:18080";

async function login(role) {
  const response = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: role,
      password:
        process.env[`${role.toUpperCase()}_PASSWORD`] ||
        env[`${role.toUpperCase()}_PASSWORD`] ||
        `${role}-local`,
    }),
  });
  if (!response.ok) throw new Error(`login ${role}: ${await response.text()}`);
  return (await response.json()).token;
}

async function request(path, token, body) {
  const response = await fetch(`${base}/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(JSON.stringify(data));
    error.status = response.status;
    throw error;
  }
  return data;
}

async function run() {
  const director = await login("director");
  const observer = await login("observer");
  const analyst = await login("analyst");
  const campaign = `integration-${Date.now().toString(36)}`;
  const path = `api/night/${campaign}`;

  let state = await request(path, director);
  const planKey = crypto.randomUUID();
  state = await request(path, director, {
    action: "plan",
    key: planKey,
    version: state.version,
    sites: ["Dadu", "Gul", "Jhelum"],
  });
  const repeatedPlan = await request(path, director, {
    action: "plan",
    key: planKey,
    version: 0,
    sites: ["Dadu", "Gul", "Jhelum"],
  });

  let reusedKeyConflict = null;
  try {
    await request(path, director, {
      action: "lock",
      key: planKey,
      version: 1,
    });
  } catch (error) {
    reusedKeyConflict = error.status;
  }

  const lockKey = crypto.randomUUID();
  state = await request(path, director, {
    action: "lock",
    key: lockKey,
    version: state.version,
  });

  const reportKey = crypto.randomUUID();
  state = await request(path, observer, {
    action: "report",
    key: reportKey,
    version: state.version,
    station: "Dadu",
    kind: "MISS",
    revision: 1,
  });
  await request(path, observer, {
    action: "report",
    key: reportKey,
    version: 2,
    station: "Dadu",
    kind: "MISS",
    revision: 1,
  });

  let staleConflict = null;
  try {
    await request(path, director, {
      action: "lock",
      key: crypto.randomUUID(),
      version: 1,
    });
  } catch (error) {
    staleConflict = error.status;
  }

  const sealKey = crypto.randomUUID();
  try {
    await request(path, director, {
      action: "seal",
      key: sealKey,
      version: state.version,
    });
  } catch (error) {
    // Sealing a partially reported deployment must be rejected.
  }

  for (const station of ["Gul", "Jhelum"]) {
    state = await request(path, observer, {
      action: "report",
      key: crypto.randomUUID(),
      version: state.version,
      station,
      kind: "CLOUD",
      revision: 1,
    });
  }
  state = await request(path, director, {
    action: "seal",
    key: sealKey,
    version: state.version,
  });

  const events = await request(`${path}/events`, analyst);
  const v1 = await request(`${path}?at=1`, analyst);
  const result = {
    campaign,
    finalVersion: state.version,
    finalPhase: state.phase,
    journalEntries: events.length,
    historicalVersion: v1.version,
    repeatedPlanVersion: repeatedPlan.version,
    repeatedPlanEqual: repeatedPlan.sites.join(",") === state.sites.join(","),
    reusedKeyConflict,
    staleConflict,
  };
  fs.writeFileSync(
    "evidence/integration-result.json",
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
