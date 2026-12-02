import type { MonthlyTotal } from "../services/gitlabLive";
import type { WakaDailyHours, WakaMetricSlice } from "../services/wakatimeLive";

export interface CMSDashboardPayload {
  monthlyActivity: {
    months: string[];
    github: number[];
    gitlab: number[];
  };
  wakatime: {
    configured: boolean;
    dailyLabels: string[];
    dailyHours: number[];
    languages: WakaMetricSlice[];
    projects: WakaMetricSlice[];
  };
  skillsByCategory: {
    labels: string[];
    avgProficiency: number[];
    counts: number[];
  };
  contentStatus: {
    labels: string[];
    values: number[];
  };
  topTechStack: {
    labels: string[];
    counts: number[];
  };
}

function getThemeColors(isDark: boolean) {
  return {
    mode: (isDark ? "dark" : "light") as "dark" | "light",
    foreColor: isDark ? "#cbd5e1" : "#475569",
    gridColor: isDark ? "rgba(51, 65, 85, 0.45)" : "rgba(203, 213, 225, 0.7)",
    surface: isDark ? "#0f172a" : "#ffffff",
  };
}

export async function mountCMSDashboardCharts(
  payload: CMSDashboardPayload,
): Promise<() => void> {
  const { default: ApexCharts } = await import("apexcharts");
  const instances: Array<InstanceType<typeof ApexCharts>> = [];

  const renderAll = () => {
    while (instances.length > 0) {
      instances.pop()?.destroy();
    }

    const isDark = document.documentElement.classList.contains("dark");
    const t = getThemeColors(isDark);

    const commonBase = {
      chart: {
        background: "transparent",
        foreColor: t.foreColor,
        toolbar: { show: false },
        fontFamily: "Plus Jakarta Sans, Inter, sans-serif",
      },
      theme: { mode: t.mode },
      grid: {
        borderColor: t.gridColor,
        strokeDashArray: 4,
      },
    };

    const activityEl = document.getElementById("chart-monthly-activity");
    if (activityEl) {
      const series: Array<{ name: string; data: number[] }> = [
        { name: "GitHub", data: payload.monthlyActivity.github },
      ];
      if (payload.monthlyActivity.gitlab.some((v) => v > 0)) {
        series.push({ name: "GitLab", data: payload.monthlyActivity.gitlab });
      }
      const chart = new ApexCharts(activityEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "area", height: 270 },
        series,
        colors: ["#2563eb", "#f97316"],
        stroke: { curve: "smooth", width: 2.5 },
        fill: {
          type: "gradient",
          gradient: {
            shadeIntensity: 1,
            opacityFrom: 0.38,
            opacityTo: 0.04,
            stops: [0, 95, 100],
          },
        },
        dataLabels: { enabled: false },
        xaxis: { categories: payload.monthlyActivity.months },
        tooltip: { theme: t.mode },
      });
      void chart.render();
      instances.push(chart);
    }

    const wakaDailyEl = document.getElementById("chart-wakatime-daily");
    if (
      wakaDailyEl &&
      payload.wakatime.configured &&
      payload.wakatime.dailyHours.length > 0
    ) {
      const chart = new ApexCharts(wakaDailyEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "bar", height: 240 },
        series: [{ name: "Hours", data: payload.wakatime.dailyHours }],
        colors: ["#3b82f6"],
        plotOptions: {
          bar: { borderRadius: 8, columnWidth: "48%" },
        },
        dataLabels: { enabled: false },
        xaxis: { categories: payload.wakatime.dailyLabels },
        yaxis: {
          labels: { formatter: (val: number) => `${val}h` },
        },
        tooltip: {
          theme: t.mode,
          y: { formatter: (val: number) => `${val} hrs` },
        },
      });
      void chart.render();
      instances.push(chart);
    }

    const wakaLangEl = document.getElementById("chart-wakatime-langs");
    if (
      wakaLangEl &&
      payload.wakatime.configured &&
      payload.wakatime.languages.length > 0
    ) {
      const chart = new ApexCharts(wakaLangEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "donut", height: 240 },
        series: payload.wakatime.languages.map((l) => l.percent),
        labels: payload.wakatime.languages.map((l) => l.name),
        colors: [
          "#2563eb",
          "#06b6d4",
          "#8b5cf6",
          "#10b981",
          "#f59e0b",
          "#64748b",
        ],
        stroke: { colors: [t.surface], width: 2 },
        legend: { position: "bottom", fontSize: "12px" },
        plotOptions: {
          pie: { donut: { size: "64%" } },
        },
        tooltip: {
          theme: t.mode,
          y: { formatter: (val: number) => `${val}%` },
        },
      });
      void chart.render();
      instances.push(chart);
    }

    const wakaProjEl = document.getElementById("chart-wakatime-projects");
    if (
      wakaProjEl &&
      payload.wakatime.configured &&
      payload.wakatime.projects.length > 0
    ) {
      const chart = new ApexCharts(wakaProjEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "bar", height: 220 },
        series: [
          {
            name: "Share",
            data: payload.wakatime.projects.map((p) => p.percent),
          },
        ],
        colors: ["#10b981"],
        plotOptions: {
          bar: { horizontal: true, borderRadius: 6, barHeight: "55%" },
        },
        dataLabels: {
          enabled: true,
          formatter: (
            val: string | number | number[],
            opts?: { dataPointIndex?: number },
          ) => {
            const txt =
              payload.wakatime.projects[opts?.dataPointIndex ?? -1]?.text || "";
            return txt ? `${val}% · ${txt}` : `${val}%`;
          },
          style: { fontSize: "11px" },
        },
        xaxis: {
          categories: payload.wakatime.projects.map((p) => p.name),
          max: 100,
        },
        tooltip: {
          theme: t.mode,
          y: { formatter: (val: number) => `${val}%` },
        },
      });
      void chart.render();
      instances.push(chart);
    }

    const skillsEl = document.getElementById("chart-skills-proficiency");
    if (skillsEl && payload.skillsByCategory.labels.length > 0) {
      const chart = new ApexCharts(skillsEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "bar", height: 260 },
        series: [
          {
            name: "Avg Proficiency",
            data: payload.skillsByCategory.avgProficiency,
          },
        ],
        colors: ["#4f46e5"],
        plotOptions: {
          bar: { horizontal: true, borderRadius: 6, barHeight: "52%" },
        },
        dataLabels: {
          enabled: true,
          formatter: (
            val: string | number | number[],
            opts?: { dataPointIndex?: number },
          ) =>
            `${val}% (${payload.skillsByCategory.counts[opts?.dataPointIndex ?? -1] ?? 0})`,
          style: { fontSize: "11px" },
        },
        xaxis: { categories: payload.skillsByCategory.labels, max: 100 },
        tooltip: { theme: t.mode },
      });
      void chart.render();
      instances.push(chart);
    }

    const contentEl = document.getElementById("chart-content-status");
    if (contentEl && payload.contentStatus.values.some((v) => v > 0)) {
      const chart = new ApexCharts(contentEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "donut", height: 260 },
        series: payload.contentStatus.values,
        labels: payload.contentStatus.labels,
        colors: ["#2563eb", "#94a3b8", "#10b981", "#cbd5e1", "#f43f5e"],
        stroke: { colors: [t.surface], width: 2 },
        legend: { position: "bottom", fontSize: "12px" },
        plotOptions: {
          pie: { donut: { size: "64%" } },
        },
        tooltip: { theme: t.mode },
      });
      void chart.render();
      instances.push(chart);
    }

    const stackEl = document.getElementById("chart-tech-stack");
    if (stackEl && payload.topTechStack.labels.length > 0) {
      const chart = new ApexCharts(stackEl, {
        ...commonBase,
        chart: { ...commonBase.chart, type: "bar", height: 260 },
        series: [{ name: "Projects", data: payload.topTechStack.counts }],
        colors: ["#0ea5e9"],
        plotOptions: {
          bar: { horizontal: true, borderRadius: 6, barHeight: "55%" },
        },
        dataLabels: { enabled: true },
        xaxis: { categories: payload.topTechStack.labels },
        tooltip: { theme: t.mode },
      });
      void chart.render();
      instances.push(chart);
    }
  };

  renderAll();

  let prevDark = document.documentElement.classList.contains("dark");
  const observer = new MutationObserver(() => {
    const nextDark = document.documentElement.classList.contains("dark");
    if (nextDark !== prevDark) {
      prevDark = nextDark;
      renderAll();
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  return () => {
    observer.disconnect();
    while (instances.length > 0) {
      instances.pop()?.destroy();
    }
  };
}

export function extractMonthlySeries(
  githubMonthly: MonthlyTotal[],
  gitlabMonthly: MonthlyTotal[],
) {
  const base = githubMonthly.length > 0 ? githubMonthly : gitlabMonthly;
  return {
    months: base.map((m) => m.month),
    github: base.map((_, idx) => githubMonthly[idx]?.count ?? 0),
    gitlab: base.map((_, idx) => gitlabMonthly[idx]?.count ?? 0),
  };
}

export function formatWakaDaily(dailyHours: WakaDailyHours[]) {
  return {
    dailyLabels: dailyHours.map((d) => d.label),
    dailyHours: dailyHours.map((d) => d.hours),
  };
}
