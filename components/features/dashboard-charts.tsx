"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { STRINGS } from "@/lib/constants/strings";
import {
  Activity,
  PieChart as PieChartIcon,
  Building2,
  ShieldAlert,
  Wrench,
  ArrowUpRight,
  Tags,
} from "lucide-react";

interface DailyPoint {
  dateKey: string;
  label: string;
  created: number;
  resolved: number;
}

interface BuildingStat {
  id: string;
  name: string;
  fullName: string;
  count: number;
}

interface CategoryStat {
  id: string;
  name: string;
  count: number;
}

interface TechnicianLoad {
  id: string;
  name: string;
  specialization: string;
  activeCount: number;
  criticalCount: number;
}

interface DashboardChartsProps {
  statusDistribution: Record<string, number>;
  priorityDistribution: Record<string, number>;
  buildingDistribution: BuildingStat[];
  categoryDistribution: CategoryStat[];
  technicianWorkload: TechnicianLoad[];
  dailyTrend: DailyPoint[];
}

const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: "#5E5851",
  TRIAGED: "#2B5B84",
  ASSIGNED: "#3D6D99",
  IN_PROGRESS: "#4A201D",
  ON_HOLD: "#9A6318",
  NEEDS_INFO: "#C47D1A",
  RESOLVED: "#2F6B4F",
  CLOSED: "#1F4B36",
  REOPENED: "#B4322A",
  REJECTED: "#8C251F",
  MERGED: "#8B8175",
  CANCELLED: "#A39B91",
};

export function DashboardCharts({
  statusDistribution,
  priorityDistribution,
  buildingDistribution,
  categoryDistribution,
  technicianWorkload,
  dailyTrend,
}: DashboardChartsProps) {
  const [trendRange, setTrendRange] = useState<7 | 14>(14);
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [locationTab, setLocationTab] = useState<"buildings" | "categories">("buildings");

  // 1. Daily Trend series slice
  const visibleTrend = trendRange === 7 ? dailyTrend.slice(-7) : dailyTrend;
  const maxDayTotal = Math.max(
    ...visibleTrend.map((d) => Math.max(d.created, d.resolved)),
    1
  );
  const totalCreatedInRange = visibleTrend.reduce((acc, d) => acc + d.created, 0);
  const totalResolvedInRange = visibleTrend.reduce((acc, d) => acc + d.resolved, 0);
  const activeDay =
    visibleTrend.find((d) => d.dateKey === hoveredDayKey) ||
    visibleTrend[visibleTrend.length - 1];

  // 2. Status Donut calculations
  const statusEntries = Object.entries(statusDistribution)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const totalStatus = Math.max(
    statusEntries.reduce((acc, [, c]) => acc + c, 0),
    1
  );

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  let runningOffset = 0;
  const donutSlices = statusEntries.map(([status, count]) => {
    const fraction = count / totalStatus;
    const dashLength = fraction * ringCircumference;
    const offset = runningOffset;
    runningOffset += dashLength;
    return {
      status,
      label: STRINGS.status[status as keyof typeof STRINGS.status] || status,
      count,
      pct: Math.round(fraction * 100),
      color: STATUS_COLORS[status] || "#4A201D",
      dashArray: `${dashLength} ${ringCircumference - dashLength}`,
      dashOffset: -offset,
    };
  });

  const activeSlice = donutSlices.find((s) => s.status === selectedStatus) || null;

  // 3. Priority calculations
  const priorityOrder = [
    { key: "CRITICAL", label: "Critical", bar: "bg-semantic-red", dot: "bg-semantic-red" },
    { key: "HIGH", label: "High", bar: "bg-semantic-orange", dot: "bg-semantic-orange" },
    { key: "MEDIUM", label: "Medium", bar: "bg-semantic-amber", dot: "bg-semantic-amber" },
    { key: "LOW", label: "Low", bar: "bg-stone-deep", dot: "bg-stone-deep" },
  ];
  const totalPriority = Math.max(
    priorityOrder.reduce((acc, p) => acc + (priorityDistribution[p.key] || 0), 0),
    1
  );
  const maxPriority = Math.max(...Object.values(priorityDistribution), 1);

  // 4. Locations / Categories max
  const maxBuilding = Math.max(...buildingDistribution.map((b) => b.count), 1);
  const maxCategory = Math.max(...categoryDistribution.map((c) => c.count), 1);
  const maxTechLoad = Math.max(...technicianWorkload.map((t) => t.activeCount), 1);

  return (
    <section aria-label="Interactive facility analytics" className="space-y-5">
      {/* Row 1: 14-Day Ticket Flow Chart + Status Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Interactive Intake vs Resolution Activity Chart */}
        <Card className="lg:col-span-7 cf-animate-enter cf-animate-delay-1 flex flex-col justify-between">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <CardTitle className="text-sm font-semibold text-ink flex items-center gap-2">
                <Activity className="w-4 h-4 text-burgundy" aria-hidden="true" />
                Ticket Activity & Resolution
              </CardTitle>
              <p className="text-xs text-muted mt-0.5 tabular-nums">
                {totalCreatedInRange} new • {totalResolvedInRange} resolved in last {trendRange} days
              </p>
            </div>

            <div
              role="group"
              aria-label="Chart date range"
              className="inline-flex items-center rounded-sm bg-ivory p-0.5 border border-borderline text-xs"
            >
              <button
                type="button"
                onClick={() => setTrendRange(7)}
                className={`px-2.5 py-1 rounded-sm font-semibold transition-colors ${
                  trendRange === 7 ? "bg-espresso text-paper" : "text-muted hover:text-ink"
                }`}
              >
                7D
              </button>
              <button
                type="button"
                onClick={() => setTrendRange(14)}
                className={`px-2.5 py-1 rounded-sm font-semibold transition-colors ${
                  trendRange === 14 ? "bg-espresso text-paper" : "text-muted hover:text-ink"
                }`}
              >
                14D
              </button>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-5 space-y-4">
            {/* Interactive Selected Day Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-sm bg-parchment border border-borderline text-xs">
              <span className="font-semibold text-ink tabular-nums">
                {activeDay ? activeDay.label : "Today"}
              </span>
              <div className="flex items-center gap-4 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-ink">
                  <span className="w-2.5 h-2.5 rounded-sm bg-burgundy inline-block" aria-hidden="true" />
                  New: <strong>{activeDay?.created ?? 0}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-ink">
                  <span className="w-2.5 h-2.5 rounded-sm bg-semantic-green inline-block" aria-hidden="true" />
                  Fixed: <strong>{activeDay?.resolved ?? 0}</strong>
                </span>
              </div>
            </div>

            {/* Paired Architectural Bar Chart */}
            <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-2 border-b border-borderline pb-2">
              {visibleTrend.map((day) => {
                const createdPct = Math.round((day.created / maxDayTotal) * 100);
                const resolvedPct = Math.round((day.resolved / maxDayTotal) * 100);
                const isSelected = activeDay?.dateKey === day.dateKey;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onMouseEnter={() => setHoveredDayKey(day.dateKey)}
                    onFocus={() => setHoveredDayKey(day.dateKey)}
                    onClick={() => setHoveredDayKey(day.dateKey)}
                    aria-label={`${day.label}: ${day.created} created, ${day.resolved} resolved`}
                    className={`group flex-1 h-full flex flex-col justify-end items-center gap-1 rounded-sm px-0.5 py-1 transition-colors focus-visible:outline-none ${
                      isSelected ? "bg-ivory" : "hover:bg-ivory/60"
                    }`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center gap-0.5 sm:gap-1 min-h-[100px]">
                      <div
                        className="w-1/2 max-w-[14px] rounded-t-sm bg-burgundy transition-all duration-300"
                        style={{
                          height: day.created > 0 ? `${Math.max(createdPct, 10)}%` : "3px",
                          opacity: day.created > 0 ? 1 : 0.2,
                        }}
                      />
                      <div
                        className="w-1/2 max-w-[14px] rounded-t-sm bg-semantic-green transition-all duration-300"
                        style={{
                          height: day.resolved > 0 ? `${Math.max(resolvedPct, 10)}%` : "3px",
                          opacity: day.resolved > 0 ? 1 : 0.2,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* X-axis sparse labels so mobile stays ultra clean */}
            <div className="flex items-center justify-between text-[10px] text-muted tabular-nums">
              <span>{visibleTrend[0]?.label}</span>
              <span>{visibleTrend[Math.floor(visibleTrend.length / 2)]?.label}</span>
              <span>{visibleTrend[visibleTrend.length - 1]?.label}</span>
            </div>
          </CardContent>
        </Card>

        {/* Interactive Status Donut Chart */}
        <Card className="lg:col-span-5 cf-animate-enter cf-animate-delay-2 flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between py-4">
            <CardTitle className="text-sm font-semibold text-ink flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-burgundy" aria-hidden="true" />
              Status Mix
            </CardTitle>
            {activeSlice ? (
              <Link
                href={`/inbox?status=${activeSlice.status}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline"
              >
                <span>Open {activeSlice.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="text-[11px] text-muted">Tap slice to inspect</span>
            )}
          </CardHeader>

          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
            {statusEntries.length === 0 ? (
              <p className="text-xs text-muted italic py-8 text-center w-full">
                No tickets recorded yet.
              </p>
            ) : (
              <>
                {/* SVG Interactive Donut Ring */}
                <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 144 144"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label="Ticket status breakdown donut chart"
                  >
                    <circle
                      cx="72"
                      cy="72"
                      r={ringRadius}
                      fill="none"
                      stroke="#E9E5DA"
                      strokeWidth="18"
                    />
                    {donutSlices.map((slice) => {
                      const isDimmed = selectedStatus && selectedStatus !== slice.status;
                      return (
                        <circle
                          key={slice.status}
                          cx="72"
                          cy="72"
                          r={ringRadius}
                          fill="none"
                          stroke={slice.color}
                          strokeWidth={selectedStatus === slice.status ? "21" : "18"}
                          strokeDasharray={slice.dashArray}
                          strokeDashoffset={slice.dashOffset}
                          onClick={() =>
                            setSelectedStatus((prev) =>
                              prev === slice.status ? null : slice.status
                            )
                          }
                          className="cursor-pointer transition-all duration-200"
                          style={{ opacity: isDimmed ? 0.35 : 1 }}
                        />
                      );
                    })}
                  </svg>

                  {/* Center Readout */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="font-serif text-2xl text-ink tabular-nums leading-none">
                      {activeSlice ? activeSlice.count : totalStatus}
                    </span>
                    <span className="text-[10px] font-semibold text-muted mt-1 truncate max-w-[82px]">
                      {activeSlice ? `${activeSlice.pct}% ${activeSlice.label}` : "Total Tickets"}
                    </span>
                  </div>
                </div>

                {/* Clickable Legend List */}
                <div className="flex-1 w-full space-y-1.5 text-xs">
                  {donutSlices.slice(0, 6).map((slice) => {
                    const active = selectedStatus === slice.status;
                    return (
                      <button
                        key={slice.status}
                        type="button"
                        onClick={() =>
                          setSelectedStatus((prev) =>
                            prev === slice.status ? null : slice.status
                          )
                        }
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-sm transition-colors text-left ${
                          active ? "bg-ivory font-semibold text-ink" : "hover:bg-ivory/60 text-ink"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: slice.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{slice.label}</span>
                        </span>
                        <span className="tabular-nums font-semibold flex-shrink-0">
                          {slice.count}{" "}
                          <span className="text-[10px] font-normal text-muted">
                            ({slice.pct}%)
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Priority Load + Hotspots (Building/Category Switcher) + Technician Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* 1. Interactive Priority SLA Drilldown */}
        <Card className="cf-animate-enter cf-animate-delay-1">
          <CardHeader className="flex flex-row items-center justify-between py-4">
            <CardTitle className="text-sm font-semibold text-ink flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-burgundy" aria-hidden="true" />
              Urgency Breakdown
            </CardTitle>
            <span className="text-[11px] text-muted">Tap to filter</span>
          </CardHeader>
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            {priorityOrder.map((p) => {
              const count = priorityDistribution[p.key] || 0;
              const widthPct =
                count === 0 ? 0 : Math.max(Math.round((count / maxPriority) * 100), 6);
              const sharePct = count === 0 ? 0 : Math.round((count / totalPriority) * 100);

              return (
                <Link
                  key={p.key}
                  href={`/inbox?priority=${p.key}`}
                  className="block space-y-1.5 text-xs rounded-sm px-2 py-1.5 -mx-2 hover:bg-ivory/80 transition-colors group"
                >
                  <div className="flex justify-between items-center text-ink font-medium">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={`w-2 h-2 rounded-full ${p.dot}`} />
                      <span>{p.label}</span>
                    </span>
                    <span className="font-semibold tabular-nums inline-flex items-center gap-1">
                      {count}
                      <span className="text-[10px] font-normal text-muted">({sharePct}%)</span>
                      <ArrowUpRight
                        className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-ivory overflow-hidden">
                    <div
                      className={`h-full rounded-full ${p.bar} cf-bar-grow`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        {/* 2. Switchable Hotspots: Buildings vs Issue Categories */}
        <Card className="cf-animate-enter cf-animate-delay-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 py-3.5">
            <CardTitle className="text-sm font-semibold text-ink flex items-center gap-2">
              {locationTab === "buildings" ? (
                <Building2 className="w-4 h-4 text-burgundy" aria-hidden="true" />
              ) : (
                <Tags className="w-4 h-4 text-burgundy" aria-hidden="true" />
              )}
              {locationTab === "buildings" ? "Top Buildings" : "Top Categories"}
            </CardTitle>

            <div
              role="group"
              aria-label="Hotspot dimension"
              className="inline-flex rounded-sm bg-ivory p-0.5 border border-borderline text-[11px]"
            >
              <button
                type="button"
                onClick={() => setLocationTab("buildings")}
                className={`px-2 py-0.5 rounded-sm font-semibold transition-colors ${
                  locationTab === "buildings"
                    ? "bg-espresso text-paper"
                    : "text-muted hover:text-ink"
                }`}
              >
                Buildings
              </button>
              <button
                type="button"
                onClick={() => setLocationTab("categories")}
                className={`px-2 py-0.5 rounded-sm font-semibold transition-colors ${
                  locationTab === "categories"
                    ? "bg-espresso text-paper"
                    : "text-muted hover:text-ink"
                }`}
              >
                Types
              </button>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-5 space-y-2.5">
            {locationTab === "buildings" ? (
              buildingDistribution.length === 0 ? (
                <p className="text-xs text-muted italic">No buildings yet.</p>
              ) : (
                buildingDistribution.slice(0, 5).map((b) => {
                  const pct =
                    b.count === 0 ? 0 : Math.max(Math.round((b.count / maxBuilding) * 100), 6);
                  return (
                    <Link
                      key={b.id}
                      href={`/inbox?building=${b.id}`}
                      className="block space-y-1.5 text-xs rounded-sm px-2 py-1 -mx-2 hover:bg-ivory/80 transition-colors group"
                    >
                      <div className="flex justify-between text-ink font-medium gap-2">
                        <span className="truncate" title={b.fullName}>
                          <span className="font-mono font-semibold">{b.name}</span> — {b.fullName}
                        </span>
                        <span className="font-semibold flex-shrink-0 tabular-nums inline-flex items-center gap-1">
                          {b.count}
                          <ArrowUpRight
                            className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-ivory overflow-hidden">
                        <div
                          className="h-full rounded-full bg-semantic-info cf-bar-grow"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })
              )
            ) : categoryDistribution.length === 0 ? (
              <p className="text-xs text-muted italic">No categories yet.</p>
            ) : (
              categoryDistribution.slice(0, 5).map((c) => {
                const pct =
                  c.count === 0 ? 0 : Math.max(Math.round((c.count / maxCategory) * 100), 6);
                return (
                  <Link
                    key={c.id}
                    href={`/inbox?category=${c.id}`}
                    className="block space-y-1.5 text-xs rounded-sm px-2 py-1 -mx-2 hover:bg-ivory/80 transition-colors group"
                  >
                    <div className="flex justify-between text-ink font-medium gap-2">
                      <span className="truncate">{c.name}</span>
                      <span className="font-semibold flex-shrink-0 tabular-nums inline-flex items-center gap-1">
                        {c.count}
                        <ArrowUpRight
                          className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-ivory overflow-hidden">
                      <div
                        className="h-full rounded-full bg-burgundy cf-bar-grow"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* 3. Real Technician Active Workload */}
        <Card className="cf-animate-enter cf-animate-delay-3">
          <CardHeader className="flex flex-row items-center justify-between py-4">
            <CardTitle className="text-sm font-semibold text-ink flex items-center gap-2">
              <Wrench className="w-4 h-4 text-burgundy" aria-hidden="true" />
              Technician Load
            </CardTitle>
            <span className="text-[11px] text-muted tabular-nums">
              {technicianWorkload.length} active
            </span>
          </CardHeader>
          <CardContent className="p-4 sm:p-5 space-y-3">
            {technicianWorkload.length === 0 ? (
              <p className="text-xs text-muted italic">No active technicians found.</p>
            ) : (
              technicianWorkload.map((tech) => {
                const pct =
                  tech.activeCount === 0
                    ? 0
                    : Math.max(Math.round((tech.activeCount / maxTechLoad) * 100), 8);
                return (
                  <div key={tech.id} className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-ink truncate block">
                          {tech.name}
                        </span>
                        <span className="text-[10px] text-muted capitalize">
                          {tech.specialization}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0 tabular-nums">
                        {tech.criticalCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-semantic-red-light text-[#7D1F19] text-[10px] font-bold">
                            {tech.criticalCount} crit
                          </span>
                        )}
                        <span className="font-semibold text-ink">
                          {tech.activeCount} {tech.activeCount === 1 ? "job" : "jobs"}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-ivory overflow-hidden">
                      <div
                        className={`h-full rounded-full cf-bar-grow ${
                          tech.criticalCount > 0 ? "bg-semantic-red" : "bg-espresso"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
