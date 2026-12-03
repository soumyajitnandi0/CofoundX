"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FlaskConical,
  Globe,
  Lock,
  Mail,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { CofoundXLogo } from "@/components/layout/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/input";
import { ToastViewport } from "@/components/ui/toast";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, CofoundXApiError } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import { cn } from "@/lib/utils/cn";

export default function LoginPage() {
  const router = useRouter();
  const {
    currentUser,
    authToken,
    loginWithSession,
    setDemoMode,
    addToast,
  } = useWorkspace();

  const [mode, setMode] = React.useState<"login" | "signup">("login");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");

  React.useEffect(() => {
    if (authToken && currentUser) {
      router.replace(currentUser.onboardingCompleted ? "/dashboard" : "/onboarding");
    }
  }, [authToken, currentUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (mode === "signup" && name.trim().length < 2) {
      setErrorMsg("Enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim().includes("@")) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === "signup"
          ? await cofoundxApi.signup({
              name: name.trim(),
              email: email.trim(),
              password,
            })
          : await cofoundxApi.login({
              email: email.trim(),
              password,
            });

      await loginWithSession(res.token, res.user);
      addToast({
        title: mode === "signup" ? "Account created" : "Signed in",
        description: `Welcome back, ${res.user.name}.`,
        variant: "success",
      });
      router.push(res.user.onboardingCompleted ? "/dashboard" : "/onboarding");
    } catch (err) {
      const msg =
        err instanceof CofoundXApiError
          ? err.message
          : "Authentication failed. Verify the Node.js backend is running.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg("");
    setGoogleLoading(true);
    try {
      const { url } = await cofoundxApi.getGoogleAuthUrl();
      window.location.href = url;
    } catch (err) {
      setGoogleLoading(false);
      setErrorMsg(
        err instanceof CofoundXApiError
          ? err.message
          : "Google OAuth URL could not be loaded from backend."
      );
    }
  };

  const handleContinueDemo = () => {
    setDemoMode(true);
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-[#222222] bg-black/95 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/">
            <CofoundXLogo />
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="accent">Live Auth → {API_CONFIG.baseUrl}</Badge>
            <Button variant="ghost" size="sm" onClick={handleContinueDemo}>
              <FlaskConical className="h-3.5 w-3.5" />
              Preview Demo
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-6 py-12 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-6 lg:col-span-5">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#e0ef4a] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-black">
            <Sparkles className="h-3.5 w-3.5" />
            Founder Workspace Access
          </span>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Sign in to launch your company and command Buddy.
          </h1>
          <p className="text-sm leading-relaxed text-[#a3a3a3]">
            Authenticate with email or Google to store your startup profile,
            company memory, executive threads, and Buddy multi-agent marketing
            campaigns inside MongoDB.
          </p>
          <div className="space-y-3 rounded-2xl border border-[#222222] bg-[#141414] p-4 text-xs text-[#d4d4d4]">
            <p className="font-bold text-white">User Journey Flow</p>
            <ol className="list-inside list-decimal space-y-1.5 text-[#a3a3a3]">
              <li>Sign in or create a founder account (Email or Google OAuth)</li>
              <li>Complete startup onboarding &amp; bottleneck discovery</li>
              <li>Open Dashboard &amp; tell Buddy to orchestrate CMO campaigns + posters</li>
            </ol>
          </div>
        </div>

        <div className="lg:col-span-7">
          <Card className="border-[#262626] bg-[#141414]">
            <CardContent className="space-y-6 p-6 sm:p-8">
              <div className="grid grid-cols-2 gap-2 rounded-full bg-[#191919] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg("");
                  }}
                  className={cn(
                    "cursor-pointer rounded-full py-2 text-xs font-bold transition-colors",
                    mode === "login"
                      ? "bg-[#f67adf] text-black"
                      : "text-[#a3a3a3] hover:text-white"
                  )}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg("");
                  }}
                  className={cn(
                    "cursor-pointer rounded-full py-2 text-xs font-bold transition-colors",
                    mode === "signup"
                      ? "bg-[#f67adf] text-black"
                      : "text-[#a3a3a3] hover:text-white"
                  )}
                >
                  Create Account
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full justify-center gap-2 border-[#333333] bg-[#191919] py-5 text-sm font-bold text-white hover:bg-[#242424]"
                onClick={handleGoogleLogin}
                disabled={googleLoading || submitting}
              >
                <Globe className="h-4 w-4 text-[#e0ef4a]" />
                {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
              </Button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#262626]" />
                <span className="mx-3 shrink text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                  or with email
                </span>
                <div className="flex-grow border-t border-[#262626]" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <FormField label="Full Name">
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#737373]" />
                      <Input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Founder"
                        className="pl-9"
                        autoComplete="name"
                      />
                    </div>
                  </FormField>
                )}

                <FormField label="Work Email">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#737373]" />
                    <Input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="founder@startup.com"
                      className="pl-9"
                      autoComplete="email"
                    />
                  </div>
                </FormField>

                <FormField
                  label="Password"
                  hint={mode === "signup" ? "Minimum 8 characters" : undefined}
                >
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#737373]" />
                    <Input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9"
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                    />
                  </div>
                </FormField>

                {errorMsg && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                    {errorMsg}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full justify-center py-5 text-sm font-black"
                  disabled={submitting || googleLoading}
                >
                  {submitting
                    ? mode === "signup"
                      ? "Creating account..."
                      : "Signing in..."
                    : mode === "signup"
                    ? "Create Founder Account"
                    : "Sign In to Workspace"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
      <ToastViewport />
    </div>
  );
}
