"use client";

import { useEffect } from "react";
import { applyTheme } from "./theme";

/** Brings this device in line with the theme saved on the account. */
export default function ThemeSync({ theme }) {
  useEffect(() => applyTheme(theme), [theme]);
  return null;
}
