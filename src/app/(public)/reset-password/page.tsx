"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/card";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, null);
  const formError = state?.error?._form?.[0];
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Reset password</CardTitle>
          <CardDescription>We&apos;ll send a password reset link if the account exists.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {state?.success && <Alert variant="success">{state.success}</Alert>}
            {formError && <Alert variant="error">{formError}</Alert>}
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
              {state?.error?.email && <p className="text-xs text-red-600">{state.error.email[0]}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending..." : "Send reset link"}</Button>
          </form>
          <p className="mt-4 text-sm"><Link href="/login" className="text-teal-700 hover:underline">Back to sign in</Link></p>
        </CardContent>
      </Card>
    </main>
  );
}

