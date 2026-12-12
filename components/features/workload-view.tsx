"use client";

import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { Wrench, AlertTriangle, Calendar, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TableSkeleton } from "@/components/ui/loading-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { STRINGS } from "@/lib/constants/strings";
import type { TechnicianWorkloadSummary } from "@/lib/workload";

export function WorkloadView() {
  const { error: toastError } = useToast();
  const [technicians, setTechnicians] = useState<TechnicianWorkloadSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadWorkload = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/technicians/workload");
      const data = await res.json();
      if (!res.ok) {
        toastError(data.message || STRINGS.workload.loadError);
        return;
      }
      setTechnicians(data.technicians || []);
    } catch {
      toastError(STRINGS.workload.loadError);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadWorkload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
            <Wrench className="w-6 h-6 text-blue" />
            {STRINGS.workload.title}
          </h1>
          <p className="text-sm text-muted mt-1">{STRINGS.workload.subtitle}</p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={loadWorkload}
          disabled={isLoading}
          className="self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <Card className="p-6">
          <TableSkeleton rows={4} />
        </Card>
      ) : technicians.length === 0 ? (
        <EmptyState
          title={STRINGS.workload.emptyTitle}
          description={STRINGS.workload.emptySubtitle}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <CardHeader>
              <CardTitle>Active Maintenance Crews ({technicians.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-y border-borderline text-navy uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-bold">{STRINGS.workload.technician}</th>
                    <th className="px-4 py-3 font-bold">{STRINGS.workload.specialization}</th>
                    <th className="px-4 py-3 font-bold text-center">{STRINGS.workload.assigned}</th>
                    <th className="px-4 py-3 font-bold text-center">{STRINGS.workload.inProgress}</th>
                    <th className="px-4 py-3 font-bold text-center">{STRINGS.workload.onHold}</th>
                    <th className="px-4 py-3 font-bold text-center">{STRINGS.workload.overdue}</th>
                    <th className="px-4 py-3 font-bold text-center">{STRINGS.workload.totalOpen}</th>
                    <th className="px-4 py-3 font-bold">{STRINGS.workload.nearestDue}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderline bg-white">
                  {technicians.map((tech) => (
                    <tr key={tech.id} className="hover:bg-ice/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-navy">{tech.name}</div>
                        <div className="text-muted text-[11px]">{tech.email}</div>
                      </td>
                      <td className="px-4 py-3 capitalize text-body">{tech.specialization}</td>
                      <td className="px-4 py-3 text-center font-semibold text-navy">
                        {tech.assignedCount}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-blue">
                        {tech.inProgressCount}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-semantic-amber">
                        {tech.onHoldCount}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {tech.overdueCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-semantic-red-light text-semantic-red font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            {tech.overdueCount}
                          </span>
                        ) : (
                          <span className="text-muted">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-extrabold text-navy">
                        {tech.totalOpen}
                      </td>
                      <td className="px-4 py-3 text-body">
                        {tech.nearestTargetDate ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-navy">
                            <Calendar className="w-3.5 h-3.5 text-blue" />
                            {format(new Date(tech.nearestTargetDate), "MMM d, yyyy")}
                          </span>
                        ) : (
                          <span className="text-muted italic">{STRINGS.workload.noDueDate}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {technicians.map((tech) => (
              <Card key={tech.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-navy text-sm">{tech.name}</h3>
                    <p className="text-xs text-muted capitalize">{tech.specialization}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-ice/35 text-navy text-xs font-bold">
                    {tech.totalOpen} open
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center text-xs bg-canvas p-2.5 rounded border border-borderline">
                  <div>
                    <div className="text-muted text-[10px]">{STRINGS.workload.assigned}</div>
                    <div className="font-bold text-navy">{tech.assignedCount}</div>
                  </div>
                  <div>
                    <div className="text-muted text-[10px]">{STRINGS.workload.inProgress}</div>
                    <div className="font-bold text-blue">{tech.inProgressCount}</div>
                  </div>
                  <div>
                    <div className="text-muted text-[10px]">{STRINGS.workload.onHold}</div>
                    <div className="font-bold text-semantic-amber">{tech.onHoldCount}</div>
                  </div>
                  <div>
                    <div className="text-muted text-[10px]">{STRINGS.workload.overdue}</div>
                    <div
                      className={`font-bold ${
                        tech.overdueCount > 0 ? "text-semantic-red" : "text-muted"
                      }`}
                    >
                      {tech.overdueCount}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-muted flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue" />
                  <span>{STRINGS.workload.nearestDue}:</span>
                  <span className="font-semibold text-navy">
                    {tech.nearestTargetDate
                      ? format(new Date(tech.nearestTargetDate), "MMM d, yyyy")
                      : STRINGS.workload.noDueDate}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
