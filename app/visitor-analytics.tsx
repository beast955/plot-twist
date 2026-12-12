"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

function publicPage(event: BeforeSendEvent) {
  // Invite and inbox links keep private codes in the URL fragment.
  const { pathname } = new URL(event.url, window.location.origin);
  if (!["/", "/play", "/awards"].includes(pathname)) return null;
  return { ...event, url: window.location.origin + pathname };
}

export function VisitorAnalytics() {
  return <Analytics beforeSend={publicPage} />;
}
