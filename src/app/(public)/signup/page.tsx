"use client";

import { useActionState } from "react";
import { signUpAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/card";
import Link from "next/link";

export default function SignupPage() {
  const [state, formAction, pending] = useActionState(signUpAction, null);
  const formError = state?.error?._form?.[0];
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>Create your account</CardTitle>
          <CardDescription>List properties, manage availability, and receive enquiries.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {formError && <Alert variant="error">{formError}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input id="fullName" name="fullName" required placeholder="Your name" />
                {state?.error?.fullName && <p className="text-xs text-red-600">{state.error.fullName[0]}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required placeholder="you@example.com" />
                {state?.error?.email && <p className="text-xs text-red-600">{state.error.email[0]}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="phone">Mobile number</Label>
                <Input id="phone" name="phone" required placeholder="+91..." />
                {state?.error?.phone && <p className="text-xs text-red-600">{state.error.phone[0]}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="city">City</Label>
                <Input id="city" name="city" required defaultValue="Salem" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" required minLength={8} />
                <p className="text-xs text-slate-500">Minimum 8 characters.</p>
                {state?.error?.password && <p className="text-xs text-red-600">{state.error.password[0]}</p>}
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" name="terms" className="mt-1" required />
              <span>I agree to the Terms and understand listings must have accurate availability.</span>
            </label>
            {state?.error?.terms && <p className="text-xs text-red-600">{state.error.terms[0]}</p>}
            <p className="text-xs text-slate-500">New accounts start with customer access. Listing permissions are assigned after verification.</p>
            <Button type="submit" className="w-full" disabled={pending}>{pending ? "Creating..." : "Create account"}</Button>
          </form>
          <p className="mt-4 text-sm text-slate-600">Already have an account? <Link href="/login" className="text-teal-700 hover:underline">Sign in</Link></p>
        </CardContent>
      </Card>
    </main>
  );
}
