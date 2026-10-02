// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  notifyUnitDeactivated,
  useUnitDeactivationRefresh,
} from "@/lib/accommodations/unit-deactivation-refresh";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("refreshes mounted inventory consumers in this tab and broadcasts no private data", () => {
  const postMessage = vi.fn();
  const close = vi.fn();
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      postMessage = postMessage;
      close = close;
      onmessage = null;
    },
  );
  const refresh = vi.fn();
  const { unmount } = renderHook(() => useUnitDeactivationRefresh(refresh));
  act(() => notifyUnitDeactivated());
  expect(refresh).toHaveBeenCalledOnce();
  expect(postMessage).toHaveBeenCalledWith("refresh");
  unmount();
  act(() => notifyUnitDeactivated());
  expect(refresh).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalled();
});
