const { login, request } = require("./rehearsal.cjs");
const crypto = require("node:crypto");

async function run() {
  const seed = 3012026;
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const director = await login("director");
  const analyst = await login("analyst");
  const sky = await request("api/sky", analyst);
  const samples = [];
  let failed = 0;
  let conflicts = 0;
  let accepted = 0;

  const operation = async (type, index) => {
    const started = performance.now();
    try {
      if (type === "decision") {
        const id = `load-${seed}-${index}`;
        const path = `api/night/${id}`;
        const opening = await request(path, director);
        await request(path, director, {
          action: "plan",
          version: opening.version,
          key: crypto.randomUUID(),
          sites: ["Dadu", "Gul"],
        });
        accepted++;
      } else if (type === "catalogue") {
        await request("api/sky", analyst);
      } else {
        const id = `load-${seed}-${Math.floor(random() * 100)}`;
        await request(`api/night/${id}`, analyst);
      }
      samples.push(performance.now() - started);
    } catch (error) {
      if (String(error.message).includes("409")) conflicts++;
      else failed++;
    }
  };

  const workload = [];
  for (let i = 0; i < 100; i++) workload.push(["decision", i]);
  for (let i = 0; i < 200; i++) workload.push(["catalogue", i]);
  for (let i = 300; i < 1000; i++) workload.push(["read", i]);
  for (let i = workload.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [workload[i], workload[j]] = [workload[j], workload[i]];
  }

  const workers = Array.from({ length: 20 }, async (_, worker) => {
    for (let i = worker; i < workload.length; i += 20)
      await operation(workload[i][0], workload[i][1]);
  });
  await Promise.all(workers);

  samples.sort((a, b) => a - b);
  const p50 = samples[Math.floor(0.5 * (samples.length - 1))] ?? 0;
  const p95 = samples[Math.ceil(0.95 * samples.length) - 1] ?? 0;
  const result = {
    seed,
    operations: 1000,
    clients: 20,
    acceptedDecisions: accepted,
    successful: samples.length,
    failed,
    deliberateConflicts: conflicts,
    p50Ms: p50,
    p95Ms: p95,
    catalogueStations: sky.stations.length,
  };
  console.log(JSON.stringify(result, null, 2));
  if (failed || p95 >= 500) process.exitCode = 1;
}
run();
