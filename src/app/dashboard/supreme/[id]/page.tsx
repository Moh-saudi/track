import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DecisionForm } from "./decision-form";
import { AttachmentUploader } from "@/app/dashboard/_components/attachment-uploader";
import { formatDate } from "@/lib/formatters";
import { Download, CheckCircle2, ArrowRight, Paperclip, FileText, History, Users, Calendar } from "lucide-react";

const STATUS_LABELS: Record<string, string> = {
  PENDING_SUPREME_REVIEW: "بانتظار القرار",
  APPROVED: "معتمدة",
  REFERRED_FOR_REVIEW: "محالة لإعادة الدراسة",
};

const DECISION_LABELS: Record<string, string> = {
  APPROVE: "اعتماد قرار اللجنة الفرعية",
  REFER_BACK: "إحالة لإعادة الدراسة",
  DIFFERENT: "قرار مغاير",
};

export default async function SupremeCaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [caseRecord, subCommittees, actions, attachments, supremeDecisions, reviewers, specialties] = await Promise.all([
    prisma.case.findUnique({
      where: { id },
      include: { subCommittee: true },
    }),
    prisma.subCommittee.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.caseAction.findMany({
      where: { caseId: id },
      orderBy: { createdAt: "desc" },
      include: { recordedBy: { select: { fullName: true } } },
      take: 10,
    }),
    prisma.attachment.findMany({
      where: { caseId: id },
      orderBy: { uploadedAt: "desc" },
      take: 30,
    }),
    prisma.supremeDecision.findMany({
      where: { caseId: id },
      orderBy: { createdAt: "desc" },
      include: { decidedBy: { select: { fullName: true } } },
      take: 10,
    }),
    prisma.caseReviewer.findMany({
      where: { caseId: id, status: { not: "RECUSED" } },
      include: {
        doctor: {
          select: { id: true, name: true, title: true, employer: true, specialty: { select: { name: true } } },
        },
        user: {
          select: { id: true, fullName: true, employer: true },
        },
      },
      orderBy: { assignedAt: "asc" },
    }),
    prisma.caseSpecialty.findMany({
      where: { caseId: id },
      include: { specialty: { select: { id: true, name: true } } },
    }),
  ]);

  if (!caseRecord) notFound();

  const session = await getServerSession(authOptions);
  const userRole = (session?.user as any)?.role;
  const isSupremeMember = userRole === "SUPREME_COMMITTEE";

  const latestAction = actions[0];
  const canIssueDecision = caseRecord.status === "PENDING_SUPREME_REVIEW" && isSupremeMember;

  return (
    <div className="space-y-4 font-body max-w-7xl mx-auto">
      {/* ─── شريط الهوية العلوي المضغوط ─── */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-baseline gap-2">
            <h1 className="text-lg font-extrabold font-heading text-slate-900 font-mono">
              وارد #{caseRecord.caseNumber}
            </h1>
            {caseRecord.prosecutionCaseNumber && (
              <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                {caseRecord.prosecutionCaseNumber}
                {caseRecord.reportYear ? ` لسنة ${caseRecord.reportYear}` : ""}
              </span>
            )}
          </div>
          {caseRecord.subCommittee?.name && (
            <span className="text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md">
              {caseRecord.subCommittee.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
              caseRecord.status === "PENDING_SUPREME_REVIEW"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : caseRecord.status === "APPROVED"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-sky-50 text-sky-800 border-sky-200"
            }`}
          >
            {STATUS_LABELS[caseRecord.status] ?? caseRecord.status}
          </span>
          <a
            href="/dashboard/supreme"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>رجوع</span>
          </a>
        </div>
      </div>

      {/* ─── تخطيط ثنائي مضغوط: ملخص السجل يميناً | نموذج القرار يساراً ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* العمود الأيمن: ملف القضية + نتيجة الفرعية + المرفقات */}
        <div className="lg:col-span-5 space-y-3">
          {/* بطاقة ملخص القضية الموحدة */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-xs font-bold font-heading text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-700" />
                <span>بيانات السجل والواقعة</span>
              </h2>
              {caseRecord.incomingDate && (
                <span className="text-[11px] font-mono text-slate-500">
                  الوارد: {formatDate(caseRecord.incomingDate)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">الشاكي / المريض</span>
                <span className="font-bold text-slate-900 block mt-0.5 truncate" title={caseRecord.complainantName || ""}>
                  {caseRecord.complainantName || "—"}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">المشكو في حقه</span>
                <span className="font-bold text-slate-900 block mt-0.5 truncate" title={caseRecord.respondentName || ""}>
                  {caseRecord.respondentName || "—"}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">المنشأة الطبية</span>
                <span className="font-bold text-slate-900 block mt-0.5 truncate" title={caseRecord.entityName || caseRecord.hospitalName || ""}>
                  {caseRecord.entityName || caseRecord.hospitalName || "—"}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">النيابة المختصة</span>
                <span className="font-bold text-slate-900 block mt-0.5 truncate" title={caseRecord.prosecution || ""}>
                  {caseRecord.prosecution || "شكوى مباشرة"}
                </span>
              </div>
            </div>

            {/* وصف القضية المضغوط */}
            <div className="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200/70">
              <span className="text-[10px] font-bold text-slate-500 block mb-1">وصف القضية</span>
              <p className="text-xs text-slate-700 leading-relaxed max-h-24 overflow-y-auto">
                {caseRecord.description || "لا يوجد وصف مدون"}
              </p>
            </div>

            {/* بيانات اللجنة الفرعية وتاريخ الانعقاد وفريق الفحص */}
            <div className="p-3 rounded-lg bg-teal-50/70 border border-teal-200 space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-teal-200/70 pb-1.5">
                <span className="text-[11px] font-bold text-teal-900 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>بيانات ونتيجة اللجنة الفرعية</span>
                </span>
                <span className="text-[10px] font-bold text-teal-800 bg-white/80 border border-teal-200 px-2 py-0.5 rounded">
                  {caseRecord.subCommittee?.name || "غير محددة"}
                </span>
              </div>

              {/* التواريخ والمقرر */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="bg-white/75 rounded-md px-2 py-1 border border-teal-100">
                  <span className="text-[10px] text-slate-500 block">تاريخ انعقاد الجلسة</span>
                  <span className="font-bold font-mono text-slate-900 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-teal-700 shrink-0" />
                    {caseRecord.meetingDate || latestAction?.meetingDate
                      ? formatDate((caseRecord.meetingDate || latestAction?.meetingDate)!)
                      : "لم يُحدد"}
                  </span>
                </div>
                <div className="bg-white/75 rounded-md px-2 py-1 border border-teal-100">
                  <span className="text-[10px] text-slate-500 block">تاريخ الإحالة / التقرير</span>
                  <span className="font-bold font-mono text-slate-900">
                    {latestAction?.reportDate
                      ? formatDate(latestAction.reportDate)
                      : caseRecord.assignedAt
                      ? formatDate(caseRecord.assignedAt)
                      : "—"}
                  </span>
                </div>
              </div>

              {/* النتيجة والتخصصات */}
              <div className="bg-white/85 rounded-md px-2.5 py-1.5 border border-teal-200/80 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-teal-800">قرار اللجنة الفرعية:</span>
                  {latestAction?.recordedBy?.fullName && (
                    <span className="text-[10px] text-slate-500">المقرر: {latestAction.recordedBy.fullName}</span>
                  )}
                </div>
                <p className="text-xs font-extrabold font-heading text-slate-900">
                  {latestAction?.faultDescription || "لم يُحدد بعد من الفرعية"}
                </p>
                {specialties.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {specialties.map((s) => (
                      <span
                        key={s.id}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold"
                      >
                        {s.specialty.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* أعضاء فريق الفحص (الأطباء الاستشاريون) */}
              <div className="bg-white/85 rounded-md px-2.5 py-1.5 border border-teal-200/80 space-y-1">
                <span className="text-[10px] font-bold text-teal-900 flex items-center gap-1">
                  <Users className="w-3 h-3 text-teal-700" />
                  <span>أعضاء لجنة الفحص ({reviewers.length})</span>
                </span>
                {reviewers.length === 0 ? (
                  <p className="text-[11px] text-slate-500">لم يتم تسمية أطباء لفريق الفحص على هذا السجل</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {reviewers.map((rev) => {
                      const docName = rev.doctor
                        ? `${rev.doctor.title ? rev.doctor.title + " " : ""}${rev.doctor.name}`
                        : rev.user?.fullName || "عضو فاحص";
                      const specName = rev.doctor?.specialty?.name;
                      const roleTag = rev.roleInTeam === "HEAD_EXAMINER" ? "مقرر" : "فاحص";
                      return (
                        <span
                          key={rev.id}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
                          title={rev.doctor?.employer || rev.user?.employer || ""}
                        >
                          <span>{docName}</span>
                          {specName && <span className="text-[10px] text-teal-700">({specName})</span>}
                          <span className="text-[9px] px-1 rounded bg-teal-100 text-teal-800">{roleTag}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* المرفقات المضغوطة */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
            <h2 className="text-xs font-bold font-heading text-slate-900 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-teal-700" />
              <span>المرفقات ({attachments.length})</span>
            </h2>
            {attachments.length > 0 && (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                {attachments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/70"
                  >
                    <span className="truncate text-slate-700 font-medium">{a.fileName}</span>
                    <a
                      href={`/api/cases/${caseRecord.id}/attachments/${a.id}/download`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 rounded bg-white border border-slate-200 text-teal-700 hover:bg-teal-50 transition-colors shrink-0"
                      title="تحميل المرفق"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <AttachmentUploader caseId={caseRecord.id} />
          </div>

          {/* قرارات اللجنة العليا السابقة إن وجدت */}
          {supremeDecisions.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
              <h2 className="text-xs font-bold font-heading text-slate-900 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-600" />
                <span>قرارات اللجنة العليا السابقة ({supremeDecisions.length})</span>
              </h2>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {supremeDecisions.map((d) => (
                  <div key={d.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          d.decisionType === "APPROVE"
                            ? "bg-emerald-100 text-emerald-700"
                            : d.decisionType === "REFER_BACK"
                            ? "bg-orange-100 text-orange-700"
                            : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {DECISION_LABELS[d.decisionType]}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{formatDate(d.meetingDate)}</span>
                    </div>
                    {d.decisionDetails && <p className="text-slate-700 leading-relaxed">{d.decisionDetails}</p>}
                    <p className="text-[10px] text-slate-400">بواسطة: {d.decidedBy.fullName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* العمود الأيسر: نموذج إصدار القرار النهائي (مرئي بالكامل فوراً) */}
        <div className="lg:col-span-7">
          {canIssueDecision ? (
            <div className="bg-white rounded-xl border border-slate-200 border-t-2 border-t-teal-600 p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <h2 className="text-sm font-extrabold font-heading text-slate-900">إصدار القرار النهائي</h2>
                <span className="text-[11px] text-slate-500">الدائرة العليا للمسؤولية الطبية</span>
              </div>
              <DecisionForm
                caseId={caseRecord.id}
                subCommittees={subCommittees}
                subCommitteeFinding={latestAction?.faultDescription}
              />
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs">
              <strong>ملاحظة:</strong>{" "}
              {caseRecord.status === "PENDING_SUPREME_REVIEW" && !isSupremeMember ? (
                <span>
                  السجل بانتظار قرار اللجنة العليا. صلاحيتك الحالية مخصصة للرقابة والمتابعة دون حق إصدار قرارات نهائية.
                </span>
              ) : (
                <span>
                  لا يمكن إصدار قرار جديد — حالة السجل:{" "}
                  <strong>{STATUS_LABELS[caseRecord.status] ?? caseRecord.status}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
