import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearAccessToken,
  setAccessToken,
  setUnauthorizedHandler,
} from "@/lib/api";
import { requestPasswordReset } from "@/lib/auth/auth-api";

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
  clearAccessToken();
});

describe("password recovery client boundary", () => {
  it("does not send the in-memory bearer token to public recovery routes", async () => {
    setAccessToken("stale-access-token");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message:
            "If this account is eligible, a password recovery code will be sent to its email address.",
        }),
        {
          status: 202,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(requestPasswordReset("staff@example.com")).resolves.toContain(
      "password recovery code",
    );

    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = new Headers(request.headers);
    expect(headers.has("Authorization")).toBe(false);
    expect(request.credentials).toBe("include");
  });

  it("does not refresh or retry when a public recovery request returns 401", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ statusCode: 401, message: "Unauthorized" }),
        {
          status: 401,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const refresh = vi.fn(async () => true);
    vi.stubGlobal("fetch", fetchMock);
    setUnauthorizedHandler(refresh);

    await expect(
      requestPasswordReset("staff@example.com"),
    ).rejects.toMatchObject({ status: 401 });
    expect(refresh).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
