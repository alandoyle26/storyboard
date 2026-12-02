"use client";

import type { AnalyticsEventInput, AnalyticsSummary } from "./types";

const VISITOR_KEY = "storyboard.analytics.visitor";
const SESSION_PREFIX = "storyboard.analytics.session:";

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

export function getVisitorKey(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const created = randomId();
    localStorage.setItem(VISITOR_KEY, created);
    return created;
  } catch {
    return randomId();
  }
}

export function getSessionId(projectId: string): string {
  const key = `${SESSION_PREFIX}${projectId}`;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const created = randomId();
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return randomId();
  }
}

export async function postAnalyticsEvents(
  projectId: string,
  events: AnalyticsEventInput[],
): Promise<void> {
  if (events.length === 0) return;
  const body = {
    sessionId: getSessionId(projectId),
    visitorKey: getVisitorKey(),
    events: events.map((event) => ({
      ...event,
      createdAt: event.createdAt ?? new Date().toISOString(),
    })),
  };

  try {
    await fetch(`/api/projects/${projectId}/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    });
  } catch {
    // Analytics must never break the viewer.
  }
}

export async function fetchAnalyticsSummary(
  projectId: string,
): Promise<AnalyticsSummary | null> {
  try {
    const res = await fetch(`/api/projects/${projectId}/analytics`, {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AnalyticsSummary;
  } catch {
    return null;
  }
}
