"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, FileText, ShieldCheck } from "lucide-react";
import {
  SUBCOMMITTEE_FINDINGS,
  SubCommitteeFinding,
} from "@/lib/subcommittee-findings";

const DECISION_OPTIONS = [
  {
    value: "APPROVE",
    label: "اعتماد قرار الفرعية",
    icon: CheckCircle2,
    activeCls: "border-emerald-500 bg-emerald-50 text-emerald-800",
  },
  {
    value: "REFER_BACK",
    label: "إحالة لإعادة الدراسة",
    icon: RotateCcw,
    activeCls: "border-amber-500 bg-amber-50 text-amber-800",
  },
  {
    value: "DIFFERENT",
    label: "قرار مختلف",
    icon: FileText,
    activeCls: "border-purple-500 bg-purple-50 text-purple-800",
  },
] as const;

export function DecisionForm({
  caseId,
  subCommittees,
  subCommitteeFinding,
}: {
  caseId: string;
  subCommittees: { id: string; name: string; code: string }[];
  subCommitteeFinding?: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [meetingDate, setMeetingDate] = useState("");
  const [decisionType, setDecisionType] = useState<"APPROVE" | "REFER_BACK" | "DIFFERENT">("APPROVE");
  const initialFinding = SUBCOMMITTEE_FINDINGS.includes(subCommitteeFinding as SubCommitteeFinding)
    ? (subCommitteeFinding as SubCommitteeFinding)
    : "";
  const [selectedFinding, setSelectedFinding] = useState<SubCommitteeFinding | "">(initialFinding);
  const [decisionDetails, setDecisionDetails] = useState("");
  const [referredSubCommitteeId, setReferredSubCommitteeId] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!meetingDate) {
      setError("يرجى تحديد تاريخ انعقاد اللجنة العليا");
      return;
    }
    if (decisionType !== "REFER_BACK" && !selectedFinding) {
      setError("يرجى اختيار قرار التوصيف الطبي من الخيارات الخمسة المعتمدة");
      return;
    }
    if (decisionType === "REFER_BACK" && !referredSubCommitteeId) {
      setError("يرجى اختيار اللجنة الفرعية المحال إليها");
      return;
    }

    startTransition(async () => {
      const res = await fetch(`/api/cases/${caseId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingDate,
          decisionType,
          finding: decisionType !== "REFER_BACK" ? selectedFinding || undefined : undefined,
          decisionDetails,
          referredSubCommitteeId: decisionType === "REFER_BACK" ? referredSubCommitteeId : undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "تعذّر حفظ القرار");
        return;
      }

      router.push("/dashboard/supreme");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5 text-xs">
      {error && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
          {error}
        </div>
      )}

      {/* الصف الأول: تاريخ الانعقاد + اللجنة المحال إليها (عند الإحالة) */}
      <div className={`grid grid-cols-1 ${decisionType === "REFER_BACK" ? "sm:grid-cols-2" : ""} gap-3`}>
        <div>
          <label htmlFor="meetingDate" className="block text-slate-700 font-bold mb-1">
            تاريخ انعقاد اللجنة العليا <span className="text-rose-500">*</span>
          </label>
          <input
            id="meetingDate"
            type="date"
            required
            value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs focus:border-teal-600 focus:outline-none"
          />
        </div>

        {decisionType === "REFER_BACK" && (
          <div>
            <label htmlFor="referredSC" className="block text-slate-700 font-bold mb-1">
              اللجنة الفرعية المحال إليها <span className="text-rose-500">*</span>
            </label>
            <select
              id="referredSC"
              required
              value={referredSubCommitteeId}
              onChange={(e) => setReferredSubCommitteeId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold focus:border-teal-600 focus:outline-none"
            >
              <option value="">— اختر اللجنة —</option>
              {subCommittees.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* الصف الثاني: نوع القرار في 3 أزرار أفقية مضغوطة */}
      <div>
        <label className="block text-slate-700 font-bold mb-1.5">
          نوع القرار <span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {DECISION_OPTIONS.map((opt) => {
            const OptionIcon = opt.icon;
            const active = decisionType === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                  active
                    ? opt.activeCls
                    : "border-slate-200 hover:border-slate-300 bg-white text-slate-700"
                }`}
              >
                <input
                  type="radio"
                  name="decisionType"
                  value={opt.value}
                  checked={active}
                  onChange={() => setDecisionType(opt.value)}
                  className="accent-teal-600 shrink-0"
                />
                <OptionIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="font-bold text-xs font-heading leading-tight">{opt.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* الصف الثالث: الخيارات الخمسة للتوصيف الطبي في شبكة ثنائية مضغوطة */}
      {decisionType !== "REFER_BACK" && (
        <div>
          <label className="block text-slate-700 font-bold mb-1.5">
            قرار التوصيف الطبي والمسؤولية المهنية <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SUBCOMMITTEE_FINDINGS.map((finding, idx) => {
              const isSelected = selectedFinding === finding;
              return (
                <label
                  key={finding}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all ${
                    idx === SUBCOMMITTEE_FINDINGS.length - 1 ? "sm:col-span-2" : ""
                  } ${
                    isSelected
                      ? "border-teal-600 bg-teal-50/80 text-teal-950"
                      : "border-slate-200 hover:border-slate-300 bg-white text-slate-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="supremeFinding"
                    value={finding}
                    checked={isSelected}
                    onChange={() => setSelectedFinding(finding)}
                    className="accent-teal-600 w-3.5 h-3.5 shrink-0"
                  />
                  <span className="font-bold text-xs font-heading leading-snug">{finding}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* الصف الرابع: تفاصيل القرار ومبرراته */}
      <div>
        <label htmlFor="decisionDetails" className="block text-slate-700 font-bold mb-1">
          تفاصيل القرار ومبرراته
        </label>
        <textarea
          id="decisionDetails"
          rows={2}
          value={decisionDetails}
          onChange={(e) => setDecisionDetails(e.target.value)}
          placeholder="اكتب تفاصيل القرار ومبرراته..."
          className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs leading-relaxed focus:border-teal-600 focus:outline-none resize-y"
        />
      </div>

      {/* زر الاعتماد */}
      <div className="pt-2 border-t border-slate-100">
        <button
          type="submit"
          disabled={
            isPending ||
            !meetingDate ||
            (decisionType !== "REFER_BACK" && !selectedFinding) ||
            (decisionType === "REFER_BACK" && !referredSubCommitteeId)
          }
          className="w-full h-10 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50 font-heading cursor-pointer"
        >
          {isPending ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>جارٍ اعتماد وحفظ القرار...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>اعتماد وحفظ قرار اللجنة العليا</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
