import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/AuthContext";
import { authErrorMessage } from "@/lib/authErrors";

const MIN_PASSWORD = 8;

const GoogleIcon = () => (
  <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8.1z" />
    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1V17A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7H2.1a11 11 0 0 0 0 10l3.7-2.8z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.1A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" />
  </svg>
);

const Field = ({ label, ...props }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-medium text-foreground">{label}</span>
    <Input className="h-11" required {...props} />
  </label>
);

export default function Login() {
  const navigate = useNavigate();
  const { user, isLoginReady, signIn, signUp, signInWithGoogle, resetPassword, signOut } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const run = async (action, onDone) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      onDone?.();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const email = form.email.trim();
    if (isSignUp) {
      run(
        () => signUp(form.name.trim(), email, form.password),
        () => setNotice("Your account is ready. We sent a link to confirm your email.")
      );
    } else {
      run(() => signIn(email, form.password), () => navigate("/"));
    }
  };

  const handleReset = () => {
    const email = form.email.trim();
    if (!email) {
      setError("Type your email first, then press Forgot password.");
      return;
    }
    run(
      () => resetPassword(email),
      () => setNotice("If this email has an account, a reset link is on its way.")
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ChevronLeft className="h-4 w-4" />
          Back to home
        </Link>

        <Card className="shadow-sm">
          <CardContent className="p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                <Heart className="w-6 h-6 text-primary" />
              </div>
              <h1 className="text-xl font-semibold text-foreground">
                {user ? "Your account" : isSignUp ? "Create your account" : "Sign in to MediClear"}
              </h1>
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-foreground">
                {notice}
              </p>
            )}

            {!isLoginReady ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Accounts are not switched on yet. You can use everything in MediClear without one. Your reports stay in this browser.
                </p>
                <Button className="w-full h-11" onClick={() => navigate("/")}>
                  Explain a report
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            ) : user ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Signed in as <span className="font-medium text-foreground">{user.email}</span>
                </p>
                <Button variant="outline" className="w-full h-11" disabled={busy} onClick={() => run(signOut)}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {isSignUp && <Field label="Your name" autoComplete="name" value={form.name} onChange={update("name")} />}
                  <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={update("email")} />
                  <Field
                    label={isSignUp ? `Password (at least ${MIN_PASSWORD} characters)` : "Password"}
                    type="password"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    minLength={isSignUp ? MIN_PASSWORD : undefined}
                    value={form.password}
                    onChange={update("password")}
                  />
                  <Button type="submit" className="w-full h-11" disabled={busy}>
                    {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {isSignUp ? "Create account" : "Sign in"}
                  </Button>
                </form>

                <Button variant="outline" className="w-full h-11" disabled={busy} onClick={() => run(signInWithGoogle, () => navigate("/"))}>
                  <GoogleIcon />
                  Continue with Google
                </Button>

                <div className="flex justify-between text-sm">
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => {
                      setIsSignUp(!isSignUp);
                      setError("");
                      setNotice("");
                    }}
                  >
                    {isSignUp ? "I have an account" : "Create an account"}
                  </button>
                  {!isSignUp && (
                    <button type="button" className="text-muted-foreground hover:underline" onClick={handleReset}>
                      Forgot password?
                    </button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
