"use client";

import { Suspense, useActionState } from "react";
import { signInAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/card";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function LoginForm() {
  const [state, formAction, pending] = useActionState(signInAction, null);
  const sp = useSearchParams();
  const message = sp.get("message");
  const formError = state?.error?._form?.[0];
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Access your property dashboard. Local dev mode works without Supabase configuration.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {message && <Alert variant="success">{message}</Alert>}
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required placeholder="you@example.com" />
            {state?.error?.email && <p className="text-xs text-red-600">{state.error.email[0]}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required minLength={8} />
            {state?.error?.password && <p className="text-xs text-red-600">{state.error.password[0]}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in..." : "Sign in"}</Button>
        </form>
        <div className="mt-4 flex justify-between text-sm">
          <Link href="/reset-password" className="text-teal-700 hover:underline">Forgot password?</Link>
          <Link href="/signup" className="text-teal-700 hover:underline">Create account</Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <Suspense fallback={<div className="text-sm text-slate-500">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
