import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  /** Expose the DB user id on the session (populated from the JWT `sub`). */
  interface Session {
    user: {
      id: string;
      sessionVersion?: string;
    } & DefaultSession["user"];
  }

  interface User {
    sessionVersion?: string;
  }
}
