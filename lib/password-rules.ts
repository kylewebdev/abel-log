export const MIN_PASSWORD_LENGTH = 10;
// bcrypt ignores everything past 72 bytes.
const MAX_PASSWORD_BYTES = 72;

/** Returns a message to show the user, or null when the password is fine. */
export function newPasswordProblem({
  current,
  next,
  confirmation
}: {
  current: string;
  next: string;
  confirmation: string;
}) {
  if (next.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`;
  }
  if (new TextEncoder().encode(next).length > MAX_PASSWORD_BYTES) {
    return "That password is too long. Use 72 characters or fewer.";
  }
  if (next !== confirmation) {
    return "The two new passwords do not match.";
  }
  if (next === current) {
    return "Choose a password that is different from the current one.";
  }
  // The original passwords all started this way and are publicly known.
  if (/916\s*abel/i.test(next)) {
    return "Choose something that does not include the old 916abel password.";
  }
  return null;
}
