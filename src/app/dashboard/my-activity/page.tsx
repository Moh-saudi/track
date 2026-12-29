import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  Clock,
  Calendar,
  TrendingUp,
  Users,
  CheckCircle2,
  ClipboardList,
  Scale,
  Stethoscope,
  FileCheck,
  Coins,
  ShieldCheck,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatNumber } from "@/lib/formatters";
import { StatCard } from "@/components/ui/StatCard";
import { MyActivityExportControls } from "./export-controls";

export const revalidate = 0;

export const metadata = {
  title: "تقارير أدائي وإنجازي | اللجنة العليا للمسؤولية الطبية",
  description: "تقرير يومي وشخصي بمعدلات الإنجاز حسب الدور الوظيفي لكل موظف",
};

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

const ROLE_TASK_LABEL: Record<string, string> = {
  ADMIN: "إجمالي العمليات المسجّلة",
  REGISTRATION_CLERK: "السجلات المقيدة (قيد أولي)",
  FOLLOW_UP_OFFICER: "التوجيهات ومتابعة السجلات",
  SUBCOMMITTEE_MEMBER: "تقارير ودراسات اللجان الفرعية",
  SUPREME_COMMITTEE: "قرارات واعتمادات اللجنة العليا",
  SUPREME_SUPERVISOR: "عمليات الرقابة والمتابعة",
  FINANCE: "إجراءات الصرف والتحديثات المالية",
  RISK_OFFICER: "عمليات تصحيح المسار والرقابة",
};

function bucketDate(d: Date, todayStart: Date, yesterdayStart: Date, weekStart: Date, monthStart: Date) {
  return {
    today: d >= todayStart,
    yesterday: d >= yesterdayStart && d < todayStart,
    week: d >= weekStart,
    month: d >= monthStart,
  };
}

interface Counter {
  today: number;
  yesterday: number;
  week: number;
  month: number;
  total: number;
}

function emptyCounter(): Counter {
  return { today: 0, yesterday: 0, week: 0, month: 0, total: 0 };
}

function addDate(c: Counter, raw: Date | string | null | undefined, todayStart: Date, yesterdayStart: Date, weekStart: Date, monthStart: Date) {
  c.total++;
  if (!raw) return;
  const d = new Date(raw);
  if (isNaN(d.getTime())) return;
  const b = bucketDate(d, todayStart, yesterdayStart, weekStart, monthStart);
  if (b.today) c.today++;
  if (b.yesterday) c.yesterday++;
  if (b.week) c.week++;
  if (b.month) c.month++;
}

export default async function MyActivityPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const user = session.user as any;
  const currentUserId = user.id as string;
  const currentRole = (user.role as string) || "REGISTRATION_CLERK";
  const isSupervisor = ["ADMIN", "SUPREME_SUPERVISOR", "RISK_OFFICER"].includes(currentRole);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 6);
  const monthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);

  const [users, cases, actions, decisions, logs, reviewerCaseRows] = await Promise.all([
    isSupervisor
      ? prisma.user.findMany({
          select: { id: true, fullName: true, email: true, role: true, active: true },
          orderBy: { fullName: "asc" },
        })
      : prisma.user.findMany({
          where: { id: currentUserId },
          select: { id: true, fullName: true, email: true, role: true, active: true },
        }),
    prisma.case.findMany({
      where: isSupervisor ? {} : { createdById: currentUserId },
      select: { createdById: true, createdAt: true },
    }),
    prisma.caseAction.findMany({
      where: isSupervisor ? {} : { recordedById: currentUserId },
      select: { recordedById: true, createdAt: true },
    }),
    prisma.supremeDecision.findMany({
      where: isSupervisor ? {} : { decidedById: currentUserId },
      select: { decidedById: true, createdAt: true },
    }),
    prisma.auditLog.findMany({
      where: isSupervisor
        ? { action: { in: ["ROUTE_TO_SUBCOMMITTEE", "ASSIGN_EXAMINER", "UPDATE"] } }
        : { userId: currentUserId, action: { in: ["ROUTE_TO_SUBCOMMITTEE", "ASSIGN_EXAMINER", "UPDATE"] } },
      select: { userId: true, action: true, entityType: true, entityId: true, createdAt: true },
    }),
    prisma.caseReviewer.findMany({
      select: { id: true, caseId: true },
    }),
  ]);
  const reviewerToCase = new Map(reviewerCaseRows.map((r) => [r.id, r.caseId]));

  // حساب إحصائيات كل موظف حسب نوع المهمة
  const byUser = new Map<
    string,
    {
      registrations: Counter;
      routings: Counter;
      subReports: Counter;
      supremeDecisions: Counter;
      financeActions: Counter;
      updates: Counter;
    }
  >();

  const ensureUser = (id: string) => {
    if (!byUser.has(id)) {
      byUser.set(id, {
        registrations: emptyCounter(),
        routings: emptyCounter(),
        subReports: emptyCounter(),
        supremeDecisions: emptyCounter(),
        financeActions: emptyCounter(),
        updates: emptyCounter(),
      });
    }
    return byUser.get(id)!;
  };

  for (const u of users) ensureUser(u.id);

  for (const c of cases) {
    if (c.createdById) addDate(ensureUser(c.createdById).registrations, c.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
  }
  for (const a of actions) {
    if (a.recordedById) addDate(ensureUser(a.recordedById).subReports, a.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
  }
  for (const d of decisions) {
    if (d.decidedById) addDate(ensureUser(d.decidedById).supremeDecisions, d.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
  }
  // منع تضخيم عدّاد ASSIGN_EXAMINER عند تعيين أكثر من طبيب لنفس القضية
  const seenAssignCase = new Set<string>();
  const seenAssignCaseByDay = new Set<string>();

  for (const l of logs) {
    if (!l.userId) continue;
    const bucket = ensureUser(l.userId);
    if (l.action === "ASSIGN_EXAMINER") {
      const caseId = reviewerToCase.get(l.entityId) || l.entityId;
      const d = l.createdAt ? new Date(l.createdAt) : null;
      const totalKey = `${l.userId}:${caseId}`;
      if (!seenAssignCase.has(totalKey)) {
        seenAssignCase.add(totalKey);
        bucket.routings.total++;
      }
      if (d && !isNaN(d.getTime())) {
        const dayKey = `${l.userId}:${caseId}:${d.toISOString().slice(0, 10)}`;
        if (!seenAssignCaseByDay.has(dayKey)) {
          seenAssignCaseByDay.add(dayKey);
          const b = bucketDate(d, todayStart, yesterdayStart, weekStart, monthStart);
          if (b.today) bucket.routings.today++;
          if (b.yesterday) bucket.routings.yesterday++;
          if (b.week) bucket.routings.week++;
          if (b.month) bucket.routings.month++;
        }
      }
    } else if (l.action === "ROUTE_TO_SUBCOMMITTEE") {
      addDate(bucket.routings, l.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
    } else if (l.entityType === "Payment") {
      addDate(bucket.financeActions, l.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
    } else if (l.action === "UPDATE") {
      addDate(bucket.updates, l.createdAt, todayStart, yesterdayStart, weekStart, monthStart);
    }
  }

  const pickPrimaryCounter = (role: string, stats: ReturnType<typeof ensureUser>): Counter => {
    if (role === "REGISTRATION_CLERK") return stats.registrations;
    if (role === "FOLLOW_UP_OFFICER") return stats.routings.total > 0 ? stats.routings : stats.updates;
    if (role === "SUBCOMMITTEE_MEMBER") return stats.subReports;
    if (role === "SUPREME_COMMITTEE") return stats.supremeDecisions;
    if (role === "FINANCE") return stats.financeActions;
    return {
      today:
        stats.registrations.today +
        stats.routings.today +
        stats.subReports.today +
        stats.supremeDecisions.today +
        stats.financeActions.today +
        stats.updates.today,
      yesterday:
        stats.registrations.yesterday +
        stats.routings.yesterday +
        stats.subReports.yesterday +
        stats.supremeDecisions.yesterday +
        stats.financeActions.yesterday +
        stats.updates.yesterday,
      week:
        stats.registrations.week +
        stats.routings.week +
        stats.subReports.week +
        stats.supremeDecisions.week +
        stats.financeActions.week +
        stats.updates.week,
      month:
        stats.registrations.month +
        stats.routings.month +
        stats.subReports.month +
        stats.supremeDecisions.month +
        stats.financeActions.month +
        stats.updates.month,
      total:
        stats.registrations.total +
        stats.routings.total +
        stats.subReports.total +
        stats.supremeDecisions.total +
        stats.financeActions.total +
        stats.updates.total,
    };
  };

  const myStats = ensureUser(currentUserId);
  const myPrimary = pickPrimaryCounter(currentRole, myStats);

  const staffRows = isSupervisor
    ? users
        .map((u) => {
          const st = ensureUser(u.id);
          const primary = pickPrimaryCounter(u.role, st);
          const combinedToday =
            st.registrations.today +
            st.routings.today +
            st.subReports.today +
            st.supremeDecisions.today +
            st.financeActions.today +
            st.updates.today;
          const combinedYesterday =
            st.registrations.yesterday +
            st.routings.yesterday +
            st.subReports.yesterday +
            st.supremeDecisions.yesterday +
            st.financeActions.yesterday +
            st.updates.yesterday;
          const combinedWeek =
            st.registrations.week +
            st.routings.week +
            st.subReports.week +
            st.supremeDecisions.week +
            st.financeActions.week +
            st.updates.week;
          const combinedMonth =
            st.registrations.month +
            st.routings.month +
            st.subReports.month +
            st.supremeDecisions.month +
            st.financeActions.month +
            st.updates.month;
          const combinedTotal =
            st.registrations.total +
            st.routings.total +
            st.subReports.total +
            st.supremeDecisions.total +
            st.financeActions.total +
            st.updates.total;
          return {
            user: u,
            st,
            primary,
            combined: {
              today: combinedToday,
              yesterday: combinedYesterday,
              week: combinedWeek,
              month: combinedMonth,
              total: combinedTotal,
            },
          };
        })
        .sort((a, b) => b.combined.today - a.combined.today || b.combined.month - a.combined.month || b.combined.total - a.combined.total)
    : [];

  return (
    <div className="space-y-6 font-body" dir="rtl">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold font-heading text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-teal-700" />
            <span>{isSupervisor ? "تقارير إنجاز الموظفين اليومية" : "تقرير أدائي وإنجازي اليومي"}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            المستخدم: <strong className="text-slate-800">{user.fullName || user.name || user.email}</strong> — الدور الحالي:{" "}
            <strong className="text-teal-800">{ROLE_LABELS[currentRole] || currentRole}</strong> ({ROLE_TASK_LABEL[currentRole] || "العمليات"})
          </p>
        </div>
        {(currentRole === "REGISTRATION_CLERK" || isSupervisor || currentRole === "FOLLOW_UP_OFFICER") && (
          <Link
            href="/dashboard/registration/reports"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 transition-colors w-fit"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>تقارير التسجيل التفصيلية</span>
          </Link>
        )}
      </div>

      {/* أدوات التصدير والاستخراج حسب الدور والفترة الزمنية */}
      <MyActivityExportControls
        isSupervisor={isSupervisor}
        users={users.map((u) => ({ id: u.id, fullName: u.fullName, role: u.role }))}
      />

      {/* بطاقات إنجاز المستخدم الحالي حسب دوره */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <StatCard
          title="إنجازي اليوم"
          value={formatNumber(myPrimary.today)}
          icon={<Clock className="w-5 h-5" />}
          variant={myPrimary.today > 0 ? "teal" : "slate"}
          description={ROLE_TASK_LABEL[currentRole]}
        />
        <StatCard
          title="إنجازي أمس"
          value={formatNumber(myPrimary.yesterday)}
          icon={<Calendar className="w-5 h-5" />}
          variant="sky"
          description="إجمالي أمس فقط"
        />
        <StatCard
          title="آخر 7 أيام"
          value={formatNumber(myPrimary.week)}
          icon={<TrendingUp className="w-5 h-5" />}
          variant="violet"
          description="خلال الأسبوع الحالي"
        />
        <StatCard
          title="هذا الشهر"
          value={formatNumber(myPrimary.month)}
          icon={<CheckCircle2 className="w-5 h-5" />}
          variant="slate"
          description="منذ بداية الشهر الحالي"
        />
        <StatCard
          title="الإجمالي التراكمي"
          value={formatNumber(myPrimary.total)}
          icon={<ShieldCheck className="w-5 h-5" />}
          variant="teal"
          description="إجمالي إنجاز حسابك"
        />
      </div>

      {/* تفصيل حسب نوع المهمة للمستخدم الحالي */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h2 className="text-sm font-bold font-heading text-slate-900">
            تفصيل نشاط حسابي حسب نوع الإجراء
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 text-slate-600 font-heading font-bold border-b border-slate-200">
              <tr>
                <th className="p-3">نوع الإجراء</th>
                <th className="p-3 text-center">اليوم</th>
                <th className="p-3 text-center">أمس</th>
                <th className="p-3 text-center">آخر 7 أيام</th>
                <th className="p-3 text-center">هذا الشهر</th>
                <th className="p-3 text-center">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {[
                { label: "قيد وتسجيل سجلات جديدة", icon: ClipboardList, c: myStats.registrations },
                { label: "توجيه وإحالة للجان الفرعية", icon: Scale, c: myStats.routings },
                { label: "رفع تقارير ودراسات فرعية", icon: Stethoscope, c: myStats.subReports },
                { label: "اعتماد قرارات اللجنة العليا", icon: FileCheck, c: myStats.supremeDecisions },
                { label: "إجراءات الصرف والمستحقات المالية", icon: Coins, c: myStats.financeActions },
                { label: "تعديلات وتحديثات على السجلات", icon: CheckCircle2, c: myStats.updates },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <tr key={row.label} className="hover:bg-slate-50/70">
                    <td className="p-3 font-semibold text-slate-800 flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span>{row.label}</span>
                    </td>
                    <td className={`p-3 text-center font-mono ${row.c.today > 0 ? "font-bold text-teal-800" : "text-slate-400"}`}>
                      {formatNumber(row.c.today)}
                    </td>
                    <td className={`p-3 text-center font-mono ${row.c.yesterday > 0 ? "font-bold text-sky-800" : "text-slate-400"}`}>
                      {formatNumber(row.c.yesterday)}
                    </td>
                    <td className="p-3 text-center font-mono text-slate-700">{formatNumber(row.c.week)}</td>
                    <td className="p-3 text-center font-mono text-slate-700">{formatNumber(row.c.month)}</td>
                    <td className="p-3 text-center font-mono font-bold text-slate-900">{formatNumber(row.c.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* جدول جميع الموظفين (يظهر فقط للمدير / المشرف الأعلى / مسؤول المخاطر) */}
      {isSupervisor && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-700" />
              <div>
                <h2 className="text-sm font-bold font-heading text-slate-900">
                  إنجاز جميع الموظفين حسب الدور ({staffRows.length} موظف)
                </h2>
                <p className="text-[11px] text-slate-500">
                  مرتبة تنازليًا حسب نشاط اليوم ثم الشهر — يظهر هذا القسم للإدارة والرقابة فقط
                </p>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 font-heading font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="p-3 whitespace-nowrap">الموظف</th>
                  <th className="p-3 whitespace-nowrap">الدور الوظيفي</th>
                  <th className="p-3 text-center whitespace-nowrap">اليوم</th>
                  <th className="p-3 text-center whitespace-nowrap">أمس</th>
                  <th className="p-3 text-center whitespace-nowrap">آخر 7 أيام</th>
                  <th className="p-3 text-center whitespace-nowrap">هذا الشهر</th>
                  <th className="p-3 text-center whitespace-nowrap">الإجمالي</th>
                  <th className="p-3 text-center whitespace-nowrap">قيد</th>
                  <th className="p-3 text-center whitespace-nowrap">توجيه</th>
                  <th className="p-3 text-center whitespace-nowrap">فرعية</th>
                  <th className="p-3 text-center whitespace-nowrap">عليا</th>
                  <th className="p-3 text-center whitespace-nowrap">مالية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {staffRows.map(({ user: u, st, combined }) => (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="p-3 whitespace-nowrap">
                      <span className="font-bold text-slate-900 block">{u.fullName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{u.email}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td className={`p-3 text-center font-mono ${combined.today > 0 ? "font-bold text-teal-800 bg-teal-50/50" : "text-slate-400"}`}>
                      {formatNumber(combined.today)}
                    </td>
                    <td className={`p-3 text-center font-mono ${combined.yesterday > 0 ? "font-bold text-sky-800" : "text-slate-400"}`}>
                      {formatNumber(combined.yesterday)}
                    </td>
                    <td className="p-3 text-center font-mono text-slate-700">{formatNumber(combined.week)}</td>
                    <td className="p-3 text-center font-mono text-slate-700">{formatNumber(combined.month)}</td>
                    <td className="p-3 text-center font-mono font-bold text-slate-900">{formatNumber(combined.total)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(st.registrations.total)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(st.routings.total)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(st.subReports.total)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(st.supremeDecisions.total)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(st.financeActions.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
