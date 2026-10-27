"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

type NavigationGuard = {
  shouldBlock: () => boolean;
  onNavigationAttempt: (continueNavigation: () => void) => void;
};

type NavigationGuardContextValue = {
  registerNavigationGuard: (guard: NavigationGuard) => () => void;
  requestNavigation: (continueNavigation: () => void) => boolean;
};

const NavigationGuardContext = createContext<
  NavigationGuardContextValue | undefined
>(undefined);
const standaloneNavigationGuard: NavigationGuardContextValue = {
  registerNavigationGuard: () => () => undefined,
  requestNavigation: () => false,
};

export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const guardRef = useRef<NavigationGuard | null>(null);

  const registerNavigationGuard = useCallback((guard: NavigationGuard) => {
    guardRef.current = guard;
    return () => {
      if (guardRef.current === guard) guardRef.current = null;
    };
  }, []);

  const requestNavigation = useCallback((continueNavigation: () => void) => {
    const guard = guardRef.current;
    if (!guard?.shouldBlock()) return false;
    guard.onNavigationAttempt(continueNavigation);
    return true;
  }, []);

  return (
    <NavigationGuardContext.Provider
      value={{ registerNavigationGuard, requestNavigation }}
    >
      {children}
    </NavigationGuardContext.Provider>
  );
}

export function useNavigationGuard() {
  const context = useContext(NavigationGuardContext);
  return context ?? standaloneNavigationGuard;
}

export function useBeforeUnloadWarning(shouldWarn: boolean) {
  useEffect(() => {
    if (!shouldWarn) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldWarn]);
}
