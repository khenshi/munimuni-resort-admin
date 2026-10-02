import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDepartment,
  listDepartments,
  listHrisUserOptions,
  updateDepartmentManager,
} from "@/lib/hris";

afterEach(() => vi.unstubAllGlobals());

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("HRIS configuration API", () => {
  it("validates department records and sends department configuration", async () => {
    const department = {
      id: "department-1",
      name: "Housekeeping",
      active: true,
      housekeepingEnabled: true,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([department]))
      .mockResolvedValueOnce(jsonResponse(department, 201));
    vi.stubGlobal("fetch", fetchMock);

    const result = await listDepartments();
    await createDepartment({
      name: "Housekeeping",
      active: true,
      housekeepingEnabled: true,
    });

    expect(result).toEqual([department]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/hris/departments",
      "/api/backend/hris/departments",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      name: "Housekeeping",
      active: true,
      housekeepingEnabled: true,
    });
  });

  it("loads account options and assigns a manager to a department", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [
            {
              id: "manager-1",
              firstName: "Mara",
              lastName: "Manager",
              email: "mara@example.com",
              role: "MANAGER",
              status: "ACTIVE",
              staffId: null,
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse([{ departmentId: "department-1", userId: "manager-1" }]),
      );
    vi.stubGlobal("fetch", fetchMock);

    const users = await listHrisUserOptions({ page: 1, limit: 20 });
    await updateDepartmentManager("department-1", "manager-1", true);

    expect(users.data[0]?.role).toBe("MANAGER");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/hris/user-options?page=1&limit=20",
      "/api/backend/hris/departments/department-1/managers",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      userId: "manager-1",
      assigned: true,
    });
  });
});
