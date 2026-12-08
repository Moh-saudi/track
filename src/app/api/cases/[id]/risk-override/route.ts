import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { verifyRiskSessionToken } from "@/lib/risk-session";

const schema = z.object({
  targetStatus: z.enum([
    "REGISTERED",
    "UNDER_SUBCOMMITTEE_REVIEW",
    "PENDING_SUPREME_REVIEW",
    "REFERRED_FOR_REVIEW",
    "CLOSED",
  ]),
  subCommitteeId: z.string().optional().nullable(),
  riskOverrideReason: z
    .string()
    .min(3, "يجب كتابة مبرر وتوصيف للخطأ المادي أو المخاطرة (3 أحرف كحد أدنى)"),
  riskOverrideDocument: z
    .string()
    .min(2, "رقم السند الإداري أو تأشيرة القرار مطلوب"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!session?.user || (user?.role !== "ADMIN" && user?.role !== "RISK_OFFICER")) {
    return NextResponse.json(
      { error: "غير مصرح — صلاحية حصرية لمدير المنظومة ومسؤول إدارة المخاطر" },
      { status: 403 }
    );
  }

  const riskSessionCookie = req.cookies.get("risk_mode_session")?.value;
  if (!verifyRiskSessionToken(riskSessionCookie, user.id)) {
    return NextResponse.json(
      {
        error: "جلسة وضع إدارة المخاطر غير مفعلة أو منتهية الصلاحية. يرجى تأكيد كلمة المرور وتفعيل وضع إدارة المخاطر أولاً لتنفيذ هذا الإجراء الاستثنائي.",
      },
      { status: 403 }
    );
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { targetStatus, subCommitteeId, riskOverrideReason, riskOverrideDocument } = parsed.data;

  const existingCase = await prisma.case.findUnique({
    where: { id: id },
    include: {
      subCommittee: true,
      supremeDecisions: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!existingCase) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

  const isSubCommitteeTarget =
    targetStatus === "UNDER_SUBCOMMITTEE_REVIEW" || targetStatus === "REFERRED_FOR_REVIEW";

  let targetSubCommitteeName: string | null = null;
  if (isSubCommitteeTarget && subCommitteeId) {
    const targetSub = await prisma.subCommittee.findUnique({
      where: { id: subCommitteeId },
      select: { id: true, name: true },
    });
    if (!targetSub) {
      return NextResponse.json({ error: "اللجنة الفرعية المختارة غير موجودة" }, { status: 400 });
    }
    targetSubCommitteeName = targetSub.name;
  }

  const isChangingCommittee =
    isSubCommitteeTarget && Boolean(subCommitteeId) && subCommitteeId !== existingCase.subCommitteeId;

  const updatedCase = await prisma.$transaction(async (tx) => {
    const updated = await tx.case.update({
      where: { id: id },
      data: {
        status: targetStatus as any,
        ...(targetStatus === "REGISTERED" ? { subCommitteeId: null, assignedAt: null, meetingDate: null } : {}),
        ...(isSubCommitteeTarget && subCommitteeId
          ? {
              subCommitteeId,
              ...(isChangingCommittee ? { assignedAt: new Date(), meetingDate: null } : {}),
            }
          : {}),
        isRiskOverridden: true,
        riskOverrideReason: riskOverrideReason.trim(),
        riskOverrideDocument: riskOverrideDocument.trim(),
        riskOverriddenAt: new Date(),
        riskOverriddenById: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: "Case",
        entityId: id,
        action: "ADMIN_RISK_OVERRIDE",
        userId: user.id,
        beforeData: {
          caseNumber: existingCase.caseNumber,
          caseYear: existingCase.caseYear,
          previousStatus: existingCase.status,
        },
        afterData: {
          caseNumber: updated.caseNumber,
          caseYear: updated.caseYear,
          newStatus: updated.status,
          riskOverrideReason: updated.riskOverrideReason,
          riskOverrideDocument: updated.riskOverrideDocument,
          overriddenAt: updated.riskOverriddenAt,
        },
      },
    });

    return updated;
  });

  return NextResponse.json(updatedCase);
}
