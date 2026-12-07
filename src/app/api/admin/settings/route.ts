import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  isSubcommitteeFindingRequired,
  setSystemSetting,
  SETTING_SUBCOMMITTEE_FINDING_REQUIRED,
} from "@/lib/system-settings";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const subcommitteeFindingRequired = await isSubcommitteeFindingRequired();
  return NextResponse.json({ subcommitteeFindingRequired });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "غير مصرح — متاح لمدير النظام فقط" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  if (typeof body.subcommitteeFindingRequired !== "boolean") {
    return NextResponse.json({ error: "قيمة الإعداد غير صالحة" }, { status: 400 });
  }

  const previous = await isSubcommitteeFindingRequired();
  await setSystemSetting(
    SETTING_SUBCOMMITTEE_FINDING_REQUIRED,
    body.subcommitteeFindingRequired ? "true" : "false",
    user.id
  );

  await writeAuditLog({
    entityType: "SystemSetting",
    entityId: SETTING_SUBCOMMITTEE_FINDING_REQUIRED,
    action: "UPDATE",
    userId: user.id,
    beforeData: { subcommitteeFindingRequired: previous },
    afterData: { subcommitteeFindingRequired: body.subcommitteeFindingRequired },
  });

  return NextResponse.json({
    subcommitteeFindingRequired: body.subcommitteeFindingRequired,
  });
}
