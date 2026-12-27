"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Flag,
  Users,
  FlaskConical,
  ChartNoAxesColumn,
  History,
  Settings,
  UsersRound,
  BookOpen,
  LogOut,
  Sun,
  Moon,
  Folder,
  UserRound,
  ArrowUpRight,
  PanelLeft,
  RefreshCw,
  Plus,
} from "lucide-react";
import { Brand } from "./brand";
import { api, type Data, type Save, field, split } from "./client";
import { FlagEditor, Segments } from "./editor";
import { Analytics, Audit, Playground } from "./insights";
function navigate(path: string) {
  window.location.href = path;
}
const pages = [
  ["overview", "Overview", LayoutDashboard],
  ["flags", "Feature flags", Flag],
  ["segments", "Segments", Users],
  ["playground", "Playground", FlaskConical],
  ["analytics", "Analytics", ChartNoAxesColumn],
  ["audit", "Audit log", History],
  ["settings", "Environment", Settings],
  ["integration", "SDK guide", BookOpen],
  ["projects", "Projects", Folder],
  ["team", "Team", UsersRound],
  ["account", "Account", UserRound],
] as const;
function Auth({ screen }: { screen: string }) {
  const register = screen === "register";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <main className="auth stack">
      <Brand />
      <h1>{register ? "Create your account" : "Welcome back"}</h1>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          setPending(true);
          try {
            await api(
              register ? "register" : "login",
              Object.fromEntries(new FormData(f)),
            );
            navigate("/overview");
          } catch (e) {
            setError((e as Error).message);
            setPending(false);
          }
        }}
      >
        {register && (
          <label>
            Organization
            <input name="organization" required maxLength={80} />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password · 12 characters minimum
          <input
            required
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            name="password"
            minLength={12}
            maxLength={128}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={pending} className="primary">
          {pending ? "Please wait…" : register ? "Create account" : "Log in"}
        </button>
      </form>
      <Link href={register ? "/login" : "/register"}>
        {register ? "Already registered? Log in" : "Create an account"}
      </Link>
      <Link href="/demo">Explore the private demo →</Link>
    </main>
  );
}
export function Console({ screen }: { screen: string }) {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const started = useRef(false);
  const [dark, theme] = useState(false);
  const [menu, toggle] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    theme(localStorage.theme === "dark");
    async function load() {
      try {
        if (screen === "demo") {
          await api("demo", {});
          location.replace("/overview");
          return;
        }
        const w = await api<Data>("workspace" + location.search);
        if (["login", "register"].includes(screen)) {
          location.replace("/overview");
          return;
        }
        setData(w);
      } catch (e) {
        if ((e as { status: number }).status === 401) {
          if (!["login", "register"].includes(screen))
            location.replace("/login");
          return;
        }
        setError((e as Error).message);
      }
    }
    void load();
  }, [screen]);
  if (["login", "register"].includes(screen)) return <Auth screen={screen} />;
  if (!data)
    return (
      <main className="auth stack">
        <Brand />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Link href="/overview">Open workspace</Link>
            <Link href="/">Return home</Link>
          </>
        ) : (
          <>
            <span role="status">
              {screen === "demo"
                ? "Preparing your private workspace…"
                : "Loading workspace…"}
            </span>
            <div className="skeleton" />
          </>
        )}
      </main>
    );
  const org = data.orgs.find((o) => o.id === data.orgId);
  const env = data.envs.find((e) => e.id === data.envId);
  const link = (s: string) =>
    "/" + s + "?org=" + data.orgId + (env ? "&env=" + env.id : "");
  return (
    <div
      className={"shell " + (dark ? "dark " : "") + (menu ? "expanded" : "")}
    >
      <aside className="rail">
        <Brand />
        <select
          aria-label="Organization"
          value={data.orgId}
          onChange={(e) => navigate("/overview?org=" + e.target.value)}
        >
          {data.orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <nav>
          {pages.map(([s, label, Icon], i) => (
            <div key={s}>
              {[0, 6, 8].includes(i) && (
                <small>
                  {i === 0 ? "Delivery" : i === 6 ? "Developers" : "Workspace"}
                </small>
              )}
              <a
                href={link(s)}
                aria-current={s === screen ? "page" : undefined}
              >
                <Icon />
                {label}
              </a>
            </div>
          ))}
        </nav>
        <button
          onClick={async () => {
            try {
              await api("logout", {});
              navigate("/");
            } catch {
              setError("Could not sign out");
            }
          }}
        >
          <LogOut />
          Log out
        </button>
      </aside>
      <div className="canvas">
        <header className="top">
          <button
            className="mobile"
            aria-label="Navigation"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            <PanelLeft />
          </button>
          {env ? (
            <>
              <select
                aria-label="Project"
                value={env.project_id}
                onChange={(e) =>
                  navigate(
                    "/overview?org=" +
                      data.orgId +
                      "&env=" +
                      data.envs.find((n) => n.project_id === e.target.value)
                        ?.id,
                  )
                }
              >
                {Array.from(
                  new Map(data.envs.map((n) => [n.project_id, n.project])),
                ).map(([id, title]) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Environment"
                value={env.id}
                onChange={(e) =>
                  navigate(link(screen).replace(env.id, e.target.value))
                }
              >
                {data.envs
                  .filter((n) => n.project_id === env.project_id)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
            </>
          ) : (
            org?.name
          )}
          <div className="actions">
            <button aria-label="Refresh data" onClick={() => location.reload()}>
              <RefreshCw />
            </button>
            <button
              aria-label="Toggle theme"
              onClick={() => {
                localStorage.theme = dark ? "light" : "dark";
                theme(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </header>
        {error && <p role="alert">{error}</p>}
        <Dashboard data={data} screen={screen} link={link} refresh={setData} />
      </div>
    </div>
  );
}
function Dashboard({
  data: w,
  screen,
  link,
  refresh,
}: {
  data: Data;
  screen: string;
  link: (s: string) => string;
  refresh: (w: Data) => void;
}) {
  const [message, notify] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, query] = useState("");
  const [status, filter] = useState("Active");
  const [order, sort] = useState("Key");
  const [page, paginate] = useState(0);
  const [create, show] = useState(false);
  const params = new URLSearchParams(location.search);
  const auditPage = Number(params.get("page") || 0);
  const env = w.envs.find((e) => e.id === w.envId);
  const flag = w.flags.find((f) => f.id === params.get("id"));
  const admin = ["ADMIN", "OWNER"].includes(w.role);
  const edit = w.role !== "VIEWER";
  const orgPath = "organizations/" + w.orgId + "/";
  const save: Save = async (action, body) => {
    setBusy(true);
    notify("");
    setSecret("");
    try {
      const path =
        action.includes("/") || action === "organizations"
          ? action
          : "environments/" + w.envId + "/" + action;
      const result = await api<{
        id?: string;
        secret?: string;
        url?: string;
        code?: string;
      }>(path, body);
      if (result.code && result.url) {
        const form = document.createElement("form");
        form.method = "POST";
        form.target = "_blank";
        form.rel = "noopener";
        form.action = result.url + "/connect";
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = "code";
        input.value = result.code;
        form.append(input);
        document.body.append(form);
        form.submit();
        form.remove();
        return true;
      }
      if (action === "password") {
        navigate("/login");
        return true;
      }
      if (result.secret) setSecret(result.secret);
      if (action === "organizations") {
        navigate("/projects?org=" + result.id);
        return true;
      }
      if (action.endsWith("/projects")) {
        navigate("/overview?org=" + w.orgId);
        return true;
      }
      if (action === "flags") {
        navigate(link("flags") + "&id=" + result.id);
        return true;
      }
      refresh(await api<Data>("workspace" + location.search));
      notify("Changes saved");
      return true;
    } catch (e) {
      notify("Error · " + (e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const list = w.flags
    .filter(
      (f) =>
        (status === "All" ||
          (status === "Archived"
            ? f.archived
            : !f.archived &&
              (status === "Active" ||
                f.config.enabled === (status === "Enabled")))) &&
        [f.key, ...f.tags, f.description]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      order === "Key"
        ? a.key.localeCompare(b.key)
        : b.config.rollout - a.config.rollout,
    );
  const count = w.metrics.reduce((n, m) => n + m.count, 0);
  const title =
    screen === "flags" && flag
      ? flag.key
      : pages.find((p) => p[0] === screen)?.[1];
  const openStore = () => void save("handoff", {});
  return (
    <main className="content" aria-busy={busy}>
      {w.user.demo && (
        <div className="notice row">
          <span>Private demo · expires after 60 minutes</span>
          {env && (
            <button disabled={busy} onClick={openStore}>
              Open demo store <ArrowUpRight />
            </button>
          )}
        </div>
      )}
      {env?.killed && (
        <p role="alert">Emergency stop active · all flags return false.</p>
      )}
      {flag && <a href={link("flags")}>← Feature flags</a>}
      <div className="row heading">
        <h1>{title}</h1>
        {screen === "flags" && edit && !flag && env && (
          <button className="primary" onClick={() => show(!create)}>
            <Plus />
            {create ? "Cancel" : "New flag"}
          </button>
        )}
      </div>
      {message && (
        <div
          className="toast row"
          role={message.startsWith("Error") ? "alert" : "status"}
        >
          {message}
          <button aria-label="Dismiss" onClick={() => notify("")}>
            ×
          </button>
        </div>
      )}
      {!env && !["projects", "account", "team"].includes(screen) && (
        <section className="panel">
          <h2>Create a project to start shipping</h2>
          {admin ? (
            <a className="primary" href={link("projects")}>
              New project
            </a>
          ) : (
            <p>Ask an administrator to add a project.</p>
          )}
        </section>
      )}
      {screen === "projects" && (
        <div className="split">
          <section className="panel">
            <h2>Projects & environments</h2>
            {w.envs.map((e) => (
              <a
                key={e.id}
                className="line"
                href={"/overview?org=" + w.orgId + "&env=" + e.id}
              >
                {e.project} / {e.name}
              </a>
            ))}
          </section>
          {admin && (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void save(orgPath + "projects", {
                  name: field(e.currentTarget, "name"),
                });
              }}
            >
              <label>
                Project name
                <input name="name" required />
              </label>
              <button className="primary">Create project</button>
            </form>
          )}
        </div>
      )}
      {screen === "account" && (
        <div className="split">
          <section className="panel">
            <h2>{w.user.demo ? "Demo visitor" : w.user.email}</h2>
            <p>
              {w.role} · {w.orgs.find((o) => o.id === w.orgId)?.name}
            </p>
            {!w.user.demo && (
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(
                    "password",
                    Object.fromEntries(new FormData(event.currentTarget)),
                  );
                }}
              >
                <label>
                  Current password
                  <input
                    name="current"
                    type="password"
                    autoComplete="current-password"
                    minLength={12}
                    maxLength={128}
                    required
                  />
                </label>
                <label>
                  New password
                  <input
                    name="next"
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    required
                  />
                </label>
                <button disabled={busy}>
                  Change password and sign out everywhere
                </button>
              </form>
            )}
          </section>
          {!w.user.demo && (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void save("organizations", {
                  name: field(e.currentTarget, "name"),
                });
              }}
            >
              <label>
                Organization name
                <input required name="name" />
              </label>
              <button>Create organization</button>
            </form>
          )}
        </div>
      )}
      {screen === "team" && (
        <div className="split">
          <section className="panel">
            {admin && !w.user.demo && (
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(orgPath + "rename", {
                    name: field(event.currentTarget, "name"),
                  });
                }}
              >
                <label>
                  Organization name
                  <input
                    required
                    name="name"
                    defaultValue={w.orgs.find((o) => o.id === w.orgId)?.name}
                  />
                </label>
                <button>Rename organization</button>
              </form>
            )}
            {w.members.map((m) => (
              <div key={m.email} className="line row">
                {w.user.demo ? "Demo visitor" : m.email}
                <code>{m.role}</code>
              </div>
            ))}
          </section>
          {admin && !w.user.demo && (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                void save(
                  orgPath + "members",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <h2>Manage existing account</h2>
              <label>
                Registered email
                <input required type="email" name="email" />
              </label>
              <label>
                Access
                <select name="role">
                  {[
                    "VIEWER",
                    "DEVELOPER",
                    ...(w.role === "OWNER" ? ["ADMIN", "OWNER"] : []),
                    "REMOVE",
                  ].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <button className="primary">Update access</button>
            </form>
          )}
        </div>
      )}
      {env && (
        <>
          {screen === "overview" && (
            <>
              <p>
                {env.project} / {env.name}
              </p>
              <div className="stats">
                {[
                  ["Active flags", w.flags.filter((f) => !f.archived).length],
                  [
                    "Enabled",
                    w.flags.filter((f) => f.config.enabled && !f.archived)
                      .length,
                  ],
                  ["Evaluations · 30d", count],
                ].map(([k, n]) => (
                  <div key={k}>
                    {k}
                    <b>{n}</b>
                  </div>
                ))}
              </div>
              <div className="row heading">
                <h2>Feature flags</h2>
                <a href={link("flags")}>View all →</a>
              </div>
            </>
          )}
          {(screen === "overview" || screen === "flags") && !flag && (
            <>
              {create && (
                <form
                  className="panel stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    void save("flags", {
                      key: field(f, "key"),
                      description: field(f, "description"),
                      tags: split(field(f, "tags")),
                    });
                  }}
                >
                  <label>
                    Flag key
                    <input
                      name="key"
                      placeholder="checkout.redesign"
                      required
                    />
                  </label>
                  <label>
                    Description
                    <input name="description" />
                  </label>
                  <label>
                    Tags · comma-separated
                    <input name="tags" />
                  </label>
                  <button disabled={busy} className="primary">
                    Create flag
                  </button>
                </form>
              )}
              {screen === "flags" && (
                <div className="actions tools">
                  <input
                    type="search"
                    aria-label="Search flags"
                    placeholder="Search keys, descriptions or tags"
                    value={search}
                    onChange={(e) => {
                      query(e.target.value);
                      paginate(0);
                    }}
                  />
                  <select
                    aria-label="Filter flags"
                    value={status}
                    onChange={(e) => {
                      filter(e.target.value);
                      paginate(0);
                    }}
                  >
                    {["Active", "Enabled", "Disabled", "Archived", "All"].map(
                      (s) => (
                        <option key={s}>{s}</option>
                      ),
                    )}
                  </select>
                  <select
                    aria-label="Sort flags"
                    value={order}
                    onChange={(e) => sort(e.target.value)}
                  >
                    <option>Key</option>
                    <option>Rollout</option>
                  </select>
                </div>
              )}
              <section className="panel table">
                {list.length ? (
                  <>
                    <div className="flagrow labels">
                      <span>Flag key</span>
                      <span>Status</span>
                      <span>Rollout</span>
                      <span>Version</span>
                    </div>
                    {list
                      .slice(
                        page * 10,
                        page * 10 + (screen === "overview" ? 5 : 10),
                      )
                      .map((f) => (
                        <div className="flagrow" key={f.id}>
                          <a href={link("flags") + "&id=" + f.id}>
                            <strong>{f.key}</strong>
                            <small>{f.description || f.tags.join(" · ")}</small>
                          </a>
                          <button
                            className="switch"
                            disabled={!edit || busy || f.archived}
                            role="switch"
                            aria-label={"Enable " + f.key}
                            aria-checked={f.config.enabled}
                            onClick={() => {
                              if (
                                env.name !== "production" ||
                                confirm("Change production?")
                              )
                                void save("config", {
                                  flagId: f.id,
                                  version: f.version,
                                  config: {
                                    ...f.config,
                                    enabled: !f.config.enabled,
                                  },
                                });
                            }}
                          >
                            <i />
                            {f.archived
                              ? "Archived"
                              : f.config.enabled
                                ? "On"
                                : "Off"}
                          </button>
                          <div className="inline">
                            <meter
                              min="0"
                              max="10000"
                              value={f.config.rollout}
                              aria-label="Rollout"
                            />
                            {f.config.rollout / 100}%
                          </div>
                          <code>v{f.version}</code>
                        </div>
                      ))}
                  </>
                ) : (
                  <p>
                    {w.flags.length ? "No matching flags." : "No flags yet."}{" "}
                    {edit && screen === "overview" && (
                      <a href={link("flags")}>Manage flags →</a>
                    )}
                  </p>
                )}
              </section>
              {screen === "flags" && list.length > 10 && (
                <div className="row">
                  <button
                    disabled={page === 0}
                    onClick={() => paginate(page - 1)}
                  >
                    Previous
                  </button>
                  Page {page + 1}
                  <button
                    disabled={list.length <= 10 * (page + 1)}
                    onClick={() => paginate(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
          {flag && screen === "flags" && (
            <FlagEditor
              key={flag.id + flag.version}
              data={w}
              flag={flag}
              edit={edit}
              save={save}
            />
          )}
          {screen === "segments" && (
            <Segments data={w} save={save} edit={edit} />
          )}
          {screen === "playground" && <Playground data={w} />}
          {screen === "analytics" && <Analytics data={w} />}
          {screen === "audit" && (
            <Audit
              data={w}
              edit={edit}
              save={save}
              page={auditPage}
              link={link}
            />
          )}
          {screen === "settings" && (
            <div className="split">
              <section className="panel stack">
                <h2>{env.name}</h2>
                <p>
                  Emergency stop forces all flags in this environment to false
                  on subsequent evaluations.
                </p>
                {admin && (
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Change the emergency stop for " + env.name + "?",
                        )
                      )
                        void save("kill", { killed: !env.killed });
                    }}
                  >
                    {env.killed ? "Resume delivery" : "Stop all flags"}
                  </button>
                )}
              </section>
              {admin && (
                <section className="panel stack">
                  <h2>Server keys</h2>
                  <form
                    className="actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void save("keys", {
                        label: field(e.currentTarget, "label"),
                      });
                    }}
                  >
                    <input
                      aria-label="Key label"
                      required
                      name="label"
                      placeholder="Key label"
                    />
                    <button disabled={busy}>Issue key</button>
                  </form>
                  {secret && (
                    <div className="inset">
                      Copy now. Shown once.<pre>{secret}</pre>
                      <button onClick={() => setSecret("")}>Hide</button>
                    </div>
                  )}
                  {w.keys.map((k) => (
                    <div key={k.id} className="row">
                      <div>
                        {k.label}
                        <small>
                          {k.prefix}… ·{" "}
                          {k.last_used
                            ? new Date(k.last_used).toLocaleString()
                            : "Unused"}
                        </small>
                      </div>
                      {k.revoked_at ? (
                        "Revoked"
                      ) : (
                        <button
                          onClick={() => {
                            if (confirm("Revoke this key permanently?"))
                              void save("revoke", { id: k.id });
                          }}
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}
          {screen === "integration" && (
            <section className="panel stack">
              <h2>Server-side TypeScript</h2>
              <a href="/reference" rel="noopener" target="_blank">
                Browse OpenAPI reference ↗
              </a>
              <p>
                Add @releaseforge/sdk as a workspace dependency. Store an
                environment key in SDK_KEY on your server.
              </p>
              {admin && <a href={link("settings")}>Manage SDK keys →</a>}
              <pre>
                {'import { ReleaseForge } from "@releaseforge/sdk"\nconst client = new ReleaseForge({\n  baseUrl: "' +
                  location.origin +
                  '",\n  key: process.env.SDK_KEY!\n})\nawait client.boolean("' +
                  (w.flags[0]?.key || "checkout") +
                  '", {userId: "alice"}, false)'}
              </pre>
            </section>
          )}
        </>
      )}
    </main>
  );
}
