"use client";

import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { changePasswordAction } from "@/lib/actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rules";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

export function ChangePasswordForm({ username }: { username: string }) {
  const [error, formAction] = useActionState(changePasswordAction, null);
  const [visible, setVisible] = useState(false);
  const type = visible ? "text" : "password";

  return (
    <form action={formAction} className="space-y-4">
      {error ? (
        <div
          id="password-error"
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive"
        >
          {error}
        </div>
      ) : null}
      {/* Lets password managers update the right saved login. */}
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">Current password</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type={type}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="newPassword">New password</Label>
        <Input
          id="newPassword"
          name="newPassword"
          type={type}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          minLength={MIN_PASSWORD_LENGTH}
          aria-describedby="password-help"
          required
        />
        <p id="password-help" className="text-xs text-muted-foreground">
          At least {MIN_PASSWORD_LENGTH} characters. A few random words work well.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirmPassword">New password again</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type={type}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </div>
      <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          checked={visible}
          onChange={(event) => setVisible(event.target.checked)}
          className="size-5"
        />
        Show passwords
      </label>
      <SubmitButton pendingLabel="Saving…" size="lg" variant="accent" className="w-full">
        <KeyRound aria-hidden="true" />
        Change password
      </SubmitButton>
    </form>
  );
}
