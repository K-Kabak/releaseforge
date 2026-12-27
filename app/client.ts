import type { Config, Segment } from "@releaseforge/engine";
export interface Flag {
  id: string;
  key: string;
  description: string;
  tags: string[];
  archived: boolean;
  version: number;
  config: Config;
}
export interface Data {
  user: { demo: boolean; email: string };
  orgs: { name: string; id: string }[];
  orgId: string;
  role: string;
  envs: {
    id: string;
    name: string;
    project: string;
    killed: boolean;
    project_id: string;
  }[];
  envId: string;
  members: { email: string; role: string }[];
  flags: Flag[];
  segments: { id: string; data: Segment; version: number }[];
  keys: {
    id: string;
    prefix: string;
    label: string;
    revoked_at: string | null;
    last_used: string | null;
  }[];
  metrics: { flag_id: string; result: string; count: number; day: string }[];
  audit: {
    id: string;
    flag_id: string | null;
    action: string;
    email: string;
    created_at: string;
    before_state: unknown;
    after_state: unknown;
  }[];
}
export async function api<T = Record<string, unknown>>(
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1/" + path, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error || "Try again"), {
      status: response.status,
    });
  return result;
}
export type Save = (action: string, data: unknown) => Promise<boolean>;
export const split = (s: string) =>
  s
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
export function field(form: HTMLFormElement, key: string) {
  return String(new FormData(form).get(key) || "").trim();
}
