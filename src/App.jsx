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
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "./api";
import {
  Avatar,
  Breadcrumbs,
  Context,
  ErrorBanner,
  LoadingState,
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
  const session = db?.session;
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
  const [toast, setToast] = useState("");
  const [sessionError, setSessionError] = useState("");
  const [actionError, setActionError] = useState("");
  const profileRef = useRef(null);

  async function reload() {
    setLoading(true);
    setLoadError("");
    try {
      const loaded = await api.load();
      setDb(loaded);
    } catch (e) {
      setDb(null);
      if (![401, 403].includes(e.status))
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
    if (session?.role !== "admin") return;
    if (!route.path || route.path === "login") location.hash = "#/overview";
    let active = true;
    async function verify() {
      if (document.hidden) return;
      try {
        const current = await api.auth.me();
        if (
          active &&
          (current.role !== "admin" || current.userId !== session.userId)
        )
          setDb(null);
      } catch (err) {
        if (active && [401, 403].includes(err.status))
          expireSession(err.status);
      }
    }
    const timer = setInterval(verify, 60000);
    window.addEventListener("focus", verify);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", verify);
    };
  }, [session, route.path]);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("relay-sidebar-collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  function expireSession(status) {
    setSessionError(
      status === 403
        ? "Administrator access is required. Sign in with an authorized account."
        : "Your administrator session expired. Sign in again.",
    );
    setDb(null);
  }

  async function save(change, message = "", onError) {
    if (!db) return null;
    setActionError("");
    try {
      const result = await change(db);
      try {
        const fresh = await api.load();
        setDb(fresh);
        if (message) setToast(message);
      } catch (e) {
        setDb(null);
        if ([401, 403].includes(e.status)) {
          setSessionError(
            "Changes saved. Sign in again to refresh your workspace.",
          );
        } else {
          setLoadError("Saved successfully. Reload to see the latest data.");
        }
      }
      return { result };
    } catch (e) {
      if ([401, 403].includes(e.status)) expireSession(e.status);
      else if (onError) onError(e);
      else setActionError(e.message || "Unable to save changes.");
      return null;
    }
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
      notify: setToast,
    }),
    [db, people, campaigns, byLead, route.params, session],
  );

  if (loading) {
    return <LoadingState label="Initializing Nexity CRM workspace…" />;
  }

  if (loadError) {
    return (
      <div className="pageContent" style={{ maxWidth: 520, marginTop: 48 }}>
        <ErrorBanner
          message={loadError || "Unable to load workspace."}
          onRetry={reload}
        />
      </div>
    );
  }

  const handleLogin = async () => {
    setSessionError("");
    setActionError("");
    location.hash = "#/overview";
    await reload();
  };

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } catch (e) {
      if (e.status !== 401) {
        setActionError(e.message);
        return;
      }
    }
    setDb(null);
    setActionError("");
    setProfileOpen(false);
    location.hash = "#/login";
  };

  if (!session) {
    return <Login onLogin={handleLogin} initialError={sessionError} />;
  }

  if (session.role !== "admin")
    return <Forbidden session={session} onSignOut={handleLogout} />;

  const s = stats(db.leads, db);
  const [section, detailId] = route.segments;

  const navItems = [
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
  ];

  const breadcrumbs = (() => {
    const base = [{ label: "Nexity CRM", href: url("overview") }];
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
          ? `${detailId} Â· ${byLead[detailId].name}`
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
            <a className="brandLogo" href={url("overview")}>
              <img src="/relay.svg" alt="" />
              <span className="brandMeta">
                <span>Nexity CRM</span>
                <small>Admin Portal</small>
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
            <div className="navGroupLabel">Operations</div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                (section || "overview") === item.id ||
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
                Administrator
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
              <span className="roleChip">Admin</span>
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
                    <small>Administrator</small>
                  </div>
                  <a
                    href={url("settings")}
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                  >
                    <SettingsIcon size={14} /> Workspace Settings
                  </a>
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

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}
    </Context.Provider>
  );
}
