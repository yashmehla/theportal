import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin";
import { inferBatchYearFromEmail } from "@/lib/batch-year";
import { isEmailAllowed } from "@/lib/domain";
import { isResendConfigured, sendWelcomeEmail } from "@/lib/email";
import { User } from "@/models/User";

const providers = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

providers.push(
  Credentials({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = String(credentials?.email ?? "").trim().toLowerCase();
      const password = String(credentials?.password ?? "");

      if (!email || !password) return null;
      if (!isEmailAllowed(email)) return null;

      await connectDB();
      const user = await User.findOne({ email }).select("+passwordHash");
      if (!user || !user.passwordHash || user.isBanned) return null;

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return null;

      if (isAdminEmail(email) && user.role !== "admin") {
        user.role = "admin";
        await user.save();
      }

      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        image: user.image,
        department: user.department,
        batchYear: user.batchYear,
        role: isAdminEmail(email) ? "admin" : user.role,
        emailVerified: !isResendConfigured() || Boolean(user.emailVerified),
        themePreference:
          user.themePreference === "light" || user.themePreference === "dark"
            ? user.themePreference
            : "system",
      };
    },
  })
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret:
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV === "development"
      ? "jmit-commons-local-dev-secret"
      : undefined),
  providers,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/",
  },
  callbacks: {
    async signIn({ user, account }) {
      const email = user.email?.trim().toLowerCase();
      if (!email || !isEmailAllowed(email)) {
        return false;
      }

      if (account?.provider === "google") {
        await connectDB();
        let dbUser = await User.findOne({ email });
        if (dbUser?.isBanned) {
          return false;
        }
        const shouldBeAdmin = isAdminEmail(email);
        if (!dbUser) {
          dbUser = await User.create({
            name: user.name || email.split("@")[0],
            email,
            image: user.image || undefined,
            department: "General",
            batchYear: inferBatchYearFromEmail(email),
            role: shouldBeAdmin ? "admin" : "student",
            emailVerified: true,
          });
          if (isResendConfigured()) {
            await sendWelcomeEmail({
              to: dbUser.email,
              name: dbUser.name,
            }).catch(() => {});
          }
        } else if (shouldBeAdmin && dbUser.role !== "admin") {
          dbUser.role = "admin";
          dbUser.emailVerified = true;
          await dbUser.save();
        } else if (!dbUser.emailVerified) {
          dbUser.emailVerified = true;
          await dbUser.save();
        }
        user.id = dbUser._id.toString();
        (user as unknown as Record<string, unknown>).department =
          dbUser.department;
        (user as unknown as Record<string, unknown>).batchYear =
          dbUser.batchYear;
        (user as unknown as Record<string, unknown>).role = dbUser.role;
        (user as unknown as Record<string, unknown>).emailVerified = true;
        (user as unknown as Record<string, unknown>).themePreference =
          dbUser.themePreference === "light" ||
          dbUser.themePreference === "dark"
            ? dbUser.themePreference
            : "system";
      }

      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.department =
          ((user as unknown as Record<string, unknown>).department as string) ??
          "General";
        token.batchYear =
          ((user as unknown as Record<string, unknown>).batchYear as string) ??
          "2027";
        token.role =
          ((user as unknown as Record<string, unknown>).role as string) ??
          "student";
        token.emailVerified =
          ((user as unknown as Record<string, unknown>)
            .emailVerified as boolean) ?? true;
        const userTheme = (user as unknown as Record<string, unknown>)
          .themePreference;
        token.themePreference =
          userTheme === "light" || userTheme === "dark" ? userTheme : "system";
      }
      if (trigger === "update" && session) {
        if (session.department) token.department = session.department;
        if (session.batchYear) token.batchYear = session.batchYear;
        if (session.name) token.name = session.name;
        if (typeof session.emailVerified === "boolean") {
          token.emailVerified = session.emailVerified;
        }
        if (
          session.themePreference === "system" ||
          session.themePreference === "light" ||
          session.themePreference === "dark"
        ) {
          token.themePreference = session.themePreference;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? "");
        (session.user as unknown as Record<string, unknown>).department =
          token.department ?? "General";
        (session.user as unknown as Record<string, unknown>).batchYear =
          token.batchYear ?? "2027";
        (session.user as unknown as Record<string, unknown>).role =
          token.role ?? "student";

        let verified =
          !isResendConfigured() || Boolean(token.emailVerified);
        if (!verified && token.id) {
          await connectDB();
          const dbUser = await User.findById(token.id)
            .select("emailVerified")
            .lean();
          verified = Boolean(dbUser?.emailVerified);
        }
        (session.user as unknown as Record<string, unknown>).emailVerified =
          verified;
        if (
          token.themePreference === "light" ||
          token.themePreference === "dark" ||
          token.themePreference === "system"
        ) {
          (session.user as unknown as Record<string, unknown>).themePreference =
            token.themePreference;
        }
      }
      return session;
    },
  },
});
