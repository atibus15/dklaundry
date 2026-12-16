import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { logger } from "./logger";
import { SETTINGS_SCHEMAS, type SettingsKey, type SettingsMap } from "./settings-schema";

export * from "./settings-schema";

/** Read one settings group, falling back to schema defaults for missing/invalid data. */
export async function getSetting<K extends SettingsKey>(key: K): Promise<SettingsMap[K]> {
  const schema = SETTINGS_SCHEMAS[key];
  const row = await prisma.setting.findUnique({ where: { key } });
  const parsed = schema.safeParse(row?.value ?? {});
  if (!parsed.success) {
    logger.warn("Invalid stored settings; using defaults", { key, issues: parsed.error.issues.slice(0, 3) });
    return schema.parse({}) as SettingsMap[K];
  }
  return parsed.data as SettingsMap[K];
}

/** All settings, cached per request. */
export const getAllSettings = cache(async (): Promise<SettingsMap> => {
  const rows = await prisma.setting.findMany();
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const result = {} as Record<string, unknown>;
  for (const key of Object.keys(SETTINGS_SCHEMAS) as SettingsKey[]) {
    const parsed = SETTINGS_SCHEMAS[key].safeParse(byKey.get(key) ?? {});
    result[key] = parsed.success ? parsed.data : SETTINGS_SCHEMAS[key].parse({});
  }
  return result as SettingsMap;
});

export async function saveSetting<K extends SettingsKey>(key: K, value: SettingsMap[K]): Promise<void> {
  const data = SETTINGS_SCHEMAS[key].parse(value) as Prisma.InputJsonValue;
  await prisma.setting.upsert({ where: { key }, create: { key, value: data }, update: { value: data } });
}

export function formatAddress(b: SettingsMap["business"], opts: { multiline?: boolean } = {}): string {
  const line1 = [b.street, b.barangay].filter(Boolean).join(", ");
  const line2 = [b.municipality, b.province].filter(Boolean).join(", ") + (b.postalCode ? ` ${b.postalCode}` : "");
  const parts = [line1, line2.trim(), b.country].filter(Boolean);
  return parts.join(opts.multiline ? "\n" : ", ");
}
