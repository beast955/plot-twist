import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/caveat/latin-700.css";
import "./style.css";
import "./sample-poster.css";
import { cookies } from "next/headers";
import { ThemeProvider } from "./theme-lamp";
import { connection } from "next/server";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Plot Twist — Your 2026 group recap",
  description:
    "Give your friends titles, collect your favourite moments and reveal your year together.",
  openGraph: {
    title: "Plot Twist · 2026",
    description: "One group chat. A whole year of stories.",
  },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const theme =
    (await cookies()).get("pt_print_theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="en" data-theme={theme}>
      <body>
        <ThemeProvider initial={theme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
