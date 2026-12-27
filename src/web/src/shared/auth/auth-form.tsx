"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { startSession } from "@/shared/auth/session";
import { LogoMark } from "@/shared/brand/logo";
import { TileWall } from "@/shared/brand/tiles";
import { ThemeToggle } from "@/shared/theme/theme-toggle";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const body = mode === "signup" ? { username, password, display_name: displayName || undefined } : { username, password };
    const failure = await startSession(mode, body);
    setBusy(false);
    if (failure) return setError(failure);
    router.replace(destination);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 min-h-svh lg:grid-cols-[57fr_43fr]">
      <TileWall className="hidden h-svh w-full lg:sticky lg:top-0 lg:block dark:brightness-[.82]" />
      <div className="flex flex-col p-5">
        <ThemeToggle className="ml-auto" />
        <div className="m-auto w-full max-w-sm py-6">
          <LogoMark className="mb-5 size-13" />
          <h1 className="text-3xl font-medium tracking-tight">{mode === "login" ? "Sign in to FustatAI" : "Create your account"}</h1>
          <p className="mb-7 mt-1.5 text-muted-foreground">
            {mode === "login" ? "Build, test and run your agents." : "Everything you create stays private to your account."}
          </p>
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
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>No account yet? <Link href="/signup" className="font-medium text-primary underline-offset-4 hover:underline">Create one</Link></>
            ) : (
              <>Already have an account? <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
