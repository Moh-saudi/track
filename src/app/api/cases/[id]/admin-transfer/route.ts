import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

const transferSchema = z.object({
  action: z.enum(["TRANSFER", "REVERT"]),
  subCommitteeId: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!session?.user || user?.role !== "ADMIN") {
    return NextResponse.json(
      { error: "غير مصرح — تغيير اللجنة أو إلغاء التوجيه المباشر متاح لمدير النظام فقط" },
      { status: 403 }
    );
  }

  const parsed = transferSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات الطلب غير صالحة" }, { status: 400 });
  }

  const { action, subCommitteeId, reason } = parsed.data;
  const existing = await prisma.case.findUnique({
    where: { id },
    include: { subCommittee: { select: { id: true, name: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
  }

  if (action === "REVERT") {
    const updated = await prisma.case.update({
      where: { id },
      data: {
        subCommitteeId: null,
        assignedAt: null,
        meetingDate: null,
        status: "REGISTERED",
      },
    });

    await writeAuditLog({
      entityType: "Case",
      entityId: id,
      action: "ADMIN_REVERT_ROUTING",
      userId: user.id,
      beforeData: { subCommittee: existing.subCommittee?.name || null, status: existing.status },
      afterData: { subCommittee: null, status: "REGISTERED", reason: reason?.trim() || "إلغاء توجيه مباشر بواسطة الأدمن" },
    });

    return NextResponse.json({
      success: true,
      message: "تم إلغاء التوجيه وإعادة السجل إلى قائمة بانتظار التوجيه بنجاح",
      case: updated,
    });
  }

  if (!subCommitteeId) {
    return NextResponse.json({ error: "يرجى اختيار اللجنة الفرعية الجديدة" }, { status: 400 });
  }

  const targetSub = await prisma.subCommittee.findUnique({
    where: { id: subCommitteeId },
    select: { id: true, name: true },
  });

  if (!targetSub) {
    return NextResponse.json({ error: "اللجنة الفرعية المختارة غير موجودة" }, { status: 400 });
  }

  const changedCommittee = existing.subCommitteeId !== targetSub.id;
  const nextStatus =
    existing.status === "REGISTERED" || existing.status === "REFERRED_FOR_REVIEW"
      ? "UNDER_SUBCOMMITTEE_REVIEW"
      : existing.status;

  const updated = await prisma.case.update({
    where: { id },
    data: {
      subCommitteeId: targetSub.id,
      status: nextStatus as any,
      ...(changedCommittee ? { assignedAt: new Date(), meetingDate: null } : {}),
    },
  });

  await writeAuditLog({
    entityType: "Case",
    entityId: id,
    action: "ADMIN_TRANSFER_SUBCOMMITTEE",
    userId: user.id,
    beforeData: { subCommittee: existing.subCommittee?.name || null, status: existing.status },
    afterData: { subCommittee: targetSub.name, status: nextStatus, reason: reason?.trim() || "تحويل مباشر للجنة فرعية أخرى بواسطة الأدمن" },
  });

  return NextResponse.json({
    success: true,
    message: `تم تحويل السجل إلى (${targetSub.name}) بنجاح`,
    case: updated,
  });
}
