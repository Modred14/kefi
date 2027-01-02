import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowedGoogleProfile } from "./auth-policy.js";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  // Signed cookie sessions: no session table, and no database read to check one.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    signIn: ({ account, profile }) => account?.provider === "google" && isAllowedGoogleProfile(profile),
    jwt({ token, profile }) {
      if (profile) {
        token.googleSub = profile.sub;
        token.email = profile.email;
      }
      return token;
    },
    session({ session, token }) {
      session.user.googleSub = token.googleSub;
      return session;
    },
  },
});
