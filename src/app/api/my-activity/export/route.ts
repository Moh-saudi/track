import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدير المنظومة",
  REGISTRATION_CLERK: "موظف تسجيل وقيد",
  FOLLOW_UP_OFFICER: "موظف متابعة وتوجيه",
  SUBCOMMITTEE_MEMBER: "عضو / مقرر لجنة فرعية",
  SUPREME_COMMITTEE: "عضو اللجنة العليا",
  SUPREME_SUPERVISOR: "المشرف الأعلى",
  FINANCE: "مسؤول مالي",
  RISK_OFFICER: "مسؤول المخاطر",
};

const STATUS_LABELS: Record<string, string> = {
  REGISTERED: "بانتظار التوجيه",
  UNDER_SUBCOMMITTEE_REVIEW: "قيد دراسة اللجنة الفرعية",
  PENDING_SUPREME_REVIEW: "بانتظار اعتماد اللجنة العليا",
  APPROVED: "معتمد (قرار نهائي)",
  REFERRED_FOR_REVIEW: "محال لإعادة الدراسة",
  CLOSED: "مغلق بالأرشيف",
};

const DECISION_LABELS: Record<string, string> = {
  APPROVE: "اعتماد قرار اللجنة الفرعية",
  REFER: "إحالة لإعادة الدراسة",
  DIFFERENT: "قرار مختلف",
};

function fmtDateTime(raw: Date | string | null | undefined) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "—";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function csvCell(v: unknown) {
  return `"${String(v ?? "").replace(/\r?\n/g, " ").replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const user = session.user as any;
  const currentUserId = String(user.id);
  const currentRole = String(user.role || "REGISTRATION_CLERK");
  const isSupervisor = ["ADMIN", "SUPREME_SUPERVISOR", "RISK_OFFICER"].includes(currentRole);

  const sp = req.nextUrl.searchParams;
  const startStr = sp.get("startDate");
  const endStr = sp.get("endDate");
  const requestedUserId = sp.get("userId");

  // عزل الصلاحيات: الموظف العادي يستخرج بياناته فقط
  const targetUserId = isSupervisor
    ? requestedUserId && requestedUserId !== "ALL"
      ? requestedUserId
      : null
    : currentUserId;

  const createdAtFilter: any = {};
  if (startStr) {
    const s = new Date(startStr);
    if (!isNaN(s.getTime())) {
      s.setHours(0, 0, 0, 0);
      createdAtFilter.gte = s;
    }
  }
  if (endStr) {
    const e = new Date(endStr);
    if (!isNaN(e.getTime())) {
      e.setHours(23, 59, 59, 999);
      createdAtFilter.lte = e;
    }
  }
  const hasDate = Object.keys(createdAtFilter).length > 0;

  const [users, cases, actions, decisions, logs] = await Promise.all([
    prisma.user.findMany({
      where: targetUserId ? { id: targetUserId } : {},
      select: { id: true, fullName: true, role: true },
    }),
    prisma.case.findMany({
      where: {
        ...(targetUserId ? { createdById: targetUserId } : {}),
        ...(hasDate ? { createdAt: createdAtFilter } : {}),
      },
      select: {
        id: true,
        caseNumber: true,
        caseYear: true,
        prosecutionCaseNumber: true,
        complainantName: true,
        governorate: true,
        hospitalName: true,
        entityName: true,
        status: true,
        createdById: true,
        createdAt: true,
        subCommittee: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.caseAction.findMany({
      where: {
        ...(targetUserId ? { recordedById: targetUserId } : {}),
        ...(hasDate ? { createdAt: createdAtFilter } : {}),
      },
      select: {
        recordedById: true,
        createdAt: true,
        faultDescription: true,
        actionTaken: true,
        case: {
          select: {
            id: true,
            caseNumber: true,
            caseYear: true,
            prosecutionCaseNumber: true,
            complainantName: true,
            governorate: true,
            hospitalName: true,
            entityName: true,
            status: true,
            subCommittee: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.supremeDecision.findMany({
      where: {
        ...(targetUserId ? { decidedById: targetUserId } : {}),
        ...(hasDate ? { createdAt: createdAtFilter } : {}),
      },
      select: {
        decidedById: true,
        createdAt: true,
        decisionType: true,
        decisionDetails: true,
        case: {
          select: {
            id: true,
            caseNumber: true,
            caseYear: true,
            prosecutionCaseNumber: true,
            complainantName: true,
            governorate: true,
            hospitalName: true,
            entityName: true,
            status: true,
            subCommittee: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    prisma.auditLog.findMany({
      where: {
        ...(targetUserId ? { userId: targetUserId } : {}),
        ...(hasDate ? { createdAt: createdAtFilter } : {}),
        action: { in: ["ROUTE_TO_SUBCOMMITTEE", "ASSIGN_EXAMINER", "UPDATE"] },
      },
      select: {
        userId: true,
        action: true,
        entityType: true,
        entityId: true,
        afterData: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));

  // جلب بيانات القضايا المرتبطة بسجلات AuditLog مرة واحدة
  const logCaseIds = new Set<string>();
  for (const l of logs) {
    const cid = (l.afterData as any)?.caseId || (l.entityType === "Case" ? l.entityId : null);
    if (cid) logCaseIds.add(String(cid));
  }
  const logCases = logCaseIds.size > 0
    ? await prisma.case.findMany({
        where: { id: { in: [...logCaseIds] } },
        select: {
          id: true,
          caseNumber: true,
          caseYear: true,
          prosecutionCaseNumber: true,
          complainantName: true,
          governorate: true,
          hospitalName: true,
          entityName: true,
          status: true,
          subCommittee: { select: { name: true } },
        },
      })
    : [];
  const logCaseMap = new Map(logCases.map((c) => [c.id, c]));

  const outRows: string[][] = [];

  for (const c of cases) {
    const u = userMap.get(c.createdById || "");
    outRows.push([
      "قيد أولي",
      u?.fullName || "—",
      ROLE_LABELS[u?.role || ""] || u?.role || "—",
      fmtDateTime(c.createdAt),
      c.caseNumber,
      String(c.caseYear),
      c.prosecutionCaseNumber || "—",
      c.complainantName || "—",
      c.governorate || "—",
      c.hospitalName || c.entityName || "—",
      c.subCommittee?.name || "—",
      STATUS_LABELS[c.status] || c.status,
      "—",
    ]);
  }

  for (const a of actions) {
    const u = userMap.get(a.recordedById || "");
    const c = a.case;
    outRows.push([
      "تقرير لجنة فرعية",
      u?.fullName || "—",
      ROLE_LABELS[u?.role || ""] || u?.role || "—",
      fmtDateTime(a.createdAt),
      c?.caseNumber || "—",
      c ? String(c.caseYear) : "—",
      c?.prosecutionCaseNumber || "—",
      c?.complainantName || "—",
      c?.governorate || "—",
      c?.hospitalName || c?.entityName || "—",
      c?.subCommittee?.name || "—",
      c ? STATUS_LABELS[c.status] || c.status : "—",
      a.faultDescription || a.actionTaken || "—",
    ]);
  }

  for (const d of decisions) {
    const u = userMap.get(d.decidedById || "");
    const c = d.case;
    outRows.push([
      "قرار لجنة عليا",
      u?.fullName || "—",
      ROLE_LABELS[u?.role || ""] || u?.role || "—",
      fmtDateTime(d.createdAt),
      c?.caseNumber || "—",
      c ? String(c.caseYear) : "—",
      c?.prosecutionCaseNumber || "—",
      c?.complainantName || "—",
      c?.governorate || "—",
      c?.hospitalName || c?.entityName || "—",
      c?.subCommittee?.name || "—",
      c ? STATUS_LABELS[c.status] || c.status : "—",
      `${DECISION_LABELS[d.decisionType] || d.decisionType}${d.decisionDetails ? ` — ${d.decisionDetails}` : ""}`,
    ]);
  }

  // منع تكرار تعيين 3 أطباء على نفس القضية لنفس الموظف في نفس اليوم
  const seenAssign = new Set<string>();
  for (const l of logs) {
    if (!l.userId) continue;
    const u = userMap.get(l.userId);
    const cid = (l.afterData as any)?.caseId || (l.entityType === "Case" ? l.entityId : null);
    const c = cid ? logCaseMap.get(String(cid)) : null;

    if (l.action === "ASSIGN_EXAMINER") {
      const dayKey = `${l.userId}:${cid || l.entityId}:${new Date(l.createdAt).toISOString().slice(0, 10)}`;
      if (seenAssign.has(dayKey)) continue;
      seenAssign.add(dayKey);
    }

    const actionLabel =
      l.action === "ROUTE_TO_SUBCOMMITTEE"
        ? "توجيه للجنة فرعية"
        : l.action === "ASSIGN_EXAMINER"
          ? "تعيين لجنة فحص"
          : l.entityType === "Payment"
            ? "إجراء مالي / صرف"
            : "تعديل بيانات";

    outRows.push([
      actionLabel,
      u?.fullName || "—",
      ROLE_LABELS[u?.role || ""] || u?.role || "—",
      fmtDateTime(l.createdAt),
      c?.caseNumber || "—",
      c ? String(c.caseYear) : "—",
      c?.prosecutionCaseNumber || "—",
      c?.complainantName || "—",
      c?.governorate || "—",
      c?.hospitalName || c?.entityName || "—",
      c?.subCommittee?.name || "—",
      c ? STATUS_LABELS[c.status] || c.status : "—",
      l.entityType,
    ]);
  }

  // ترتيب تنازلي حسب التاريخ
  outRows.sort((a, b) => (b[3] > a[3] ? 1 : b[3] < a[3] ? -1 : 0));

  const headers = [
    "نوع الإجراء",
    "الموظف",
    "الدور الوظيفي",
    "التاريخ والوقت",
    "رقم السجل / الوارد",
    "السنة",
    "رقم القضية / المحضر",
    "اسم الشاكي",
    "المحافظة",
    "الجهة / المنشأة",
    "اللجنة الفرعية",
    "الحالة الحالية",
    "تفاصيل / ملاحظة",
  ];

  const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...outRows.map((r) => r.map(csvCell).join(","))].join("\n");
  const filename = `تقرير_الإنجاز_${startStr || "الكل"}_${endStr || new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
