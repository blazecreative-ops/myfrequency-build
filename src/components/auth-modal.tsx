"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useToast } from "@/hooks/use-toast";

export function AuthModal({
  onClose,
  onAuthenticated,
}: {
  onClose: () => void;
  onAuthenticated?: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    if (mode === "signup") {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name: name || undefined, role: "FAN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Signup failed",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }
    }

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      toast({
        title: mode === "signup" ? "Account created but login failed" : "Login failed",
        description: "Check your email and password.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    toast({
      title: mode === "signup" ? "✦ Welcome to My Frequency" : "✓ Signed in",
      description: mode === "signup" ? "Your fan account is ready." : undefined,
    });
    onAuthenticated?.();
    onClose();
    setLoading(false);
  }

  async function quickDemo(role: "fan" | "artist") {
    setLoading(true);
    const email = role === "artist" ? "selah@myfrequency.app" : "fan@myfrequency.app";
    const result = await signIn("credentials", {
      email,
      password: "demo1234",
      redirect: false,
    });
    if (result?.error) {
      toast({
        title: "Demo login failed",
        description: "Make sure the seed scripts have been run.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    toast({ title: `✓ Demo: signed in as ${role}` });
    onAuthenticated?.();
    onClose();
    setLoading(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-base border border-line rounded-lg w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-eyebrow">{mode === "login" ? "Sign in" : "Create account"}</p>
            <h2 className="font-display text-[24px] uppercase leading-none tracking-[0.02em] mt-1">
              {mode === "login" ? "Welcome back" : "Join My Frequency"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-1.5 mb-5">
          <button
            onClick={() => setMode("login")}
            aria-pressed={mode === "login"}
            className={`flex-1 font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3 py-2 transition-all ${
              mode === "login"
                ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]"
                : "text-dim border-line hover:text-bone"
            }`}
          >
            Sign in
          </button>
          <button
            onClick={() => setMode("signup")}
            aria-pressed={mode === "signup"}
            className={`flex-1 font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3 py-2 transition-all ${
              mode === "signup"
                ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]"
                : "text-dim border-line hover:text-bone"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "signup" && (
            <div>
              <label className="text-eyebrow block mb-1.5">Name (optional)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="What should artists call you?"
                className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="text-eyebrow block mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-eyebrow block mb-1.5">
              Password {mode === "signup" && <span className="text-faint normal-case">· min 8 chars</span>}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              minLength={mode === "signup" ? 8 : undefined}
              className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-gold w-full mt-2">
            {loading ? "…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-line-soft">
          <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint mb-2.5 text-center">
            Quick demo login
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => quickDemo("fan")}
              disabled={loading}
              className="flex-1 font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint border border-line rounded-md px-3 py-2 hover:text-gold hover:border-[var(--gold)] transition-colors disabled:opacity-50"
            >
              As Fan
            </button>
            <button
              onClick={() => quickDemo("artist")}
              disabled={loading}
              className="flex-1 font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint border border-line rounded-md px-3 py-2 hover:text-gold hover:border-[var(--gold)] transition-colors disabled:opacity-50"
            >
              As Artist
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
