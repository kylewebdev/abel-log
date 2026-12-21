import { createHash } from "node:crypto";

/**
 * Ties a signed-in session to the password it was created with. Changing the
 * password changes this value, which signs out every other device.
 */
export function sessionVersion(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("base64url");
}
