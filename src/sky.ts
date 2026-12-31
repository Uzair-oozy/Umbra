import { readFileSync } from "node:fs";
import { BadRequestException } from "@nestjs/common";
export type Station = {
  id: string;
  x: number;
  y: number;
  zone: string;
  cost: number;
  clock: number;
  cloud: number;
  humidity: number;
  wind: number;
};
export type Body = {
  id: string;
  centre: number;
  radius: number;
  weight: number;
};
export type Sky = {
  speed: number;
  budget: number;
  limit: number;
  stations: Station[];
  hypotheses: Body[];
};
export type Report = {
  station: string;
  kind: "HIT" | "MISS" | "CLOUD";
  start?: number;
  end?: number;
  revision: number;
};
export const read = (name: string) =>
  JSON.parse(readFileSync("data/" + name + ".json", "utf8"));
export function probability(s: Station) {
  const x = [1, s.cloud / 100, s.humidity / 100, s.wind / 20];
  const z = x.reduce((a, b, i) => a + b * model.w[i], 0);
  return 1 / (1 + Math.exp(-z));
}
export function chord(s: Station, h: Body, v: number) {
  const d = Math.abs(s.y - h.centre);
  if (d >= h.radius) return null;
  const half = Math.sqrt(h.radius ** 2 - d ** 2);
  return {
    start: Math.round((1000 * (s.x - half)) / v),
    end: Math.round((1000 * (s.x + half)) / v),
  };
}
export function evaluate(world: Sky, ids: string[]) {
  const sites = world.stations.filter((s) => ids.includes(s.id));
  const cost = sites.reduce((n, s) => n + s.cost, 0);
  if (
    !sites.length ||
    new Set(ids).size !== ids.length ||
    sites.length !== ids.length ||
    cost > world.budget ||
    sites.length > world.limit
  )
    throw new BadRequestException("Invalid deployment");
  const total = world.hypotheses.reduce((n, h) => n + h.weight, 0);
  let score = 0;
  const pairs = [];
  for (const a of world.hypotheses)
    for (const b of world.hypotheses) {
      if (a.id >= b.id) continue;
      const distinguishing = sites.filter(
        (s) => !!chord(s, a, world.speed) !== !!chord(s, b, world.speed),
      );
      const maxByZone = new Map<string, number>();
      for (const s of distinguishing) {
        maxByZone.set(
          s.zone,
          Math.max(maxByZone.get(s.zone) ?? 0, probability(s)),
        );
      }
      let noVisibility = 1;
      for (const m of maxByZone.values()) noVisibility *= 1 - m;
      const p = 1 - noVisibility;
      const gain = (p * a.weight * b.weight) / (total * total);
      pairs.push({
        left: a.id,
        right: b.id,
        sites: distinguishing.map((s) => s.id),
        zones: Object.fromEntries(
          [...maxByZone.entries()].map(([zone, m]) => [
            zone,
            { m, none: 1 - m },
          ]),
        ),
        probability: p,
        gain,
      });
      score += gain;
    }
  return {
    sites: [...new Set(sites.map((s) => s.id))].sort(),
    cost,
    score,
    pairs,
  };
}
export function search(world: Sky, excluded: string[] = []) {
  validateSky(world);
  const pool = world.stations.filter((s) => !excluded.includes(s.id));
  let best: ReturnType<typeof evaluate> | undefined;
  let examined = 0;
  const sequenceCompare = (a: string[], b: string[]) => {
    const aa = [...a].sort();
    const bb = [...b].sort();
    for (let i = 0; i < Math.min(aa.length, bb.length); i++) {
      if (aa[i] !== bb[i]) return aa[i] < bb[i] ? -1 : 1;
    }
    return aa.length - bb.length;
  };
  function visit(from: number, ids: string[], cost: number) {
    if (ids.length) {
      const p = evaluate(world, ids);
      examined++;
      if (!best) {
        best = p;
      } else if (p.score > best.score + 1e-9) {
        best = p;
      } else if (Math.abs(p.score - best.score) <= 1e-9) {
        if (p.cost < best.cost) best = p;
        else if (p.cost === best.cost && p.sites.length < best.sites.length)
          best = p;
        else if (
          p.cost === best.cost &&
          p.sites.length === best.sites.length &&
          sequenceCompare(p.sites, best.sites) < 0
        )
          best = p;
      }
    }
    if (ids.length === world.limit) return;
    for (let i = from; i < pool.length; i++) {
      const s = pool[i];
      if (cost + s.cost <= world.budget)
        visit(i + 1, [...ids, s.id], cost + s.cost);
    }
  }
  visit(0, [], 0);
  if (!best)
    throw new BadRequestException(
      "No deployment: no feasible station set exists within the budget",
    );
  return { ...best, examined };
}
export function infer(world: Sky, reports: Report[]) {
  const totalPrior = world.hypotheses.reduce((n, h) => n + h.weight, 0);
  const rows = world.hypotheses.map((h) => {
    const logs = [Math.log(h.weight / totalPrior)];
    const factors = reports.map((r) => {
      const station = world.stations.find((s) => s.id === r.station);
      if (!station)
        throw new BadRequestException(
          "Unknown station in observation: " + r.station,
        );
      const prediction = chord(station, h, world.speed);
      let likelihood = 1;
      if (r.kind === "CLOUD") likelihood = 1;
      else if (r.kind === "HIT") {
        if (!prediction) likelihood = 0.02;
        else {
          const a = r.start! + station.clock - prediction.start;
          const b = r.end! + station.clock - prediction.end;
          likelihood = 0.98 * Math.exp(-(a * a + b * b) / (2 * 200 ** 2));
        }
      } else if (r.kind === "MISS") {
        likelihood = prediction ? 0.02 : 0.98;
      }
      logs.push(Math.log(likelihood));
      return { station: r.station, kind: r.kind, likelihood };
    });
    const logWeight = logs.reduce((n, v) => n + v, 0);
    return { ...h, logWeight, factors };
  });
  const maximum = Math.max(...rows.map((r) => r.logWeight));
  const scaled = rows.map((r) => ({
    ...r,
    scaled: Math.exp(r.logWeight - maximum),
  }));
  const sum = scaled.reduce((n, r) => n + r.scaled, 0);
  return scaled
    .map(({ scaled: _scaled, logWeight: _logWeight, ...r }) => ({
      ...r,
      p: _scaled / sum,
    }))
    .sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
export function validateSky(world: Sky) {
  const fail = (message: string) => {
    throw new BadRequestException("Invalid catalogue: " + message);
  };
  const finite = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
  if (!finite(world.speed) || world.speed <= 0) fail("speed must be positive");
  if (!finite(world.budget) || world.budget <= 0)
    fail("budget must be positive");
  if (!Number.isInteger(world.limit) || world.limit < 1 || world.limit > 6)
    fail("deployment limit must be from 1 to 6");
  if (world.stations.length < 6 || world.stations.length > 18)
    fail("catalogue must contain 6 to 18 stations");
  if (world.hypotheses.length < 3 || world.hypotheses.length > 10)
    fail("catalogue must contain 3 to 10 candidate disks");

  const stationIds = new Set<string>();
  for (const s of world.stations) {
    if (!s.id || stationIds.has(s.id))
      fail("duplicate or invalid station identifier " + s.id);
    stationIds.add(s.id);
    if (![s.x, s.y, s.cost, s.clock, s.cloud, s.humidity, s.wind].every(finite))
      fail("station " + s.id + " has a non-finite quantity");
    if (s.cost <= 0) fail("station " + s.id + " has a non-positive cost");
    if (!s.zone) fail("station " + s.id + " has no weather zone");
  }

  const bodyIds = new Set<string>();
  for (const h of world.hypotheses) {
    if (!h.id || bodyIds.has(h.id))
      fail("duplicate or invalid candidate identifier " + h.id);
    bodyIds.add(h.id);
    if (![h.centre, h.radius, h.weight].every(finite))
      fail("candidate " + h.id + " has a non-finite quantity");
    if (h.radius <= 0) fail("candidate " + h.id + " has a non-positive radius");
    if (h.weight <= 0)
      fail("candidate " + h.id + " has a non-positive prior weight");
  }
}

export const sky: Sky = read("sky");
validateSky(sky);
export const model = read("model");
