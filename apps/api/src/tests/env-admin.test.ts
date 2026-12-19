import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import type { RoleModel, UserModel } from "../models/index";
import { DISABLED_PASSWORD, ensureEnvAdmin, type EnvAdmin } from "../modules/sales-crm/rbac/env-admin";
import type { RbacService } from "../modules/sales-crm/rbac/rbac.service";

const input: EnvAdmin = {
  email: "admin@example.com",
  password: "a-long-test-password",
  mobileNo: "+910000000002",
};

async function run(existing: { id: string; password: string } | null, env = input, mobileTaken = false) {
  const passwords: string[] = [];
  const granted: string[] = [];
  const users = {
    async findByEmail() {
      return existing;
    },
    async findByMobileNo() {
      return mobileTaken ? { id: "other" } : null;
    },
    async create(data: { password: string }) {
      passwords.push(data.password);
      return { id: "new" };
    },
    async setPassword(_id: string, data: { password: string }) {
      passwords.push(data.password);
    },
  };
  const roles = {
    async findOne() {
      return { id: "role-admin" };
    },
  };
  const rbac = {
    async replaceUserRoles(userId: string, roleIds: string[]) {
      granted.push(`${userId}:${roleIds.join()}`);
    },
  };
  await ensureEnvAdmin(
    env,
    users as unknown as UserModel,
    roles as unknown as RoleModel,
    rbac as unknown as RbacService,
  );
  return { passwords, granted };
}

test("creates the admin from the environment", async () => {
  const { passwords, granted } = await run(null);
  assert.ok(await bcrypt.compare(input.password!, passwords[0]!));
  assert.deepEqual(granted, ["new:role-admin"]);
});

test("restores a disabled admin", async () => {
  const { passwords, granted } = await run({ id: "old", password: DISABLED_PASSWORD });
  assert.ok(await bcrypt.compare(input.password!, passwords[0]!));
  assert.deepEqual(granted, ["old:role-admin"]);
});

test("never touches an account that has a password", async () => {
  assert.deepEqual(await run({ id: "old", password: "hash" }), { passwords: [], granted: [] });
});

test("does nothing without a password, or when the mobile is taken", async () => {
  assert.deepEqual(await run(null, { email: input.email }), { passwords: [], granted: [] });
  assert.deepEqual(await run(null, input, true), { passwords: [], granted: [] });
});
