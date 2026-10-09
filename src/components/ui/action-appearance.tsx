"use client";
import { createContext, useContext } from "react";
export const ActionAppearance = createContext<
  "standalone" | "segment" | "menu"
>("standalone");
export const useActionAppearance = () => useContext(ActionAppearance);
