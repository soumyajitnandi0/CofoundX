"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, CofoundXApiError } from "@/lib/api/client";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithSession, addToast } = useWorkspace();

  const [status, setStatus] = React.useState<"loading" | "success" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = React.useState("");

  React.useEffect(() => {
    let active = true;
    const token = searchParams.get("token");
    const errParam = searchParams.get("error");

    if (errParam) {
      queueMicrotask(() => {
        if (!active) return;
        setStatus("error");
        setErrorMessage(decodeURIComponent(errParam));
      });
      return () => {
        active = false;
      };
    }

    if (!token) {
      queueMicrotask(() => {
        if (!active) return;
        setStatus("error");
        setErrorMessage("Missing authentication token in callback URL.");
      });
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        const { user } = await cofoundxApi.getMe(token);
        if (!active) return;
        await loginWithSession(token, user);
        if (!active) return;
        setStatus("success");
        addToast({
          title: "Google Sign-In complete",
          description: `Authenticated as ${user.email}`,
          variant: "success",
        });
        router.replace(user.onboardingCompleted ? "/dashboard" : "/onboarding");
      } catch (err) {
        if (!active) return;
        setStatus("error");
        setErrorMessage(
          err instanceof CofoundXApiError
            ? err.message
            : "Could not complete Google Sign-In session."
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [searchParams, loginWithSession, addToast, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-6 text-white">
      <Card className="w-full max-w-md border-[#262626] bg-[#141414]">
        <CardContent className="space-y-4 p-8 text-center">
          {status === "loading" && (
            <>
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#f67adf]" />
              <h1 className="text-lg font-black text-white">
                Completing Google Sign-In...
              </h1>
              <p className="text-xs text-[#a3a3a3]">
                Verifying your session token and loading your startup workspace.
              </p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#e0ef4a]" />
              <h1 className="text-lg font-black text-white">Authenticated</h1>
              <p className="text-xs text-[#a3a3a3]">
                Redirecting you to your CofoundX workspace...
              </p>
            </>
          )}

          {status === "error" && (
            <>
              <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
              <h1 className="text-lg font-black text-white">
                Authentication failed
              </h1>
              <p className="text-xs text-rose-200">{errorMessage}</p>
              <div className="pt-2">
                <Link href="/login">
                  <Button>Back to Sign In</Button>
                </Link>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-black text-sm text-[#a3a3a3]">
          Loading authentication callback...
        </div>
      }
    >
      <AuthCallbackInner />
    </React.Suspense>
  );
}
