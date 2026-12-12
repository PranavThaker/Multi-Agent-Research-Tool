import { useState } from "react";
import { supabase } from "../supabase.js";

export default function AuthForm() {
  const [mode, setMode] = useState("login"); // login | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    const credentials = { email: email.trim(), password };
    const { data, error: authError } =
      mode === "login"
        ? await supabase.auth.signInWithPassword(credentials)
        : await supabase.auth.signUp(credentials);

    setBusy(false);
    if (authError) {
      setError(authError.message);
    } else if (mode === "signup" && !data.session) {
      // Email confirmation is enabled in Supabase: the user must confirm first.
      setNotice("Account created. Check your email to confirm it, then log in.");
      setMode("login");
    }
    // On success with a session, App's auth listener switches to the main view.
  }

  const isLogin = mode === "login";

  return (
    <form className="card auth-form" onSubmit={handleSubmit}>
      <h2>{isLogin ? "Log in" : "Create an account"}</h2>

      <label htmlFor="email">Email</label>
      <input
        id="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <label htmlFor="password">Password</label>
      <input
        id="password"
        type="password"
        autoComplete={isLogin ? "current-password" : "new-password"}
        required
        minLength={6}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {!isLogin && <p className="hint">At least 6 characters.</p>}

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {notice && <div className="notice">{notice}</div>}

      <button type="submit" disabled={busy}>
        {busy ? "Please wait…" : isLogin ? "Log in" : "Sign up"}
      </button>

      <p className="switch">
        {isLogin ? "No account yet? " : "Already have an account? "}
        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(isLogin ? "signup" : "login");
            setError("");
            setNotice("");
          }}
        >
          {isLogin ? "Sign up" : "Log in"}
        </button>
      </p>
    </form>
  );
}
