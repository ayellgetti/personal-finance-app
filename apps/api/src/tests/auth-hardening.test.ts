import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import { setting } from "../config/setting";
import { env } from "../env";
import { AuthService } from "../modules/shared/auth/auth.service";
import { hashRefreshToken, type RefreshSessionModel } from "../modules/shared/auth/auth.store";
import { OTP_TYPE } from "../modules/shared/otp/otp.request";
import type { UserService } from "../modules/shared/user/user.service";
import type { Jwt } from "../utils/jwt.util";

test("production never returns a password reset OTP, even with the flags on", (t) => {
  const mutable = setting as unknown as { environment: string };
  const before = { environment: mutable.environment, flag: env.VITE_OTP_AUTO_VERIFY };
  t.after(() => {
    mutable.environment = before.environment;
    env.VITE_OTP_AUTO_VERIFY = before.flag;
  });

  mutable.environment = "production";
  env.VITE_OTP_AUTO_VERIFY = true;
  assert.equal(setting.exposeOtpInResponse(OTP_TYPE.FORGOT_PASSWORD), false);
  assert.equal(setting.exposeOtpInResponse(OTP_TYPE.REGISTER), true);

  mutable.environment = "development";
  assert.equal(setting.exposeOtpInResponse(OTP_TYPE.FORGOT_PASSWORD), true);
});

test("inactive users cannot log in or refresh", async () => {
  const user = {
    id: "u1",
    email: "ada@example.com",
    isActive: 0,
    password: await bcrypt.hash("correct-password", 4),
  };
  const users = {
    findByEmail: async () => user,
    getById: async () => user,
  };
  const sessions = {
    find: async () => ({
      userId: "u1",
      expiresAt: new Date(Date.now() + 60_000),
      tokenHash: hashRefreshToken("token"),
    }),
    delete: async () => {},
  };
  const tokens = { verifyRefreshToken: () => ({ id: "u1", jti: "j1" }) };
  const service = new AuthService(
    users as unknown as UserService,
    sessions as unknown as RefreshSessionModel,
    tokens as unknown as Jwt,
  );

  await assert.rejects(service.login({ email: user.email, password: "correct-password" }), /Invalid email or password/);
  await assert.rejects(service.refresh({ refreshToken: "token" }), /Invalid or expired refresh token/);
});
