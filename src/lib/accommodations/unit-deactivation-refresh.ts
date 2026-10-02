"use client";
import { useEffect } from "react";

const eventName = "munimuni-unit-deactivated";
// No booking, payment or personal information is sent between tabs.
export function notifyUnitDeactivated() {
  window.dispatchEvent(new Event(eventName));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(eventName);
    channel.postMessage("refresh");
    channel.close();
  }
}
export function useUnitDeactivationRefresh(refresh: () => void) {
  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(eventName)
        : null;
    window.addEventListener(eventName, refresh);
    if (channel) channel.onmessage = refresh;
    return () => {
      window.removeEventListener(eventName, refresh);
      channel?.close();
    };
  }, [refresh]);
}
