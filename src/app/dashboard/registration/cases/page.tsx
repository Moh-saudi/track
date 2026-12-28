import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RegistrationDashboardClient } from "../registration-dashboard-client";
import { SerializedCase } from "../cases-table";

export const revalidate = 0;

function safeIsoDate(d: any): string | null {
  if (!d) return null;
  const date = new Date(d);
  return isNaN(date.getTime()) ? null : date.toISOString();
}

export default async function RegistrationCasesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const currentUserId = (session.user as any)?.id;
  const userRole = (session?.user as any)?.role;
  const canSeeAll = ["ADMIN", "FOLLOW_UP_OFFICER", "SUPREME_SUPERVISOR", "REGISTRATION_CLERK"].includes(userRole);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const [
    cases,
    totalSystemCasesCount,
    todaySystemCount,
    yesterdaySystemCount,
    subCommittees,
  ] = await Promise.all([
    (async () => {
      try {
        return await prisma.case.findMany({
          where: canSeeAll ? {} : { createdById: currentUserId },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            caseNumber: true,
            caseYear: true,
            registrationType: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            incomingDate: true,
            prosecution: true,
            prosecutionCaseNumber: true,
            complainantName: true,
            respondentName: true,
            entityName: true,
            hospitalName: true,
            createdById: true,
            subCommitteeId: true,
            attachmentsCount: true,
            subCommittee: { select: { id: true, name: true } },
            createdBy: { select: { id: true, fullName: true } },
          },
          take: 3000,
        });
      } catch {
        return [];
      }
    })(),
    (async () => {
      try { return await prisma.case.count(); } catch { return 0; }
    })(),
    (async () => {
      try { return await prisma.case.count({ where: { createdAt: { gte: todayStart } } }); } catch { return 0; }
    })(),
    (async () => {
      try { return await prisma.case.count({ where: { createdAt: { gte: yesterdayStart, lt: todayStart } } }); } catch { return 0; }
    })(),
    (async () => {
      try {
        return await prisma.subCommittee.findMany({
          where: { active: true },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        });
      } catch {
        return [];
      }
    })(),
  ]);

  // حساب إحصائيات الموظف الشخصية فقط (createdById === currentUserId)
  const myCases = (cases || []).filter((c: any) => c.createdById === currentUserId);
  const myTotalCasesCount = myCases.length;
  let myTodayCount = 0;
  let myYesterdayCount = 0;
  let myPendingRoutingCount = 0;
  let myComplaintsCount = 0;
  let myProsecutionCasesCount = 0;
  let myReportsCount = 0;

  for (const c of myCases) {
    if (c.createdAt) {
      const d = new Date(c.createdAt);
      if (d >= todayStart) {
        myTodayCount++;
      } else if (d >= yesterdayStart && d < todayStart) {
        myYesterdayCount++;
      }
    }
    if (c.status === "REGISTERED") {
      myPendingRoutingCount++;
    }
    if (c.registrationType === "COMPLAINT") {
      myComplaintsCount++;
    } else if (c.registrationType === "CASE") {
      myProsecutionCasesCount++;
    } else if (c.registrationType === "REPORT") {
      myReportsCount++;
    }
  }

  const serializedCases: SerializedCase[] = (cases || []).map((c: any) => {
    const isCreatedByMe = c.createdById === currentUserId;
    const createdAtTime = c.createdAt ? new Date(c.createdAt).getTime() : 0;
    const updatedAtTime = c.updatedAt ? new Date(c.updatedAt).getTime() : 0;
    const isModified = updatedAtTime - createdAtTime > 60000;

    return {
      id: c.id,
      caseNumber: c.caseNumber || "—",
      caseYear: c.caseYear || new Date().getFullYear(),
      prosecutionCaseNumber: c.prosecutionCaseNumber || null,
      registrationType: c.registrationType || "COMPLAINT",
      complainantName: c.complainantName || null,
      prosecution: c.prosecution || null,
      respondentName: c.respondentName || null,
      entityType: c.entityType || null,
      entityName: c.entityName || c.hospitalName || null,
      hospitalName: c.entityName || c.hospitalName || null,
      incomingDate: safeIsoDate(c.incomingDate),
      attachmentsCount: typeof c.attachmentsCount === "number" ? c.attachmentsCount : 0,
      status: c.status || "REGISTERED",
      createdAt: safeIsoDate(c.createdAt) || new Date().toISOString(),
      updatedAt: safeIsoDate(c.updatedAt) || new Date().toISOString(),
      isModified,
      createdById: c.createdById || "",
      createdByName: c.createdBy?.fullName || "موظف تسجيل",
      isCreatedByMe,
      subCommittee: c.subCommittee || null,
      specialties: Array.isArray(c.specialties)
        ? c.specialties.map((s: any) => ({
            id: s.id,
            specialty: { id: s.specialty?.id || s.id, name: s.specialty?.name || "تخصص غير محدد" },
          }))
        : [],
    };
  });

  return (
    <RegistrationDashboardClient
      cases={serializedCases}
      totalSystemCasesCount={totalSystemCasesCount}
      myTotalCasesCount={myTotalCasesCount}
      myTodayCount={myTodayCount}
      myYesterdayCount={myYesterdayCount}
      todaySystemCount={todaySystemCount}
      yesterdaySystemCount={yesterdaySystemCount}
      myPendingRoutingCount={myPendingRoutingCount}
      myComplaintsCount={myComplaintsCount}
      myProsecutionCasesCount={myProsecutionCasesCount}
      myReportsCount={myReportsCount}
      subCommittees={subCommittees}
      currentUser={session.user}
      initialTab="cases"
    />
  );
}
