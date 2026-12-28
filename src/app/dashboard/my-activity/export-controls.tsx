"use client";

import { useState } from "react";
import { Download } from "lucide-react";

interface UserOption {
  id: string;
  fullName: string;
  role: string;
}

export function MyActivityExportControls({
  isSupervisor,
  users,
}: {
  isSupervisor: boolean;
  users: UserOption[];
}) {
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const offsetDay = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const firstOfMonth = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  };

  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState(todayStr());
  const [selectedUserId, setSelectedUserId] = useState("ALL");

  const handleDownload = () => {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (isSupervisor && selectedUserId !== "ALL") params.set("userId", selectedUserId);
    window.location.href = `/api/my-activity/export?${params.toString()}`;
  };

  return (
    <div className="bg-teal-50/60 border border-teal-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold font-heading text-teal-950">
            تصدير واستخراج السجلات المسجّلة (Excel / CSV)
          </h2>
          <p className="text-[11px] text-teal-800/80">
            {isSupervisor
              ? "اختر الفترة الزمنية والموظف (أو الكل) لتحميل ملف شامل بكل الإجراءات (قيد، توجيه، تعيين أطباء، تقارير فرعية، قرارات عليا، مالية)"
              : "اختر الفترة الزمنية لتحميل ملف Excel بكل السجلات والحركات التي نفّذتها بحسابك فقط"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => { setStartDate(todayStr()); setEndDate(todayStr()); }}
            className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
          >
            اليوم
          </button>
          <button
            type="button"
            onClick={() => { setStartDate(offsetDay(-1)); setEndDate(offsetDay(-1)); }}
            className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
          >
            أمس
          </button>
          <button
            type="button"
            onClick={() => { setStartDate(offsetDay(-6)); setEndDate(todayStr()); }}
            className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
          >
            آخر 7 أيام
          </button>
          <button
            type="button"
            onClick={() => { setStartDate(firstOfMonth()); setEndDate(todayStr()); }}
            className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
          >
            هذا الشهر
          </button>
          <button
            type="button"
            onClick={() => { setStartDate(""); setEndDate(""); }}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
          >
            الكل
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2.5">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">من تاريخ</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">إلى تاريخ</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
          />
        </div>

        {isSupervisor && (
          <div className="min-w-[220px]">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">الموظف</label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="h-9 w-full px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            >
              <option value="ALL">جميع الموظفين</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors cursor-pointer shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>تصدير Excel / CSV</span>
        </button>
      </div>
    </div>
  );
}
