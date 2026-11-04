"use client";

import { useEffect, useRef } from "react";

const DEFAULT_NOTICE_DURATION_MS = 5000;

export function useAutoDismissNotice(
  notice: string | null,
  onDismiss: () => void,
  sequence?: number,
) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    if (!notice) return;

    const timeout = window.setTimeout(
      () => dismiss.current(),
      DEFAULT_NOTICE_DURATION_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [notice, sequence]);
}
