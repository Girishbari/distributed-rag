"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest, ApiError } from "../api-client";
import { Crosshair } from "../crosshair";

type Mode = "signin" | "signup";

export default function SignInPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      await apiRequest(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      router.replace("/");
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : "Could not reach the server. Try again.");
      setIsSubmitting(false);
    }
  }

  const isSignUp = mode === "signup";

  return (
    <main className="title-page">
      <div className="title-block">
        <div className="title-rule">
          <Crosshair />
        </div>
        <h1>distributed-rag</h1>
        <p className="title-lede">
          Ask questions about your own documents. Every answer shows the page and the exact words it came from, or says
          it was not found.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <h2 className="apparatus form-title">
            {isSignUp ? "Create an account" : "Sign in"}
          </h2>
          <label className="form-field">
            <span className="apparatus">Email</span>
            <input className="ruled-input" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="form-field">
            <span className="apparatus">Password</span>
            <input
              className="ruled-input"
              name="password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              minLength={8}
              required
            />
          </label>
          {errorMessage && (
            <p className="form-error" role="alert">
              {errorMessage}
            </p>
          )}
          <div className="form-footer">
            <button className="ruled-button primary apparatus" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "One moment" : isSignUp ? "Create account" : "Sign in"}
            </button>
            <button
              className="text-button apparatus"
              type="button"
              onClick={() => {
                setMode(isSignUp ? "signin" : "signup");
                setErrorMessage("");
              }}
            >
              {isSignUp ? "I have an account" : "Create an account"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
