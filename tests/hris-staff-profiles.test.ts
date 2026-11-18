import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createStaffProfile,
  getMyProfile,
  getMySummary,
  getStaffSummary,
  listMyDuties,
  listStaffHistory,
  listStaffProfiles,
  updateStaffAccountLink,
  updateStaffEmployment,
  updateStaffProfile,
  listRosters,
  publishRoster,
  saveRoster,
} from "@/lib/hris";

afterEach(() => vi.unstubAllGlobals());

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const staff = {
  id: "staff-1",
  employeeNumber: "EMP-001",
  firstName: "Mara",
  lastName: "Santos",
  departmentId: "department-1",
  jobTitleId: "title-1",
  employmentType: "REGULAR",
  startDate: "2026-10-01",
  status: "ACTIVE",
  endDate: null,
  userId: null,
  version: 1,
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
};

describe("HRIS staff profile API", () => {
  it("accepts privacy-scoped profiles and serializes directory filters", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        data: [staff],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await listStaffProfiles({
      page: 1,
      limit: 20,
      search: "Mara",
      departmentId: "department-1",
      status: "ACTIVE",
    });

    expect(result.data[0]?.email).toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/staff?page=1&limit=20&search=Mara&departmentId=department-1&status=ACTIVE",
    );
  });

  it("sends profile lifecycle writes with version and reason", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(staff, 201))
      .mockResolvedValueOnce(jsonResponse(staff))
      .mockResolvedValueOnce(jsonResponse({ ...staff, userId: "user-1" }))
      .mockResolvedValueOnce(
        jsonResponse({ ...staff, status: "ENDED", endDate: "2026-10-02" }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const input = {
      employeeNumber: "EMP-001",
      firstName: "Mara",
      lastName: "Santos",
      email: "mara@example.com",
      phone: "+639171234567",
      emergencyContactName: "Ana Santos",
      emergencyContactPhone: "+639181234567",
      departmentId: "department-1",
      jobTitleId: "title-1",
      employmentType: "REGULAR" as const,
      startDate: "2026-10-01",
    };
    await createStaffProfile(input);
    await updateStaffProfile("staff-1", {
      ...input,
      version: 1,
      reason: "Correction",
    });
    await updateStaffAccountLink("staff-1", {
      userId: "user-1",
      version: 1,
      reason: "Account issued",
    });
    await updateStaffEmployment("staff-1", {
      status: "ENDED",
      endDate: "2026-10-02",
      version: 1,
      reason: "Contract ended",
    });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/staff",
      "/api/backend/staff/staff-1",
      "/api/backend/staff/staff-1/user",
      "/api/backend/staff/staff-1/employment",
    ]);
    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({ version: 1, reason: "Correction" });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
      userId: "user-1",
      version: 1,
      reason: "Account issued",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body))).toEqual({
      status: "ENDED",
      endDate: "2026-10-02",
      version: 1,
      reason: "Contract ended",
    });
  });

  it("loads and validates versioned staff history", async () => {
    const history = [
      {
        version: 1,
        actorId: "actor-1",
        actor: {
          id: "actor-1",
          firstName: "Ava",
          lastName: "Reyes",
          email: "ava@example.com",
        },
        reason: "Profile created",
        createdAt: "2026-10-01T00:00:00Z",
        snapshot: { status: "ACTIVE", employeeNumber: "EMP-001" },
      },
    ];
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(history));
    vi.stubGlobal("fetch", fetchMock);

    await expect(listStaffHistory("staff/id")).resolves.toEqual(history);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/staff/staff%2Fid/history",
      expect.anything(),
    );
  });

  it("rejects malformed staff history responses", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse([
        {
          version: 1,
          actorId: "actor-1",
          reason: "Profile created",
          createdAt: "not-a-date",
          snapshot: {},
        },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listStaffHistory("staff-1")).rejects.toMatchObject({
      status: 502,
    });
  });
});

describe("HRIS roster API", () => {
  it("serializes a full draft and publishes its returned version", async () => {
    const roster = {
      id: "roster-1",
      departmentId: "department-1",
      weekStart: "2026-10-05",
      version: 1,
      publishedVersion: 0,
      draft: [
        { staffId: "staff-1", date: "2026-10-05", kind: "DAY_OFF" as const },
      ],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([roster]))
      .mockResolvedValueOnce(jsonResponse(roster, 201))
      .mockResolvedValueOnce(
        jsonResponse({ ...roster, publishedVersion: 1 }, 201),
      );
    vi.stubGlobal("fetch", fetchMock);
    await listRosters({
      from: "2026-10-05",
      to: "2026-10-11",
      departmentId: "department-1",
    });
    await saveRoster({
      departmentId: "department-1",
      weekStart: "2026-10-05",
      version: 0,
      entries: roster.draft,
    });
    await publishRoster("roster-1", { version: 1 });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/hris/rosters?from=2026-10-05&to=2026-10-11&departmentId=department-1",
      "/api/backend/hris/rosters",
      "/api/backend/hris/rosters/roster-1/publish",
    ]);
    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({ version: 0, entries: roster.draft });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
      version: 1,
    });
  });
});

describe("HRIS self-service API", () => {
  it("uses authenticated employee routes without staff selectors", async () => {
    const summary = {
      scheduled: 2,
      pending: 1,
      incomplete: 0,
      present: 1,
      absent: 0,
      excused: 0,
      dayOffs: 0,
      leaveDays: 0,
      workedMinutes: 480,
      lateMinutes: 5,
      undertimeMinutes: 0,
    };
    const duty = {
      id: "duty-1",
      staffId: "staff-1",
      rosterId: "roster-1",
      date: "2026-10-05",
      kind: "SHIFT",
      startsAt: "2026-10-05T00:00:00Z",
      endsAt: "2026-10-05T09:00:00Z",
      released: false,
      attendance: null,
      attendanceState: "PENDING",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(staff))
      .mockResolvedValueOnce(jsonResponse(summary))
      .mockResolvedValueOnce(jsonResponse([duty]));
    vi.stubGlobal("fetch", fetchMock);
    await getMyProfile();
    await getMySummary({ from: "2026-10-05", to: "2026-10-11" });
    await listMyDuties({ from: "2026-10-05", to: "2026-10-11" });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/hris/me/profile",
      "/api/backend/hris/me/summary?from=2026-10-05&to=2026-10-11",
      "/api/backend/hris/me/duties?from=2026-10-05&to=2026-10-11",
    ]);
  });
});

describe("HRIS staff summary API", () => {
  it("loads a staff-scoped attendance summary with the selected range", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        scheduled: 5,
        pending: 1,
        incomplete: 0,
        present: 2,
        absent: 1,
        excused: 1,
        dayOffs: 1,
        leaveDays: 2,
        workedMinutes: 960,
        lateMinutes: 15,
        undertimeMinutes: 30,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getStaffSummary({
      staffId: "staff-1",
      from: "2026-10-01",
      to: "2026-10-31",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/hris/summary?from=2026-10-01&to=2026-10-31&staffId=staff-1",
      expect.anything(),
    );
  });
});
