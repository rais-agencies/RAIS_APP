import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const email = (process.env.ADMIN_EMAIL || "admin@raisagencies.local")
  .trim()
  .toLowerCase();
const phone = (process.env.ADMIN_PHONE || "9347453135").trim();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_NAME || "RAIS Store Administrator";

const isRemote = process.argv.includes("--remote");
const targetLabel = isRemote ? "remote" : "local";

if (!password || password.length < 8) {
  console.error(
    "Set ADMIN_PASSWORD (>= 8 characters) before running bootstrap-admin.mjs.\n" +
      `Example (PowerShell): $env:ADMIN_PASSWORD="YourStrongPassword!"; npm --workspace @rais/api run admin:bootstrap:${targetLabel}`,
  );
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const iterations = 100_000;
const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, "sha256");
const passwordHash = `pbkdf2_sha256$${iterations}$${salt.toString("hex")}$${derived.toString("hex")}`;
const adminId = "usr_rais_admin_primary";

const esc = (s) => `'${String(s).replaceAll("'", "''")}'`;

const sql = [
  `INSERT INTO users (id, email, phone, password_hash, role, account_type, status) VALUES (${esc(adminId)}, ${esc(email)}, ${esc(phone)}, ${esc(passwordHash)}, 'ADMIN', 'RETAIL', 'ACTIVE') ON CONFLICT(id) DO UPDATE SET email = excluded.email, phone = excluded.phone, password_hash = excluded.password_hash, role = 'ADMIN', status = 'ACTIVE';`,
  `INSERT INTO customer_profiles (user_id, full_name, preferred_language) VALUES (${esc(adminId)}, ${esc(fullName)}, 'en') ON CONFLICT(user_id) DO UPDATE SET full_name = excluded.full_name;`,
  `INSERT INTO admin_users (user_id, admin_role, permissions_json, is_active) VALUES (${esc(adminId)}, 'SUPER_ADMIN', '["*"]', 1) ON CONFLICT(user_id) DO UPDATE SET admin_role = 'SUPER_ADMIN', is_active = 1;`,
].join("\n");

const tmpDir = path.resolve(".wrangler");
fs.mkdirSync(tmpDir, { recursive: true });
const tmpSqlPath = path.join(tmpDir, "tmp_bootstrap_admin.sql");
fs.writeFileSync(tmpSqlPath, sql);

try {
  const res = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["wrangler", "d1", "execute", "rais-store-db", isRemote ? "--remote" : "--local", ...(isRemote ? ["--yes"] : []), "--file", tmpSqlPath],
    { stdio: "inherit", shell: process.platform === "win32" },
  );

  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
} finally {
  if (fs.existsSync(tmpSqlPath)) {
    fs.unlinkSync(tmpSqlPath);
  }
}

console.log(`Bootstrapped ${targetLabel} admin user (${email} / ${phone}).`);
