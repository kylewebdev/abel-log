import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { ChangePasswordForm } from "@/components/change-password-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Account settings" };

export default async function AccountPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const params = (await searchParams) ?? {};

  return (
    <AppShell user={user}>
      <div className="mx-auto max-w-md">
        <h1 className="mb-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          Account settings
        </h1>
        <p className="mb-5 text-sm text-muted-foreground">
          Signed in as <strong className="text-foreground">{user.username}</strong>
          {user.role === Role.MANAGEMENT ? " (management)" : null}
        </p>

        {params.passwordChanged ? (
          <div
            role="status"
            className="mb-4 flex items-center gap-2.5 rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            Password changed. Other devices on this account were signed out.
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Everyone on this login shares one password, so agree on it first.
              All other devices will need to log in again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm username={user.username} />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
