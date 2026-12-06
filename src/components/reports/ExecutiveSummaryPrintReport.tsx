"use client";

import React from "react";
import { formatCurrency, formatNumber } from "@/lib/formatters";

export interface ExecutiveSummaryData {
  totalCases: number;
  globalTotalCases?: number;
  todayCount?: number;
  typeBreakdown: {
    COMPLAINT: number;
    CASE: number;
    REPORT: number;
  };
  stageBreakdown: {
    REGISTERED: number;
    UNDER_SUBCOMMITTEE_REVIEW: number;
    PENDING_SUPREME_REVIEW: number;
    REFERRED_FOR_REVIEW: number;
    APPROVED: number;
    CLOSED: number;
  };
  governorateBreakdown: Array<{ governorate: string; total: number; percent: number }>;
  prosecutionBreakdown: Array<{ name: string; total: number; percent: number }>;
  subCommitteeBreakdown: Array<{ name: string; total: number; completed: number; pending: number; rate: number }>;
  specialtyBreakdown: Array<{ name: string; count: number; percent: number }>;
  classifiedCasesCount?: number;
  financeSummary?: {
    totalCount: number;
    paidCount: number;
    notPaidCount: number;
    paidAmount: number;
    notPaidAmount: number;
    totalAmount: number;
    collectionRate: number;
  };
}

export function ExecutiveSummaryPrintReport({ data }: { data: ExecutiveSummaryData }) {
  const total = Math.max(data.totalCases, 0);
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const directedCount =
    data.stageBreakdown.UNDER_SUBCOMMITTEE_REVIEW +
    data.stageBreakdown.PENDING_SUPREME_REVIEW +
    data.stageBreakdown.REFERRED_FOR_REVIEW +
    data.stageBreakdown.APPROVED +
    data.stageBreakdown.CLOSED;
  const completedCount =
    data.stageBreakdown.PENDING_SUPREME_REVIEW +
    data.stageBreakdown.REFERRED_FOR_REVIEW +
    data.stageBreakdown.APPROVED +
    data.stageBreakdown.CLOSED;
  const approvedCount = data.stageBreakdown.APPROVED + data.stageBreakdown.CLOSED;

  const routingRate = pct(directedCount);
  const completionRate = pct(completedCount);
  const approvalRate = pct(approvedCount);

  const stages = [
    { label: "مسجل / بانتظار التوجيه", count: data.stageBreakdown.REGISTERED, color: "#64748b" },
    { label: "بدراسة اللجنة الفرعية", count: data.stageBreakdown.UNDER_SUBCOMMITTEE_REVIEW, color: "#0d9488" },
    { label: "بانتظار اللجنة العليا", count: data.stageBreakdown.PENDING_SUPREME_REVIEW, color: "#d97706" },
    { label: "محال للمراجعة", count: data.stageBreakdown.REFERRED_FOR_REVIEW, color: "#7c3aed" },
    { label: "معتمد نهائياً", count: data.stageBreakdown.APPROVED, color: "#059669" },
    { label: "مغلق", count: data.stageBreakdown.CLOSED, color: "#334155" },
  ];

  const topGovs = (data.governorateBreakdown || []).slice(0, 6);
  const maxGov = Math.max(...topGovs.map((g) => g.total), 1);

  const topPros = (data.prosecutionBreakdown || []).slice(0, 6);
  const maxPros = Math.max(...topPros.map((p) => p.total), 1);

  const topSubs = (data.subCommitteeBreakdown || []).slice(0, 8);
  const maxSub = Math.max(...topSubs.map((s) => s.total), 1);

  const topSpecs = (data.specialtyBreakdown || []).slice(0, 8);
  const maxSpec = Math.max(...topSpecs.map((s) => s.count), 1);

  const fin = data.financeSummary || {
    totalCount: 0,
    paidCount: 0,
    notPaidCount: 0,
    paidAmount: 0,
    notPaidAmount: 0,
    totalAmount: 0,
    collectionRate: 0,
  };

  return (
    <div className="space-y-3 text-slate-900" dir="rtl">
      {/* شريط الملخص التنفيذي الأعلى */}
      <div className="grid grid-cols-4 gap-2.5 print:grid-cols-4">
        <div className="p-2.5 rounded-xl border border-slate-300 bg-slate-50">
          <div className="text-[10px] font-bold text-slate-600">إجمالي السجلات المقيدة</div>
          <div className="text-xl font-black font-mono text-slate-900 mt-0.5">{formatNumber(total)}</div>
          <div className="text-[10px] text-slate-600 mt-1 flex items-center justify-between">
            <span>قضايا: <strong>{formatNumber(data.typeBreakdown.CASE)}</strong></span>
            <span>شكاوى: <strong>{formatNumber(data.typeBreakdown.COMPLAINT)}</strong></span>
            <span>محاضر: <strong>{formatNumber(data.typeBreakdown.REPORT)}</strong></span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-teal-300 bg-teal-50/70">
          <div className="text-[10px] font-bold text-teal-900">معدل التوجيه للجان الفرعية</div>
          <div className="text-xl font-black font-mono text-teal-800 mt-0.5">{routingRate}%</div>
          <div className="w-full h-2 bg-teal-100 rounded-full overflow-hidden mt-1.5">
            <div className="h-full bg-teal-600 rounded-full" style={{ width: `${routingRate}%` }} />
          </div>
          <div className="text-[10px] text-teal-900 mt-1 font-mono">
            موجّه: {formatNumber(directedCount)} | بانتظار التوجيه: {formatNumber(data.stageBreakdown.REGISTERED)}
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-emerald-300 bg-emerald-50/70">
          <div className="text-[10px] font-bold text-emerald-900">معدل الإنجاز والاعتماد</div>
          <div className="text-xl font-black font-mono text-emerald-800 mt-0.5">
            {completionRate}% <span className="text-[10px] font-bold text-emerald-700">(اعتماد: {approvalRate}%)</span>
          </div>
          <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden mt-1.5">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${completionRate}%` }} />
          </div>
          <div className="text-[10px] text-emerald-900 mt-1 font-mono">
            منجز/معروض: {formatNumber(completedCount)} | معتمد: {formatNumber(approvedCount)}
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-amber-300 bg-amber-50/70">
          <div className="text-[10px] font-bold text-amber-900">موقف التحصيل والسداد المالي</div>
          <div className="text-xl font-black font-mono text-amber-900 mt-0.5">{fin.collectionRate}%</div>
          <div className="w-full h-2 bg-amber-100 rounded-full overflow-hidden mt-1.5">
            <div className="h-full bg-amber-600 rounded-full" style={{ width: `${fin.collectionRate}%` }} />
          </div>
          <div className="text-[10px] text-amber-900 mt-1 font-mono">
            مسدد: {formatCurrency(fin.paidAmount)} | متبقي: {formatCurrency(fin.notPaidAmount)}
          </div>
        </div>
      </div>

      {/* شريط توزيع الأنواع + مسار المراحل */}
      <div className="grid grid-cols-2 gap-3 print:grid-cols-2">
        {/* رسم بياني لتوزيع المراحل */}
        <div className="p-3 rounded-xl border border-slate-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
            <h3 className="text-xs font-black text-slate-900">أولاً: مؤشر الإنجاز ومراحل سير العمل</h3>
            <span className="text-[10px] font-mono text-slate-500">الإجمالي: {formatNumber(total)}</span>
          </div>
          <div className="space-y-1.5">
            {stages.map((st) => {
              const p = pct(st.count);
              return (
                <div key={st.label} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-800">{st.label}</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatNumber(st.count)} ({p}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-md overflow-hidden border border-slate-200/70">
                    <div
                      className="h-full rounded-md"
                      style={{ width: `${Math.max(p, st.count > 0 ? 2 : 0)}%`, backgroundColor: st.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* رسم بياني لأعلى اللجان الفرعية */}
        <div className="p-3 rounded-xl border border-slate-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
            <h3 className="text-xs font-black text-slate-900">ثانياً: التوزيع والأداء باللجان الفرعية (أعلى 8)</h3>
            <span className="text-[10px] font-mono text-slate-500">
              موجّه للجان: {formatNumber(directedCount)}
            </span>
          </div>
          {topSubs.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-6 text-center">لا توجد قضايا موجهة للجان الفرعية ضمن النطاق المحدد</div>
          ) : (
            <div className="space-y-1.5">
              {topSubs.map((sub) => {
                const barW = Math.round((sub.total / maxSub) * 100);
                return (
                  <div key={sub.name} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-slate-800 truncate max-w-[68%]">{sub.name}</span>
                      <span className="font-mono text-slate-900">
                        <strong>{formatNumber(sub.total)}</strong> (منجز: {sub.completed})
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-md overflow-hidden border border-slate-200/70">
                      <div className="h-full bg-teal-600 rounded-md" style={{ width: `${Math.max(barW, 3)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* المحافظات + التخصصات + النيابات */}
      <div className="grid grid-cols-3 gap-3 print:grid-cols-3">
        {/* أعلى المحافظات */}
        <div className="p-3 rounded-xl border border-slate-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
            <h3 className="text-xs font-black text-slate-900">ثالثاً: أعلى المحافظات تسجيلاً</h3>
            <span className="text-[10px] font-mono text-slate-500">{data.governorateBreakdown.length} محافظة</span>
          </div>
          <div className="space-y-1.5">
            {topGovs.map((g) => {
              const barW = Math.round((g.total / maxGov) * 100);
              return (
                <div key={g.governorate} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-800 truncate">{g.governorate}</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatNumber(g.total)} ({g.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded overflow-hidden">
                    <div className="h-full bg-blue-600 rounded" style={{ width: `${Math.max(barW, 3)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* أعلى النيابات */}
        <div className="p-3 rounded-xl border border-slate-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
            <h3 className="text-xs font-black text-slate-900">رابعاً: أعلى النيابات وروداً</h3>
            <span className="text-[10px] font-mono text-slate-500">{data.prosecutionBreakdown.length} نيابة</span>
          </div>
          <div className="space-y-1.5">
            {topPros.map((p) => {
              const barW = Math.round((p.total / maxPros) * 100);
              return (
                <div key={p.name} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-800 truncate max-w-[65%]">{p.name}</span>
                    <span className="font-mono font-bold text-slate-900">{formatNumber(p.total)}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded" style={{ width: `${Math.max(barW, 3)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* أعلى التخصصات */}
        <div className="p-3 rounded-xl border border-slate-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
            <h3 className="text-xs font-black text-slate-900">خامساً: أعلى التخصصات الطبية</h3>
            <span className="text-[10px] font-mono text-slate-500">
              مصنفة: {formatNumber(data.classifiedCasesCount || 0)}
            </span>
          </div>
          {topSpecs.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-6 text-center">لا توجد تخصصات مصنفة ضمن النطاق المحدد</div>
          ) : (
            <div className="space-y-1.5">
              {topSpecs.map((sp) => {
                const barW = Math.round((sp.count / maxSpec) * 100);
                return (
                  <div key={sp.name} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-slate-800 truncate max-w-[70%]">{sp.name}</span>
                      <span className="font-mono font-bold text-slate-900">{formatNumber(sp.count)}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded overflow-hidden">
                      <div className="h-full bg-purple-600 rounded" style={{ width: `${Math.max(barW, 3)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ملخص التحصيل المالي + خانة العرض على الأمين العام */}
      <div className="p-2.5 rounded-xl border border-slate-300 bg-slate-50 flex items-center justify-between gap-4 text-[10px]">
        <div className="space-y-0.5">
          <div className="font-black text-slate-900 text-xs">ملخص الموقف المالي والتحصيل:</div>
          <div className="text-slate-700 font-mono">
            إجمالي المطالبات المسجلة: <strong>{formatNumber(fin.totalCount)}</strong> مطالبة بقيمة إجمالية{" "}
            <strong>{formatCurrency(fin.totalAmount)}</strong> — المسدد:{" "}
            <strong className="text-emerald-800">{formatCurrency(fin.paidAmount)}</strong> ({fin.paidCount}) | غير المسدد:{" "}
            <strong className="text-rose-800">{formatCurrency(fin.notPaidAmount)}</strong> ({fin.notPaidCount})
          </div>
        </div>
        <div className="text-center border-r border-slate-300 pr-4 shrink-0">
          <div className="font-bold text-slate-700">يُعرض على السيد / الأمين العام</div>
          <div className="text-slate-500 mt-3">التوقيع: .................................</div>
        </div>
      </div>
    </div>
  );
}
