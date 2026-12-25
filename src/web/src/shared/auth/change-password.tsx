"use client";

import { FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient, apiErrorMessage } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";

export function ChangePassword({ username, onClose }: { username: string; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; again?: string }>({});
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = {
      ...(!current && { current: "Enter your current password" }),
      ...((next.length < 8 || next.length > 128) && { next: "Use 8 to 128 characters" }),
      ...(next !== again && { again: "The two passwords differ" }),
    };
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      await apiClient.post("/auth/password", { current_password: current, new_password: next });
      toast.success("Your password is changed", { description: "Other devices have to sign in again." });
      onClose();
    } catch (error) {
      setErrors({ current: apiErrorMessage(error, "Could not change the password") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in here. Everywhere else you have to sign in again.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          {/* For password managers, so that they update the right login. */}
          <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
          <Field label="Current password" error={errors.current}>
            {(control) => <Input {...control} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
          </Field>
          <Field label="New password" error={errors.next} hint="At least 8 characters.">
            {(control) => <Input {...control} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
          </Field>
          <Field label="New password again" error={errors.again}>
            {(control) => <Input {...control} type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} Change password</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
