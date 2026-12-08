"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/Table";
import { Card } from "@/components/ui/Card";
import { formatDate } from "@/lib/formatters";
import {
  Search,
  Filter,
  MoreHorizontal,
  Paperclip,
  User,
  Calendar,
  Building2,
  Stethoscope,
  Eye,
  ExternalLink,
  UserCheck,
  Edit3,
  CheckCircle2,
} from "lucide-react";

const TYPE_CONFIG: Record<string, { label: string; variant: "sky" | "violet" | "slate" }> = {
  COMPLAINT: { label: "شكوى", variant: "sky" },
  CASE: { label: "قضية", variant: "violet" },
  REPORT: { label: "محضر", variant: "slate" },
};

const STATUS_CONFIG: Record<string, { label: string; variant: "slate" | "amber" | "sky" | "emerald" | "rose" }> = {
  REGISTERED: { label: "بانتظار التوجيه", variant: "slate" },
  UNDER_SUBCOMMITTEE_REVIEW: { label: "قيد دراسة اللجنة الفرعية", variant: "amber" },
  PENDING_SUPREME_REVIEW: { label: "بانتظار اعتماد اللجنة العليا", variant: "sky" },
  APPROVED: { label: "معتمد (قرار نهائي)", variant: "emerald" },
  REFERRED_FOR_REVIEW: { label: "محال لإعادة الدراسة", variant: "rose" },
  CLOSED: { label: "مغلق", variant: "slate" },
};

export interface SerializedCase {
  id: string;
  caseNumber: string;
  caseYear: number;
  prosecutionCaseNumber?: string | null;
  registrationType: string;
  complainantName: string | null;
  prosecution: string | null;
  partialProsecution?: string | null;
  respondentName: string | null;
  respondents?: Array<{ name: string; phone?: string | null; profession?: string | null }>;
  complainants?: Array<{ name: string; phone?: string | null }>;
  entityType?: string | null;
  entityName?: string | null;
  hospitalName?: string | null;
  incomingDate?: string | null;
  attachmentsCount: number;
  status: string;
  createdAt: string;
  updatedAt?: string;
  isModified?: boolean;
  createdById?: string;
  createdByName?: string;
  isCreatedByMe?: boolean;
  subCommittee?: { id: string; name: string } | null;
  specialties?: { id: string; specialty: { id: string; name: string } }[];
}

export interface CasesTableProps {
  initialCases: SerializedCase[];
  subCommittees?: { id: string; name: string }[];
}

export function CasesTable({ initialCases }: CasesTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");

  const availableYears = useMemo(() => {
    const currentYr = new Date().getFullYear();
    const set = new Set<number>([currentYr, currentYr - 1, currentYr - 2, currentYr - 3]);
    initialCases.forEach((c) => {
      if (c.caseYear && !isNaN(c.caseYear)) set.add(c.caseYear);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [initialCases]);

  const filteredCases = useMemo(() => {
    return initialCases.filter((c) => {
      if (typeFilter !== "ALL" && c.registrationType !== typeFilter) return false;
      if (yearFilter !== "ALL" && String(c.caseYear) !== yearFilter) return false;

      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase().trim();
      const matchNum = `${c.caseNumber}/${c.caseYear}`.includes(term);
      const matchYear = String(c.caseYear) === term;
      const matchProsCaseNum = c.prosecutionCaseNumber?.toLowerCase().includes(term);
      const matchComplainant = c.complainantName?.toLowerCase().includes(term);
      const matchProsecution = c.prosecution?.toLowerCase().includes(term);
      const matchPartialPros = c.partialProsecution?.toLowerCase().includes(term);
      const matchRespondent = (c.respondentName || c.entityName || c.hospitalName || c.entityType)?.toLowerCase().includes(term);

      return Boolean(matchNum || matchYear || matchProsCaseNum || matchComplainant || matchProsecution || matchRespondent);
    });
  }, [initialCases, searchTerm, typeFilter, yearFilter]);

  return (
    <div className="space-y-4 font-body">
      {/* ─── شريط التصفية والبحث (Toolbar) ─── */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* حقل البحث */}
        <div className="relative flex-1 min-w-[220px]">
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث برقم سجل الوارد، رقم القضية أو المحضر، عام القيد، اسم الشاكي، النيابة، المشكو في حقه..."
            icon={<Search className="w-4 h-4 text-slate-400" />}
            className="h-10 text-xs"
          />
        </div>

        {/* فلاتر التصفية */}
        <div className="flex flex-wrap items-center gap-2">
          {/* فلتر عام القيد (سنة قيد القضية) */}
          <div className="min-w-[130px]">
            <Select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-10 text-xs font-mono font-bold"
            >
              <option value="ALL">جميع أعوام القيد</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  سنة {yr}
                </option>
              ))}
            </Select>
          </div>

          {/* فلتر النوع */}
          <div className="min-w-[130px]">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-10 text-xs"
            >
              <option value="ALL">جميع الأنواع</option>
              <option value="COMPLAINT">شكاوى</option>
              <option value="CASE">قضايا</option>
              <option value="REPORT">محاضر</option>
            </Select>
          </div>

          {/* زر إعادة التعيين */}
          {(searchTerm || typeFilter !== "ALL" || yearFilter !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchTerm("");
                setTypeFilter("ALL");
                setYearFilter("ALL");
              }}
              className="h-10 text-xs text-slate-500 hover:text-slate-800"
            >
              إلغاء الفلاتر
            </Button>
          )}
        </div>
      </div>

      {/* ─── شريط عدد النتائج ─── */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1 font-body">
        <span>
          عرض <strong className="text-slate-800 font-mono">{filteredCases.length}</strong> من إجمالي{" "}
          <strong className="text-slate-800 font-mono">{initialCases.length}</strong> سجل مقيد
        </span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-[11px] text-teal-700">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
            <span>بيانات قيد معتمدة وموثقة</span>
          </span>
          <span className="flex items-center gap-1 text-[11px] text-amber-700">
            <Edit3 className="w-3.5 h-3.5 text-amber-600" />
            <span>رصد حالة التعديل</span>
          </span>
        </div>
      </div>

      {/* ─── حالة عدم وجود نتائج ─── */}
      {filteredCases.length === 0 && (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3 font-body">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <Search className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 font-heading">
              لا توجد سجلات مطابقة لمعايير البحث
            </h3>
            <p className="text-xs text-slate-500">
              جرّب تغيير كلمات البحث أو إعادة ضبط الفلاتر المختارة.
            </p>
          </div>
        </div>
      )}

      {/* ─── Desktop Table (عرض بيانات القيد فقط دون تفاصيل توجيه أو اعتماد) ─── */}
      {filteredCases.length > 0 && (
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>رقم سجل الوارد والنوع</TableHead>
                <TableHead>رقم وقيد القضية / المحضر</TableHead>
                <TableHead>الشاكي والجهة / النيابة</TableHead>
                <TableHead>المشكو في حقه</TableHead>
                <TableHead>الجهة / المنشأة</TableHead>
                <TableHead>تاريخ الوارد</TableHead>
                <TableHead>المرفقات</TableHead>
                <TableHead>تاريخ القيد</TableHead>
                <TableHead className="text-center">موقف التعديل</TableHead>
                <TableHead className="text-center">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map((c) => {
                const typeInfo = TYPE_CONFIG[c.registrationType] ?? { label: c.registrationType, variant: "slate" };

                return (
                  <TableRow key={c.id}>
                    {/* رقم سجل الوارد + النوع */}
                    <TableCell>
                      <div className="space-y-1">
                        <Link
                          href={`/dashboard/registration/${c.id}`}
                          className="font-bold text-slate-900 hover:text-teal-700 font-mono text-sm block font-heading transition-colors"
                          title="عرض ملف السجل"
                        >
                          وارد #{c.caseNumber}
                        </Link>
                        <Badge variant={typeInfo.variant} size="sm">
                          {typeInfo.label}
                        </Badge>
                      </div>
                    </TableCell>

                    {/* رقم وقيد القضية / محضر النيابة مع عام القيد */}
                    <TableCell>
                      <div className="space-y-0.5">
                        {c.prosecutionCaseNumber ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-900 font-mono font-bold text-xs border border-slate-200" dir="auto">
                            {c.prosecutionCaseNumber}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">بدون رقم</span>
                        )}
                        <span className="text-[11px] text-teal-800 font-mono font-bold block">
                          لسنة {c.caseYear}
                        </span>
                      </div>
                    </TableCell>

                    {/* الشاكي والنيابة */}
                    <TableCell>
                      <div className="space-y-0.5 max-w-[200px]">
                        <p className="font-semibold text-slate-800 truncate" title={c.complainantName || ""}>
                          {c.complainantName || "—"}
                        </p>
                        <div className="flex flex-col gap-0.5">
                          <p className="text-[11px] text-slate-700 font-medium truncate" title={`النيابة الكلية: ${c.prosecution || "—"}`}>
                            {c.prosecution || (c.registrationType === "COMPLAINT" ? "شكوى مباشرة (بدون نيابة)" : "—")}
                          </p>
                          {c.partialProsecution && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-teal-800 bg-teal-50/90 px-1.5 py-0.5 rounded border border-teal-200/60 truncate font-body w-fit max-w-[190px]" title={`النيابة الجزئية: ${c.partialProsecution}`}>
                              <span className="font-bold">جزئية:</span>
                              <span className="truncate">{c.partialProsecution}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* المشكو في حقه */}
                    <TableCell>
                      {c.respondents && c.respondents.length > 0 ? (
                        <div className="flex flex-col gap-0.5 max-w-[180px]">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 truncate" title={c.respondents.map(r => r.name).join(" - ")}>
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{c.respondents[0].name}</span>
                            {c.respondents.length > 1 && (
                              <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-1 rounded shrink-0">
                                +{c.respondents.length - 1}
                              </span>
                            )}
                          </span>
                          {c.respondents[0].phone && (
                            <span className="text-[10px] text-slate-500 font-mono mr-5" dir="ltr">
                              {c.respondents[0].phone}
                            </span>
                          )}
                        </div>
                      ) : c.respondentName ? (
                        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-800 max-w-[180px] truncate" title={c.respondentName}>
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{c.respondentName}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </TableCell>

                    {/* الجهة المشكو في حقها */}
                    <TableCell>
                      {c.entityType || c.entityName || c.hospitalName ? (
                        <div className="flex flex-col gap-1 max-w-[180px]">
                          <span className="font-semibold text-slate-800 text-xs truncate" title={c.entityName || c.hospitalName || ""}>
                            {c.entityName || c.hospitalName || "—"}
                          </span>
                          {c.entityType && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded w-fit">
                              <Building2 className="w-2.5 h-2.5 text-teal-600" />
                              <span>{c.entityType}</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </TableCell>

                    {/* تاريخ الوارد */}
                    <TableCell suppressHydrationWarning>
                      {c.incomingDate ? (
                        <span className="text-xs font-mono text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-100 whitespace-nowrap" suppressHydrationWarning>
                          {formatDate(c.incomingDate)}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </TableCell>

                    {/* المرفقات */}
                    <TableCell>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-medium border border-slate-200">
                        <Paperclip className="w-3 h-3 text-slate-400" />
                        <span>{c.attachmentsCount}</span>
                      </span>
                    </TableCell>

                    {/* تاريخ القيد */}
                    <TableCell className="text-xs font-mono text-slate-600 whitespace-nowrap" suppressHydrationWarning>
                      {formatDate(c.createdAt)}
                    </TableCell>

                    {/* موقف التعديل */}
                    <TableCell className="text-center">
                      {c.isModified ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold font-body"
                          title={c.updatedAt ? `آخر تعديل: ${formatDate(c.updatedAt)}` : "تم تعديل بيانات السجل"}
                        >
                          <Edit3 className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>تم التعديل</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium font-body">
                          <CheckCircle2 className="w-3 h-3 text-slate-300" />
                          <span>أصلي</span>
                        </span>
                      )}
                    </TableCell>

                    {/* الإجراءات */}
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Link
                          href={`/dashboard/registration/${c.id}`}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-teal-700 hover:bg-slate-100 transition-colors inline-flex"
                          title="عرض ملف وتفاصيل السجل"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/dashboard/registration/${c.id}/edit`}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-teal-700 hover:bg-teal-50 transition-colors inline-flex"
                          title="تعديل وتصحيح بيانات السجل"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ─── Mobile Case Cards (شاشات الهواتف - بيانات التسجيل فقط) ─── */}
      {filteredCases.length > 0 && (
        <div className="md:hidden space-y-3">
          {filteredCases.map((c) => {
            const typeInfo = TYPE_CONFIG[c.registrationType] ?? { label: c.registrationType, variant: "slate" };

            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
              >
                {/* الرأس: رقم سجل الوارد والنوع وتاريخ الوارد */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <span className="text-base font-bold font-heading text-slate-900 block font-mono">
                      وارد #{c.caseNumber}
                    </span>
                    <span className="text-xs text-teal-800 font-mono mt-0.5 block" suppressHydrationWarning>
                      {c.incomingDate ? `وارد: ${formatDate(c.incomingDate)}` : `قيد: ${formatDate(c.createdAt)}`}
                    </span>
                  </div>

                  <Badge variant={typeInfo.variant} size="sm">
                    {typeInfo.label}
                  </Badge>
                </div>

                {/* البيانات الأساسية */}
                <div className="space-y-1.5 text-xs">
                  {c.prosecutionCaseNumber ? (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">
                        {c.registrationType === "COMPLAINT"
                          ? "رقم الشكوى وقيدها:"
                          : c.registrationType === "CASE"
                          ? "رقم القضية وقيدها:"
                          : "رقم المحضر وقيده:"}
                      </span>
                      <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200" dir="auto">
                        {c.prosecutionCaseNumber} لسنة {(c as any).reportYear || c.caseYear}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">عام القيد:</span>
                      <span className="font-mono font-bold text-slate-700">لسنة {c.caseYear}</span>
                    </div>
                  )}

                  <div className="flex items-start justify-between">
                    <span className="text-slate-500">الشاكي / الجهة:</span>
                    <span className="font-semibold text-slate-800 text-left">
                      {c.complainantName || "—"} {c.prosecution ? `(${c.prosecution}${c.partialProsecution ? ` - ${c.partialProsecution}` : ""})` : c.registrationType === "COMPLAINT" ? "(شكوى مباشرة)" : ""}
                    </span>
                  </div>

                  {c.respondentName && (
                    <div className="flex items-start justify-between">
                      <span className="text-slate-500">المشكو في حقه:</span>
                      <span className="font-semibold text-slate-800">{c.respondentName}</span>
                    </div>
                  )}

                  {(c.entityType || c.entityName || c.hospitalName) && (
                    <div className="flex items-start justify-between">
                      <span className="text-slate-500">الجهة / المنشأة:</span>
                      <div className="text-left font-semibold text-slate-800 flex items-center gap-1.5 flex-wrap justify-end">
                        {c.entityType && (
                          <span className="text-[10px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded">
                            {c.entityType}
                          </span>
                        )}
                        <span>{c.entityName || c.hospitalName}</span>
                      </div>
                    </div>
                  )}

                  {c.incomingDate && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">تاريخ الوارد:</span>
                      <span className="font-mono text-teal-800" suppressHydrationWarning>{formatDate(c.incomingDate)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">المرفقات:</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-mono">
                      <Paperclip className="w-3 h-3 text-slate-400" />
                      <span>{c.attachmentsCount} ملف</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="text-slate-500">موقف التعديل:</span>
                    {c.isModified ? (
                      <span className="text-[11px] font-bold text-amber-700">تم تعديله</span>
                    ) : (
                      <span className="text-[11px] text-slate-400">قيد أصلي</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <Link
                      href={`/dashboard/registration/${c.id}`}
                      className="flex-1 text-center py-2 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>عرض التفاصيل</span>
                    </Link>
                    <Link
                      href={`/dashboard/registration/${c.id}/edit`}
                      className="flex-1 text-center py-2 px-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800 hover:bg-teal-100/70 transition-colors flex items-center justify-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل السجل</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
