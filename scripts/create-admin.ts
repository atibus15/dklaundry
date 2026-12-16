/**
 * Create or reset an admin account from the command line.
 *   npm run admin:create -- --email you@example.com --name "Your Name" --role OWNER
 * The password is read from the ADMIN_PASSWORD environment variable or
 * prompted for (input hidden is not supported here, so prefer the env var).
 */
import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = (arg("email") || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const name = arg("name") || process.env.ADMIN_NAME || "Administrator";
  const role = (arg("role") || "OWNER").toUpperCase() as Role;
  if (!email) throw new Error("Pass --email");
  if (!["OWNER", "ADMIN", "STAFF"].includes(role)) throw new Error("Role must be OWNER, ADMIN or STAFF");
  let password = process.env.ADMIN_PASSWORD || "";
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Password (min 10 chars, upper/lower/number): ");
    rl.close();
  }
  if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error("Password must be at least 10 characters with upper-case, lower-case and a number");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, name, role, passwordHash },
    update: { passwordHash, role, isActive: true, failedLoginAttempts: 0, lockedUntil: null },
  });
  console.log(`✔ ${user.email} (${user.role}) is ready`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
