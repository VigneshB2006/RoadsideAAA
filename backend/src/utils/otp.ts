import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function hashOtp(phone: string, otp: string, salt: string, secret: string) {
  return createHmac("sha256", secret).update(`${phone}:${salt}:${otp}`).digest("hex");
}

export function matchesOtp(phone: string, otp: string, salt: string, expectedHash: string, secret: string) {
  const actual = Buffer.from(hashOtp(phone, otp, salt, secret), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function hashRegistrationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
