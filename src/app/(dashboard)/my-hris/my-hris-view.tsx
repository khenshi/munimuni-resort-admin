"use client";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
} from "@/components/ui";

import { useCallback, useEffect, useState } from "react";

import { ApiRequestError } from "@/lib/api";
import { getMyProfile, getMySummary, listMyDuties } from "@/lib/hris";
import type { HrisDuty, HrisSummary, StaffProfile } from "@/lib/hris";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function errorMessage(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "Your HRIS information could not be loaded.";
  if (error.status === 403 || error.status === 404)
    return "Your account is not linked to an active staff profile.";
  return error.message;
}
function minutes(value: number) {
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

export function MyHrisView() {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [summary, setSummary] = useState<HrisSummary | null>(null);
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextProfile, nextSummary, nextDuties] = await Promise.all([
        getMyProfile(),
        getMySummary({ from, to }),
        listMyDuties({ from, to }),
      ]);
      setProfile(nextProfile);
      setSummary(nextSummary);
      setDuties(nextDuties);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [from, to]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div>
      <PageHeader
        title="My schedule"
        description="Your published duties and attendance summary. Schedule changes are managed by your authorized team."
      />
      {error ? (
        <Card>
          <EmptyState title="Self-service unavailable" description={error} />
          <div className="pb-6 text-center">
            <Button variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card title="Date range">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="From">
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </Field>
              <Field label="To">
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </Field>
              <Button variant="secondary" onClick={() => void load()}>
                Refresh
              </Button>
            </div>
          </Card>
          {loading ? (
            <Card>
              <p
                role="status"
                className="py-12 text-center text-sm text-muted-foreground"
              >
                Loading your HRIS information…
              </p>
            </Card>
          ) : (
            <>
              <Card
                title={
                  profile
                    ? `${profile.firstName} ${profile.lastName}`
                    : "My profile"
                }
              >
                <p className="text-sm text-muted-foreground">
                  {profile?.employeeNumber} ·{" "}
                  {profile?.employmentType.replace("_", " ")} ·{" "}
                  {profile?.status}
                </p>
              </Card>
              <Card title="Attendance summary">
                <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <Metric label="Scheduled" value={summary?.scheduled ?? 0} />
                  <Metric label="Present" value={summary?.present ?? 0} />
                  <Metric label="Pending" value={summary?.pending ?? 0} />
                  <Metric label="Day offs" value={summary?.dayOffs ?? 0} />
                  <Metric label="Leave days" value={summary?.leaveDays ?? 0} />
                  <Metric
                    label="Worked"
                    value={minutes(summary?.workedMinutes ?? 0)}
                  />
                  <Metric
                    label="Late"
                    value={minutes(summary?.lateMinutes ?? 0)}
                  />
                  <Metric
                    label="Undertime"
                    value={minutes(summary?.undertimeMinutes ?? 0)}
                  />
                </div>
              </Card>
              <Card title="Published duties">
                <div className="min-w-0">
                  <Table
                    label="Published duties"
                    columns={[
                      { width: 130 },
                      { width: 160 },
                      { width: 190 },
                      { width: 220 },
                    ]}
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Duty</TableHead>
                        <TableHead>Schedule</TableHead>
                        <TableHead>Attendance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {duties.map((duty) => (
                        <TableRow key={duty.id}>
                          <TableCell>{duty.date}</TableCell>
                          <TableCell>
                            {duty.released ? "Released" : duty.kind}
                          </TableCell>
                          <TableCell>
                            {duty.startsAt
                              ? `${new Date(duty.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}–${duty.endsAt ? new Date(duty.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}`
                              : "—"}
                          </TableCell>
                          <TableCell>
                            {duty.attendance?.outcome ?? duty.attendanceState}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {!duties.length && (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No published duties in this range.
                  </p>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
