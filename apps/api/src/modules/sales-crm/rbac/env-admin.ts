import bcrypt from "bcryptjs";
import { setting } from "../../../config/setting";
import { roleModel, userModel, type RoleModel, type UserModel } from "../../../models/index";
import { logger } from "../../../utils/logger.util";
import { rbacService, type RbacService } from "./rbac.service";

/** Written by migration 20261220000000_disable_default_crm_admin. Never matches a bcrypt compare. */
export const DISABLED_PASSWORD = "!disabled";

export type EnvAdmin = { email?: string; password?: string; mobileNo?: string };

/**
 * Creates the CRM admin named by CRM_ADMIN_*, or restores it if disabled.
 * An account that already has a password is never changed or promoted.
 */
export async function ensureEnvAdmin(
  input: EnvAdmin = setting.crmAdmin,
  users: UserModel = userModel,
  roles: RoleModel = roleModel,
  rbac: RbacService = rbacService,
): Promise<void> {
  const { email, password, mobileNo } = input;
  if (!email || !password) return;

  const existing = await users.findByEmail(email, { includeHidden: true });
  if (existing && existing.password !== DISABLED_PASSWORD) return;

  const admin = await roles.findOne({ slug: "admin", isActive: 1 });
  if (!admin) throw new Error("CRM admin role is missing");

  const hash = await bcrypt.hash(password, setting.bcryptRounds);
  let id: string;
  if (existing) {
    await users.setPassword(existing.id, { password: hash, oldPasswords: [] });
    id = existing.id;
  } else {
    if (!mobileNo || (await users.findByMobileNo(mobileNo))) {
      logger.warn("CRM admin not created: CRM_ADMIN_MOBILE is missing or already in use");
      return;
    }
    const user = await users.create({
      firstName: "CRM",
      lastName: "Admin",
      dob: new Date("1990-01-01"),
      gender: "male",
      countryCode: "+91",
      mobileNo,
      email,
      password: hash,
    });
    id = user.id;
  }
  await rbac.replaceUserRoles(id, [admin.id], id);
  logger.info("CRM admin set from environment");
}
