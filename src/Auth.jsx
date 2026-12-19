import React, { useState } from "react";
import {
  ArrowRight,
  KeyRound,
  Lock,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { api } from "./api";
import { ErrorBanner, Modal } from "./ui";

export function Login({ db, onLogin }) {
  const [role, setRole] = useState("admin");
  const [identifier, setIdentifier] = useState("admin@example.com");
  const [password, setPassword] = useState("relay-admin-demo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetId, setResetId] = useState("");
  const [resetMsg, setResetMsg] = useState("");

  const activeStaff = (db?.staff || []).filter((s) => s.active);

  async function submitLogin(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const session = await api.auth.login({ identifier, password, role });
      onLogin(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function quickSignIn(targetRole, idValue) {
    setError("");
    setBusy(true);
    try {
      const session = await api.auth.login({
        identifier: idValue,
        password: "demo-password",
        role: targetRole,
      });
      onLogin(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(e) {
    e.preventDefault();
    setResetMsg("");
    try {
      const res = await api.auth.requestPasswordReset(resetId);
      setResetMsg(res.message);
    } catch (err) {
      setResetMsg(err.message);
    }
  }

  return (
    <div className="authPage">
      <div className="authCard">
        <div className="authHeader">
          <img src="/relay.svg" alt="Relay CRM" />
          <div>
            <h1>Relay CRM</h1>
            <span className="muted">
              Enterprise Lead &amp; Telecaller Operations
            </span>
          </div>
        </div>

        <ErrorBanner message={error} />

        <form className="stack" onSubmit={submitLogin}>
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={role === "admin"}
              className={role === "admin" ? "selected" : ""}
              onClick={() => {
                setRole("admin");
                setIdentifier(db?.admin?.email || "admin@example.com");
              }}
            >
              Administrator
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === "telecaller"}
              className={role === "telecaller" ? "selected" : ""}
              onClick={() => {
                setRole("telecaller");
                setIdentifier(activeStaff[0]?.email || "priya@example.com");
              }}
            >
              Telecaller
            </button>
          </div>

          <label>
            Email or Employee ID
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                role === "admin"
                  ? "admin@example.com"
                  : "TC-101 or priya@example.com"
              }
            />
          </label>

          <label>
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </label>

          <div className="actions" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="link"
              onClick={() => {
                setResetId(identifier);
                setResetMsg("");
                setResetOpen(true);
              }}
            >
              <KeyRound size={14} /> Forgot password?
            </button>
            <button type="submit" className="primary" disabled={busy}>
              <Lock size={14} />
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>

        <div className="demoBox">
          <span className="muted" style={{ fontSize: 12 }}>
            Quick role access (Frontend simulated auth · Backend JWT required in
            production)
          </span>
          <div className="actions wrap">
            <button
              type="button"
              className="sm"
              disabled={busy}
              onClick={() =>
                quickSignIn("admin", db?.admin?.email || "admin@example.com")
              }
            >
              <UserCheck size={13} />
              Admin: {db?.admin?.name || "Aditya Kapoor"}
            </button>
            {activeStaff.slice(0, 2).map((s) => (
              <button
                type="button"
                key={s.id}
                className="sm"
                disabled={busy}
                onClick={() => quickSignIn("telecaller", s.id)}
              >
                {s.name} ({s.id})
              </button>
            ))}
          </div>
        </div>
      </div>

      {resetOpen && (
        <Modal title="Request password reset" close={() => setResetOpen(false)}>
          <form className="stack" onSubmit={submitReset}>
            <p className="muted" style={{ margin: 0 }}>
              Enter your registered email or Employee ID. Reset notifications
              are logged locally in this demo; production email delivery is
              handled by the backend service.
            </p>
            <label>
              Email or Employee ID
              <input
                required
                value={resetId}
                onChange={(e) => setResetId(e.target.value)}
                placeholder="TC-101 or name@example.com"
              />
            </label>
            {resetMsg && <div className="alertBanner success">{resetMsg}</div>}
            <div className="actions end">
              <button type="button" onClick={() => setResetOpen(false)}>
                Close
              </button>
              <button type="submit" className="primary">
                Send reset request
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function Forbidden({ session, onSwitchAdmin, onSignOut }) {
  return (
    <div className="panel pad" style={{ maxWidth: 560, margin: "40px auto" }}>
      <div className="stack">
        <div className="actions">
          <ShieldAlert size={22} color="#b91c1c" />
          <h2 style={{ margin: 0 }}>Access Restricted (403)</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Signed in as <strong>{session?.name}</strong> ({session?.role}).
          Administrator routes are protected and accessible only to users with
          the <code>admin</code> role. Telecallers can only view and update
          leads assigned to their account.
        </p>
        <div className="actions wrap">
          <a className="btn primary" href="#/telecaller">
            Return to Telecaller Workspace
          </a>
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
          {onSwitchAdmin && (
            <button type="button" className="link" onClick={onSwitchAdmin}>
              Switch to Administrator account
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
