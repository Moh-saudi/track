"use client";

import { use, useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatDate } from "@/lib/formatters";
import { Paperclip, Clock, Check, User, Users, Scale } from "lucide-react";

interface SubCommittee {
  id: string;
  name: string;
  scope?: string;
}

interface Specialty {
  id: string;
  name: string;
}

interface CaseParty {
  name: string;
  phone?: string | null;
  nationalId?: string | null;
  medicalProfession?: string | null;
  notes?: string | null;
}

interface CaseDetails {
  id: string;
  caseNumber: string;
  caseYear: number;
  prosecutionCaseNumber?: string;
  registrationType: string;
  respondentName?: string;
  respondentPhone?: string;
  respondents?: CaseParty[];
  complainantName?: string;
  complainantPhone?: string;
  complainants?: CaseParty[];
  prosecution?: string;
  partialProsecution?: string;
  governorate?: string;
  description: string;
  attachmentsCount: number;
  specialties: { specialty: Specialty }[];
}

export default function FollowUpAssignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [caseData, setCaseData] = useState<CaseDetails | null>(null);
  const [subCommittees, setSubCommittees] = useState<SubCommittee[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);

  const [selectedSubCommitteeId, setSelectedSubCommitteeId] = useState("");
  const [committeeSearch, setCommitteeSearch] = useState("");
  const [selectedSpecialtyIds, setSelectedSpecialtyIds] = useState<string[]>([]);
  const [specialtySearch, setSpecialtySearch] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [caseRes, scRes, specRes] = await Promise.all([
          fetch(`/api/cases/${id}`),
          fetch("/api/subcommittees"),
          fetch("/api/specialties"),
        ]);

        if (!caseRes.ok) throw new Error("تعذر جلب بيانات السجل");
        const cData = await caseRes.json();
        setCaseData(cData);

        if (cData.specialties && Array.isArray(cData.specialties)) {
          setSelectedSpecialtyIds(cData.specialties.map((s: any) => s.specialty?.id || s.specialtyId));
        }

        if (scRes.ok) setSubCommittees(await scRes.json());
        if (specRes.ok) setSpecialties(await specRes.json());
      } catch (err: any) {
        setError(err.message || "حدث خطأ أثناء تحميل البيانات");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  function toggleSpecialty(id: string) {
    setSelectedSpecialtyIds((prev) =>
      prev.includes(id) ? prev.filter((sId) => sId !== id) : [...prev, id]
    );
  }

  const filteredSubCommittees = subCommittees.filter((sc) =>
    !committeeSearch.trim() || sc.name.toLowerCase().includes(committeeSearch.trim().toLowerCase()) ||
    (sc.scope && sc.scope.toLowerCase().includes(committeeSearch.trim().toLowerCase()))
  );

  const filteredSpecialties = specialties.filter((sp) =>
    !specialtySearch.trim() || sp.name.toLowerCase().includes(specialtySearch.trim().toLowerCase())
  );

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSubCommitteeId) {
      setError("يرجى اختيار اللجنة الفرعية / الجهة المحال إليها السجل");
      return;
    }

    setError(null);
    startTransition(async () => {
      const payload: any = {
        subCommitteeId: selectedSubCommitteeId,
        specialtyIds: selectedSpecialtyIds,
        durationDays: 30,
        followUpNotes,
      };

      const res = await fetch(`/api/cases/${id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "تعذّر حفظ التوجيه");
        return;
      }

      router.push("/dashboard/follow-up");
      router.refresh();
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px] text-xs text-slate-500 font-bold">
        جارٍ جلب تفاصيل السجل...
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="alert-error">
        السجل غير موجود أو تعذر تحميله
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* رأس الصفحة */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-black text-slate-900">
            توجيه وإحالة السجل: وارد #{caseData.caseNumber} {caseData.prosecutionCaseNumber ? `— قضية/محضر ${caseData.prosecutionCaseNumber} لسنة ${(caseData as any).reportYear || caseData.caseYear}` : `— لسنة ${caseData.caseYear}`}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            إحالة السجل لإحدى الجهات الـ 16 المعتمدة وتحديد التخصصات والمدة الزمنية
          </p>
        </div>
        <Link href="/dashboard/follow-up" className="btn-secondary text-xs">
          إلغاء وعودة
        </Link>
      </div>

      {/* ملخص السجل */}
      <div className="card space-y-3 bg-slate-50/50">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <span className="text-xs font-bold text-slate-800">بيانات السجل</span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium font-mono">
            <Paperclip className="w-3.5 h-3.5 text-slate-500" />
            <span>{caseData.attachmentsCount} مرفقات</span>
          </span>
        </div>

        {/* بيانات نوع السجل والنيابات */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-400 block font-medium">نوع السجل:</span>
            <span className="font-bold text-slate-800">
              {caseData.registrationType === "COMPLAINT" ? "شكوى" : caseData.registrationType === "CASE" ? "قضية" : "محضر"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium">النيابة الكلية:</span>
            <span className="font-bold text-teal-900">{caseData.prosecution || "—"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium">النيابة الجزئية:</span>
            <span className="font-bold text-slate-700">{caseData.partialProsecution || "—"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium">المحافظة:</span>
            <span className="font-bold text-slate-800">{caseData.governorate || "—"}</span>
          </div>
        </div>

        {/* قائمة الشاكين والمشكو في حقهم بالكامل */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200/60">
          {/* الشاكون */}
          <div>
            <span className="text-slate-500 block font-medium mb-1.5 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-teal-700" />
              <span>
                الشاكي / مقدمو الشكوى (
                {caseData.complainants && caseData.complainants.length > 0
                  ? caseData.complainants.length
                  : caseData.complainantName
                  ? 1
                  : 0}
                ):
              </span>
            </span>
            <div className="space-y-1">
              {(caseData.complainants && caseData.complainants.length > 0
                ? caseData.complainants
                : caseData.complainantName
                ? [{ name: caseData.complainantName, phone: caseData.complainantPhone }]
                : []
              ).map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-teal-50/60 border border-teal-200 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-teal-800 bg-teal-100 px-1 rounded">#{i + 1}</span>
                    <span className="font-bold text-slate-900">{c.name}</span>
                  </div>
                  {c.phone && <span className="font-mono text-slate-600 text-[11px]" dir="ltr">{c.phone}</span>}
                </div>
              ))}
            </div>
          </div>

          {/* المشكو في حقهم (كافة الأطراف الإضافية) */}
          <div>
            <span className="text-slate-500 block font-medium mb-1.5 flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-amber-700" />
              <span>
                المشكو في حقهم (
                {caseData.respondents && caseData.respondents.length > 0
                  ? caseData.respondents.length
                  : caseData.respondentName
                  ? 1
                  : 0}
                ):
              </span>
            </span>
            <div className="space-y-1">
              {(caseData.respondents && caseData.respondents.length > 0
                ? caseData.respondents
                : caseData.respondentName
                ? [{ name: caseData.respondentName, phone: caseData.respondentPhone, medicalProfession: null }]
                : []
              ).map((r, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-amber-50/60 border border-amber-200 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1 rounded">#{i + 1}</span>
                    <span className="font-bold text-slate-900">{r.name}</span>
                    {r.medicalProfession && (
                      <span className="text-[10px] bg-white border border-amber-300 text-amber-900 px-1.5 py-0.5 rounded font-medium">
                        {r.medicalProfession}
                      </span>
                    )}
                  </div>
                  {r.phone && <span className="font-mono text-slate-600 text-[11px]" dir="ltr">{r.phone}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="text-slate-400 block text-xs font-medium mb-1">الموضوع:</span>
          <p className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-slate-200 leading-relaxed">
            {caseData.description}
          </p>
        </div>
      </div>

      {/* نموذج التوجيه */}
      <div className="card space-y-5">
        {error && (
          <div className="alert-error">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleAssign} className="space-y-5">
          {/* اختيار اللجنة من الـ 16 جهة — بدون أكواد برمجية نهائياً حفاظاً على الأمان والطابع الحكومي الرسمي */}
          <div className="form-group">
            <label className="form-label form-label-required">الجهة / اللجنة الفرعية المعتمدة للإحالة</label>
            <input
              type="text"
              placeholder="بحث في أسماء الجهات الـ 16 المعتمدة..."
              value={committeeSearch}
              onChange={(e) => setCommitteeSearch(e.target.value)}
              className="input mb-2 text-xs"
            />
            <select
              required
              value={selectedSubCommitteeId}
              onChange={(e) => setSelectedSubCommitteeId(e.target.value)}
              className="form-input form-select font-bold"
            >
              <option value="">-- اختر الجهة من الـ 16 جهة المنصوص عليها --</option>
              {filteredSubCommittees.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name} {sc.scope ? `— (${sc.scope})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* التخصصات الطبية المعنية */}
          <div className="form-group">
            <div className="flex items-center justify-between mb-1.5">
              <label className="form-label mb-0">تأكيد التخصصات الطبية المطلوبة لفريق الفحص</label>
              <span className="text-[11px] font-bold text-slate-500">تم تحديد: {selectedSpecialtyIds.length} تخصص</span>
            </div>
            <input
              type="text"
              placeholder="بحث في قائمة التخصصات الطبية..."
              value={specialtySearch}
              onChange={(e) => setSpecialtySearch(e.target.value)}
              className="input mb-2 text-xs"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              {filteredSpecialties.map((spec) => {
                const isSelected = selectedSpecialtyIds.includes(spec.id);
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => toggleSpecialty(spec.id)}
                    className={`p-2 rounded text-xs font-bold text-right border transition-colors flex items-center justify-between ${
                      isSelected
                        ? "bg-teal-600 text-white border-teal-600"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span>{spec.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* المهلة الزمنية لإنجاز التقرير — طبقاً للقانون 30 يوماً فقط */}
          <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-teal-700" />
                <span>المهلة القانونية المقررة لإنجاز ورفع التقرير الطبي</span>
              </label>
              <span className="px-2.5 py-1 rounded-full bg-teal-600 text-white text-xs font-bold shadow-xs">
                30 يوماً فقط (طبقاً للقانون)
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              تنص المادة القانونية على إنجاز ورفع تقرير اللجنة الفرعية الفاحصة خلال مهلة أقصاها <strong>30 يوماً</strong> من تاريخ قرار التوجيه والإحالة.
            </p>

            <div className="pt-2 border-t border-teal-200/70 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">تاريخ الاستحقاق القانوني الأقصى:</span>
              <span className="font-bold text-teal-800 bg-white px-3 py-1 rounded-lg border border-teal-200 shadow-xs font-mono">
                {(() => {
                  const d = new Date();
                  d.setDate(d.getDate() + 30);
                  return formatDate(d);
                })()}
              </span>
            </div>
          </div>

          {/* ملاحظات التوجيه */}
          <div className="form-group">
            <label className="form-label">ملاحظات وتوجيهات للجنة الفرعية (اختياري)</label>
            <textarea
              rows={3}
              value={followUpNotes}
              onChange={(e) => setFollowUpNotes(e.target.value)}
              placeholder="اكتب أي توجيهات خاصة باللجنة الفرعية..."
              className="form-input form-textarea text-xs"
            />
          </div>

          {/* أزرار الحفظ */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <Link href="/dashboard/follow-up" className="btn-secondary">
              إلغاء
            </Link>
            <button
              type="submit"
              disabled={isPending}
              className="btn-primary px-6"
            >
              {isPending ? "جارٍ التوجيه..." : "اعتماد توجيه وإحالة السجل"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
