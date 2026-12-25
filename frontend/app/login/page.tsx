"use client";

import { FormEvent, useEffect, useState } from "react";

import { getMe, login, toErrorMessage } from "@/lib/api";
import type { AuthUser } from "@/lib/types";


export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getMe()
      .then((response) => {
        window.location.href = routeForUser(response.user);
      })
      .catch(() => {
        // Staying on /login is the expected state when no session cookie exists.
      });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage("");
    try {
      const response = await login({ username, password });
      window.location.href = routeForUser(response.user);
    } catch (requestError) {
      setErrorMessage(toErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={handleSubmit}>
        <div>
          <p className="login-eyebrow">Research prototype</p>
          <h1>Log in</h1>
          <p className="login-copy">Use the account created for your study session.</p>
        </div>

        <label className="login-field">
          <span>Username</span>
          <input
            autoComplete="username"
            autoFocus
            maxLength={80}
            onChange={(event) => setUsername(event.target.value)}
            required
            type="text"
            value={username}
          />
        </label>

        <label className="login-field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            maxLength={200}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>

        {errorMessage && (
          <p className="login-error" role="alert">
            {errorMessage}
          </p>
        )}

        <button className="login-submit" disabled={submitting} type="submit">
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>
    </main>
  );
}

function routeForUser(user: AuthUser) {
  if (user.role === "admin") return "/x";
  return user.study_condition === "baseline" ? "/y" : "/x";
}
