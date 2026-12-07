import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  isSubcommitteeFindingRequired,
  isSubcommitteeDoctorsRequired,
  setSystemSetting,
  SETTING_SUBCOMMITTEE_FINDING_REQUIRED,
  SETTING_SUBCOMMITTEE_DOCTORS_REQUIRED,
} from "@/lib/system-settings";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const [subcommitteeFindingRequired, subcommitteeDoctorsRequired] = await Promise.all([
    isSubcommitteeFindingRequired(),
    isSubcommitteeDoctorsRequired(),
  ]);
  return NextResponse.json({
    subcommitteeFindingRequired,
    subcommitteeDoctorsRequired,
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "غير مصرح — متاح لمدير النظام فقط" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const hasFinding = typeof body.subcommitteeFindingRequired === "boolean";
  const hasDoctors = typeof body.subcommitteeDoctorsRequired === "boolean";

  if (!hasFinding && !hasDoctors) {
    return NextResponse.json({ error: "قيمة الإعداد غير صالحة" }, { status: 400 });
  }

  const [prevFinding, prevDoctors] = await Promise.all([
    isSubcommitteeFindingRequired(),
    isSubcommitteeDoctorsRequired(),
  ]);

  if (hasFinding) {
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
      beforeData: { subcommitteeFindingRequired: prevFinding },
      afterData: { subcommitteeFindingRequired: body.subcommitteeFindingRequired },
    });
  }

  if (hasDoctors) {
    await setSystemSetting(
      SETTING_SUBCOMMITTEE_DOCTORS_REQUIRED,
      body.subcommitteeDoctorsRequired ? "true" : "false",
      user.id
    );
    await writeAuditLog({
      entityType: "SystemSetting",
      entityId: SETTING_SUBCOMMITTEE_DOCTORS_REQUIRED,
      action: "UPDATE",
      userId: user.id,
      beforeData: { subcommitteeDoctorsRequired: prevDoctors },
      afterData: { subcommitteeDoctorsRequired: body.subcommitteeDoctorsRequired },
    });
  }

  return NextResponse.json({
    subcommitteeFindingRequired: hasFinding ? body.subcommitteeFindingRequired : prevFinding,
    subcommitteeDoctorsRequired: hasDoctors ? body.subcommitteeDoctorsRequired : prevDoctors,
  });
}
