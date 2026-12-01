import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/modules/shared";
import { useAuth } from "@/lib/auth/store";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

/** Used on the Profile page and in the account menu's Change password dialog. */
export function ChangePasswordForm({ idPrefix, onDone }: { idPrefix: string; onDone?: () => void }) {
  const { updateAccount } = useAuth();
  const [password, setPassword] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.newPassword !== password.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (!password.currentPassword || !password.newPassword) {
      toast.error("Enter your current and new password");
      return;
    }
    setBusy(true);
    const result = await updateAccount({
      currentPassword: password.currentPassword,
      newPassword: password.newPassword,
    });
    setBusy(false);
    if (result.ok === false) {
      toast.error(result.error);
      return;
    }
    setPassword(EMPTY);
    toast.success("Password updated");
    onDone?.();
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field id={`${idPrefix}-current-pw`} label="Current password">
          <Input
            id={`${idPrefix}-current-pw`}
            type="password"
            autoComplete="current-password"
            className="rounded-xl"
            value={password.currentPassword}
            onChange={(e) => setPassword((p) => ({ ...p, currentPassword: e.target.value }))}
            required
          />
        </Field>
      </div>
      <Field id={`${idPrefix}-new-pw`} label="New password">
        <Input
          id={`${idPrefix}-new-pw`}
          type="password"
          autoComplete="new-password"
          className="rounded-xl"
          value={password.newPassword}
          onChange={(e) => setPassword((p) => ({ ...p, newPassword: e.target.value }))}
          minLength={8}
          required
        />
      </Field>
      <Field id={`${idPrefix}-confirm-pw`} label="Confirm password">
        <Input
          id={`${idPrefix}-confirm-pw`}
          type="password"
          autoComplete="new-password"
          className="rounded-xl"
          value={password.confirmPassword}
          onChange={(e) => setPassword((p) => ({ ...p, confirmPassword: e.target.value }))}
          minLength={8}
          required
        />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" className="rounded-xl" disabled={busy}>
          Update password
        </Button>
      </div>
    </form>
  );
}
