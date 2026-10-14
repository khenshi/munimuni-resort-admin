import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/backend/[...path]/route";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("BACKEND_API_URL", "https://backend.example/api/v1");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function request(origin?: string) {
  const headers = new Headers({
    cookie: "refresh=opaque-value",
    "content-type": "application/json",
  });
  if (origin) headers.set("origin", origin);
  return new Request("https://proxy.internal/catalog/recovery?attempt=1", {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "staff@example.com" }),
  });
}

describe("backend proxy", () => {
  it("forwards the browser Origin and credentials to password recovery", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: "If the account exists" }), {
        status: 202,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await POST(request("https://attacker.example"), {
      params: Promise.resolve({ path: ["auth", "forgot-password"] }),
    });

    expect(response.status).toBe(202);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      "https://backend.example/api/v1/auth/forgot-password?attempt=1",
    );
    const headers = new Headers(init?.headers);
    expect(headers.get("origin")).toBe("https://attacker.example");
    expect(headers.get("cookie")).toBe("refresh=opaque-value");
    expect(headers.get("x-forwarded-host")).toBe("proxy.internal");
    expect(headers.get("x-forwarded-proto")).toBe("https");
  });

  it("does not synthesize an Origin and preserves upstream forbidden responses", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: "Forbidden" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await POST(request(), {
      params: Promise.resolve({ path: ["auth", "forgot-password"] }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ message: "Forbidden" });
    const [, init] = fetchMock.mock.calls[0];
    expect(new Headers(init?.headers).get("origin")).toBeNull();
  });

  it.each([429, 503])(
    "preserves backend %s recovery availability responses",
    async (status) => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ message: "Try again later" }), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );

      const response = await POST(request("https://attacker.example"), {
        params: Promise.resolve({ path: ["auth", "forgot-password"] }),
      });

      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ message: "Try again later" });
      const [, init] = fetchMock.mock.calls[0];
      expect(new Headers(init?.headers).get("origin")).toBe(
        "https://attacker.example",
      );
    },
  );
});
