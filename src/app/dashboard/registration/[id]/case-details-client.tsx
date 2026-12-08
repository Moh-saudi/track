"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDate, formatDateTime } from "@/lib/formatters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { AttachmentUploader } from "@/app/dashboard/_components/attachment-uploader";
import {
  FileText,
  Calendar,
  User,
  Paperclip,
  ArrowRight,
  Stethoscope,
  Edit3,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  UserCheck,
  Activity,
  Download,
  Scale,
  RotateCcw,
  X,
} from "lucide-react";

interface Props {
  caseRecord: any;
  caseAuditLogs: any[];
  currentRole: string;
  currentUserId: string;
  subCommittees?: Array<{ id: string; name: string }>;
}

export function CaseDetailsClient({
  caseRecord,
  caseAuditLogs,
  currentRole,
  currentUserId,
  subCommittees = [],
}: Props) {
  const router = useRouter();
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [targetSubId, setTargetSubId] = useState<string>(caseRecord?.subCommittee?.id || "");
  const [transferReason, setTransferReason] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null);

  async function handleAdminTransfer(action: "TRANSFER" | "REVERT") {
    if (!caseRecord) return;
    if (action === "TRANSFER" && !targetSubId) {
      setTransferError("يرجى اختيار اللجنة الفرعية المستهدفة");
      return;
    }
    setTransferring(true);
    setTransferError(null);
    setTransferSuccess(null);
    try {
      const res = await fetch(`/api/cases/${caseRecord.id}/admin-transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          subCommitteeId: action === "TRANSFER" ? targetSubId : undefined,
          reason: transferReason.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "تعذر تنفيذ الإجراء");
      setTransferSuccess(data.message || "تم تنفيذ الإجراء بنجاح");
      setTimeout(() => {
        setTransferModalOpen(false);
        setTransferSuccess(null);
        setTransferReason("");
        router.refresh();
      }, 1000);
    } catch (err: any) {
      setTransferError(err.message || "حدث خطأ أثناء تنفيذ الإجراء");
    } finally {
      setTransferring(false);
    }
  }
  if (!caseRecord) {
    return (
      <div className="p-6 sm:p-12 max-w-lg mx-auto text-center space-y-4 font-body" dir="rtl">
        <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h1 className="text-lg font-bold font-heading text-slate-900">السجل غير موجود</h1>
        <p className="text-xs text-slate-500">
          لم يتم العثور على هذا السجل في المنظومة، قد يكون معرّف السجل غير صحيح أو تم نقله.
        </p>
        <Link
          href="/dashboard/registration"
          className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold font-heading transition-colors"
        >
          <span>العودة لقائمة السجلات</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const isCreatedByMe = caseRecord.createdById === currentUserId;
  const isModified =
    new Date(caseRecord.updatedAt).getTime() - new Date(caseRecord.createdAt).getTime() > 60000;

  const typeConfig: Record<string, { label: string; variant: "sky" | "violet" | "slate" }> = {
    COMPLAINT: { label: "شكوى", variant: "sky" },
    CASE: { label: "قضية", variant: "violet" },
    REPORT: { label: "محضر", variant: "slate" },
  };

  const statusConfig: Record<string, { label: string; variant: "slate" | "amber" | "sky" | "emerald" | "rose" }> = {
    REGISTERED: { label: "بانتظار التوجيه للجنة", variant: "slate" },
    UNDER_SUBCOMMITTEE_REVIEW: { label: "قيد دراسة اللجنة الفرعية", variant: "amber" },
    PENDING_SUPREME_REVIEW: { label: "بانتظار اعتماد الدائرة العليا", variant: "sky" },
    APPROVED: { label: "معتمد بقرار نهائي", variant: "emerald" },
    REFERRED_FOR_REVIEW: { label: "محال لإعادة الدراسة", variant: "rose" },
    CLOSED: { label: "مغلق", variant: "slate" },
  };

  const typeInfo = typeConfig[caseRecord.registrationType] || { label: caseRecord.registrationType, variant: "slate" };
  const statusInfo = statusConfig[caseRecord.status] || { label: caseRecord.status, variant: "slate" };

  const canEdit =
    (currentRole === "REGISTRATION_CLERK" && caseRecord.status === "REGISTERED") ||
    currentRole === "ADMIN";

  const canRoute =
    (currentRole === "FOLLOW_UP_OFFICER" || currentRole === "ADMIN") &&
    (caseRecord.status === "REGISTERED" || caseRecord.status === "REFERRED_FOR_REVIEW" || !caseRecord.subCommitteeId);

  const backHref =
    currentRole === "FOLLOW_UP_OFFICER"
      ? "/dashboard/follow-up"
      : currentRole === "SUBCOMMITTEE_MEMBER"
      ? "/dashboard/subcommittee"
      : currentRole === "SUPREME_COMMITTEE"
      ? "/dashboard/supreme"
      : "/dashboard/registration";

  return (
    <div className="space-y-6 font-body pb-12">
      {/* تنبيه لموظف التسجيل عند استعراض سجل تم توجيهه */}
      {currentRole === "REGISTRATION_CLERK" && caseRecord.status !== "REGISTERED" && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 shadow-2xs">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>تم توجيه هذا السجل إلى اللجنة الفرعية. يُعرض لك للاطلاع فقط.</span>
        </div>
      )}

      {/* ─── رأس الصفحة ومسار التصفح ─── */}
      <PageHeader
        breadcrumbs={[
          { label: "الرئيسية", href: "/dashboard" },
          { label: "السجلات", href: backHref },
          { label: `وارد #${caseRecord.caseNumber}` },
        ]}
        title={`ملف السجل: وارد #${caseRecord.caseNumber} • ${typeInfo.label} ${caseRecord.prosecutionCaseNumber ? `(${caseRecord.prosecutionCaseNumber})` : ""} لسنة ${caseRecord.caseYear}`}
        description={`عرض شامل لبيانات الشاكي، الواقعة، جهة النيابة، ومسجّل السجل وحالة الوثائق المرفقة.`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={statusInfo.variant} size="md">
              {statusInfo.label}
            </Badge>

            {/* زر التوجيه المباشر لموظف المتابعة والتوجيه أو المشرف */}
            {canRoute && (
              <Link
                href={`/dashboard/follow-up/${caseRecord.id}/assign`}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold font-heading transition-colors shadow-xs"
              >
                <Stethoscope className="w-4 h-4" />
                <span>توجيه وإحالة السجل (تحديد التخصص واللجنة)</span>
              </Link>
            )}

            {/* رابط اللجنة الفرعية إذا كان السجل موجهاً */}
            {caseRecord.subCommittee && (
              <Link
                href={`/dashboard/subcommittee/${caseRecord.id}`}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold font-heading transition-colors shadow-xs"
              >
                <Stethoscope className="w-4 h-4" />
                <span>متابعة أعمال اللجنة الفرعية</span>
              </Link>
            )}

            {/* زر مباشر للأدمن لتغيير اللجنة الفرعية أو إلغاء التوجيه */}
            {currentRole === "ADMIN" && (
              <button
                type="button"
                onClick={() => {
                  setTargetSubId(caseRecord.subCommittee?.id || "");
                  setTransferReason("");
                  setTransferError(null);
                  setTransferSuccess(null);
                  setTransferModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold font-heading transition-colors shadow-xs cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>تغيير اللجنة / إلغاء التوجيه</span>
              </button>
            )}

            {/* رابط اللجنة العليا إذا كان السجل بانتظار قرارها */}
            {(caseRecord.status === "PENDING_SUPREME_REVIEW" || caseRecord.status === "APPROVED") && (
              <Link
                href={`/dashboard/supreme/${caseRecord.id}`}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-heading transition-colors shadow-xs"
              >
                <Scale className="w-4 h-4" />
                <span>قرار الدائرة العليا</span>
              </Link>
            )}

            {canEdit && (
              <Link
                href={`/dashboard/registration/${caseRecord.id}/edit`}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold font-heading transition-colors shadow-xs"
              >
                <Edit3 className="w-4 h-4" />
                <span>تعديل بيانات السجل</span>
              </Link>
            )}

            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold font-heading transition-colors shadow-2xs"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للقائمة</span>
            </Link>
          </div>
        }
      />

      {/* ─── بطاقة هوية السجل والقيد والمسجّل ─── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* رقم سجل الوارد والنوع */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">رقم سجل الوارد والنوع</span>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold font-mono text-slate-900 font-heading">
                وارد #{caseRecord.caseNumber}
              </span>
              <Badge variant={typeInfo.variant} size="sm">
                {typeInfo.label}
              </Badge>
            </div>
            <span className="text-[11px] font-mono text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200 font-bold block mt-1">
              {caseRecord.registrationType === "COMPLAINT"
                ? "رقم الشكوى: "
                : caseRecord.registrationType === "CASE"
                ? "رقم القضية: "
                : "رقم محضر النيابة: "}
              {caseRecord.prosecutionCaseNumber ? `${caseRecord.prosecutionCaseNumber} لسنة ${(caseRecord as any).reportYear || caseRecord.caseYear}` : `لسنة ${caseRecord.caseYear}`}
            </span>
          </div>

          {/* مسجّل السجل (القائم بالقيد) */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">القائم بقيد السجل</span>
            <div className="flex items-center gap-1.5">
              {isCreatedByMe ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-800 bg-sky-100/70 px-2 py-0.5 rounded font-heading">
                  <UserCheck className="w-3.5 h-3.5 text-sky-700" />
                  <span>أنا (حسابك الشخصي)</span>
                </span>
              ) : (
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1 truncate">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span className="truncate">{caseRecord.createdBy?.fullName || "موظف تسجيل"}</span>
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-mono block">
              تاريخ القيد الإلكتروني: {formatDateTime(caseRecord.createdAt)}
            </span>
          </div>

          {/* تاريخ الوارد */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">تاريخ سجل الوارد</span>
            <div className="text-xs font-bold font-mono text-teal-800 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              <span>
                {caseRecord.incomingDate
                  ? formatDate(caseRecord.incomingDate)
                  : "غير مسجل"}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block">
              تاريخ استلام الوارد / كتاب النيابة
            </span>
          </div>

          {/* موقف التعديل على السجل */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">موقف التعديل الرقابي</span>
            <div className="flex items-center gap-1">
              {isModified ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                  <span>تم التعديل عليه</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>قيد أصلي (لم يُعدّل)</span>
                </span>
              )}
            </div>
            {isModified && (
              <span className="text-[10px] text-amber-800 font-mono block">
                آخر تعديل: {formatDateTime(caseRecord.updatedAt)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ─── تفاصيل بيانات الواقعة والإحالة ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* العمود الأيمن (7 أعمدة): بيانات الواقعة وأطراف الشكوى */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold font-heading text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              <span>بيانات الواقعة وأطراف النزاع</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-slate-500 font-medium">اسم الشاكي / المريض:</span>
                <p className="font-bold text-slate-900 text-sm font-heading">
                  {caseRecord.complainantName || "غير محدد"}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 font-medium">النيابة الكلية المختصة:</span>
                <p className="font-bold text-slate-900 text-sm font-heading flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>{caseRecord.prosecution || (caseRecord.registrationType === "COMPLAINT" ? "شكوى مباشرة (بدون نيابة)" : "غير محدد")}</span>
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 font-medium">النيابة الجزئية:</span>
                <div>
                  {caseRecord.partialProsecution ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200/80 font-heading">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>
                      {caseRecord.partialProsecution}
                    </span>
                  ) : (
                    <p className="text-slate-400 text-sm font-body">
                      {caseRecord.registrationType === "COMPLAINT" ? "غير مرتبطة بنيابة جزئية" : "غير محددة"}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 font-medium">المشكو في حقه (الطبيب / الكادر):</span>
                <p className="font-bold text-slate-900 text-sm font-heading">
                  {caseRecord.respondentName || "غير محدد"}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-slate-500 font-medium">الجهة / المنشأة الطبية المشكو في حقها:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {caseRecord.entityType && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                      {caseRecord.entityType}
                    </span>
                  )}
                  <p className="font-bold text-slate-900 text-sm font-heading">
                    {caseRecord.entityName || caseRecord.hospitalName || "غير محدد"}
                  </p>
                </div>
              </div>

              {caseRecord.governorate && (
                <div className="space-y-1">
                  <span className="text-slate-500 font-medium">المحافظة:</span>
                  <p className="font-semibold text-slate-800">
                    {caseRecord.governorate}
                  </p>
                </div>
              )}
            </div>

            {/* ملخص الواقعة وموضوع الشكوى */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-700 font-heading">
                ملخص الواقعة وتفاصيل الشكوى المقيدة:
              </span>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed font-body whitespace-pre-wrap">
                {caseRecord.description || "لا يوجد ملخص نصي مسجل للواقعة."}
              </div>
            </div>
          </div>

          {/* سجل الحركات والتدقيق الرقابي لهذا السجل */}
          {caseAuditLogs.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h2 className="text-base font-bold font-heading text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Activity className="w-5 h-5 text-teal-600" />
                <span>سجل الحركات والتدقيق الرقابي على هذا السجل</span>
              </h2>

              <div className="divide-y divide-slate-100">
                {caseAuditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <span className="font-semibold text-slate-800 block font-heading">
                        {log.action === "CREATE" ? "قيد السجل لأول مرة" : log.action === "UPDATE" ? "تعديل بيانات السجل" : log.action}
                      </span>
                      <span className="text-[11px] text-slate-500 font-body">
                        بواسطة: {log.user?.fullName || "المستخدم"}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* العمود الأيسر (5 أعمدة): اللجنة الفرعية + المرفقات */}
        <div className="lg:col-span-5 space-y-6">
          {/* موقف التوجيه والإحالة (لا يظهر لموظف التسجيل) */}
          {currentRole !== "REGISTRATION_CLERK" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h2 className="text-base font-bold font-heading text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-teal-600" />
                <span>موقف التوجيه واللجنة الفرعية</span>
              </h2>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 font-medium block mb-1">اللجنة المحال إليها:</span>
                  {caseRecord.subCommittee ? (
                    <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl">
                      <span className="font-bold text-teal-900 text-sm font-heading block">
                        {caseRecord.subCommittee.name}
                      </span>
                      <span className="text-[11px] text-teal-700 font-mono">
                        كود اللجنة: {caseRecord.subCommittee.code}
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-2.5">
                      <div>
                        <span className="font-bold text-xs font-heading block">
                          بانتظار التوجيه
                        </span>
                        <span className="text-[11px] text-amber-700 block">
                          منوط بموظف المتابعة والتوجيه لتحديد التخصصات الطبية واللجنة الفرعية.
                        </span>
                      </div>
                      {(currentRole === "FOLLOW_UP_OFFICER" || currentRole === "ADMIN") && (
                        <Link
                          href={`/dashboard/follow-up/${caseRecord.id}/assign`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold font-heading transition-colors shadow-xs"
                        >
                          <Stethoscope className="w-3.5 h-3.5" />
                          <span>توجيه وإحالة السجل الآن</span>
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                {/* التخصصات */}
                {caseRecord.specialties && caseRecord.specialties.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-slate-500 font-medium block">التخصصات الطبية المعنية:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {caseRecord.specialties.map((s: any) => (
                        <Badge key={s.id} variant="teal" size="sm">
                          {s.specialty?.name || "تخصص غير محدد"}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* موعد الجلسة إن وجد */}
                {caseRecord.meetingDate && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <span className="text-slate-500 font-medium block">موعد انعقاد الجلسة:</span>
                    <span className="font-bold text-slate-900 font-mono text-sm block">
                      {formatDate(caseRecord.meetingDate)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* المرفقات والوثائق المسلمة */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold font-heading text-slate-900 flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-teal-600" />
                <span>المرفقات والوثائق المسلمة</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-bold">
                {caseRecord.attachments ? caseRecord.attachments.length : 0} ملف
              </span>
            </div>

            {(!caseRecord.attachments || caseRecord.attachments.length === 0) ? (
              <div className="p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl space-y-1">
                <Paperclip className="w-5 h-5 mx-auto text-slate-300" />
                <p>لا توجد ملفات مرفقة بهذا السجل حتى الآن</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {caseRecord.attachments.map((att: any) => (
                  <div
                    key={att.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-3 hover:bg-slate-100/70 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span className="font-bold text-slate-800 truncate block font-heading">
                        {att.fileName}
                      </span>
                      <div className="text-[10px] text-slate-500 flex items-center gap-2 font-mono">
                        <span>{att.fileSize ? `${Math.round(att.fileSize / 1024)} KB` : "ملف"}</span>
                        <span>•</span>
                        <span>{formatDate(att.uploadedAt)}</span>
                        {att.uploadedBy?.fullName && (
                          <>
                            <span>•</span>
                            <span>{att.uploadedBy.fullName}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <a
                      href={`/api/cases/${caseRecord.id}/attachments/${att.id}/download`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-white border border-slate-200 text-teal-700 hover:bg-teal-50 transition-colors shrink-0"
                      title="تحميل أو معاينة المرفق بأمان"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}

            {/* رفع مرفق جديد إن لزم الأمر */}
            <div className="pt-3 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-700 block mb-2 font-heading">
                إضافة مرفقات أو وثائق جديدة للملف:
              </span>
              <AttachmentUploader caseId={caseRecord.id} />
            </div>
          </div>
        </div>
      </div>

      {/* ─── نافذة تغيير اللجنة الفرعية / إلغاء التوجيه المباشر للأدمن ─── */}
      {transferModalOpen && currentRole === "ADMIN" && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-50">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden font-body">
            <div className="p-4 border-b border-slate-200 bg-amber-50 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm font-heading">
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>تغيير اللجنة الفرعية أو إلغاء التوجيه</span>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {transferError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {transferError}
                </div>
              )}
              {transferSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{transferSuccess}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">اللجنة الحالية:</span>
                  <span className="font-bold text-slate-900">{caseRecord.subCommittee?.name || "غير موجه"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">الحالة:</span>
                  <span className="font-bold text-slate-900">{statusInfo.label}</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  اختر اللجنة الفرعية الجديدة:
                </label>
                <select
                  value={targetSubId}
                  onChange={(e) => setTargetSubId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 focus:border-teal-600 text-xs"
                >
                  <option value="">-- اختر اللجنة الفرعية --</option>
                  {subCommittees.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                      {caseRecord.subCommittee?.id === sc.id ? " (الحالية)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  سبب التحويل / الملاحظات (اختياري):
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="مثال: تحويل خاطئ للجنة — تصحيح الاختصاص"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white focus:border-teal-600"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={transferring || !targetSubId}
                  onClick={() => handleAdminTransfer("TRANSFER")}
                  className="w-full h-10 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold transition-colors cursor-pointer"
                >
                  {transferring ? "جارٍ التنفيذ..." : "تحويل السجل إلى اللجنة المختارة"}
                </button>

                {caseRecord.subCommittee && (
                  <button
                    type="button"
                    disabled={transferring}
                    onClick={() => handleAdminTransfer("REVERT")}
                    className="w-full h-9 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold transition-colors cursor-pointer"
                  >
                    إلغاء التوجيه وإعادته لقائمة بانتظار التوجيه
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

