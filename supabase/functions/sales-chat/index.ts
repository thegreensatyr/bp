// Public sales chat for brandparent.app (the "Ask BrandParent" widget, js/closer.js).
// verify_jwt = false: visitors are not signed in. Protected by an origin allowlist,
// input limits and a per-visitor + whole-site daily cap (sales_chat_take RPC).
// Nothing from the chat is stored; the usage table holds only hashed day+IP counters.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { type FoundingCount, handle } from "./core.ts";

const ANTHROPIC_WORKSPACE_ID = "wrkspc_01Fh9wbiwS4aY3ZvNdqM9FrY"; // same as optimize-caption

const VISITOR_CAP = Number(Deno.env.get("SALES_CHAT_VISITOR_CAP") || "20");
const DAY_CAP = Number(Deno.env.get("SALES_CHAT_DAY_CAP") || "200");

const allowedOrigins = [
  "https://brandparent.app",
  "https://www.brandparent.app",
  ...(Deno.env.get("SALES_CHAT_EXTRA_ORIGINS") || "").split(",").map((s) => s.trim()).filter(Boolean),
];

function serviceKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (keys && keys.default) return keys.default;
  } catch { /* fall through */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
const client = apiKey
  ? new Anthropic({
      apiKey,
      defaultHeaders: { "anthropic-workspace-id": ANTHROPIC_WORKSPACE_ID },
      timeout: 25_000,
      maxRetries: 1,
    })
  : null;

async function takeQuota(bucket: string): Promise<boolean> {
  const { data, error } = await admin.rpc("sales_chat_take", {
    p_bucket: bucket,
    p_bucket_cap: VISITOR_CAP,
    p_day_cap: DAY_CAP,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

// Live Founding count. Short timeout: if it's slow, the chat answers without it.
async function foundingSpots(): Promise<FoundingCount | null> {
  const read = admin.rpc("founding_spots").then(({ data, error }) => {
    if (error) throw new Error(error.message);
    return data as FoundingCount;
  });
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2_000));
  return await Promise.race([read, timeout]);
}

Deno.serve((req) =>
  handle(req, {
    // deno-lint-ignore no-explicit-any
    client: client as any,
    takeQuota,
    foundingSpots,
    allowedOrigins,
    log: (o) => console.error(JSON.stringify(o)),
  })
);
