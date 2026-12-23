"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { startSession } from "@/shared/auth/session";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/hub";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy("form");
    setError(null);
    const body = mode === "signup" ? { username, password, display_name: displayName || undefined } : { username, password };
    const failure = await startSession(mode, body);
    setBusy(null);
    if (failure) return setError(failure);
    router.replace(destination);
    router.refresh();
  }

  async function demo() {
    setBusy("demo");
    setError(null);
    const failure = await startSession("demo");
    setBusy(null);
    if (failure) return setError(failure);
    router.replace(destination);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <img src="/logo.svg" alt="" className="mx-auto mb-2 h-10 w-10" />
          <CardTitle className="text-xl">{mode === "login" ? "Sign in to FustatAI" : "Create your account"}</CardTitle>
          <CardDescription>
            {mode === "login" ? "Build, test and run your agents." : "Everything you create stays private to your account."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="display_name">Display name (optional)</Label>
                <Input id="display_name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={mode === "signup" ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {mode === "signup" && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy !== null}>
              {busy === "form" && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="mt-6 space-y-3 text-center text-sm">
            <button type="button" onClick={demo} disabled={busy !== null} className="font-medium text-primary underline-offset-4 hover:underline">
              {busy === "demo" ? "Opening the demo…" : "Continue as demo user"}
            </button>
            <p className="text-xs text-muted-foreground">The demo account is shared, so anyone can see and edit it.</p>
            <p className="text-muted-foreground">
              {mode === "login" ? (
                <>No account yet? <Link href="/signup" className="text-primary underline-offset-4 hover:underline">Create one</Link></>
              ) : (
                <>Already have an account? <Link href="/login" className="text-primary underline-offset-4 hover:underline">Sign in</Link></>
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
