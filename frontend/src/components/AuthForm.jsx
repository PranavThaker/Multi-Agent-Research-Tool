import { useState } from "react";
import { supabase } from "../supabase.js";
import Icon from "./Icon.jsx";

const inputClass =
  "w-full rounded-base border border-outline-variant bg-surface-container-lowest px-3 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant transition-colors duration-100 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

export default function AuthForm({ onBack }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isLogin = mode === "login";

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const credentials = { email: email.trim(), password };
    const { data, error: authError } = isLogin
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signUp(credentials);
    setBusy(false);
    if (authError) {
      setError(authError.message);
    } else if (!isLogin && !data.session) {
      setNotice("Check your email to confirm your account, then log in.");
      setMode("login");
    }
    // On success with a session, App's auth listener swaps this page for the app.
  }

  function switchMode() {
    setMode(isLogin ? "signup" : "login");
    setError("");
    setNotice("");
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-gutter-md py-gutter-xl">
      <div className="flex w-full max-w-md flex-col gap-gutter-lg">
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start font-label text-label-md text-on-surface-variant hover:text-primary">
            <Icon name="arrow_back" size={16} />
            Back to sample reports
          </button>
        )}
        <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-on-primary" aria-hidden="true"><Icon name="travel_explore" size={20} /></span><span className="font-headline text-headline-md text-on-surface">AI Research Tool</span></div>

        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-display text-display-md-mobile text-balance text-on-surface sm:text-display-md">
            {isLogin ? "Welcome back." : "Start your research desk."}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {isLogin
              ? "Log in to run new research and reopen your saved reports."
              : "Create an account to keep every report in your private history."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface-variant">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface-variant">Password</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className={inputClass}
            />
          </label>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-base bg-error-container px-3 py-2 font-body text-body-sm text-on-error-container">
              <Icon name="error" size={16} className="mt-px text-error" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div role="status" className="flex items-start gap-2 rounded-base bg-success-container px-3 py-2 font-body text-body-sm text-on-success-container">
              <Icon name="check_circle" size={16} className="mt-px text-primary" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center rounded bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary transition-opacity duration-100 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Please wait…" : isLogin ? "Log in" : "Create account"}
          </button>
        </form>

        <p className="font-body text-body-md text-on-surface-variant">
          {isLogin ? "New here? " : "Already have an account? "}
          <button type="button" onClick={switchMode} className="text-primary underline underline-offset-2 hover:opacity-80">
            {isLogin ? "Create an account" : "Log in"}
          </button>
        </p>
      </div>
    </div>
  );
}
