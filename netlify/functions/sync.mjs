// Syncs the workout log between devices.
// POST /api/sync with header "x-sync-code" and body { logs }.
// The server merges the sent log with the stored one (newest entry wins),
// saves the result in Netlify Blobs, and returns it.
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_BYTES = 2_000_000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

// logs[date][workoutId] = { ..., updated: <ms timestamp> }. Newer "updated" wins.
function mergeLogs(a, b) {
  const out = {};
  for (const src of [a, b]) {
    if (!src || typeof src !== "object") continue;
    for (const [date, day] of Object.entries(src)) {
      if (!DATE_RE.test(date) || !day || typeof day !== "object") continue;
      out[date] ||= {};
      for (const [wid, entry] of Object.entries(day)) {
        if (!entry || typeof entry !== "object" || wid.length > 40) continue;
        const cur = out[date][wid];
        if (!cur || (Number(entry.updated) || 0) > (Number(cur.updated) || 0)) out[date][wid] = entry;
      }
    }
  }
  return out;
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const code = (req.headers.get("x-sync-code") || "").trim();
  if (code.length < 8 || code.length > 200) {
    return json({ error: "Sync code must be 8–200 characters." }, 400);
  }

  const text = await req.text();
  if (text.length > MAX_BYTES) return json({ error: "Log is too large to sync." }, 413);

  let body;
  try {
    body = JSON.parse(text || "{}");
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  // The raw code is never stored; its hash is the storage key.
  const key = createHash("sha256").update("workout-sync:" + code).digest("hex");
  const store = getStore({ name: "workout-logs", consistency: "strong" });

  const existing = (await store.get(key, { type: "json" })) || { logs: {} };
  const merged = { logs: mergeLogs(existing.logs, body.logs) };
  await store.setJSON(key, merged);

  return json(merged);
};

export const config = { path: "/api/sync" };
