const { login, request } = require("./rehearsal.cjs");

async function warm() {
  const token = await login("analyst");
  for (let i = 0; i < 100; i++)
    await request(`api/night/warm-${i % 10}`, token);
  console.log(JSON.stringify({ warmReads: 100, ok: true }));
}

warm().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
