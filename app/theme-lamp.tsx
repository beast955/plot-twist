"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Theme = "light" | "dark";
const ThemeContext = createContext({ dark: false, toggle: () => {} });

export function ThemeProvider({
  initial,
  children,
}: {
  initial: Theme;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState(initial);
  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    document.cookie =
      "pt_print_theme=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setTheme(next);
  }
  return (
    <ThemeContext.Provider value={{ dark: theme === "dark", toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function ThemeLamp() {
  const { dark, toggle } = useContext(ThemeContext);
  const origin = useRef<number | null>(null);
  const pulled = useRef(false);
  const [stretch, setStretch] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      className="theme-lamp"
      disabled={!ready}
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        origin.current = e.clientY;
        pulled.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (origin.current !== null)
          setStretch(Math.max(0, Math.min(17, e.clientY - origin.current)));
      }}
      onPointerUp={(e) => {
        if (origin.current !== null && e.clientY - origin.current >= 10) {
          pulled.current = true;
          toggle();
        }
        origin.current = null;
        setStretch(0);
      }}
      onPointerCancel={() => {
        origin.current = null;
        setStretch(0);
      }}
      onClick={() => {
        if (!pulled.current) toggle();
        pulled.current = false;
      }}
    >
      <svg viewBox="0 -44 56 130" fill="none" aria-hidden="true">
        <g
          className="lamp-swing"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        >
          <path d="M26 -45V18" />
          <path d="M21 20v-4h10v4" fill="#f7c373" />
          <path className="bulb" d="M20 39h13v6a6.5 6.5 0 0 1-13 0z" />
          <path d="M7 37c4-2 6-8 9-13q3-5 10-5t11 5l8 13z" fill="#f38963" />
          <path d="M6 36h40v5H6z" fill="#ffbf91" />
          <path d="M36 42v7" />
          <path d={"M36 49v" + (11 + stretch)} strokeDasharray="2 2" />
          <circle cx="36" cy={63 + stretch} r="3.7" fill="#f7c373" />
          <path
            className="lamp-rays"
            d="m13 49-3 4m15 1v5m16-10 4 4"
            stroke="#bf631f"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </button>
  );
}
