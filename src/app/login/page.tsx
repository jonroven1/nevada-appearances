"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const { signInWithEmail, signInWithGoogle, configured } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setGoogleError(null);
    try {
      await signInWithEmail(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetMessage(null);
    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      setResetMessage(
        data.message ??
          "If an account exists for that email, we've sent password reset instructions."
      );
    } catch {
      setError("Couldn't send the request. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    setGoogleError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setGoogleError(err instanceof Error ? err.message : "Google sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  if (!configured) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-md px-4 py-16">
          <Card>
            <p className="text-sm text-navy-600">
              Firebase is not configured. Copy <code>.env.local.example</code> to{" "}
              <code>.env.local</code> and add your Firebase credentials.
            </p>
          </Card>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-16">
        <Card>
          <h1 className="text-2xl font-bold text-navy-900">Sign in</h1>
          <p className="mt-2 text-sm text-navy-600">
            Access your Nevada Appearances account. If you signed up with
            Google, use <span className="font-medium">Continue with Google</span>{" "}
            below — email/password will not work for that account.
          </p>
          {resetMode ? (
            <form onSubmit={handleResetRequest} className="mt-6 space-y-4">
              <p className="text-sm text-navy-600">
                Enter the email you sign in with and we&apos;ll send a link to
                reset your password.
              </p>
              <div>
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {resetMessage && (
                <p className="text-sm text-green-700">{resetMessage}</p>
              )}
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Sending..." : "Send reset link"}
              </Button>
              <button
                type="button"
                className="w-full text-center text-sm font-medium text-navy-800 hover:underline"
                onClick={() => {
                  setResetMode(false);
                  setError(null);
                }}
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    className="text-sm font-medium text-navy-800 hover:underline"
                    onClick={() => {
                      setResetMode(true);
                      setError(null);
                      setResetMessage(null);
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            </form>
          )}
          <div className="my-4 text-center text-sm text-navy-500">or</div>
          <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={loading}>
            Continue with Google
          </Button>
          {googleError && <p className="mt-2 text-sm text-red-600">{googleError}</p>}
          <p className="mt-6 text-center text-sm text-navy-600">
            No account?{" "}
            <Link href="/signup" className="font-medium text-navy-800 hover:underline">
              Sign up
            </Link>
          </p>
        </Card>
      </main>
      <Footer />
    </>
  );
}
