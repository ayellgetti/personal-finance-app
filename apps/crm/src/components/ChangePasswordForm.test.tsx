/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";

const updateAccount = vi.fn();

vi.mock("@/lib/auth/store", () => ({
  useAuth: () => ({ updateAccount }),
}));

function fill(current: string, next: string, confirm: string) {
  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: current } });
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: next } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Update password" }));
}

describe("ChangePasswordForm", () => {
  beforeEach(() => {
    updateAccount.mockReset();
  });

  it("does not call the API when the new passwords do not match", () => {
    render(<ChangePasswordForm idPrefix="t" />);
    fill("old-password", "new-password-1", "new-password-2");
    expect(updateAccount).not.toHaveBeenCalled();
  });

  it("sends current and new password, then calls onDone", async () => {
    updateAccount.mockResolvedValue({ ok: true });
    const onDone = vi.fn();
    render(<ChangePasswordForm idPrefix="t" onDone={onDone} />);
    fill("old-password", "new-password-1", "new-password-1");
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(updateAccount).toHaveBeenCalledWith({ currentPassword: "old-password", newPassword: "new-password-1" });
  });
});
