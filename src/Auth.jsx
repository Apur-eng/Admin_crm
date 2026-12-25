import React, { useState } from "react";
import { ArrowRight, KeyRound, Lock, ShieldAlert } from "lucide-react";
import { api } from "./api";
import { ErrorBanner, Modal } from "./ui";

export function Login({ onLogin, initialError = "" }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetId, setResetId] = useState("");
  const [resetMsg, setResetMsg] = useState("");

  async function submitLogin(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const session = await api.auth.login({ identifier, password });
      await onLogin(session);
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
          <img src="/relay.svg" alt="Nexity CRM" />
          <div>
            <h1>Nexity CRM</h1>
            <span className="muted">Admin Login</span>
          </div>
        </div>

        <a className="link" href="https://crm.nexitytec.cloud/">
          Change portal
        </a>
        <ErrorBanner message={error} />

        <form className="stack" onSubmit={submitLogin}>
          <label>
            Email or Employee ID
            <input
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Registered email or employee ID"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </label>

          <div className="actions" style={{ justifyContent: "space-between" }}>
            {import.meta.env.VITE_SMTP_ENABLED === "true" ? (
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
            ) : (
              <small>Contact your administrator for password help.</small>
            )}
            <button type="submit" className="primary" disabled={busy}>
              <Lock size={14} />
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </div>

      {resetOpen && (
        <Modal title="Request password reset" close={() => setResetOpen(false)}>
          <form className="stack" onSubmit={submitReset}>
            <p className="muted" style={{ margin: 0 }}>
              Enter your registered email or Employee ID.
            </p>
            <label>
              Email or Employee ID
              <input
                required
                value={resetId}
                onChange={(e) => setResetId(e.target.value)}
                placeholder="Registered email or employee ID"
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

export function Forbidden({ session, onSignOut }) {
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
          <a
            className="btn primary"
            href="https://agent.crm.nexitytec.cloud/login"
          >
            Agent Login
          </a>
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
