import { prisma } from "@/lib/prisma";

export const SETTING_SUBCOMMITTEE_FINDING_REQUIRED = "SUBCOMMITTEE_FINDING_REQUIRED";
export const SETTING_SUBCOMMITTEE_DOCTORS_REQUIRED = "SUBCOMMITTEE_DOCTORS_REQUIRED";

let tableEnsured = false;

async function ensureSystemSettingTable() {
  if (tableEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "SystemSetting" (
        "key" TEXT PRIMARY KEY,
        "value" TEXT NOT NULL,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedById" TEXT
      );
    `);
    tableEnsured = true;
  } catch (err) {
    console.error("Failed to ensure SystemSetting table:", err);
  }
}

export async function getSystemSetting(key: string, defaultValue: string): Promise<string> {
  try {
    await ensureSystemSettingTable();
    const rows = await prisma.$queryRawUnsafe<Array<{ value: string }>>(
      `SELECT "value" FROM "SystemSetting" WHERE "key" = $1 LIMIT 1`,
      key
    );
    if (rows && rows.length > 0 && rows[0].value !== undefined) {
      return rows[0].value;
    }
    return defaultValue;
  } catch (err) {
    console.error("getSystemSetting error:", err);
    return defaultValue;
  }
}

export async function setSystemSetting(key: string, value: string, updatedById?: string): Promise<void> {
  await ensureSystemSettingTable();
  await prisma.$executeRawUnsafe(
    `INSERT INTO "SystemSetting" ("key", "value", "updatedAt", "updatedById")
     VALUES ($1, $2, NOW(), $3)
     ON CONFLICT ("key") DO UPDATE
     SET "value" = EXCLUDED."value", "updatedAt" = NOW(), "updatedById" = EXCLUDED."updatedById"`,
    key,
    value,
    updatedById || null
  );
}

export async function isSubcommitteeFindingRequired(): Promise<boolean> {
  const val = await getSystemSetting(SETTING_SUBCOMMITTEE_FINDING_REQUIRED, "true");
  return val !== "false";
}

export async function isSubcommitteeDoctorsRequired(): Promise<boolean> {
  const val = await getSystemSetting(SETTING_SUBCOMMITTEE_DOCTORS_REQUIRED, "false");
  return val === "true";
}
