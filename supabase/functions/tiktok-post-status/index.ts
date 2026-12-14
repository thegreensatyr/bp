import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { freshTikTokToken, tiktokErr, tiktokPublishStatus, TIKTOK_TERMINAL_STATUSES } from "../_shared/tiktok.ts";

// tiktok-post-status (v1, 2026-12-14)
// POST {draft_id} -> asks TikTok for the current status of that draft's TikTok post
// (using the publish_id saved on the draft when it was sent) and saves the answer on
// the draft. TikTok can take minutes to finish processing, longer than the publish
// request waits, so the app calls this to follow up. Only the draft's owner can use it.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const pub = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const anon = pub ? JSON.parse(pub).default : Deno.env.get("SUPABASE_ANON_KEY")!;
    const sec = Deno.env.get("SUPABASE_SECRET_KEYS");
    const svcKey = sec ? JSON.parse(sec).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized", message: "Your session has expired — please log in again." }, 401);

    const { draft_id } = await req.json().catch(() => ({}));
    if (!draft_id) return json({ error: "missing_draft_id", message: "No post selected." }, 400);

    const svc = createClient(url, svcKey);
    const { data: draft } = await svc.from("drafts").select("id, user_id, cubicle_id, platform_options, publish_error")
      .eq("id", draft_id).eq("user_id", user.id).maybeSingle();
    if (!draft) return json({ error: "not_found", message: "That post wasn't found." }, 404);
    const saved = draft.platform_options?.tiktok_publish;
    if (!saved?.publish_id) return json({ error: "no_tiktok_post", message: "This post wasn't sent to TikTok." }, 404);

    // Already settled: answer from what we saved, no need to bother TikTok again.
    if (TIKTOK_TERMINAL_STATUSES.includes(saved.status)) {
      return json({ ok: true, status: saved.status, fail_reason: saved.fail_reason || null, publish_id: saved.publish_id, final: true });
    }

    const { data: acct } = await svc.from("social_accounts").select("*")
      .eq("cubicle_id", draft.cubicle_id).eq("user_id", user.id).eq("platform", "tiktok").maybeSingle();
    if (!acct) return json({ error: "not_connected", message: "TikTok isn't connected for this brand." }, 404);

    const token = await freshTikTokToken(svc, acct);
    const st = await tiktokPublishStatus(token, saved.publish_id);

    const update: Record<string, unknown> = {
      platform_options: {
        ...draft.platform_options,
        tiktok_publish: { ...saved, status: st.status, fail_reason: st.fail_reason || null, checked_at: new Date().toISOString() },
      },
    };
    if (st.status === "FAILED") {
      // Surface it under "Needs attention" in the app.
      const line = "tiktok: " + tiktokErr(st.fail_reason || "publish_failed", st).message;
      const existing = String(draft.publish_error || "");
      if (!existing.includes("tiktok:")) update.publish_error = existing ? existing + " | " + line : line;
    }
    await svc.from("drafts").update(update).eq("id", draft.id);

    return json({ ok: true, status: st.status, fail_reason: st.fail_reason || null, publish_id: saved.publish_id, final: TIKTOK_TERMINAL_STATUSES.includes(st.status) });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    return json({ error: "tiktok_error", code: msg.match(/^tiktok_([a-z_]+):/)?.[1] || "", message: msg.replace(/^tiktok_[a-z_]+:\s*/, "") }, 502);
  }
});
