"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Inbox,
  Scale,
  FileCheck2,
  Building2,
  Stethoscope,
  Printer,
  Download,
  Filter,
  ArrowRight,
  ChevronLeft,
  Calendar,
  Layers,
  RotateCcw,
  UserCheck,
  Trophy,
  Award,
  Star,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import {
  SpecialtiesDistributionChart,
  SubCommitteesWorkloadTable,
  TurnaroundMetricCard,
  LiabilityDistributionChart,
  ProsecutionsDistributionChart,
  SpecialtyStat,
  SubCommitteeWorkloadItem,
  ProsecutionStat,
} from "@/components/analytics/AnalyticsCharts";
import { UnifiedPrintLayout } from "@/components/reports/UnifiedPrintLayout";
import { ExecutiveSummaryPrintReport } from "@/components/reports/ExecutiveSummaryPrintReport";
import { formatDate, formatNumber } from "@/lib/formatters";
import {
  createEmptyFindingsCounts,
  SUBCOMMITTEE_FINDINGS,
  SubCommitteeFinding,
} from "@/lib/subcommittee-findings";

export interface UnifiedCase {
  id: string;
  caseNumber: string;
  caseYear: number;
  incomingDate?: string | null;
  prosecutionCaseNumber: string | null;
  reportYear: number | null;
  registrationType: "COMPLAINT" | "CASE" | "REPORT";
  status: string;
  entityType?: string | null;
  entityName?: string | null;
  hospitalName: string | null;
  governorate?: string | null;
  complainantName: string | null;
  respondentName: string | null;
  prosecution: string | null;
  partialProsecution?: string | null;
  subCommitteeId: string | null;
  subCommittee: { id: string; name: string } | null;
  specialties: Array<{ id: string; name: string }>;
  createdAt: string;
  assignedAt: string | null;
  expectedDueDate: string | null;
  turnaroundDays: number;
  subcommitteeFinding?: SubCommitteeFinding | null;
  reviewers?: string[];
  subcommitteeMeetingDate?: string | null;
  subcommitteeReportDate?: string | null;
  subcommitteeReportText?: string | null;
  supremeMeetingDate?: string | null;
  supremeDecisionType?: string | null;
  supremeDecisionDetails?: string | null;
}

const SUPREME_DECISION_LABELS: Record<string, string> = {
  APPROVE: "اعتماد قرار اللجنة الفرعية",
  REFER: "إحالة لإعادة الدراسة",
  DIFFERENT: "قرار مختلف",
};

const SHORT_FINDING_LABELS: Record<SubCommitteeFinding, string> = {
  "لا يوجد خطأ طبي ولا مضاعفة طبية": "لا يوجد خطأ/مضاعفة",
  "مضاعفه طبية واردة الحدوث ولا يوجد أى خطأ طبى": "مضاعفة واردة",
  "خطأ طبى من الطبيب المشكو في حقه": "خطأ طبي (طبيب)",
  "خطأ طبى جسيم  من الطبيب المشكو في حقه": "خطأ طبي جسيم",
  "خطأ طبي علي المنشأة الطبية": "خطأ على المنشأة",
  "تعذر إبداء الرأي": "تعذر إبداء الرأي",
};

export interface DoctorStat {
  id: string;
  name: string;
  active: boolean;
  subCommitteeName: string;
  specialtyName: string;
  assignmentCount: number;
}

export interface CommitteeCompletionStat {
  id: string;
  name: string;
  completed: number;
  total: number;
  completionRate: number;
}

export interface CommitteeSpecialtyStat {
  commId: string;
  commName: string;
  topSpecs: Array<{ name: string; count: number }>;
  total: number;
}

interface UnifiedReportsClientProps {
  initialCases: UnifiedCase[];
  subCommitteesList: Array<{ id: string; name: string }>;
  specialtiesList: SpecialtyStat[];
  prosecutionsList: ProsecutionStat[];
  topDoctors: DoctorStat[];
  topCompletedCommittees: CommitteeCompletionStat[];
  committeeTopSpecialties: CommitteeSpecialtyStat[];
  financeSummary?: {
    totalCount: number;
    paidCount: number;
    notPaidCount: number;
    paidAmount: number;
    notPaidAmount: number;
    totalAmount: number;
    collectionRate: number;
  };
  userRole?: string;
}

const TYPE_CONFIG: Record<string, { label: string; badge: string }> = {
  COMPLAINT: { label: "شكوى", badge: "bg-blue-50 text-blue-800 border-blue-200" },
  CASE: { label: "قضية", badge: "bg-purple-50 text-purple-800 border-purple-200" },
  REPORT: { label: "محضر", badge: "bg-slate-100 text-slate-800 border-slate-300" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; step: number }> = {
  REGISTERED: { label: "بانتظار التوجيه", color: "bg-amber-50 text-amber-800 border-amber-200", step: 1 },
  UNDER_SUBCOMMITTEE_REVIEW: { label: "قيد دراسة اللجنة الفرعية", color: "bg-teal-50 text-teal-800 border-teal-200", step: 2 },
  PENDING_SUPREME_REVIEW: { label: "بانتظار اعتماد اللجنة العليا", color: "bg-blue-50 text-blue-800 border-blue-200", step: 3 },
  APPROVED: { label: "معتمد (قرار نهائي)", color: "bg-emerald-50 text-emerald-800 border-emerald-200", step: 4 },
  REFERRED_FOR_REVIEW: { label: "محال لإعادة الدراسة", color: "bg-rose-50 text-rose-800 border-rose-200", step: 2 },
  CLOSED: { label: "مغلق بالأرشيف", color: "bg-slate-100 text-slate-700 border-slate-200", step: 5 },
};

export function UnifiedReportsClient({
  initialCases,
  subCommitteesList,
  specialtiesList,
  prosecutionsList,
  topDoctors,
  topCompletedCommittees,
  committeeTopSpecialties,
  financeSummary,
}: UnifiedReportsClientProps) {
  // الفلاتر التفاعلية
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [selectedSubCommittee, setSelectedSubCommittee] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [decisionGroupBy, setDecisionGroupBy] = useState<"governorate" | "subCommittee" | "entityType">("governorate");
  const [printExecutive, setPrintExecutive] = useState(false);

  const handlePrintExecutiveSummary = () => {
    setPrintExecutive(true);
    const reset = () => {
      setPrintExecutive(false);
      window.removeEventListener("afterprint", reset);
    };
    window.addEventListener("afterprint", reset);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const yearsAvailable = useMemo(() => {
    const years = Array.from(new Set(initialCases.map((c) => c.caseYear))).sort((a, b) => b - a);
    return years;
  }, [initialCases]);

  // تطبيق الفلاتر
  const filteredCases = useMemo(() => {
    return initialCases.filter((c) => {
      if (selectedYear !== "ALL" && c.caseYear.toString() !== selectedYear) return false;
      if (selectedType !== "ALL" && c.registrationType !== selectedType) return false;
      if (selectedSubCommittee !== "ALL" && c.subCommitteeId !== selectedSubCommittee) return false;
      if (selectedStatus !== "ALL" && c.status !== selectedStatus) return false;
      return true;
    });
  }, [initialCases, selectedYear, selectedType, selectedSubCommittee, selectedStatus]);

  // حساب مراحل المسار الإجرائي (Pipeline Funnel Stages)
  const pipelineMetrics = useMemo(() => {
    const total = filteredCases.length;
    const stage1_Registered = filteredCases.filter((c) => c.status === "REGISTERED" || !c.subCommitteeId).length;
    const stage2_InReview = filteredCases.filter(
      (c) => c.subCommitteeId && (c.status === "UNDER_SUBCOMMITTEE_REVIEW" || c.status === "REFERRED_FOR_REVIEW")
    ).length;
    const stage3_PendingSupreme = filteredCases.filter((c) => c.status === "PENDING_SUPREME_REVIEW").length;
    const stage4_Approved = filteredCases.filter((c) => c.status === "APPROVED" || c.status === "CLOSED").length;
    const stage_Referred = filteredCases.filter((c) => c.status === "REFERRED_FOR_REVIEW").length;

    // حساب المتأخرات
    const now = new Date();
    const overdueCount = filteredCases.filter((c) => {
      if (!c.expectedDueDate || c.status === "APPROVED" || c.status === "CLOSED") return false;
      return new Date(c.expectedDueDate).getTime() < now.getTime();
    }).length;

    // حساب متوسط زمن الإنجاز
    const completed = filteredCases.filter((c) => c.turnaroundDays > 0);
    const avgTurnaround = completed.length > 0
      ? Math.round(completed.reduce((acc, c) => acc + c.turnaroundDays, 0) / completed.length)
      : 0;

    // حساب نتائج دراسة اللجان الفرعية (الخمس المعتمدة)
    const findingsCounts = createEmptyFindingsCounts();
    let totalDecided = 0;
    filteredCases.forEach((c) => {
      if (c.subcommitteeFinding && c.subcommitteeFinding in findingsCounts) {
        findingsCounts[c.subcommitteeFinding]++;
        totalDecided++;
      }
    });

    return {
      total,
      stage1_Registered,
      stage2_InReview,
      stage3_PendingSupreme,
      stage4_Approved,
      stage_Referred,
      overdueCount,
      avgTurnaround,
      completedCount: completed.length,
      findingsCounts,
      totalDecided,
    };
  }, [filteredCases]);

  // تحديث أعباء اللجان الـ 16 بحسب الفلاتر
  const dynamicSubCommitteesWorkload: SubCommitteeWorkloadItem[] = useMemo(() => {
    return subCommitteesList.map((sc) => {
      const scCases = filteredCases.filter((c) => c.subCommitteeId === sc.id);
      const inReview = scCases.filter(
        (c) => c.status === "UNDER_SUBCOMMITTEE_REVIEW" || c.status === "REFERRED_FOR_REVIEW"
      );
      const completed = scCases.filter(
        (c) => c.status === "PENDING_SUPREME_REVIEW" || c.status === "APPROVED" || c.status === "CLOSED"
      );
      const referred = scCases.filter((c) => c.status === "REFERRED_FOR_REVIEW");
      const now = new Date();
      const overdue = scCases.filter((c) => {
        if (!c.expectedDueDate || c.status === "APPROVED" || c.status === "CLOSED") return false;
        return new Date(c.expectedDueDate).getTime() < now.getTime();
      });

      const completedWithDays = scCases.filter((c) => c.turnaroundDays > 0);
      const avgDays = completedWithDays.length > 0
        ? Math.round(completedWithDays.reduce((acc, c) => acc + c.turnaroundDays, 0) / completedWithDays.length)
        : 0;

      return {
        id: sc.id,
        name: sc.name,
        totalCases: scCases.length,
        inReviewCases: inReview.length,
        completedCases: completed.length,
        referredCases: referred.length,
        overdueCases: overdue.length,
        avgTurnaroundDays: avgDays,
      };
    });
  }, [subCommitteesList, filteredCases]);

  // ─── إحصائيات التخصصات الطبية الديناميكية المتأثرة بالفلاتر ───
  const dynamicSpecialties = useMemo(() => {
    const specialtyCounts: Record<string, { id: string; name: string; count: number }> = {};
    let casesWithSpecialty = 0;

    filteredCases.forEach((c) => {
      const specs = c.specialties || [];
      if (specs.length > 0) {
        casesWithSpecialty++;
        specs.forEach((s) => {
          if (!s.name || s.name === "غير محدد") return;
          if (!specialtyCounts[s.name]) {
            specialtyCounts[s.name] = { id: s.id, name: s.name, count: 0 };
          }
          specialtyCounts[s.name].count++;
        });
      }
    });

    const totalSpecialtyReferences = Object.values(specialtyCounts).reduce(
      (sum, cur) => sum + cur.count,
      0
    );

    const sorted = Object.values(specialtyCounts).sort((a, b) => b.count - a.count);

    return {
      list: sorted.map((item) => ({
        id: item.id,
        name: item.name,
        count: item.count,
        percentage:
          totalSpecialtyReferences > 0
            ? Math.round((item.count / totalSpecialtyReferences) * 100)
            : 0,
      })),
      totalClassifiedCases: casesWithSpecialty,
      unclassifiedCases: filteredCases.length - casesWithSpecialty,
    };
  }, [filteredCases]);

  // ─── إحصائيات جهات النيابة العامة الديناميكية المتأثرة بالفلاتر ───
  const dynamicProsecutions = useMemo(() => {
    const prosCounts: Record<string, { name: string; count: number }> = {};
    let casesWithPros = 0;

    filteredCases.forEach((c) => {
      const pName = c.prosecution || (c.partialProsecution ? `نيابة ${c.partialProsecution}` : null);
      if (!pName) return;
      casesWithPros++;
      if (!prosCounts[pName]) {
        prosCounts[pName] = { name: pName, count: 0 };
      }
      prosCounts[pName].count++;
    });

    const totalProsCases = casesWithPros;
    const sorted = Object.values(prosCounts).sort((a, b) => b.count - a.count);

    return {
      list: sorted.map((item) => ({
        name: item.name,
        count: item.count,
        percentage: totalProsCases > 0 ? Math.round((item.count / totalProsCases) * 100) : 0,
      })),
      totalProsCases,
      casesWithoutPros: filteredCases.length - casesWithPros,
    };
  }, [filteredCases]);

  // ─── إحصائيات أنواع المنشآت الطبية وأكثر المستشفيات تكرارًا ───
  const dynamicFacilities = useMemo(() => {
    const TYPE_ORDER = [
      "مستشفى خاص",
      "مستشفى حكومي",
      "مستشفى جامعي",
      "قوات مسلحة",
      "داخلية",
      "أخرى",
      "غير محدد",
    ];
    const typeCounts: Record<string, number> = {};
    const hospMap: Record<string, { name: string; count: number; entityType: string }> = {};
    let withType = 0;

    filteredCases.forEach((c) => {
      const t = c.entityType?.trim() || "غير محدد";
      if (t !== "غير محدد") withType++;
      typeCounts[t] = (typeCounts[t] || 0) + 1;

      const rawName = (c.hospitalName || c.entityName || "").trim();
      if (rawName && rawName !== "—" && !rawName.startsWith("غير مذكور")) {
        const key = rawName.replace(/\s+/g, " ");
        if (!hospMap[key]) {
          hospMap[key] = { name: key, count: 0, entityType: t };
        }
        hospMap[key].count++;
      }
    });

    const total = filteredCases.length;
    const byType = TYPE_ORDER.filter((t) => (typeCounts[t] || 0) > 0).map((t) => ({
      type: t,
      count: typeCounts[t] || 0,
      percentage: total > 0 ? Number((((typeCounts[t] || 0) / total) * 100).toFixed(1)) : 0,
    }));

    const topHospitals = Object.values(hospMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    return { byType, topHospitals, withType, withoutType: total - withType };
  }, [filteredCases]);

  // ─── التقرير العددي حسب المحافظة وتصنيف السجلات ───
  const dynamicGovernorates = useMemo(() => {
    const map: Record<
      string,
      {
        governorate: string;
        total: number;
        complaint: number;
        caseCount: number;
        report: number;
        privateCount: number;
        govCount: number;
        uniCount: number;
        otherOrMil: number;
        unspecifiedType: number;
      }
    > = {};

    filteredCases.forEach((c) => {
      const gov = (c.governorate || "").trim() || "غير محددة";
      if (!map[gov]) {
        map[gov] = {
          governorate: gov,
          total: 0,
          complaint: 0,
          caseCount: 0,
          report: 0,
          privateCount: 0,
          govCount: 0,
          uniCount: 0,
          otherOrMil: 0,
          unspecifiedType: 0,
        };
      }
      const row = map[gov];
      row.total++;
      if (c.registrationType === "COMPLAINT") row.complaint++;
      else if (c.registrationType === "CASE") row.caseCount++;
      else row.report++;

      const t = c.entityType?.trim() || "";
      if (t === "مستشفى خاص") row.privateCount++;
      else if (t === "مستشفى حكومي") row.govCount++;
      else if (t === "مستشفى جامعي") row.uniCount++;
      else if (t === "قوات مسلحة" || t === "داخلية" || t === "أخرى") row.otherOrMil++;
      else row.unspecifiedType++;
    });

    const totalAll = filteredCases.length;
    const rows = Object.values(map)
      .sort((a, b) => {
        if (a.governorate === "غير محددة") return 1;
        if (b.governorate === "غير محددة") return -1;
        return b.total - a.total;
      })
      .map((r) => ({
        ...r,
        percentage: totalAll > 0 ? Number(((r.total / totalAll) * 100).toFixed(1)) : 0,
      }));

    return rows;
  }, [filteredCases]);

  function handleExportGovernoratesCSV() {
    const headers = [
      "المحافظة",
      "إجمالي السجلات",
      "شكوى",
      "قضية",
      "محضر",
      "مستشفى خاص",
      "مستشفى حكومي",
      "مستشفى جامعي",
      "عسكري/داخلية/أخرى",
      "نوع غير محدد",
      "النسبة %",
    ];
    const rows = dynamicGovernorates.map((g) => [
      g.governorate,
      g.total,
      g.complaint,
      g.caseCount,
      g.report,
      g.privateCount,
      g.govCount,
      g.uniCount,
      g.otherOrMil,
      g.unspecifiedType,
      g.percentage,
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((e) => e.map((v) => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `التقرير_العددي_بالمحافظة_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // ─── مصفوفة القرارات الستة مقسمة حسب المحافظة أو اللجنة الفرعية أو نوع المنشأة ───
  const dynamicDecisionsMatrix = useMemo(() => {
    const map: Record<
      string,
      {
        label: string;
        total: number;
        counts: Record<SubCommitteeFinding, number>;
        undecided: number;
      }
    > = {};

    filteredCases.forEach((c) => {
      const label =
        decisionGroupBy === "governorate"
          ? (c.governorate || "").trim() || "غير محددة"
          : decisionGroupBy === "subCommittee"
            ? c.subCommittee?.name || "بانتظار التوجيه"
            : (c.entityType || "").trim() || "غير محدد";

      if (!map[label]) {
        map[label] = {
          label,
          total: 0,
          counts: createEmptyFindingsCounts(),
          undecided: 0,
        };
      }
      map[label].total++;
      if (c.subcommitteeFinding && c.subcommitteeFinding in map[label].counts) {
        map[label].counts[c.subcommitteeFinding]++;
      } else {
        map[label].undecided++;
      }
    });

    return Object.values(map).sort((a, b) => {
      if (a.label === "غير محددة" || a.label === "غير محدد" || a.label === "بانتظار التوجيه") return 1;
      if (b.label === "غير محددة" || b.label === "غير محدد" || b.label === "بانتظار التوجيه") return -1;
      return b.total - a.total;
    });
  }, [filteredCases, decisionGroupBy]);

  function handleExportDecisionsMatrixCSV() {
    const groupLabel =
      decisionGroupBy === "governorate"
        ? "المحافظة"
        : decisionGroupBy === "subCommittee"
          ? "اللجنة الفرعية"
          : "نوع المنشأة";
    const headers = [
      groupLabel,
      "إجمالي السجلات",
      ...SUBCOMMITTEE_FINDINGS,
      "غير محدد / قيد الدراسة",
    ];
    const rows = dynamicDecisionsMatrix.map((row) => [
      row.label,
      row.total,
      ...SUBCOMMITTEE_FINDINGS.map((f) => row.counts[f] || 0),
      row.undecided,
    ]);
    const csvCell = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const csvContent = "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((e) => e.map(csvCell).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `تقرير_القرارات_الستة_حسب_${groupLabel.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // تصدير CSV
  function handleExportCSV() {
    const headers = [
      "رقم السجل الداخلي",
      "تاريخ الوارد",
      "سنة السجل",
      "رقم القضية / المحضر",
      "النوع",
      "الحالة",
      "المحافظة",
      "النيابة",
      "الشاكي",
      "المشكو في حقه",
      "نوع الجهة",
      "اسم الجهة / المنشأة",
      "التخصصات",
      "اللجنة الفرعية",
      "تاريخ انعقاد الفرعية",
      "تاريخ تقرير الفرعية",
      "أطباء اللجنة الفرعية",
      "قرار اللجنة الفرعية (من الـ 6)",
      "نص تقرير اللجنة الفرعية",
      "نوع قرار اللجنة العليا",
      "تاريخ اعتماد اللجنة العليا",
      "تفاصيل القرار النهائي للجنة العليا",
      "تاريخ القيد",
    ];
    const rows = filteredCases.map((c) => [
      c.caseNumber,
      c.incomingDate ? formatDate(c.incomingDate) : "—",
      c.caseYear,
      c.prosecutionCaseNumber || "—",
      c.registrationType === "COMPLAINT" ? "شكوى" : c.registrationType === "CASE" ? "قضية" : "محضر",
      STATUS_CONFIG[c.status]?.label || c.status,
      c.governorate || "غير محددة",
      c.prosecution || (c.registrationType === "COMPLAINT" ? "شكوى مباشرة (بدون نيابة)" : "—"),
      c.complainantName || "—",
      c.respondentName || "—",
      c.entityType || "—",
      c.entityName || c.hospitalName || "—",
      (c.specialties || []).map((s) => s.name).join(" / ") || "—",
      c.subCommittee?.name || "—",
      c.subcommitteeMeetingDate ? formatDate(c.subcommitteeMeetingDate) : "—",
      c.subcommitteeReportDate ? formatDate(c.subcommitteeReportDate) : "—",
      (c.reviewers || []).join(" | ") || "—",
      c.subcommitteeFinding || "—",
      (c.subcommitteeReportText || "—").replace(/\r?\n/g, " "),
      c.supremeDecisionType ? SUPREME_DECISION_LABELS[c.supremeDecisionType] || c.supremeDecisionType : "—",
      c.supremeMeetingDate ? formatDate(c.supremeMeetingDate) : "—",
      (c.supremeDecisionDetails || "—").replace(/\r?\n/g, " "),
      formatDate(c.createdAt),
    ]);

    const csvCell = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const csvContent = "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((e) => e.map(csvCell).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `تقرير_مؤشرات_القضايا_الشامل_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleResetFilters() {
    setSelectedYear("ALL");
    setSelectedType("ALL");
    setSelectedSubCommittee("ALL");
    setSelectedStatus("ALL");
  }

  const completionRate = pipelineMetrics.total > 0
    ? Math.round((pipelineMetrics.stage4_Approved / pipelineMetrics.total) * 100)
    : 0;

  return (
    <>
      <div className={printExecutive ? "space-y-6 font-body pb-12 print:hidden" : "space-y-6 font-body pb-12"}>
        {/* ─── الهيدر وأدوات التصدير والطباعة ─── */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-xs">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-900 tracking-tight">
                  لوحة القيادة والتقارير الموحدة لمسار القضايا
                </h1>
                <p className="text-xs text-slate-500 mt-0.5 font-body">
                  المرصد التحليلي الشامل لكافة مراحل القضايا والشكاوى والمحاضر من القيد حتى صدور القرار النهائي
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handlePrintExecutiveSummary}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors"
              title="طباعة تقرير ملخص عام بالرسوم البيانية ومعدلات التسجيل والإنجاز والتحصيل للعرض على السيد الأمين العام"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>طباعة الملخص العام للأمين العام</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPrintExecutive(false);
                setTimeout(() => window.print(), 60);
              }}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>طباعة التقرير</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>تصدير إكسل / CSV</span>
            </button>
          </div>
        </div>

        {/* ─── شريط الفلاتر والتحكم الذكي ─── */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 font-heading">
              <Filter className="w-4 h-4 text-teal-600" />
              <span>فلاتر التحليل الإحصائي الموحد</span>
            </div>
            {(selectedYear !== "ALL" || selectedType !== "ALL" || selectedSubCommittee !== "ALL" || selectedStatus !== "ALL") && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* فلتر السنة */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 block">سنة القيد:</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
              >
                <option value="ALL">كافة السنوات ({initialCases.length})</option>
                {yearsAvailable.map((y) => (
                  <option key={y} value={y.toString()}>
                    عام {y}
                  </option>
                ))}
              </select>
            </div>

            {/* فلتر النوع */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 block">نوع القيد:</label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
              >
                <option value="ALL">كافة الأنواع (شكاوى، قضايا، محاضر)</option>
                <option value="COMPLAINT">شكاوى فقط</option>
                <option value="CASE">قضايا فقط</option>
                <option value="REPORT">محاضر فقط</option>
              </select>
            </div>

            {/* فلتر اللجنة الفرعية */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 block">اللجنة الفرعية:</label>
              <select
                value={selectedSubCommittee}
                onChange={(e) => setSelectedSubCommittee(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
              >
                <option value="ALL">كافة اللجان الفرعية الـ 16</option>
                {subCommitteesList.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>

            {/* فلتر المرحلة الإجرائية */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 block">المرحلة الإجرائية:</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
              >
                <option value="ALL">كافة المراحل</option>
                <option value="REGISTERED">بانتظار التوجيه</option>
                <option value="UNDER_SUBCOMMITTEE_REVIEW">قيد دراسة اللجنة الفرعية</option>
                <option value="PENDING_SUPREME_REVIEW">بانتظار اعتماد اللجنة العليا</option>
                <option value="APPROVED">معتمد (قرار نهائي)</option>
                <option value="REFERRED_FOR_REVIEW">محال لإعادة الدراسة</option>
              </select>
            </div>
          </div>
        </div>

        {/* ─── بطاقات المؤشرات التنفيذية الكبرى (Executive KPI Cards) ─── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <StatCard
            title="إجمالي الوارد العام"
            value={formatNumber(pipelineMetrics.total)}
            icon={<Layers className="w-5 h-5" />}
            variant="slate"
            description="شكاوى وقضايا ومحاضر مطابقة"
          />

          <StatCard
            title="بانتظار التوجيه"
            value={formatNumber(pipelineMetrics.stage1_Registered)}
            icon={<Inbox className="w-5 h-5" />}
            variant="sky"
            description="تتطلب الإحالة للجان الفرعية"
          />

          <StatCard
            title="قيد دراسة اللجان"
            value={formatNumber(pipelineMetrics.stage2_InReview)}
            icon={<Stethoscope className="w-5 h-5" />}
            variant="teal"
            description="أعمال الجلسات وفِرق الفحص"
          />

          <StatCard
            title="بانتظار اللجنة العليا"
            value={formatNumber(pipelineMetrics.stage3_PendingSupreme)}
            icon={<Scale className="w-5 h-5" />}
            variant="amber"
            description="تقارير مرفوعة للاعتماد النهائي"
          />

          <StatCard
            title="قرارات نهائية معتمدة"
            value={formatNumber(pipelineMetrics.stage4_Approved)}
            icon={<CheckCircle2 className="w-5 h-5" />}
            variant="emerald"
            description={`نسبة الإنجاز: ${completionRate}%`}
          />
        </div>

        {/* ─── مخطط قمع المراحل الإجرائية (End-to-End Pipeline Funnel) ─── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold font-heading text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-violet-600" />
                <span>مخطط قمع تدفق القضايا عبر المراحل الخمس (Case Flow Pipeline)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                تتبع حجم القضايا ونسب التحويل بين كل خطوة إجرائية من التسجيل حتى صدور القرار النهائي
              </p>
            </div>

            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 self-start sm:self-auto">
              معدل الاعتماد الإجمالي: {completionRate}%
            </span>
          </div>

          {/* مسار الخطوات المرئي */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-1">
            {/* الخطوة 1: القيد والوارد */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 relative">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">1. القيد والوارد</span>
                <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold font-mono">1</span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-2xl font-bold font-heading text-slate-900">{pipelineMetrics.stage1_Registered}</span>
                <span className="text-xs text-slate-500">سجل</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-500 rounded-full"
                  style={{ width: `${pipelineMetrics.total > 0 ? (pipelineMetrics.stage1_Registered / pipelineMetrics.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500 block">
                {pipelineMetrics.total > 0 ? Math.round((pipelineMetrics.stage1_Registered / pipelineMetrics.total) * 100) : 0}% من الوارد العام
              </span>
            </div>

            {/* الخطوة 2: دراسة اللجان الفرعية */}
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2 relative">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-teal-900">2. دراسة اللجان الفرعية</span>
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">2</span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-2xl font-bold font-heading text-teal-950">{pipelineMetrics.stage2_InReview}</span>
                <span className="text-xs text-teal-700">قضية</span>
              </div>
              <div className="h-1.5 w-full bg-teal-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 rounded-full"
                  style={{ width: `${pipelineMetrics.total > 0 ? (pipelineMetrics.stage2_InReview / pipelineMetrics.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-[11px] text-teal-700 block">
                {pipelineMetrics.total > 0 ? Math.round((pipelineMetrics.stage2_InReview / pipelineMetrics.total) * 100) : 0}% قيد الفحص والتقارير
              </span>
            </div>

            {/* الخطوة 3: مداولة اللجنة العليا */}
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2 relative">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900">3. مداولة اللجنة العليا</span>
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">3</span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-2xl font-bold font-heading text-blue-950">{pipelineMetrics.stage3_PendingSupreme}</span>
                <span className="text-xs text-blue-700">تقرير</span>
              </div>
              <div className="h-1.5 w-full bg-blue-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${pipelineMetrics.total > 0 ? (pipelineMetrics.stage3_PendingSupreme / pipelineMetrics.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-[11px] text-blue-700 block">
                {pipelineMetrics.total > 0 ? Math.round((pipelineMetrics.stage3_PendingSupreme / pipelineMetrics.total) * 100) : 0}% بانتظار جلسة الاعتماد
              </span>
            </div>

            {/* الخطوة 4: القرارات المعتمدة */}
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 relative">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-900">4. قرارات معتمدة نهائياً</span>
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">4</span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-2xl font-bold font-heading text-emerald-950">{pipelineMetrics.stage4_Approved}</span>
                <span className="text-xs text-emerald-700">قرار</span>
              </div>
              <div className="h-1.5 w-full bg-emerald-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${pipelineMetrics.total > 0 ? (pipelineMetrics.stage4_Approved / pipelineMetrics.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-[11px] text-emerald-700 block">
                {completionRate}% معدل الإنجاز النهائي
              </span>
            </div>

            {/* مسار استثنائي: إعادة دراسة */}
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 relative">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-rose-900">مسار تصحيحي / إعادة دراسة</span>
                <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-bold font-mono">!</span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className="text-2xl font-bold font-heading text-rose-950">{pipelineMetrics.stage_Referred}</span>
                <span className="text-xs text-rose-700">معادة</span>
              </div>
              <div className="h-1.5 w-full bg-rose-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-600 rounded-full"
                  style={{ width: `${pipelineMetrics.total > 0 ? (pipelineMetrics.stage_Referred / pipelineMetrics.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-[11px] text-rose-700 block">
                قضايا أُعيدت للجان لاستيفاء نقاط فنية
              </span>
            </div>
          </div>
        </div>

        {/* ─── الجرافات والتحليلات المتخصصة ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* مؤشر معدل الرد وزمن الإنجاز SLA */}
          <TurnaroundMetricCard
            avgTurnaroundDays={pipelineMetrics.avgTurnaround}
            totalCompletedCases={pipelineMetrics.completedCount}
            onTrackPercentage={
              pipelineMetrics.total > 0
                ? Math.max(0, 100 - Math.round((pipelineMetrics.overdueCount / pipelineMetrics.total) * 100))
                : 100
            }
            title="معدل الرد والالتزام بالمدد (SLA)"
            description="متوسط المدة المستغرقة من قيد السجل وحتى اعتماد التقرير الفني ومؤشر المهلة القانونية"
          />

          {/* توزيع نتائج دراسة اللجان الفرعية */}
          <LiabilityDistributionChart
            findingsCounts={pipelineMetrics.findingsCounts}
            total={pipelineMetrics.totalDecided}
          />
        </div>

        {/* ─── التوزيع التخصصي وأعباء اللجان الـ 16 ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <SpecialtiesDistributionChart
              specialties={dynamicSpecialties.list}
              totalClassifiedCases={dynamicSpecialties.totalClassifiedCases}
              unclassifiedCases={dynamicSpecialties.unclassifiedCases}
              title="التوزيع التخصصي الطبي"
              subtitle="أعلى التخصصات طلباً في القضايا والشكاوى على مستوى الجمهورية"
            />
          </div>

          <div className="lg:col-span-2">
            <SubCommitteesWorkloadTable
              subCommittees={dynamicSubCommitteesWorkload}
              title="مؤشرات أداء وتوزيع اللجان الفرعية الـ 16"
              subtitle="مقارنة أعباء القضايا والمتأخرات ومعدل إنجاز كل لجنة معتمدة"
            />
          </div>
        </div>

        {/* ─── توزيع جهات النيابة العامة ─── */}
        <ProsecutionsDistributionChart
          prosecutions={dynamicProsecutions.list}
          totalCasesCount={filteredCases.length}
          casesWithoutProsCount={dynamicProsecutions.casesWithoutPros}
          title="توزيع القضايا حسب جهات النيابة العامة"
          subtitle="حصر كافة النيابات الكلية والجزئية الأكثر إحالة للقضايا ونسبتها المئوية"
        />

        {/* ─── قسم تحليلات الأطباء والاستشاريين ─── */}
        <div className="space-y-5">
          {/* رأس القسم */}
          <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-heading text-slate-900">
                مؤشرات الأطباء والاستشاريين في اللجان الفرعية
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                أكثر الأطباء مشاركة في أعمال الفحص والتقارير · أكثر اللجان إنجازاً · التخصصات الغالبة في كل لجنة
              </p>
            </div>
            <Link
              href="/dashboard/subcommittee/doctors"
              className="mr-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold border border-teal-200 transition-colors shrink-0"
            >
              <span>سجل الأطباء الكامل</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            {/* 1. أكثر الأطباء مشاركة */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-heading text-slate-900">أكثر الأطباء مشاركة</h3>
                  <p className="text-[11px] text-slate-500">حسب عدد مهام الفحص والتقارير</p>
                </div>
              </div>
              <div className="divide-y divide-slate-50">
                {topDoctors.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center">لا توجد بيانات بعد</p>
                ) : (
                  topDoctors.map((doc, idx) => (
                    <div key={doc.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50/60 transition-colors">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold font-mono shrink-0 ${idx === 0 ? "bg-amber-100 text-amber-700" :
                        idx === 1 ? "bg-slate-200 text-slate-700" :
                          idx === 2 ? "bg-orange-100 text-orange-700" :
                            "bg-slate-50 text-slate-500"
                        }`}>{idx + 1}</span>
                      <div className="flex-1 min-w-0">
                        <Link
                          href="/dashboard/subcommittee/doctors"
                          className="text-xs font-bold text-slate-900 hover:text-teal-700 transition-colors truncate block"
                          title={doc.name}
                        >
                          {doc.name}
                        </Link>
                        <span className="text-[11px] text-slate-400 truncate block">{doc.specialtyName}</span>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-sm font-bold font-mono text-teal-700">{doc.assignmentCount}</span>
                        <span className="text-[10px] text-slate-400 block text-center">مهمة</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 2. أكثر اللجان إنجازاً */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-heading text-slate-900">أكثر اللجان إنجازاً</h3>
                  <p className="text-[11px] text-slate-500">حسب عدد القرارات المعتمدة والمغلقة</p>
                </div>
              </div>
              <div className="divide-y divide-slate-50">
                {topCompletedCommittees.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center">لا توجد بيانات بعد</p>
                ) : (
                  topCompletedCommittees.map((comm, idx) => (
                    <div key={comm.id} className="px-4 py-2.5 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-900 truncate flex-1" title={comm.name}>
                          {idx + 1}. {comm.name}
                        </span>
                        <span className="text-xs font-bold font-mono text-emerald-700 shrink-0">
                          {comm.completed}<span className="text-slate-400 font-normal">/{comm.total}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${comm.completionRate}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 shrink-0 w-9 text-left">
                          {comm.completionRate}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 3. التخصصات الأعلى في كل لجنة */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-heading text-slate-900">التخصصات الأعلى بكل لجنة</h3>
                  <p className="text-[11px] text-slate-500">أكثر التخصصات الطبية ورودًا في كل لجنة</p>
                </div>
              </div>
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50">
                {committeeTopSpecialties.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center">لا توجد بيانات بعد</p>
                ) : (
                  committeeTopSpecialties.map((item) => (
                    <div key={item.commId} className="px-4 py-2.5 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span className="text-[11px] font-bold text-slate-800 truncate flex-1" title={item.commName}>
                          {item.commName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">{item.total} قضية</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {item.topSpecs.map((sp, si) => (
                          <span
                            key={sp.name}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${si === 0
                              ? "bg-sky-50 text-sky-800 border-sky-200"
                              : si === 1
                                ? "bg-teal-50 text-teal-800 border-teal-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                              }`}
                          >
                            <span className="truncate max-w-[100px]">{sp.name}</span>
                            <span className="font-mono font-bold opacity-70">{sp.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ─── إحصائيات المنشآت الطبية وأنواعها + أكثر المستشفيات تسجيلاً ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-700" />
                <div>
                  <h3 className="text-sm font-bold font-heading text-slate-900">
                    توزيع أنواع المنشآت الطبية
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    المصنفة: {formatNumber(dynamicFacilities.withType)} | غير محدد: {formatNumber(dynamicFacilities.withoutType)}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                {formatNumber(filteredCases.length)} سجل
              </span>
            </div>
            <div className="p-4 space-y-2.5">
              {dynamicFacilities.byType.map((item) => {
                const barColor =
                  item.type === "مستشفى خاص"
                    ? "bg-teal-600"
                    : item.type === "مستشفى حكومي"
                      ? "bg-blue-600"
                      : item.type === "مستشفى جامعي"
                        ? "bg-purple-600"
                        : item.type === "قوات مسلحة"
                          ? "bg-emerald-700"
                          : item.type === "داخلية"
                            ? "bg-indigo-600"
                            : item.type === "أخرى"
                              ? "bg-amber-500"
                              : "bg-slate-300";
                return (
                  <div key={item.type} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{item.type}</span>
                      <span className="font-mono text-slate-600">
                        <strong className="text-slate-900">{formatNumber(item.count)}</strong> ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all`}
                        style={{ width: `${Math.max(item.percentage, item.count > 0 ? 1 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold font-heading text-slate-900">
                  أكثر المستشفيات والمنشآت تكرارًا
                </h3>
                <p className="text-[11px] text-slate-500">
                  أعلى 12 منشأة مسجلة وفق الفلاتر الحالية
                </p>
              </div>
            </div>
            <div className="max-h-[290px] overflow-y-auto divide-y divide-slate-50">
              {dynamicFacilities.topHospitals.length === 0 ? (
                <p className="p-6 text-xs text-slate-400 text-center">لا توجد بيانات مستشفيات بعد</p>
              ) : (
                dynamicFacilities.topHospitals.map((h, idx) => (
                  <div key={h.name} className="px-4 py-2 flex items-center justify-between gap-2 hover:bg-slate-50/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 truncate" title={h.name}>
                        {h.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                        {h.entityType}
                      </span>
                      <span className="font-mono font-bold text-xs text-teal-800 w-8 text-left">
                        {formatNumber(h.count)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ─── التقرير العددي حسب المحافظة وتصنيف السجلات ─── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-900">
                التقرير العددي حسب المحافظة وتصنيف السجلات ({dynamicGovernorates.length} محافظة)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                إجمالي السجلات بكل محافظة موزعة حسب النوع (شكوى / قضية / محضر) وتصنيف المنشأة الطبية
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportGovernoratesCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              تصدير تقرير المحافظات (Excel/CSV)
            </button>
          </div>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 font-heading font-bold border-b border-slate-200 text-[11px] sticky top-0 z-10">
                <tr>
                  <th className="p-3 whitespace-nowrap">المحافظة</th>
                  <th className="p-3 text-center whitespace-nowrap">إجمالي السجلات</th>
                  <th className="p-3 text-center whitespace-nowrap">شكوى</th>
                  <th className="p-3 text-center whitespace-nowrap">قضية</th>
                  <th className="p-3 text-center whitespace-nowrap">محضر</th>
                  <th className="p-3 text-center whitespace-nowrap">خاص</th>
                  <th className="p-3 text-center whitespace-nowrap">حكومي</th>
                  <th className="p-3 text-center whitespace-nowrap">جامعي</th>
                  <th className="p-3 text-center whitespace-nowrap">أخرى/عسكري</th>
                  <th className="p-3 text-center whitespace-nowrap">غير محدد</th>
                  <th className="p-3 text-center whitespace-nowrap">النسبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {dynamicGovernorates.map((g) => (
                  <tr key={g.governorate} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 font-bold text-slate-900 whitespace-nowrap">{g.governorate}</td>
                    <td className="p-3 text-center font-mono font-bold text-slate-900">{formatNumber(g.total)}</td>
                    <td className="p-3 text-center font-mono text-blue-700">{formatNumber(g.complaint)}</td>
                    <td className="p-3 text-center font-mono text-purple-700">{formatNumber(g.caseCount)}</td>
                    <td className="p-3 text-center font-mono text-slate-600">{formatNumber(g.report)}</td>
                    <td className="p-3 text-center font-mono text-teal-800">{formatNumber(g.privateCount)}</td>
                    <td className="p-3 text-center font-mono text-blue-800">{formatNumber(g.govCount)}</td>
                    <td className="p-3 text-center font-mono text-indigo-800">{formatNumber(g.uniCount)}</td>
                    <td className="p-3 text-center font-mono text-emerald-800">{formatNumber(g.otherOrMil)}</td>
                    <td className="p-3 text-center font-mono text-slate-400">{formatNumber(g.unspecifiedType)}</td>
                    <td className="p-3 text-center font-mono text-slate-700">{g.percentage}%</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0">
                <tr>
                  <td className="p-3">الإجمالي الكلي</td>
                  <td className="p-3 text-center font-mono">{formatNumber(filteredCases.length)}</td>
                  <td className="p-3 text-center font-mono text-blue-800">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.complaint, 0))}</td>
                  <td className="p-3 text-center font-mono text-purple-800">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.caseCount, 0))}</td>
                  <td className="p-3 text-center font-mono">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.report, 0))}</td>
                  <td className="p-3 text-center font-mono text-teal-900">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.privateCount, 0))}</td>
                  <td className="p-3 text-center font-mono text-blue-900">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.govCount, 0))}</td>
                  <td className="p-3 text-center font-mono text-indigo-900">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.uniCount, 0))}</td>
                  <td className="p-3 text-center font-mono text-emerald-900">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.otherOrMil, 0))}</td>
                  <td className="p-3 text-center font-mono text-slate-600">{formatNumber(dynamicGovernorates.reduce((s, g) => s + g.unspecifiedType, 0))}</td>
                  <td className="p-3 text-center font-mono">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* ─── تقرير القرارات الـ 6 مقسمًا حسب المحافظة / اللجنة الفرعية / نوع المنشأة ─── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-900">
                تقرير القرارات الستة الرسمية (مقسّم)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                توزيع قرارات اللجنة الفرعية/العليا الستة المعتمدة حسب المحافظة أو اللجنة الفرعية أو نوع المنشأة
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDecisionGroupBy("governorate")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    decisionGroupBy === "governorate"
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  حسب المحافظة
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionGroupBy("subCommittee")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    decisionGroupBy === "subCommittee"
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  حسب اللجنة الفرعية
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionGroupBy("entityType")}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    decisionGroupBy === "entityType"
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  حسب نوع المنشأة
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportDecisionsMatrixCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                تصدير القرارات الـ 6 (Excel/CSV)
              </button>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 font-heading font-bold border-b border-slate-200 text-[11px] sticky top-0 z-10">
                <tr>
                  <th className="p-3 whitespace-nowrap">
                    {decisionGroupBy === "governorate"
                      ? "المحافظة"
                      : decisionGroupBy === "subCommittee"
                        ? "اللجنة الفرعية"
                        : "نوع المنشأة"}
                  </th>
                  <th className="p-3 text-center whitespace-nowrap">الإجمالي</th>
                  {SUBCOMMITTEE_FINDINGS.map((f) => (
                    <th key={f} className="p-3 text-center whitespace-nowrap" title={f}>
                      {SHORT_FINDING_LABELS[f]}
                    </th>
                  ))}
                  <th className="p-3 text-center whitespace-nowrap">قيد الدراسة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {dynamicDecisionsMatrix.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 font-bold text-slate-900 whitespace-nowrap max-w-[200px] truncate" title={row.label}>
                      {row.label}
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-slate-900">{formatNumber(row.total)}</td>
                    {SUBCOMMITTEE_FINDINGS.map((f) => {
                      const val = row.counts[f] || 0;
                      return (
                        <td
                          key={f}
                          className={`p-3 text-center font-mono ${val > 0 ? "font-bold text-teal-800" : "text-slate-300"}`}
                        >
                          {formatNumber(val)}
                        </td>
                      );
                    })}
                    <td className="p-3 text-center font-mono text-slate-500">{formatNumber(row.undecided)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0">
                <tr>
                  <td className="p-3">الإجمالي الكلي</td>
                  <td className="p-3 text-center font-mono">{formatNumber(filteredCases.length)}</td>
                  {SUBCOMMITTEE_FINDINGS.map((f) => (
                    <td key={f} className="p-3 text-center font-mono text-teal-900">
                      {formatNumber(dynamicDecisionsMatrix.reduce((s, r) => s + (r.counts[f] || 0), 0))}
                    </td>
                  ))}
                  <td className="p-3 text-center font-mono text-slate-600">
                    {formatNumber(dynamicDecisionsMatrix.reduce((s, r) => s + r.undecided, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* ─── جدول استعراض السجلات المطابقة ─── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-900">
                قائمة السجلات والقضايا المطابقة ({filteredCases.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                استعراض مفصل ومباشر لكافة السجلات الخاضعة للتحليل الإحصائي
              </p>
            </div>
          </div>

          {filteredCases.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              لا توجد سجلات مطابقة للفلاتر المحددة حالياً.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-600 font-heading font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-3.5 whitespace-nowrap">رقم وتاريخ الوارد</th>
                    <th className="p-3.5 whitespace-nowrap">رقم وقيد القضية / المحضر</th>
                    <th className="p-3.5 whitespace-nowrap">النوع</th>
                    <th className="p-3.5 whitespace-nowrap">المرحلة الإجرائية</th>
                    <th className="p-3.5 whitespace-nowrap">المحافظة</th>
                    <th className="p-3.5 whitespace-nowrap">الشاكي</th>
                    <th className="p-3.5 whitespace-nowrap">المشكو في حقه</th>
                    <th className="p-3.5 whitespace-nowrap">الجهة / المنشأة</th>
                    <th className="p-3.5 whitespace-nowrap">اللجنة الفرعية</th>
                    <th className="p-3.5 whitespace-nowrap">أطباء الفحص</th>
                    <th className="p-3.5 whitespace-nowrap">نتيجة الفرعية</th>
                    <th className="p-3.5 whitespace-nowrap">القرار النهائي للجنة العليا</th>
                    <th className="p-3.5 whitespace-nowrap">تاريخ القيد</th>
                    <th className="p-3.5 text-center whitespace-nowrap">الملف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {filteredCases.slice(0, 30).map((c) => {
                    const typeInfo = TYPE_CONFIG[c.registrationType] || { label: c.registrationType, badge: "bg-slate-100 text-slate-700" };
                    const statusInfo = STATUS_CONFIG[c.status] || { label: c.status, color: "bg-slate-100 text-slate-700" };

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3.5 whitespace-nowrap">
                          <Link
                            href={`/dashboard/registration/${c.id}`}
                            className="hover:text-teal-700 transition-colors inline-block"
                          >
                            <span className="font-bold font-mono text-slate-900 block text-xs">
                              وارد #{c.caseNumber}
                            </span>
                            <span className="text-[11px] text-teal-800 font-mono block">
                              {c.incomingDate ? formatDate(c.incomingDate) : "—"}
                            </span>
                          </Link>
                        </td>

                        <td className="p-3.5 font-mono whitespace-nowrap">
                          <div className="space-y-0.5">
                            {c.prosecutionCaseNumber ? (
                              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block" dir="auto">
                                {c.prosecutionCaseNumber}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                            <span className="text-[11px] text-slate-600 block font-mono">
                              لسنة {c.caseYear || c.reportYear || "—"}
                            </span>
                          </div>
                        </td>

                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${typeInfo.badge}`}>
                            {typeInfo.label}
                          </span>
                        </td>

                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${statusInfo.color}`}>
                            {statusInfo.label}
                          </span>
                        </td>

                        <td className="p-3.5 text-xs text-slate-700 whitespace-nowrap">
                          {c.governorate || "—"}
                        </td>

                        <td className="p-3.5 font-medium text-slate-800 max-w-[150px] truncate" title={c.complainantName || ""}>
                          {c.complainantName || "—"}
                        </td>

                        <td className="p-3.5 font-medium text-slate-700 max-w-[150px] truncate" title={c.respondentName || ""}>
                          {c.respondentName || "—"}
                        </td>

                        <td className="p-3.5 text-xs text-slate-700 max-w-[150px] truncate" title={c.entityName || c.hospitalName || ""}>
                          {c.entityType || c.entityName || c.hospitalName ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-slate-800 truncate">{c.entityName || c.hospitalName || "—"}</span>
                              {c.entityType && (
                                <span className="text-[10px] text-teal-800 bg-teal-50 px-1 rounded border border-teal-200 font-bold w-fit">
                                  {c.entityType}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="p-3.5 text-slate-700 max-w-[160px]" title={c.subCommittee?.name || ""}>
                          <span className="block truncate font-medium">{c.subCommittee?.name || "بانتظار التوجيه"}</span>
                          {c.subcommitteeMeetingDate && (
                            <span className="text-[10px] text-slate-500 font-mono block">
                              جلسة: {formatDate(c.subcommitteeMeetingDate)}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5 text-[11px] text-slate-700 max-w-[170px] truncate" title={(c.reviewers || []).join(" | ")}>
                          {c.reviewers && c.reviewers.length > 0 ? c.reviewers.join("، ") : "—"}
                        </td>

                        <td className="p-3.5 text-[11px] max-w-[180px]" title={c.subcommitteeReportText || c.subcommitteeFinding || ""}>
                          {c.subcommitteeFinding ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 font-semibold leading-snug">
                              {SHORT_FINDING_LABELS[c.subcommitteeFinding] || c.subcommitteeFinding}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="p-3.5 text-[11px] max-w-[200px]" title={c.supremeDecisionDetails || ""}>
                          {c.supremeDecisionType || c.supremeMeetingDate ? (
                            <div className="space-y-0.5">
                              <span className="font-bold text-emerald-800 block truncate">
                                {c.supremeDecisionType ? SUPREME_DECISION_LABELS[c.supremeDecisionType] || c.supremeDecisionType : "قرار نهائي"}
                              </span>
                              {c.supremeMeetingDate && (
                                <span className="text-[10px] text-slate-500 font-mono block">
                                  اعتماد: {formatDate(c.supremeMeetingDate)}
                                </span>
                              )}
                              {c.supremeDecisionDetails && (
                                <span className="text-[10px] text-slate-600 block truncate">
                                  {c.supremeDecisionDetails}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="p-3.5 font-mono text-slate-500 whitespace-nowrap">
                          {formatDate(c.createdAt)}
                        </td>

                        <td className="p-3.5 text-center">
                          <Link
                            href={`/dashboard/registration/${c.id}`}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                            title="عرض تفاصيل السجل"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filteredCases.length > 30 && (
            <div className="p-3 bg-slate-50 text-center text-xs text-slate-500 border-t border-slate-100">
              يتم عرض أول 30 سجلاً من إجمالي {filteredCases.length} سجل. يمكنك تصدير الملف بالكامل أو تصفية المعايير.
            </div>
          )}
        </div>
      </div>
      {printExecutive && (
        <div className="hidden print:block">
          <UnifiedPrintLayout
            title="التقرير التنفيذي العام (معدلات التسجيل والإنجاز والتحصيل) — للعرض على السيد الأمين العام"
            filterSummary={`السنة: ${selectedYear === "ALL" ? "الكل" : selectedYear} | النوع: ${selectedType === "ALL" ? "الكل" : selectedType} | اللجنة: ${selectedSubCommittee === "ALL" ? "الكل" : selectedSubCommittee}`}
            totalCount={filteredCases.length}
            globalTotal={initialCases.length}
            orientation="landscape"
          >
            <ExecutiveSummaryPrintReport
              data={{
                totalCases: filteredCases.length,
                globalTotalCases: initialCases.length,
                typeBreakdown: {
                  COMPLAINT: filteredCases.filter((c) => c.registrationType === "COMPLAINT").length,
                  CASE: filteredCases.filter((c) => c.registrationType === "CASE").length,
                  REPORT: filteredCases.filter((c) => c.registrationType === "REPORT").length,
                },
                stageBreakdown: {
                  REGISTERED: filteredCases.filter((c) => c.status === "REGISTERED").length,
                  UNDER_SUBCOMMITTEE_REVIEW: filteredCases.filter((c) => c.status === "UNDER_SUBCOMMITTEE_REVIEW").length,
                  PENDING_SUPREME_REVIEW: filteredCases.filter((c) => c.status === "PENDING_SUPREME_REVIEW").length,
                  REFERRED_FOR_REVIEW: filteredCases.filter((c) => c.status === "REFERRED_FOR_REVIEW").length,
                  APPROVED: filteredCases.filter((c) => c.status === "APPROVED").length,
                  CLOSED: filteredCases.filter((c) => c.status === "CLOSED").length,
                },
                governorateBreakdown: dynamicGovernorates.map((g) => ({
                  governorate: g.governorate,
                  total: g.total,
                  complaint: g.complaint,
                  caseCount: g.caseCount,
                  report: g.report,
                  percent: g.percentage,
                })),
                prosecutionBreakdown: dynamicProsecutions.list.map((p) => ({
                  name: p.name,
                  total: p.count,
                  percent: p.percentage,
                })),
                subCommitteeBreakdown: dynamicSubCommitteesWorkload
                  .filter((s) => s.totalCases > 0)
                  .map((s) => ({
                    name: s.name,
                    total: s.totalCases,
                    completed: s.completedCases,
                    pending: s.inReviewCases,
                    rate: s.totalCases > 0 ? Math.round((s.completedCases / s.totalCases) * 100) : 0,
                  }))
                  .sort((a, b) => b.total - a.total),
                specialtyBreakdown: dynamicSpecialties.list.map((sp) => ({
                  name: sp.name,
                  count: sp.count,
                  percent: sp.percentage,
                })),
                classifiedCasesCount: dynamicSpecialties.totalClassifiedCases,
                financeSummary,
              }}
            />
          </UnifiedPrintLayout>
        </div>
      )}
    </>
  );
}
