import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Routes, Route, NavLink } from "react-router-dom";
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";
const api = async (path, body) => {
  const r = await fetch("/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + sessionStorage.token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.message || r.statusText);
  return data;
};
const selection = createSlice({
  name: "selection",
  initialState: [],
  reducers: {
    toggle: (list, { payload: s }) =>
      list.includes(s) ? list.filter((i) => i !== s) : [...list, s],
    set: (_, a) => a.payload,
  },
});
const store = configureStore({ reducer: selection.reducer });
const Night = createContext(null);
const pct = (n) => (100 * n).toFixed(1) + "%";
function useNight(id) {
  const [night, set] = useState(null),
    [error, fail] = useState("");
  const refresh = () =>
    api("api/night/" + id)
      .then((s) => {
        set(s);
        fail("");
      })
      .catch((e) => fail(e.message));
  useEffect(() => {
    set(null);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [id]);
  return { night, error, refresh, set };
}
function Login({ enter }) {
  const [name, user] = useState("director"),
    [password, pass] = useState(""),
    [error, msg] = useState("");
  async function login(e) {
    e.preventDefault();
    try {
      const info = await api("login", { name, password });
      sessionStorage.token = info.token;
      sessionStorage.role = info.role;
      enter(info.role);
    } catch (x) {
      msg(x.message);
    }
  }
  return (
    <main className="container auth">
      <small>OBSERVATION NETWORK / 01</small>
      <h1>Umbra</h1>
      <p>One star. Twelve telescopes. A moving shadow.</p>
      <form onSubmit={login}>
        <label>
          Console
          <select value={name} onChange={(e) => user(e.target.value)}>
            {["director", "observer", "analyst"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Password
          <input
            required
            type="password"
            value={password}
            onChange={(e) => pass(e.target.value)}
          />
        </label>
        <button>Sign in</button>
        <p role="alert">{error}</p>
      </form>
    </main>
  );
}
function SkyMap({ world, ids, h }) {
  const [time, move] = useState(0);
  const [paused, pause] = useState(true);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(
      () => move((t) => (t >= 4000 ? -4000 : t + 20)),
      50,
    );
    return () => clearInterval(timer);
  }, [paused]);
  return (
    <>
      <label>
        Network time {time} ms{" "}
        <input
          type="range"
          min="-4000"
          max="4000"
          step="10"
          value={time}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <button type="button" onClick={() => pause((v) => !v)}>
        {paused ? "Play track" : "Pause track"}
      </button>
      <svg
        viewBox="0 0 660 390"
        aria-label="Station transect and candidate shadow"
        role="img"
      >
        <rect width="660" height="390" rx="10" fill="#111f33" />
        <rect
          x="10"
          width="640"
          y={195 - (h.centre + h.radius) * 9}
          height={18 * h.radius}
          fill="#233f54"
        />
        {[-15, -10, -5, 0, 5, 10, 15].map((n) => (
          <g key={n}>
            <path
              d={"M35 " + (195 - 9 * n) + "h605"}
              stroke="#526578"
              strokeDasharray="3,5"
            />
            <text x={4} y={199 - 9 * n}>
              {n}
            </text>
          </g>
        ))}
        <circle
          cx={330 + (9 * world.speed * time) / 1000}
          cy={195 - 9 * h.centre}
          r={9 * h.radius}
          fill="#8fcfc31a"
          stroke="#7bd8c4"
        />
        {world.stations.map((s) => (
          <g
            key={s.id}
            transform={
              "translate(" + (330 + 9 * s.x) + "," + (195 - 9 * s.y) + ")"
            }
          >
            <circle
              r={ids.includes(s.id) ? 6 : 4}
              fill={ids.includes(s.id) ? "#f9ba65" : "white"}
            />
            <text
              x={s.x < 0 ? -10 : 10}
              textAnchor={s.x < 0 ? "end" : "start"}
              y={4}
            >
              {s.id}
            </text>
          </g>
        ))}
        <text x={18} y={376}>
          y (km) / {h.id} at t = {time} ms
        </text>
        <text x={490} y={376}>
          travel along +x →
        </text>
      </svg>
    </>
  );
}
function Planner() {
  const { world, night, command, role, run } = useContext(Night);
  const ids = useSelector((x) => x),
    dispatch = useDispatch();
  const [which, pick] = useState(0),
    [result, show] = useState(null),
    [excluded, omit] = useState([]);
  const [comparison, compare] = useState(null);
  const cost = useMemo(
    () =>
      world.stations
        .filter((s) => ids.includes(s.id))
        .reduce((v, s) => v + s.cost, 0),
    [world, ids],
  );
  const choose = (sites) => dispatch(selection.actions.set(sites));
  return (
    <div className="row g-4">
      <section className="col-lg-7">
        <h2>Shadow track</h2>
        <div>
          {world.hypotheses.map((h, i) => (
            <button
              key={h.id}
              aria-pressed={i === which}
              onClick={() => pick(i)}
            >
              {h.id}
            </button>
          ))}
        </div>
        <SkyMap world={world} ids={ids} h={world.hypotheses[which]} />
        <p>
          Amber stations are selected. The band shows the path of the candidate
          disk.
        </p>
        <div className="panel">
          <h3>
            {ids.length} / {world.limit} stations · {cost} / {world.budget}{" "}
            credits
          </h3>
          <button
            onClick={() =>
              run(async () => {
                const r = await api("api/search?exclude=" + excluded.join(","));
                choose(r.sites);
                show(r);
              })
            }
          >
            Optimise
          </button>
          <button
            onClick={() =>
              run(async () =>
                show(await api("api/score?sites=" + ids.join(","))),
              )
            }
          >
            Score
          </button>
          <button onClick={() => choose(night.sites)}>Use saved</button>
          {[0, 1].map((n) => (
            <button
              key={n}
              onClick={() =>
                run(async () =>
                  compare(
                    await api(
                      "api/compare?extra=" +
                        n +
                        "&exclude=" +
                        excluded.join(","),
                    ),
                  ),
                )
              }
            >
              Compare at {world.budget + n} credits
            </button>
          ))}
          {comparison && (
            <div>
              <b>Budget {comparison.budget}</b>
              {["optimum", "greedy"].map((k) => (
                <p key={k}>
                  {k} · {comparison[k].sites.join(", ")} ·{" "}
                  {comparison[k].score.toFixed(6)}
                </p>
              ))}
            </div>
          )}
          {role === "director" && night.phase === "Draft" && (
            <>
              <button onClick={() => command({ action: "plan", sites: ids })}>
                Save plan
              </button>
              <button
                disabled={!night.sites.length}
                onClick={() => command({ action: "lock" })}
              >
                Lock saved plan
              </button>
            </>
          )}
          {result && (
            <>
              <p>
                {result.sites.join(" · ")} / {result.score.toFixed(6)}
              </p>
              <details>
                <summary>Pair contributions</summary>
                {result.pairs.map((p) => (
                  <div key={p.left + p.right}>
                    {p.left} / {p.right} · {p.gain.toFixed(5)} ·{" "}
                    {p.sites.join(", ")}
                  </div>
                ))}
              </details>
            </>
          )}
        </div>
      </section>
      <section className="col-lg-5">
        <h2>Station selection</h2>
        <p>Exclude a station to rerun the search without it.</p>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Use</th>
                <th>Site</th>
                <th>Zone</th>
                <th>Cost</th>
                <th>Clear</th>
                <th>Exclude</th>
              </tr>
            </thead>
            <tbody>
              {world.stations.map((s) => (
                <tr key={s.id}>
                  <td>
                    <input
                      aria-label={"Select " + s.id}
                      type="checkbox"
                      checked={ids.includes(s.id)}
                      onChange={() => dispatch(selection.actions.toggle(s.id))}
                    />
                  </td>
                  <td>{s.id}</td>
                  <td>{s.zone}</td>
                  <td>{s.cost}</td>
                  <td>{pct(s.p)}</td>
                  <td>
                    <input
                      aria-label={"Exclude " + s.id}
                      type="checkbox"
                      checked={excluded.includes(s.id)}
                      onChange={() =>
                        omit(
                          excluded.includes(s.id)
                            ? excluded.filter((x) => x !== s.id)
                            : [...excluded, s.id],
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {world.model.version} · Brier {world.model.brier.toFixed(4)}
        </p>
      </section>
    </div>
  );
}
function Capture() {
  const { night, role, command, world, id } = useContext(Night);
  const [site, pick] = useState(""),
    [kind, select] = useState("MISS"),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [stableKey, setStableKey] = useState(""),
    [status, setStatus] = useState("No pending draft");
  const current = night.sites.includes(site) ? site : night.sites[0];
  const rev =
    (night.reports.find((r) => r.station === current)?.revision || 0) + 1;
  const draftKey = `umbra:draft:${role}:${id}`;

  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      if (draft) {
        pick(draft.station || "");
        select(draft.kind || "MISS");
        setStart(draft.start == null ? "" : String(draft.start));
        setEnd(draft.end == null ? "" : String(draft.end));
        setStableKey(draft.key || "");
        setStatus("Pending draft restored");
      }
    } catch {
      setStatus("Rejected draft could not be restored");
    }
  }, [draftKey, id]);

  function remember(station, nextKind, nextStart, nextEnd, key = stableKey) {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({
        key,
        station,
        kind: nextKind,
        ...(nextKind === "HIT"
          ? {
              start: nextStart === "" ? undefined : +nextStart,
              end: nextEnd === "" ? undefined : +nextEnd,
            }
          : {}),
      }),
    );
  }

  async function submit(e) {
    e.preventDefault();
    const key = stableKey || crypto.randomUUID();
    setStableKey(key);
    remember(current, kind, start, end, key);
    const body = {
      action: "report",
      key,
      station: current,
      kind,
      revision: rev,
      ...(kind === "HIT" ? { start: +start, end: +end } : {}),
    };
    setStatus("Pending acknowledgement; retry is safe");
    const result = await command(body);
    if (result) {
      sessionStorage.removeItem(draftKey);
      setStableKey("");
      setStatus("Accepted reading acknowledged");
    } else {
      setStatus("Rejected or unavailable; retry with the retained draft");
    }
  }

  return (
    <>
      <h2>Observation console</h2>
      {night.phase === "Live" && role === "observer" && (
        <form className="panel" onSubmit={submit}>
          <p role="status">{status}</p>
          <label>
            Station
            <select
              value={current || ""}
              onChange={(e) => {
                pick(e.target.value);
                remember(e.target.value, kind, start, end);
              }}
            >
              {night.sites.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Signal
            <select
              value={kind}
              onChange={(e) => {
                select(e.target.value);
                remember(current, e.target.value, start, end);
              }}
            >
              {["HIT", "MISS", "CLOUD"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {kind === "HIT" && (
            <>
              <label>
                start (local ms)
                <input
                  name="start"
                  required
                  type="number"
                  min="-60000"
                  max="60000"
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    remember(current, kind, e.target.value, end);
                  }}
                />
              </label>
              <label>
                end (local ms)
                <input
                  name="end"
                  required
                  type="number"
                  min="-60000"
                  max="60000"
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    remember(current, kind, start, e.target.value);
                  }}
                />
              </label>
            </>
          )}
          <button>Submit revision {rev}</button>
          {stableKey && <small>Safe retry key retained for this draft</small>}
        </form>
      )}
      {night.sites.map((s) => {
        const r = night.reports.find((x) => x.station === s);
        return (
          <p key={s}>
            {s} / clock {world.stations.find((x) => x.id === s).clock} ms /{" "}
            {r ? r.kind + " v" + r.revision : "Pending"} {r?.start} {r?.end}
          </p>
        );
      })}
      {role === "director" && night.phase === "Live" && (
        <button onClick={() => command({ action: "seal" })}>
          Seal campaign
        </button>
      )}
    </>
  );
}

function Evidence() {
  const { night, id, run } = useContext(Night);
  const [past, show] = useState(null),
    [events, list] = useState([]);
  useEffect(() => {
    run(async () => list(await api("api/night/" + id + "/events")));
  }, [id, night.version]);
  const s = past || night;
  const [omit, select] = useState(""),
    [review, showReview] = useState(null);
  useEffect(() => {
    run(async () =>
      showReview(
        await api(
          "api/night/" +
            id +
            "/review?at=" +
            s.version +
            "&omit=" +
            encodeURIComponent(omit),
        ),
      ),
    );
  }, [id, s.version, omit]);
  return (
    <div className="row">
      <section className="col-md-7">
        <h2>Evidence at v{s.version}</h2>
        <label>
          Evidence set
          <select value={omit} onChange={(e) => select(e.target.value)}>
            <option value="">All readings</option>
            {s.reports.map((r) => (
              <option key={r.station} value={r.station}>
                Without {r.station}
              </option>
            ))}
          </select>
        </label>
        {review && (
          <p>
            {omit ? "Preview" : "Assessment"} · {review.verdict} ·{" "}
            {review.clear} clear
          </p>
        )}
        {(review?.ranking || s.posterior).map((h) => (
          <details key={h.id}>
            <summary>
              {h.id} · {pct(h.p)} · centre {h.centre} km · radius {h.radius} km
            </summary>
            <progress value={h.p} max="1" />
            {h.factors.map((f) => (
              <p key={f.station}>
                {f.station} · {f.likelihood.toPrecision(4)}
              </p>
            ))}
          </details>
        ))}
      </section>
      <section className="col-md-5">
        <h2>Decision history</h2>
        <button onClick={() => show(null)}>Live</button>
        <a
          download={id + "-publication.json"}
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(
              JSON.stringify(
                {
                  campaign: id,
                  version: s.version,
                  phase: s.phase,
                  catalogue: s.catalogue,
                  model: s.model,
                  sites: s.sites,
                  reports: s.reports,
                  distribution: s.posterior,
                  verdict: review?.verdict || "Inconclusive",
                  evidenceExport: "journal remains available separately",
                },
                null,
                2,
              ),
            )
          }
        >
          Export publication
        </a>{" "}
        <a
          download={id + "-journal.json"}
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(events, null, 2))
          }
        >
          Export journal
        </a>
        {events.map((e) => (
          <div key={e.seq}>
            <button
              onClick={() =>
                run(async () =>
                  show(await api("api/night/" + id + "?at=" + e.version)),
                )
              }
            >
              v{e.version}
            </button>
            {e.actor} / {e.command.action} {e.command.station}
          </div>
        ))}
      </section>
    </div>
  );
}

function Desk({ role, logout }) {
  const [id, change] = useState(localStorage.campaign || "eclipse"),
    [world, set] = useState(null),
    [msg, tell] = useState("");
  const { night, error, refresh, set: update } = useNight(id);
  async function run(fn) {
    try {
      tell("");
      return await fn();
    } catch (e) {
      tell(e.message);
      return null;
    }
  }
  useEffect(() => {
    run(async () => set(await api("api/sky")));
  }, []);
  const command = (body) =>
    run(async () => {
      const result = await api("api/night/" + id, {
        ...body,
        key: body.key || crypto.randomUUID(),
        version: night.version,
      });
      update(result);
      return result;
    });
  return (
    <main className="container py-4">
      <header>
        <b>UMBRA / {role}</b>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            localStorage.campaign = e.target.campaign.value;
            change(localStorage.campaign);
            store.dispatch(selection.actions.set([]));
          }}
        >
          <input
            aria-label="Campaign"
            name="campaign"
            defaultValue={id}
            pattern="[a-z0-9\-]{1,40}"
            required
          />
          <button>Open</button>
        </form>
        <button
          onClick={() => {
            Object.keys(sessionStorage)
              .filter((key) => key.startsWith("umbra:draft:"))
              .forEach((key) => sessionStorage.removeItem(key));
            sessionStorage.clear();
            logout();
          }}
        >
          Sign out
        </button>
      </header>
      <nav>
        {[
          ["/", "Plan"],
          ["/capture", "Observe"],
          ["/evidence", "Reconstruct"],
        ].map(([path, title]) => (
          <NavLink key={path} to={path}>
            {title}
          </NavLink>
        ))}
      </nav>
      {(msg || error) && (
        <p role="alert">
          {msg || error} <button onClick={refresh}>Refresh</button>
        </p>
      )}
      {world && night ? (
        <Night.Provider value={{ world, night, role, id, run, command }}>
          <p>
            {id} / {night.phase} / v{night.version} ·{" "}
            {night.sites.join(", ") || "No saved sites"}
          </p>
          <Routes key={id}>
            <Route path="/" element={<Planner />} />
            <Route path="/capture" element={<Capture />} />
            <Route path="/evidence" element={<Evidence />} />
          </Routes>
        </Night.Provider>
      ) : (
        <p>Reading the sky…</p>
      )}
    </main>
  );
}

function App() {
  const [role, enter] = useState(sessionStorage.role);
  return role ? (
    <Desk
      role={role}
      logout={() => {
        sessionStorage.clear();
        enter("");
      }}
    />
  ) : (
    <Login enter={enter} />
  );
}

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
