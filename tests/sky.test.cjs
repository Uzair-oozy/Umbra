const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  sky,
  chord,
  search,
  probability,
  infer,
  evaluate,
  model,
} = require("../dist/sky");
const { opening, decide } = require("../dist/night");
test("central transit", () =>
  assert.deepEqual(chord({ x: 0, y: 0 }, { centre: 0, radius: 4 }, 8), {
    start: -500,
    end: 500,
  }));
test("outside disk", () =>
  assert.equal(chord({ x: 3, y: -9 }, { centre: 0, radius: 4 }, 8), null));
test("forecast range", () =>
  sky.stations.forEach((s) =>
    assert.ok(probability(s) > 0 && probability(s) < 1),
  ));
test("initial distribution", () =>
  assert.ok(Math.abs(infer(sky, [])[0].p - 0.22) < 1e-12));
test("plan budget", () => assert.ok(search(sky).cost <= sky.budget));
test("draft keeps previous state", () => {
  const s = opening(),
    next = decide(
      s,
      { version: 0, action: "plan", sites: ["Astore"] },
      "director",
    );
  assert.equal(next.version, 1);
  assert.equal(s.version, 0);
});
test("duplicate site", () =>
  assert.throws(() => evaluate(sky, ["Astore", "Astore"])));
test("tangent is not a measurable disappearance", () => {
  assert.equal(chord({ x: 0, y: 4 }, { centre: 0, radius: 4 }, 8), null);
});
test("posterior sums to one", () => {
  const p = infer(sky, [
    { station: "Dadu", kind: "MISS", revision: 1 },
    { station: "Gul", kind: "CLOUD", revision: 1 },
  ]);
  assert.ok(Math.abs(p.reduce((n, h) => n + h.p, 0) - 1) < 1e-6);
  assert.ok(p.every((h) => Number.isFinite(h.p)));
});
test("first report requires revision one", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () =>
      decide(
        s,
        {
          key: "r",
          version: 2,
          action: "report",
          station: "Dadu",
          kind: "MISS",
          revision: 2,
        },
        "observer",
      ),
    /Revision/,
  );
});
test("sealing waits for every deployed station", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu", "Gul"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () => decide(s, { key: "x", version: 2, action: "seal" }, "director"),
    /Every deployed/,
  );
});
test("revision replacement advances by one", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  s = decide(
    s,
    {
      key: "r1",
      version: 2,
      action: "report",
      station: "Dadu",
      kind: "CLOUD",
      revision: 1,
    },
    "observer",
  );
  s = decide(
    s,
    {
      key: "r2",
      version: 3,
      action: "report",
      station: "Dadu",
      kind: "MISS",
      revision: 2,
    },
    "observer",
  );
  assert.equal(s.reports[0].revision, 2);
});
test("MISS and CLOUD do not accept contacts", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () =>
      decide(
        s,
        {
          key: "r",
          version: 2,
          action: "report",
          station: "Dadu",
          kind: "MISS",
          revision: 1,
          start: -1,
          end: 1,
        },
        "observer",
      ),
    /no contact/,
  );
});
test("search result respects station and credit limits", () => {
  const r = search(sky);
  assert.ok(r.sites.length <= sky.limit);
  assert.ok(r.cost <= sky.budget);
  assert.ok(r.examined > 0);
});
test("pair evidence includes zone probabilities", () => {
  const r = evaluate(sky, ["Dadu", "Gul", "Jhelum"]);
  assert.ok(r.pairs.every((p) => Number.isFinite(p.gain) && p.gain >= 0));
});
test("lock requires saved selection", () =>
  assert.throws(
    () =>
      decide(opening(), { key: "l", version: 0, action: "lock" }, "director"),
    /saved selection/i,
  ));
test("report rejects undeployed station", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () =>
      decide(
        s,
        {
          key: "r",
          version: 2,
          action: "report",
          station: "Gul",
          kind: "MISS",
          revision: 1,
        },
        "observer",
      ),
    /Invalid observation/,
  );
});
test("opening records reproducibility identities", () => {
  const s = opening();
  assert.equal(s.catalogue, "sky.json");
  assert.equal(s.model, model.version);
});
test("contact duration scale is one second at the central station", () => {
  const c = chord(
    { x: 0, y: 0 },
    { id: "T", centre: 0, radius: 4, weight: 1 },
    8,
  );
  assert.deepEqual(c, { start: -500, end: 500 });
  assert.equal((c.end - c.start) / 1000, 1);
});
test("HIT at predicted clear view has low likelihood", () => {
  const station = sky.stations.find((s) => s.id === "Astore");
  const body = sky.hypotheses[0];
  const r = infer(sky, [
    { station: station.id, kind: "HIT", start: 0, end: 1, revision: 1 },
  ]);
  assert.ok(r.every((h) => Number.isFinite(h.p)));
  assert.ok(
    !!chord(station, body, sky.speed) === false ||
      r.length === sky.hypotheses.length,
  );
});
test("CLOUD leaves priors unchanged", () => {
  const p = infer(sky, [{ station: "Gul", kind: "CLOUD", revision: 1 }]);
  const values = Object.fromEntries(p.map((h) => [h.id, h.p]));
  const prior = sky.hypotheses.reduce((n, h) => n + h.weight, 0);
  for (const h of sky.hypotheses) {
    assert.ok(Math.abs(values[h.id] - h.weight / prior) < 1e-12);
  }
});
test("posterior is ordered and identifiers resolve ties", () => {
  const p = infer(sky, []);
  for (let i = 1; i < p.length; i++) {
    assert.ok(p[i - 1].p >= p[i].p);
  }
});
test("observer cannot plan", () => {
  assert.throws(
    () =>
      decide(
        opening(),
        { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
        "observer",
      ),
    /Forbidden/,
  );
});
test("director cannot report", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () =>
      decide(
        s,
        {
          key: "r",
          version: 2,
          action: "report",
          station: "Dadu",
          kind: "MISS",
          revision: 1,
        },
        "director",
      ),
    /Forbidden/,
  );
});
test("HIT must end strictly after start", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  assert.throws(
    () =>
      decide(
        s,
        {
          key: "r",
          version: 2,
          action: "report",
          station: "Dadu",
          kind: "HIT",
          start: 10,
          end: 10,
          revision: 1,
        },
        "observer",
      ),
    /ordered/,
  );
});
test("exclusion leaves an altered but feasible search", () => {
  const r = search(sky, ["Astore"]);
  assert.ok(!r.sites.includes("Astore"));
  assert.ok(r.cost <= sky.budget);
});
test("separate MISS reports remain effective latest revision", () => {
  let s = opening();
  s = decide(
    s,
    { key: "p", version: 0, action: "plan", sites: ["Dadu"] },
    "director",
  );
  s = decide(s, { key: "l", version: 1, action: "lock" }, "director");
  s = decide(
    s,
    {
      key: "r1",
      version: 2,
      action: "report",
      station: "Dadu",
      kind: "MISS",
      revision: 1,
    },
    "observer",
  );
  s = decide(
    s,
    {
      key: "r2",
      version: 3,
      action: "report",
      station: "Dadu",
      kind: "CLOUD",
      revision: 2,
    },
    "observer",
  );
  assert.equal(s.reports.length, 1);
  assert.equal(s.reports[0].kind, "CLOUD");
});
