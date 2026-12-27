"use client";

import { useState, useEffect, useTransition, useMemo } from "react";
import Link from "next/link";
import { Stethoscope, UserCheck, AlertTriangle, Building2, Search, Check, X } from "lucide-react";

interface DoctorOption {
  id: string;
  name: string;
  title?: string | null;
  employer: string;
  specialty?: { name: string } | null;
  subCommitteeId?: string | null;
  subCommittee?: { id: string; name: string; code?: string | null } | null;
  active: boolean;
  phone?: string | null;
}

interface Reviewer {
  id: string;
  doctorId?: string | null;
  userId?: string | null;
  roleInTeam: "HEAD_EXAMINER" | "EXAMINER";
  status: "ASSIGNED" | "RECUSED" | "COMPLETED";
  recusalReason?: string | null;
  doctor?: {
    id: string;
    name: string;
    title?: string | null;
    employer: string;
    subCommitteeId?: string | null;
    subCommittee?: { id: string; name: string } | null;
    specialty?: { name: string } | null;
  } | null;
  user?: {
    id: string;
    fullName: string;
    employer?: string | null;
    specialty?: { name: string } | null;
  } | null;
}

export function ReviewTeamManager({
  caseId,
  currentUserId,
  caseSubCommitteeId,
  respondentName,
  hospitalName,
  readOnly = false,
}: {
  caseId: string;
  currentUserId: string;
  caseSubCommitteeId?: string;
  respondentName?: string;
  hospitalName?: string;
  readOnly?: boolean;
}) {
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [availableDoctors, setAvailableDoctors] = useState<DoctorOption[]>([]);
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<"all" | "members" | "external">(
    caseSubCommitteeId ? "members" : "all"
  );
  const [roleInTeam, setRoleInTeam] = useState<"HEAD_EXAMINER" | "EXAMINER">("EXAMINER");

  const [recusalReason, setRecusalReason] = useState("");
  const [showRecusalModal, setShowRecusalModal] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [conflictAlert, setConflictAlert] = useState<string | null>(null);

  async function loadReviewers() {
    try {
      const res = await fetch(`/api/cases/${caseId}/reviewers`);
      if (res.ok) setReviewers(await res.json());
    } catch (err) {
      console.error(err);
    }
  }

  async function loadDoctors() {
    try {
      const res = await fetch("/api/subcommittee/doctors?includeAll=1");
      if (res.ok) setAvailableDoctors(await res.json());
    } catch (err) {
      console.error(err);
    }
  }

  useEffect(() => {
    loadReviewers();
    loadDoctors();
  }, [caseId]);

  const assignedDoctorIds = useMemo(() => {
    return new Set(reviewers.filter((r) => r.doctorId && r.status !== "RECUSED").map((r) => r.doctorId as string));
  }, [reviewers]);

  function checkDoctorConflict(doc: DoctorOption): string | null {
    const targetEntity = respondentName || hospitalName;
    if (targetEntity && doc.employer) {
      const normEntity = targetEntity.trim().toLowerCase();
      const normEmp = doc.employer.trim().toLowerCase();
      if (normEntity === normEmp || normEmp.includes(normEntity) || normEntity.includes(normEmp)) {
        return `تنبيه تعارض مصالح محظور: الطبيب (${doc.name}) يعمل لدى (${doc.employer}) وهي مطابقة لبيانات المشكو في حقه (${targetEntity}).`;
      }
    }
    return null;
  }

  const isExternalDoctor = (doc: { subCommitteeId?: string | null }) =>
    Boolean(caseSubCommitteeId && doc.subCommitteeId !== caseSubCommitteeId);

  const memberCount = useMemo(
    () => availableDoctors.filter((doc) => !isExternalDoctor(doc)).length,
    [availableDoctors, caseSubCommitteeId]
  );
  const externalCount = useMemo(
    () => availableDoctors.filter((doc) => isExternalDoctor(doc)).length,
    [availableDoctors, caseSubCommitteeId]
  );

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableDoctors
      .filter((doc) => {
        if (scopeFilter === "members" && isExternalDoctor(doc)) return false;
        if (scopeFilter === "external" && !isExternalDoctor(doc)) return false;
        if (!q) return true;
        const hay = [
          doc.name,
          doc.title || "",
          doc.specialty?.name || "",
          doc.employer || "",
          doc.subCommittee?.name || "",
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const aExt = isExternalDoctor(a) ? 1 : 0;
        const bExt = isExternalDoctor(b) ? 1 : 0;
        if (aExt !== bExt) return aExt - bExt;
        return a.name.localeCompare(b.name, "ar");
      });
  }, [availableDoctors, searchQuery, scopeFilter, caseSubCommitteeId]);

  function toggleDoctorSelection(doc: DoctorOption) {
    setError(null);
    setConflictAlert(null);
    if (!doc.active) {
      setError(`تنبيه: الطبيب (${doc.name}) موقوف مؤقتاً في سجل اللجنة ولا يمكن إدراجه بفريق الفحص.`);
      return;
    }
    if (assignedDoctorIds.has(doc.id)) return;

    const conflict = checkDoctorConflict(doc);
    if (conflict) {
      setConflictAlert(conflict);
      return;
    }

    setSelectedDoctorIds((prev) =>
      prev.includes(doc.id) ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
    );
  }

  async function handleAddReviewer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setConflictAlert(null);

    if (selectedDoctorIds.length === 0) {
      setError("يرجى اختيار طبيب واحد على الأقل من القائمة");
      return;
    }

    startTransition(async () => {
      try {
        const failed: string[] = [];
        for (const docId of selectedDoctorIds) {
          const res = await fetch(`/api/cases/${caseId}/reviewers`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              doctorId: docId,
              roleInTeam,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (data.conflictDetected) {
              setConflictAlert(data.details);
            } else {
              failed.push(data.error || "تعذر إضافة أحد الأطباء");
            }
          }
        }

        if (failed.length > 0) {
          setError(failed[0]);
        } else {
          setSelectedDoctorIds([]);
        }
        await loadReviewers();
      } catch (err: any) {
        setError(err.message || "حدث خطأ غير متوقع");
      }
    });
  }

  async function handleRecuse(reviewerId: string) {
    if (!recusalReason || recusalReason.trim().length < 5) {
      setError("يرجى كتابة سبب موضوعي للتنحي والاعتذار (5 أحرف على الأقل)");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch(`/api/cases/${caseId}/reviewers/${reviewerId}/recuse`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recusalReason }),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "تعذر تسجيل التنحي");
          return;
        }

        setShowRecusalModal(null);
        setRecusalReason("");
        await loadReviewers();
      } catch (err: any) {
        setError(err.message);
      }
    });
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold font-heading text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-teal-600" />
            <span>تشكيل لجنة الفحص والاستشاريين المكلفين بدراسة القضية</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-body">
            يختار المقرر أعضاء فريق الفحص من سجل استشاريي لجنته، ويفحص النظام آلياً جهة العمل لمنع تعارض المصالح
          </p>
        </div>

        <Link
          href="/dashboard/subcommittee/doctors"
          className="text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline flex items-center gap-1.5 self-start sm:self-auto font-body"
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>إدارة سجل أطباء اللجنة</span>
        </Link>
      </div>

      {/* تنبيهات الخطأ أو تعارض المصالح */}
      {conflictAlert && (
        <div className="alert-conflict text-xs">
          <span>{conflictAlert}</span>
        </div>
      )}

      {error && (
        <div className="alert-error text-xs">
          <span>{error}</span>
        </div>
      )}

      {/* نموذج اختيار وتعيين طبيب فاحص من سجل اللجنة (متاح فقط قبل الاعتماد) */}
      {readOnly ? (
        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
          <span>فريق الفحص معتمد ومغلق للاطلاع فقط (تم رفع السجل للجنة العليا)</span>
        </div>
      ) : (
        <form onSubmit={handleAddReviewer} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-[11px] font-bold text-slate-700">
              إضافة أعضاء / مقرر فاحص لفريق دراسة القضية (اختيار متعدد وبحث مباشر):
            </div>
            {selectedDoctorIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDoctorIds([])}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline self-start sm:self-auto"
              >
                <X className="w-3 h-3" />
                <span>مسح المحدد ({selectedDoctorIds.length})</span>
              </button>
            )}
          </div>

          {/* شريط البحث + فلتر الأعضاء / الخارجيين */}
          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الطبيب، التخصص، جهة العمل، أو اللجنة..."
                className="form-input text-xs pr-8 pl-3 py-2 w-full bg-white"
              />
            </div>

            {caseSubCommitteeId && (
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shrink-0 text-[11px]">
                <button
                  type="button"
                  onClick={() => setScopeFilter("members")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                    scopeFilter === "members" ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  أعضاء اللجنة ({memberCount})
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter("external")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                    scopeFilter === "external" ? "bg-amber-600 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  أطباء خارجيون ({externalCount})
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter("all")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                    scopeFilter === "all" ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  الكل ({availableDoctors.length})
                </button>
              </div>
            )}
          </div>

          {/* قائمة الأطباء القابلة للاختيار المتعدد */}
          <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {filteredDoctors.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                لا توجد نتائج مطابقة للبحث.
              </div>
            ) : (
              filteredDoctors.map((doc) => {
                const isSelected = selectedDoctorIds.includes(doc.id);
                const alreadyAssigned = assignedDoctorIds.has(doc.id);
                const external = isExternalDoctor(doc);
                const conflict = checkDoctorConflict(doc);
                const disabled = !doc.active || alreadyAssigned || Boolean(conflict);

                return (
                  <label
                    key={doc.id}
                    onClick={() => {
                      if (!disabled) toggleDoctorSelection(doc);
                    }}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 text-xs transition-colors ${
                      disabled
                        ? "bg-slate-50/70 opacity-60 cursor-not-allowed"
                        : isSelected
                        ? "bg-teal-50/80 cursor-pointer"
                        : "hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          alreadyAssigned
                            ? "bg-slate-300 border-slate-300 text-white"
                            : isSelected
                            ? "bg-teal-700 border-teal-700 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {(isSelected || alreadyAssigned) && <Check className="w-3 h-3" />}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">
                            {doc.name} {doc.title ? `(${doc.title})` : ""}
                          </span>
                          {external && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                              طبيب خارجي{doc.subCommittee?.name ? ` — ${doc.subCommittee.name}` : ""}
                            </span>
                          )}
                          {!doc.active && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              موقوف مؤقتاً
                            </span>
                          )}
                          {alreadyAssigned && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              مُضاف بالفعل
                            </span>
                          )}
                          {conflict && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              تعارض مصالح
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {doc.specialty?.name || "عام"} — {doc.employer || "جهة غير محددة"}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
            <div className="sm:col-span-5 form-group">
              <label className="form-label text-[11px]">الصفة في الفريق للمحددين:</label>
              <select
                value={roleInTeam}
                onChange={(e) => setRoleInTeam(e.target.value as any)}
                className="form-select text-xs"
              >
                <option value="HEAD_EXAMINER">مقرر فاحص رئيسي</option>
                <option value="EXAMINER">عضو فاحص</option>
              </select>
            </div>

            <div className="sm:col-span-7">
              <button
                type="submit"
                disabled={isPending || selectedDoctorIds.length === 0 || !!conflictAlert}
                className="btn-primary w-full text-xs py-2.5 font-bold disabled:opacity-50"
              >
                {isPending
                  ? "جارٍ الفحص والإضافة..."
                  : selectedDoctorIds.length > 0
                  ? `إضافة المحددين للجنة الفحص (${selectedDoctorIds.length})`
                  : "إضافة للجنة الفحص"}
              </button>
            </div>
          </div>

          {availableDoctors.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between font-body">
              <span>لم يتم قيد أطباء في سجل اللجان بعد.</span>
              <Link
                href="/dashboard/subcommittee/doctors"
                className="font-bold underline text-teal-600 hover:text-teal-700"
              >
                قيد أطباء الآن
              </Link>
            </div>
          )}
        </form>
      )}

      {/* قائمة أعضاء فريق الفحص المعينين للقضية */}
      <div className="space-y-2 pt-2">
        <h3 className="text-xs font-bold font-heading text-slate-800">
          أعضاء فريق الفحص المكلفون ({reviewers.filter((r) => r.status !== "RECUSED").length}):
        </h3>

        {reviewers.length === 0 ? (
          <p className="text-xs text-slate-400 p-4 bg-slate-50 rounded-xl text-center font-body">
            لم يتم تسمية أي فاحصين لهذه القضية حتى الآن. يرجى اختيار المقرر الفاحص والأعضاء.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {reviewers.map((rev) => {
              const docName = rev.doctor?.name || rev.user?.fullName || "طبيب فاحص";
              const docEmployer = rev.doctor?.employer || rev.user?.employer || "غير محدد";
              const docSpec = rev.doctor?.specialty?.name || rev.user?.specialty?.name || "تخصص معتمد";
              const isRecused = rev.status === "RECUSED";

              return (
                <div
                  key={rev.id}
                  className={`p-4 rounded-xl border text-xs flex flex-col justify-between space-y-2 font-body ${
                    isRecused
                      ? "bg-rose-50/50 border-rose-200 opacity-60"
                      : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 font-heading">{docName}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            rev.roleInTeam === "HEAD_EXAMINER"
                              ? "bg-teal-600 text-white"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {rev.roleInTeam === "HEAD_EXAMINER" ? "مقرر فاحص" : "عضو فاحص"}
                        </span>
                        {rev.doctor && isExternalDoctor(rev.doctor) && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            طبيب خارجي{rev.doctor.subCommittee?.name ? ` — ${rev.doctor.subCommittee.name}` : ""}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>جهة العمل: {docEmployer}</span>
                      </p>
                      <p className="text-xs text-teal-700 font-medium flex items-center gap-1 mt-0.5">
                        <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                        <span>التخصص: {docSpec}</span>
                      </p>
                    </div>

                    <div>
                      {isRecused ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-medium border border-rose-200">
                          تنحى واعتذر
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200">
                          مكلف بالفحص
                        </span>
                      )}
                    </div>
                  </div>

                  {/* إمكانية تسجيل اعتذار / تنحي (متاح فقط قبل الاعتماد) */}
                  {!isRecused && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-mono" suppressHydrationWarning>
                        تاريخ التكليف: {new Date().toLocaleDateString("en-GB")}
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => setShowRecusalModal(rev.id)}
                          className="text-xs text-rose-600 hover:text-rose-800 font-semibold hover:underline"
                        >
                          اعتذار / تنحي
                        </button>
                      )}
                    </div>
                  )}

                  {isRecused && rev.recusalReason && (
                    <p className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200">
                      <strong>سبب التنحي: </strong>{rev.recusalReason}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* نافذة تسجيل الاعتذار والتنحي */}
      {showRecusalModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 text-right">
            <h3 className="text-sm font-bold font-heading text-rose-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>تسجيل تنحي واعتذار الطبيب عن فحص القضية</span>
            </h3>
            <p className="text-xs text-slate-600">
              يرجى إثبات سبب الاعتذار والتنحي رسمياً (مثل: صلة قرابة، معرفة سابقة بأطراف النزاع، تعارض مصالح مستجد):
            </p>

            <textarea
              rows={3}
              value={recusalReason}
              onChange={(e) => setRecusalReason(e.target.value)}
              placeholder="اكتب سبب التنحي والاعتذار هنا..."
              className="form-input form-textarea text-xs min-h-[90px]"
            />

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setShowRecusalModal(null)}
                className="btn-secondary text-xs px-3 py-1.5"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleRecuse(showRecusalModal)}
                disabled={isPending || !recusalReason.trim()}
                className="btn-danger text-xs px-4 py-1.5 font-bold"
              >
                {isPending ? "جارٍ الحفظ..." : "تأكيد التنحي"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
