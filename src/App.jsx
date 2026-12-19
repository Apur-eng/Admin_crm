import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as SettingsIcon,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { api, getStoredSession, storeSession } from "./api";
import {
  Avatar,
  Breadcrumbs,
  Context,
  ErrorBanner,
  LoadingState,
  Modal,
  url,
} from "./ui";
import { fmt, stats } from "./model";
import { Forbidden, Login } from "./Auth";
import { Dashboard } from "./Dashboard";
import { Assignment, LeadProfile, Leads } from "./Leads";
import { Import } from "./Import";
import { Team, TelecallerProfile } from "./Team";
import { FollowUps } from "./FollowUps";
import { Reports } from "./Reports";
import { ActivityLogs } from "./ActivityLogs";
import { Settings } from "./Settings";
import { TelecallerPortal } from "./TelecallerPortal";

function parseHash() {
  const raw = (location.hash || "").replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const segments = (pathPart || "").split("/").filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(queryPart || ""));
  return { segments, params, path: segments.join("/") };
}

export function App() {
  const [db, setDb] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [session, setSession] = useState(() => getStoredSession());
  const [route, setRoute] = useState(() => parseHash());
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("relay-sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [switchModal, setSwitchModal] = useState(false);
  const [toast, setToast] = useState("");
  const [actionError, setActionError] = useState("");
  const profileRef = useRef(null);

  async function reload() {
    setLoading(true);
    setLoadError("");
    try {
      const loaded = await api.load();
      setDb(loaded);
    } catch (e) {
      setLoadError(e.message || "Failed to load CRM database.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      setMobileOpen(false);
      setProfileOpen(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!session) return;
    if (!route.segments.length) {
      location.hash =
        session.role === "telecaller" ? "#/telecaller" : "#/overview";
    }
  }, [session, route.segments.length]);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("relay-sidebar-collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  async function save(change, message = "") {
    if (!db) return null;
    setActionError("");
    try {
      const res = await api.save(db.version, change);
      setDb(res.db);
      if (message) setToast(message);
      return res;
    } catch (e) {
      setActionError(e.message || "Unable to save changes.");
      return null;
    }
  }

  async function resetDemo() {
    const fresh = await api.resetDemoData();
    setDb(fresh);
    setToast("Demo database restored to initial 1,292 leads");
  }

  const people = useMemo(
    () => Object.fromEntries((db?.staff || []).map((s) => [s.id, s])),
    [db],
  );
  const campaigns = useMemo(
    () => Object.fromEntries((db?.campaigns || []).map((c) => [c.id, c])),
    [db],
  );
  const byLead = useMemo(
    () => Object.fromEntries((db?.leads || []).map((l) => [l.id, l])),
    [db],
  );

  const ctxValue = useMemo(
    () => ({
      db,
      people,
      campaigns,
      byLead,
      params: route.params,
      session,
      save,
      resetDemo,
      notify: setToast,
    }),
    [db, people, campaigns, byLead, route.params, session],
  );

  if (loading) {
    return <LoadingState label="Initializing Relay CRM workspace…" />;
  }

  if (loadError || !db) {
    return (
      <div className="pageContent" style={{ maxWidth: 520, marginTop: 48 }}>
        <ErrorBanner
          message={loadError || "Unable to load workspace."}
          onRetry={reload}
        />
      </div>
    );
  }

  const handleLogin = async (newSession) => {
    setSession(newSession);
    location.hash =
      newSession.role === "telecaller" ? "#/telecaller" : "#/overview";
    await reload();
  };

  const switchAccount = async (loginArgs, targetHash) => {
    const nextSession = await api.auth.login(loginArgs);
    setSession(nextSession);
    setSwitchModal(false);
    setActionError("");
    location.hash = targetHash;
    await reload();
  };

  const handleLogout = async () => {
    await api.auth.logout();
    setSession(null);
    setProfileOpen(false);
    location.hash = "#/login";
  };

  if (!session) {
    return <Login db={db} onLogin={handleLogin} />;
  }

  const s = stats(db.leads, db);
  const [section, detailId] = route.segments;

  const navItems =
    session.role === "admin"
      ? [
          {
            id: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            href: url("overview"),
          },
          { id: "leads", label: "All Leads", icon: Users, href: url("leads") },
          {
            id: "import",
            label: "Import Leads",
            icon: Upload,
            href: url("import"),
          },
          {
            id: "assignment",
            label: "Lead Assignment",
            icon: UserPlus,
            href: url("assignment"),
            badge: s.unassigned > 0 ? fmt(s.unassigned) : "",
          },
          {
            id: "team",
            label: "Telecaller Management",
            icon: UserCog,
            href: url("team"),
          },
          {
            id: "follow-ups",
            label: "Follow-ups",
            icon: CalendarClock,
            href: url("follow-ups"),
            badge: s.overdue > 0 ? fmt(s.overdue) : "",
            badgeWarn: s.overdue > 0,
          },
          {
            id: "reports",
            label: "Reports & Analytics",
            icon: BarChart3,
            href: url("reports"),
          },
          {
            id: "activity",
            label: "Activity Logs",
            icon: Activity,
            href: url("activity"),
          },
          {
            id: "settings",
            label: "Settings",
            icon: SettingsIcon,
            href: url("settings"),
          },
        ]
      : [
          {
            id: "telecaller",
            label: "My Leads & Calls",
            icon: UserCheck,
            href: url("telecaller"),
          },
        ];

  const breadcrumbs = (() => {
    if (session.role === "telecaller") {
      return [{ label: "Relay CRM" }, { label: "Telecaller Workspace" }];
    }
    const base = [{ label: "Relay CRM", href: url("overview") }];
    const labels = {
      overview: "Overview",
      leads: "All Leads",
      import: "Import Leads",
      assignment: "Lead Assignment",
      team: "Telecaller Management",
      "follow-ups": "Follow-ups",
      reports: "Reports & Analytics",
      activity: "Activity Logs",
      settings: "Settings",
      campaigns: "All Leads",
    };
    const page = section || "overview";
    if (detailId && page === "leads") {
      base.push({ label: "All Leads", href: url("leads") });
      base.push({
        label: byLead[detailId]
          ? `${detailId} · ${byLead[detailId].name}`
          : detailId,
      });
    } else if (detailId && page === "team") {
      base.push({ label: "Telecaller Management", href: url("team") });
      base.push({
        label: people[detailId]
          ? `${people[detailId].name} (${detailId})`
          : detailId,
      });
    } else {
      base.push({ label: labels[page] || "Overview" });
    }
    return base;
  })();

  function renderRoute() {
    if (session.role === "telecaller") {
      if (!section || section === "telecaller") {
        return <TelecallerPortal />;
      }
      return (
        <Forbidden
          session={session}
          onSignOut={handleLogout}
          onSwitchAdmin={() =>
            switchAccount(
              {
                identifier: db.admin.email,
                password: "demo-password",
                role: "admin",
              },
              "#/overview",
            )
          }
        />
      );
    }

    switch (section) {
      case undefined:
      case "":
      case "overview":
        return <Dashboard />;
      case "leads":
        return detailId ? <LeadProfile id={detailId} /> : <Leads />;
      case "campaigns":
        return <Leads key={"campaign-" + detailId} />;
      case "import":
        return <Import />;
      case "assignment":
        return <Assignment />;
      case "team":
        return detailId ? <TelecallerProfile id={detailId} /> : <Team />;
      case "follow-ups":
        return <FollowUps />;
      case "reports":
        return <Reports />;
      case "activity":
        return <ActivityLogs />;
      case "settings":
        return <Settings />;
      case "telecaller":
        return (
          <div className="panel pad stack">
            <h2 style={{ margin: 0 }}>Telecaller Workspace Preview</h2>
            <p className="muted" style={{ margin: 0 }}>
              You are currently signed in as Administrator ({session.name}).
              Switch to an active telecaller account to operate the telecaller
              portal.
            </p>
            <div className="actions">
              <button
                type="button"
                className="primary"
                onClick={() => setSwitchModal(true)}
              >
                Switch to Telecaller Account
              </button>
              <a className="btn" href={url("overview")}>
                Return to Overview
              </a>
            </div>
          </div>
        );
      default:
        return <Dashboard />;
    }
  }

  return (
    <Context.Provider value={ctxValue}>
      <div
        className={`appShell ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobileOpen" : ""}`}
      >
        <div
          className="sidebarBackdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        <aside className="sidebar" aria-label="Primary navigation">
          <div className="brandBar">
            <a
              className="brandLogo"
              href={url(session.role === "admin" ? "overview" : "telecaller")}
            >
              <img src="/relay.svg" alt="" />
              <span className="brandMeta">
                <span>Relay CRM</span>
                <small>
                  {session.role === "admin"
                    ? "Admin Portal"
                    : "Telecaller Desk"}
                </small>
              </span>
            </a>
            <button
              type="button"
              className="icon desktopCollapseBtn"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggleCollapse}
            >
              {collapsed ? (
                <PanelLeftOpen size={16} />
              ) : (
                <PanelLeftClose size={16} />
              )}
            </button>
          </div>

          <nav className="sidebarNav">
            {session.role === "admin" && (
              <div className="navGroupLabel">Operations</div>
            )}
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                (section ||
                  (session.role === "admin" ? "overview" : "telecaller")) ===
                  item.id ||
                (item.id === "leads" && section === "campaigns");
              return (
                <a
                  key={item.id}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`navItem ${isActive ? "active" : ""}`}
                >
                  <Icon size={16} />
                  <span className="navLabel">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`navBadge ${item.badgeWarn ? "warn" : ""}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>

          <div className="sidebarFooter">
            <Avatar name={session.name} />
            <div className="sidebarFooterMeta" style={{ minWidth: 0 }}>
              <div
                className="strong"
                style={{
                  fontSize: 12.5,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {session.name}
              </div>
              <div className="muted" style={{ fontSize: 11 }}>
                {session.role === "admin" ? "Administrator" : session.userId}
              </div>
            </div>
          </div>
        </aside>

        <div className="mainWrap">
          <header className="topbar">
            <div className="topbarLeft">
              <button
                type="button"
                className="icon mobileMenuBtn"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={18} />
              </button>
              <Breadcrumbs items={breadcrumbs} />
            </div>

            <div className="topbarRight" ref={profileRef}>
              <span className="roleChip">
                {session.role === "admin" ? "Admin" : "Telecaller"}
              </span>
              <button
                type="button"
                className="profileTrigger"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((v) => !v)}
              >
                <Avatar name={session.name} />
                <span className="profileTriggerName">
                  {session.name}
                  <span className="profileTriggerRole">{session.email}</span>
                </span>
                <ChevronDown size={14} className="muted" />
              </button>

              {profileOpen && (
                <div className="profileMenu" role="menu">
                  <div className="profileMenuHeader">
                    <strong>{session.name}</strong>
                    <small>
                      {session.role === "admin"
                        ? "Administrator"
                        : `Telecaller · ${session.userId}`}
                    </small>
                  </div>
                  {session.role === "admin" && (
                    <a
                      href={url("settings")}
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                    >
                      <SettingsIcon size={14} /> Workspace Settings
                    </a>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      setSwitchModal(true);
                    }}
                  >
                    <UserCheck size={14} /> Switch Role / Account
                  </button>
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </header>

          <main className="pageContent">
            <ErrorBanner message={actionError} onRetry={reload} />
            {renderRoute()}
          </main>
        </div>
      </div>

      {switchModal && (
        <Modal
          title="Switch user account (Demo)"
          close={() => setSwitchModal(false)}
        >
          <div className="stack">
            <p className="muted" style={{ margin: 0 }}>
              Switch between Administrator and active Telecaller accounts to
              verify shared data updates and role-based route protection.
            </p>
            <button
              type="button"
              className="primary"
              onClick={() =>
                switchAccount(
                  {
                    identifier: db.admin.email,
                    password: "demo-password",
                    role: "admin",
                  },
                  "#/overview",
                )
              }
            >
              Sign in as Admin: {db.admin.name}
            </button>
            <div className="stack" style={{ gap: 6 }}>
              <strong style={{ fontSize: 12.5 }}>Active Telecallers</strong>
              {db.staff
                .filter((p) => p.active)
                .map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    style={{ justifyContent: "space-between" }}
                    onClick={() =>
                      switchAccount(
                        {
                          identifier: p.id,
                          password: "demo-password",
                          role: "telecaller",
                        },
                        "#/telecaller",
                      )
                    }
                  >
                    <span>{p.name}</span>
                    <span className="mono muted">{p.id}</span>
                  </button>
                ))}
            </div>
          </div>
        </Modal>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}
    </Context.Provider>
  );
}
