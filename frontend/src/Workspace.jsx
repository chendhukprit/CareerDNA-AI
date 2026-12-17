import { LayoutDashboard } from "lucide-react";
import { recommendation, compareRecommendations } from "./recommendations";
import {
  useMemo,
  useCallback,
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
} from "react";
import { Introduction, Skeleton } from "./Identity";
import {
  Sun,
  X,
  CheckCircle2,
  FileText,
  ClipboardList,
  Route,
  ChartColumn,
  Briefcase,
  CircleHelp,
  Settings,
  PanelLeft,
  Moon,
  ChevronDown,
} from "lucide-react";
import { api, plan, filterItems, today, trends } from "./logic";
import { suggest } from "./guidance";
import "./workspace.css";
import "./insights.css";
import "./journey.css";
const Core = lazy(() => import("./Core"));
const Profile = lazy(() => import("./Tools"));
const Resume = lazy(() => import("./ResumeAnalyzer"));
const Opportunities = lazy(() => import("./Discovery"));
const pages = [
  "Resume Intelligence",
  "Career Assessment",
  "Career Roadmap",
  "Skill Demand",
  "Opportunities",
  "CareerDNA Support",
  "Profile & Settings",
  "Dashboard",
];
const icons = [
  FileText,
  ClipboardList,
  Route,
  ChartColumn,

  Briefcase,
  CircleHelp,
  Settings,
  LayoutDashboard,
];
import BrandLogo from "./BrandLogo";
const legal = (
  <div className="legal">
    <details>
      <summary>Privacy policy</summary>We store account details, password
      hashes, profile details, résumé filename, skill selections, quiz results
      and learning progress on this server. Your account saves a private
      extracted text preview until replacement or deletion. Original PDFs are
      processed transiently. When you send a request, the displayed AI provider
      receives your message and selected context. Google may use Gemini
      free-tier inputs and outputs to improve its products. Do not submit
      sensitive information. OpenAI may retain prompts under provider terms.
      Ollama is accessed through the configured server and may use remote
      services depending on its configuration. Email recovery sends a code
      through the configured mail provider. A session cookie keeps you signed in
      for up to seven days. Delete your account in Profile. Old browser data and
      prior uploads are separate.
    </details>
    <details>
      <summary>Terms</summary>Use permitted materials only. Verify
      opportunities, fees and eligibility at the original source. Guidance and
      keyword matches cannot guarantee selection. Review AI drafts before use.
      Verification quizzes are indicative study checks only.
    </details>
  </div>
);
function Welcome({ enter }) {
  const [mode, set] = useState(""),
    [visible, show] = useState(false),
    [address, remember] = useState(""),
    [notice, inform] = useState(""),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  const reg = mode === "register";
  function switchMode(next) {
    set(next);
    show(false);
    error("");
    inform("");
    if (!next) remember("");
  }
  return (
    <div className="welcome">
      <div className="publicBar">
        <BrandLogo />
        <button
          className="quiet"
          disabled={busy}
          onClick={() => {
            switchMode(mode ? "" : "login");
          }}
        >
          {mode ? "Back to home" : "Sign in"}
        </button>
      </div>
      {!mode ? (
        <Introduction choose={switchMode} />
      ) : (
        <div className="auth">
          <form
            aria-busy={busy}
            key={mode}
            className="box"
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              error("");
              inform("");
              try {
                if (mode === "recover" || mode === "reset") {
                  await api(mode, Object.fromEntries(new FormData(e.target)));
                  switchMode(mode === "recover" ? "reset" : "login");
                  inform(
                    mode === "recover"
                      ? "If registered, check your email for a code valid for 15 minutes."
                      : "Password updated. Sign in again.",
                  );
                  return;
                }
                enter(
                  await api(mode, Object.fromEntries(new FormData(e.target))),
                  reg,
                );
              } catch (ex) {
                error(ex.message);
              } finally {
                wait(false);
              }
            }}
          >
            <h2>
              {reg
                ? "Create your workspace"
                : mode === "login"
                  ? "Welcome back"
                  : "Reset password"}
            </h2>
            {reg && (
              <label>
                Name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength="80"
                />
              </label>
            )}
            <label>
              Email
              <input
                autoComplete="email"
                name="email"
                type="email"
                required
                value={address}
                onChange={(e) => remember(e.target.value)}
                readOnly={busy || mode === "reset"}
              />
            </label>
            {mode === "reset" && (
              <label>
                Reset code
                <input name="code" required autoComplete="one-time-code" />
              </label>
            )}
            {mode !== "recover" && (
              <>
                <label>
                  {mode === "reset" ? "New password" : "Password"} · 12+
                  characters
                  <input
                    name="password"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    type={visible ? "text" : "password"}
                    required
                    minLength="12"
                    maxLength="128"
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() => show(!visible)}
                  />{" "}
                  Show password
                </label>
              </>
            )}
            <p role="status" className="noticeText">
              {notice}
            </p>
            <p role="alert">{err}</p>
            <button disabled={busy}>
              {reg
                ? "Register"
                : mode === "recover"
                  ? "Email reset code"
                  : mode === "reset"
                    ? "Update password"
                    : "Sign in"}
            </button>
            {mode === "reset" && (
              <button
                className="link"
                type="button"
                disabled={busy}
                onClick={() => switchMode("recover")}
              >
                Request another code
              </button>
            )}
            {mode === "login" && (
              <button
                className="link"
                type="button"
                disabled={busy}
                onClick={() => {
                  switchMode("recover");
                }}
              >
                Forgot password?
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="link"
              onClick={() => {
                switchMode(reg || mode !== "login" ? "login" : "register");
              }}
            >
              {reg || mode !== "login" ? "Sign in" : "Create account"}
            </button>
          </form>
        </div>
      )}
      {legal}
    </div>
  );
}
export default function Workspace({
  Assessment,

  library,
}) {
  const [account, set] = useState(),
    [page, select] = useState("Resume Intelligence"),
    [selectedRecord, focusRecord] = useState(""),
    [err, error] = useState(""),
    [collapsed, toggle] = useState(false),
    [dark, theme] = useState(false),
    [saving, wait] = useState(false),
    [panel, open] = useState(""),
    [feed, load] = useState({});
  const [saved, announce] = useState(false);
  const [mobile, resize] = useState(
    () => matchMedia("(max-width:900px)").matches,
  );
  const menu = useRef(),
    heading = useRef(),
    trigger = useRef();
  useEffect(() => {
    const media = matchMedia("(max-width:900px)");
    function change() {
      resize(media.matches);
      toggle(false);
    }
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => announce(false), 2400);
    return () => clearTimeout(t);
  }, [saved]);
  useEffect(() => {
    if (mobile && collapsed) menu.current?.querySelector("button")?.focus();
  }, [collapsed, mobile]);
  useEffect(() => {
    function close(e) {
      if (e.type === "keydown") {
        if (mobile && collapsed && e.key === "Tab") {
          const items = menu.current.querySelectorAll(
            "button, summary, a[href]",
          );
          const first = items[0],
            last = items[items.length - 1];
          if (e.shiftKey && e.target === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && e.target === last) {
            e.preventDefault();
            first.focus();
          }
          return;
        }
        if (e.key !== "Escape") return;
        if (mobile && collapsed) {
          toggle(false);
          requestAnimationFrame(() => trigger.current?.focus());
        } else if (panel)
          document.querySelector('[data-panel="' + panel + '"]')?.focus();
        open("");
      } else if (!e.target.closest("header,.drawer,.float")) {
        open("");
      }
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [mobile, collapsed, panel]);
  useEffect(() => {
    document.title = account ? page + " · CareerDNA AI" : "CareerDNA AI";
  }, [account, page]);
  const ref = useRef(),
    queue = useRef(Promise.resolve());
  function go(name, record = "") {
    focusRecord(record);
    select(name);
    requestAnimationFrame(() =>
      heading.current?.focus({ preventScroll: true }),
    );
    open("");
    if (innerWidth <= 900) toggle(false);
    window.scrollTo(0, 0);
  }
  function enter(data) {
    ref.current = data;
    set(data);
    theme(false);
    error("");
    go("Resume Intelligence");
    load({});
  }
  const signed = !!account;
  const fetching = useRef(false);
  const refresh = useCallback(async () => {
    if (fetching.current || !ref.current) return;
    const owner = ref.current;
    fetching.current = true;
    load((old) => ({ ...old, loading: true }));
    try {
      const result = await api("sources");
      if (ref.current === owner) load(result);
    } catch {
      if (ref.current === owner)
        load((old) => ({ ...old, error: true, loading: false }));
    } finally {
      fetching.current = false;
    }
  }, []);
  const day = today();
  const polling = feed.opportunities?.checking
    ? 4000
    : !feed.registry || feed.registry.some((r) => r.status === "Updating")
      ? 30000
      : 900000;
  useEffect(() => {
    if (!signed) return;
    const first = setTimeout(refresh, 0);
    return () => clearTimeout(first);
  }, [signed, refresh]);
  useEffect(() => {
    if (!signed) return;
    const timer = setInterval(refresh, polling);
    return () => clearInterval(timer);
  }, [signed, refresh, polling]);
  const summary = useMemo(
    () => trends(feed.items || [], 1, day),
    [feed.items, day],
  );
  const picks = useMemo(() => {
    if (!account) return {};
    const current = plan({
      ...account.state,
      profile: {
        ...account.state.profile,
        Role:
          account.state.profile.Role || suggest(account.state, summary)[0].role,
      },
    });
    const choices = {};
    for (const row of filterItems(
      feed.opportunities?.items || [],
      "",
      "",
      "",
      day,
    )) {
      if (account.state.dismissed?.includes(row.Link)) continue;
      const candidate = {
        ...row,
        ...recommendation(row, current, account.state),
      };
      if (candidate.priority < 0) continue;
      if (
        !choices[row.Type] ||
        compareRecommendations(candidate, choices[row.Type]) < 0
      )
        choices[row.Type] = candidate;
    }
    return choices;
  }, [account, feed.opportunities, day, summary]);
  useEffect(() => {
    api("me")
      .then((data) => enter(data))
      .catch((e) => {
        if (e.status === 401) set(null);
        else error("Backend unavailable. Check Flask and retry.");
      });
  }, []);
  function save(change) {
    const active = ref.current;
    active.state = { ...active.state, ...change };
    set({ ...active });
    announce(false);
    wait(true);
    const next = queue.current
      .then(async () => {
        if (active.failed) return;
        try {
          const res = await api(
            "me",
            { state: active.state, version: active.version },
            "PUT",
          );
          active.version = res.version;
        } catch (e) {
          active.failed = true;
          error("Changes unsaved. " + e.message);
        }
      })
      .finally(() => {
        if (queue.current === next) {
          wait(false);
          announce(!active.failed);
        }
      });
    queue.current = next;
  }
  if (account === undefined)
    return (
      <div className="wrap">
        {err ? (
          <button onClick={() => location.reload()}>{err}</button>
        ) : (
          <Skeleton />
        )}
      </div>
    );
  if (!account) return <Welcome enter={enter} />;
  const s = account.state,
    p = s.profile,
    suggestions = suggest(s, summary),
    model = plan({
      ...s,
      profile: { ...p, Role: p.Role || suggestions[0].role },
    });
  const props = {
    s,
    p,
    go,
    save: (change) => {
      if (ref.current?.state === s) save(change);
    },
    model,
    library,
    page,
    selectedRecord,
    feed:
      page === "Skill Demand"
        ? feed
        : { ...feed, items: feed.opportunities?.items || [] },
    refresh,
    summary,
    picks,
    suggestions,
    checked: (skill, result) => {
      const active = ref.current;
      if (active && active.state.profile === p) {
        active.state = {
          ...active.state,
          checks: { ...active.state.checks, [skill]: result },
        };
        set({ ...active });
      }
    },
    leave: () => enter(null),
  };
  return (
    <div
      className={"shell " + (collapsed ? "flip " : "") + (dark ? "dark" : "")}
    >
      <a className="skip" href="#content" inert={mobile && collapsed}>
        Skip to content
      </a>
      {mobile && collapsed && (
        <div
          className="veil"
          onClick={() => {
            toggle(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
        />
      )}
      <div
        ref={menu}
        id="navigation"
        aria-label="Workspace navigation"
        role={mobile && collapsed ? "dialog" : "complementary"}
        aria-modal={mobile && collapsed ? true : undefined}
      >
        {mobile && (
          <button
            aria-label="Close menu"
            className="close"
            onClick={() => {
              toggle(false);
              requestAnimationFrame(() => trigger.current?.focus());
            }}
          >
            <X />
          </button>
        )}
        <BrandLogo />
        <nav aria-label="Workspace">
          {pages.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        {legal}
      </div>
      <main inert={mobile && collapsed}>
        <header>
          <button
            ref={trigger}
            aria-controls="navigation"
            aria-expanded={mobile ? collapsed : !collapsed}
            title="Toggle navigation"
            aria-label="Menu"
            onClick={() => {
              open("");
              toggle(!collapsed);
            }}
          >
            <PanelLeft />
          </button>
          {mobile && <BrandLogo compact />}
          <button
            title="Switch appearance"
            aria-pressed={dark}
            aria-label="Theme"
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            title="Account"
            data-panel="user"
            aria-expanded={panel === "user"}
            aria-label="Account"
            onClick={() => {
              open(panel === "user" ? "" : "user");
            }}
          >
            <b>{p.Name?.[0]}</b>
            <ChevronDown />
          </button>
          {panel === "user" && (
            <div className="pop">
              <button onClick={() => go("Profile & Settings")}>
                Account settings
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  api("logout", {})
                    .then(() => enter(null))
                    .catch(() => location.reload())
                }
              >
                Sign out
              </button>
            </div>
          )}
        </header>
        <div className="wrap" key={page + selectedRecord}>
          <div className="status" role="status">
            {saving ? (
              "Saving…"
            ) : saved ? (
              <>
                <CheckCircle2 /> Changes saved
              </>
            ) : null}
          </div>
          <h1 id="content" ref={heading} tabIndex="-1">
            {page === "Dashboard"
              ? !s.resume && !s.assessment
                ? "Welcome to CareerDNA AI"
                : "Welcome, " + p.Name
              : selectedRecord === "onboarding"
                ? "Let’s build your plan"
                : page}
          </h1>

          {err && (
            <p role="alert">
              {err}{" "}
              <button onClick={() => location.reload()}>
                Reload saved data
              </button>
            </p>
          )}
          <Suspense fallback={<Skeleton />}>
            {page === "Career Assessment" ? (
              <>
                <Assessment initial={s.assessment} {...props} />
              </>
            ) : page === "Resume Intelligence" ? (
              <Resume {...props} />
            ) : page === "Opportunities" ? (
              <Opportunities {...props} />
            ) : page === "Profile & Settings" ? (
              <Profile {...props} />
            ) : (
              <Core {...props} />
            )}
          </Suspense>
        </div>
      </main>
    </div>
  );
}
