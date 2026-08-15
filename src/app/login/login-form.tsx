"use client";

import { useState } from "react";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form
      className="space-y-5"
      aria-label="Staff login form"
      onSubmit={(event) => event.preventDefault()}
    >
      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-[13px] font-medium text-white"
        >
          Email address <span className="text-[#ffdad6]">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@muni-muni.com"
          className="h-11 w-full rounded-[9px] border border-[#c7dff0] bg-white px-3.5 text-[14px] text-[#0a0a0a] outline-none transition-[border-color,box-shadow] placeholder:text-[#737373] focus:border-[#0a0a0a] focus:shadow-[0_0_0_3px_rgba(10,10,10,0.28)]"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-[13px] font-medium text-white"
        >
          Password <span className="text-[#ffdad6]">*</span>
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            className="h-11 w-full rounded-[9px] border border-[#c7dff0] bg-white px-3.5 pr-11 text-[14px] text-[#0a0a0a] outline-none transition-[border-color,box-shadow] placeholder:text-[#737373] focus:border-[#0a0a0a] focus:shadow-[0_0_0_3px_rgba(10,10,10,0.28)]"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-2.5 flex items-center rounded-md px-1.5 text-[#737373] transition-colors hover:text-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a0a0a]/20"
          >
            {showPassword ? (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M2 9s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <circle
                  cx="9"
                  cy="9"
                  r="2"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <line
                  x1="3"
                  y1="3"
                  x2="15"
                  y2="15"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M2 9s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <circle
                  cx="9"
                  cy="9"
                  r="2"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        className="flex h-11 w-full translate-y-0 items-center justify-center rounded-[9px] bg-white px-4 text-[14px] font-semibold tracking-[-0.01em] text-[#0a0a0a] shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-[transform,box-shadow,background-color,opacity] duration-150 hover:-translate-y-0.5 hover:bg-[#f7f7f7] hover:shadow-[0_10px_18px_rgba(0,0,0,0.12)] active:translate-y-[1px] active:shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
      >
        Sign in
      </button>
    </form>
  );
}
