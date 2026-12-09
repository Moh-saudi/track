import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptOptionalField, encryptOptionalField } from "@/lib/crypto";
import { writeAuditLog } from "@/lib/audit";
import { isValidEgyptianPhone } from "@/lib/formatters";

function canManageDoctor(role: string, doctorSubCommitteeId: string, userSubCommitteeId?: string | null) {
  if (role === "ADMIN") return true;
  if (role === "SUBCOMMITTEE_MEMBER") {
    return !userSubCommitteeId || doctorSubCommitteeId === userSubCommitteeId;
  }
  return false;
}

function safeDoctorResponse(doctor: any) {
  return {
    ...doctor,
    nationalId: decryptOptionalField(doctor.nationalId),
    accountNumber: decryptOptionalField(doctor.accountNumber),
    iban: decryptOptionalField(doctor.iban),
    cardNumber: decryptOptionalField(doctor.cardNumber),
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const doctor = await prisma.subCommitteeDoctor.findUnique({
    where: { id },
    include: {
      subCommittee: { select: { id: true, name: true, code: true } },
      specialty: { select: { id: true, name: true, code: true } },
      reviewAssignments: {
        include: {
          case: {
            select: {
              id: true,
              caseNumber: true,
              caseYear: true,
              complainantName: true,
              hospitalName: true,
              status: true,
              incomingDate: true,
            },
          },
        },
        orderBy: { assignedAt: "desc" },
        take: 50,
      },
    },
  });

  if (!doctor) {
    return NextResponse.json({ error: "الطبيب غير موجود" }, { status: 404 });
  }

  return NextResponse.json(safeDoctorResponse(doctor));
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const role = (session.user as any).role;
  const userEmail = String(session.user.email || "").trim().toLowerCase();
  const userSubCommitteeId = (session.user as any).subCommitteeId;
  const isDoctorProfileEditor = role === "ADMIN" || userEmail === "ayman@track.gov";
  const doctor = await prisma.subCommitteeDoctor.findUnique({ where: { id: id } });
  if (!doctor) return NextResponse.json({ error: "الطبيب غير مسجل" }, { status: 404 });

  if (!canManageDoctor(role, doctor.subCommitteeId, userSubCommitteeId)) {
    return NextResponse.json({ error: "غير مصرح لك بتعديل بيانات هذا الطبيب" }, { status: 403 });
  }

  const body = await req.json();
  const updateData: any = {};
  if (typeof body.active === "boolean") updateData.active = body.active;
  if (body.name !== undefined) {
    const trimmedName = String(body.name || "").trim();
    if (!trimmedName) {
      return NextResponse.json({ error: "اسم الطبيب لا يمكن أن يكون فارغاً" }, { status: 400 });
    }
    updateData.name = trimmedName;
  }
  if (body.title !== undefined) updateData.title = body.title ? String(body.title).trim() : null;
  if (body.employer !== undefined) updateData.employer = body.employer ? String(body.employer).trim() : "";
  if (body.specialtyId !== undefined) updateData.specialtyId = body.specialtyId || null;
  if (body.subCommitteeId && isDoctorProfileEditor) updateData.subCommitteeId = String(body.subCommitteeId);
  if (body.phone !== undefined) {
    if (body.phone && !isValidEgyptianPhone(body.phone)) {
      return NextResponse.json({ error: "رقم الهاتف يجب أن يتكون من 11 رقماً مصرياً يبدأ بـ 01 (مثال: 01012345678)" }, { status: 400 });
    }
    updateData.phone = body.phone ? String(body.phone).trim() : null;
  }
  if (body.notes !== undefined) updateData.notes = body.notes ? String(body.notes).trim() : null;
  if (body.nationalId !== undefined) {
    if (body.nationalId && !/^\d{14}$/.test(String(body.nationalId))) {
      return NextResponse.json({ error: "الرقم القومي يجب أن يتكون من 14 رقماً" }, { status: 400 });
    }
    if (body.nationalId) {
      const incomingNid = String(body.nationalId).trim();
      const others = await prisma.subCommitteeDoctor.findMany({
        where: { id: { not: id }, nationalId: { not: null } },
        select: { id: true, name: true, nationalId: true },
      });
      for (const other of others) {
        try {
          if (decryptOptionalField(other.nationalId) === incomingNid) {
            return NextResponse.json(
              { error: `لا يمكن تكرار الرقم القومي — مسجل مسبقاً للطبيب (${other.name})` },
              { status: 409 }
            );
          }
        } catch {
          // تجاهل
        }
      }
    }
    updateData.nationalId = encryptOptionalField(body.nationalId || null);
  }
  if (body.financialType !== undefined) {
    const allowedFinancialTypes = ["PAYROLL_CARD", "BANK_ACCOUNT", "BANK_CARD"];
    if (body.financialType && !allowedFinancialTypes.includes(body.financialType)) {
      return NextResponse.json({ error: "نوع الحساب المالي غير صالح" }, { status: 400 });
    }
    updateData.financialType = body.financialType || null;
  }
  if (body.bankName !== undefined) updateData.bankName = body.bankName ? String(body.bankName).trim() : null;
  if (body.accountNumber !== undefined) updateData.accountNumber = encryptOptionalField(body.accountNumber || null);
  if (body.iban !== undefined) updateData.iban = encryptOptionalField(body.iban || null);
  if (body.cardNumber !== undefined) updateData.cardNumber = encryptOptionalField(body.cardNumber || null);

  const updated = await prisma.subCommitteeDoctor.update({
    where: { id: id },
    data: updateData,
    include: { specialty: true },
  });

  await writeAuditLog({
    entityType: "SubCommitteeDoctor",
    entityId: updated.id,
    action: "UPDATE",
    userId: (session.user as any).id,
    beforeData: doctor,
    afterData: updated,
  });

  return NextResponse.json(safeDoctorResponse(updated));
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const role = (session.user as any).role;
  const userEmail = String(session.user.email || "").trim().toLowerCase();
  const userSubCommitteeId = (session.user as any).subCommitteeId;
  const isDoctorProfileEditor = role === "ADMIN" || userEmail === "ayman@track.gov";
  const doctor = await prisma.subCommitteeDoctor.findUnique({
    where: { id: id },
    include: { reviewAssignments: true },
  });
  if (!doctor) return NextResponse.json({ error: "الطبيب غير موجود" }, { status: 404 });

  if (!canManageDoctor(role, doctor.subCommitteeId, userSubCommitteeId)) {
    return NextResponse.json({ error: "غير مصرح لك بحذف هذا الطبيب" }, { status: 403 });
  }

  if (doctor.reviewAssignments.length > 0) {
    return NextResponse.json({
      error: "لا يمكن حذف الطبيب لأنه مسجل بالفعل في تقارير قضايا سابقة. يرجى استخدام خاصية «الإيقاف المؤقت» بدلاً من الحذف.",
    }, { status: 400 });
  }

  await prisma.subCommitteeDoctor.delete({ where: { id: id } });
  await writeAuditLog({
    entityType: "SubCommitteeDoctor",
    entityId: id,
    action: "DELETE",
    userId: (session.user as any).id,
    beforeData: doctor,
  });

  return NextResponse.json({ success: true, message: "تم حذف الطبيب من سجل اللجنة" });
}
