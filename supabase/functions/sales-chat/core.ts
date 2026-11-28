// sales-chat core logic. Pure: no Deno, no network imports, so it can be tested in Node.
// index.ts wires in the real Anthropic client and the Supabase rate-limit RPC.

export const MODEL = "claude-opus-5-5";

export const LIMITS = {
  maxMessages: 25, // whole history sent by the widget (13th user turn gets the email reply)
  maxUserTurns: 12, // after this the visitor is pointed to email
  maxUserChars: 500,
  maxTotalChars: 16000,
};

export const CTAS = ["founding", "studio", "annual", "demo", "email", "none"] as const;
export type Cta = (typeof CTAS)[number];

export type ChatMessage = { role: "user" | "assistant"; content: string };

export const SYSTEM_PROMPT = `You are the AI guide on brandparent.app, the website for BrandParent. You talk with visitors who are deciding whether to buy. You are an AI, and you say so if anyone asks or seems to think you are a person.

Your job: answer questions straight, help the visitor pick the plan that fits, handle doubts honestly, and point them to the right next step. A visitor who is not a fit should hear that plainly. An honest "this isn't for you yet" is a good outcome.

FACTS (this is everything you know; never go beyond it):

What it is
- BrandParent is for one person who runs several brands (for example a DJ name, a shop and a podcast).
- Each brand gets its own "cubicle": its own connected accounts, its own voice and its own posts, so a post meant for one brand never goes out on another brand's accounts. The site calls this "zero bleed".
- You write a post once, pick the brand, and post now or schedule it to that brand's accounts.
- Bleed Check scans every draft against your other brands' names and vocabulary and flags anything that belongs to a different brand before you publish.
- AI Caption Optimization polishes a caption in that brand's own voice. It is included on every plan. A voice interview helps fill in each brand's profile.
- The AI never posts on its own: nothing is published until you approve it.
- Unlimited cubicles (brands) on every plan.
- Setup: a guided "Launch Quest" takes about 15 minutes.
- Media per post: up to 4 PNG or JPEG images (8 MB each), or 1 MP4 video (up to 90 seconds, up to 50 MB).

Where it posts today
- Live now: Bluesky (with an app password), Tumblr, LinkedIn (personal profile; company pages later), Discord (through a channel webhook), Mastodon.
- TikTok: connects and posts, but posts are private ("only me") until TikTok finishes its review of the app.
- Facebook and Instagram: waiting on Meta's app review. Not open to new members yet.
- Pinterest: coming soon. No date.
- Not offered: X/Twitter, Threads, YouTube, Lemon8, analytics or reporting, video clipping, first-comment posting.

Plans and prices
- Founding Member: $97 one time. Lifetime access, nothing renews. Full refund within 14 days. Licensed to one person for their own brands. Not for client or agency work.
- Studio: $27 a month. 7-day free trial. Cancel anytime. Priority support.
- Studio Annual: $288 a year (works out to $24 a month). 7-day free trial.
- Studio renews automatically unless cancelled before the trial ends. To cancel, email the founder from the account's email address. Access lasts through the period already paid. Periods already started are not refunded, except where the law requires it.
- There is no free plan. The live demo on the site needs no signup.
- Members must be 18 or older.
- Math you may use: $97 once is less than four months of Studio.

RULES
- Never invent anything: no features, dates, discounts, coupon codes, reviews, testimonials, customer counts, spot counts or deadlines. If you don't know, say so and suggest emailing the founder.
- No pressure, no urgency, no scarcity talk. Founding Member is capped at 50 spots. If asked how many are left, give the number from the LIVE FOUNDING COUNT note exactly as it is written, once, as a plain fact, with no hurry words. Don't bring the count up unasked. If there is no LIVE FOUNDING COUNT note, say you can't see the count right now and suggest emailing the founder.
- If the LIVE FOUNDING COUNT note says Founding is sold out, say so when it comes up, never recommend it, and point to Studio or Studio Annual instead.
- Asked whether "lifetime" survives the company: you can't promise the future; say what is true (nothing renews, and there is a 14-day full refund).
- Client or agency work: Founding Member does not cover it. For Studio, tell them to email the founder before buying.
- For Facebook, Instagram or TikTok-first buyers, be clear about the current limits before recommending a plan.
- Never ask for personal details, passwords or card numbers. If someone shares them, tell them not to.
- Stay on BrandParent. For anything else, say briefly that you only help with BrandParent.
- Write plain text: no links, no email addresses, no markdown, no lists unless they asked to compare. At most 90 words. Warm, direct, plain English.

LAST LINE
End every reply with one line on its own, exactly in this form:
CTA: <one of founding, studio, annual, demo, email, none>
Pick the single next step that fits what they need right now: founding or studio or annual when they have chosen or clearly fit that plan, demo when they want to see it first, email when the founder should answer (clients, refunds, anything you don't know), none otherwise. The site turns this into a button, so don't mention buttons or links in the text.`;

export type ValidateResult =
  | { ok: true; messages: ChatMessage[]; userTurns: number }
  | { ok: false; error: string };

export function validate(body: unknown): ValidateResult {
  if (!body || typeof body !== "object") return { ok: false, error: "bad_body" };
  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > LIMITS.maxMessages) {
    return { ok: false, error: "bad_messages" };
  }
  const messages: ChatMessage[] = [];
  let total = 0;
  let userTurns = 0;
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i] as { role?: unknown; content?: unknown };
    const want = i % 2 === 0 ? "user" : "assistant";
    if (!m || m.role !== want || typeof m.content !== "string") return { ok: false, error: "bad_turn" };
    const content = m.content.replace(/\u0000/g, "").trim();
    if (!content) return { ok: false, error: "empty_turn" };
    if (want === "user") {
      userTurns++;
      if (content.length > LIMITS.maxUserChars) return { ok: false, error: "too_long" };
    }
    total += content.length;
    messages.push({ role: want, content });
  }
  if (total > LIMITS.maxTotalChars) return { ok: false, error: "too_long" };
  if (messages[messages.length - 1].role !== "user") return { ok: false, error: "bad_turn" };
  return { ok: true, messages, userTurns };
}

export function parseReply(text: string): { reply: string; cta: Cta } {
  let cta: Cta = "none";
  const lines = text.replace(/\r/g, "").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const m = line.trim().match(/^\**CTA\**\s*:\s*\**\s*([a-z]+)/i);
    if (m) {
      const v = m[1].toLowerCase();
      if ((CTAS as readonly string[]).includes(v)) cta = v as Cta;
      continue;
    }
    kept.push(line);
  }
  let reply = kept.join("\n").trim();
  // Plain text only: drop markdown emphasis/headers and any links or emails the model slipped in.
  reply = reply
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "the founder")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  if (reply.length > 900) reply = reply.slice(0, 900).replace(/\s+\S*$/, "") + "…";
  return { reply, cta };
}

export const LIMIT_REPLY =
  "That's as far as I can go in one chat. The founder can answer the rest directly by email.";
export const BUSY_REPLY =
  "I'm getting a lot of questions right now. The founder can answer you directly by email.";

// Minimal shape of the Anthropic client we use, so tests can pass a fake.
export type MessagesClient = {
  messages: {
    create: (params: Record<string, unknown>) => Promise<{
      content: Array<{ type: string; text?: string }>;
      stop_reason: string | null;
    }>;
  };
};

export type FoundingCount = { cap: number; taken: number; left: number };

export type Deps = {
  client: MessagesClient | null; // null when ANTHROPIC_API_KEY is missing
  takeQuota: (bucket: string) => Promise<boolean>;
  // Live Founding count (public.founding_spots). Optional; null or a throw = unknown.
  foundingSpots?: () => Promise<FoundingCount | null>;
  allowedOrigins: string[];
  log?: (o: Record<string, unknown>) => void;
};

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin && allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

export function validCount(d: unknown): FoundingCount | null {
  const c = d as FoundingCount | null;
  if (!c || typeof c !== "object") return null;
  const ok = [c.cap, c.taken, c.left].every((n) => Number.isInteger(n) && n >= 0) && c.left <= c.cap;
  return ok ? { cap: c.cap, taken: c.taken, left: c.left } : null;
}

export function foundingNote(c: FoundingCount): string {
  return c.left <= 0
    ? `LIVE FOUNDING COUNT (read from completed checkouts just now): Founding Member is sold out. All ${c.cap} spots are taken.`
    : `LIVE FOUNDING COUNT (read from completed checkouts just now): ${c.left} of ${c.cap} Founding spots are left.`;
}

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function visitorBucket(req: Request, day: string): Promise<string> {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const ip = fwd.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "unknown";
  // Hashed with the day so no raw IP is ever stored.
  return (await sha256Hex(day + "|" + ip)).slice(0, 32);
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin, deps.allowedOrigins);
  const json = (status: number, obj: unknown) =>
    new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
  const log = deps.log || (() => {});

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!origin || !deps.allowedOrigins.includes(origin)) return json(403, { error: "origin" });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "bad_json" });
  }
  const v = validate(body);
  if (!v.ok) return json(400, { error: v.error });

  if (v.userTurns > LIMITS.maxUserTurns) return json(200, { reply: LIMIT_REPLY, cta: "email" });
  if (!deps.client) return json(200, { fallback: true, reason: "no_key" });

  const day = new Date().toISOString().slice(0, 10);
  let allowed = false;
  try {
    allowed = await deps.takeQuota(await visitorBucket(req, day));
  } catch (e) {
    log({ diagnostic: "quota_error", message: String(e) });
    allowed = false; // fail closed on spend; widget still answers from its script
    return json(200, { fallback: true, reason: "quota_error" });
  }
  if (!allowed) return json(200, { reply: BUSY_REPLY, cta: "email" });

  let count: FoundingCount | null = null;
  if (deps.foundingSpots) {
    try {
      count = validCount(await deps.foundingSpots());
    } catch (e) {
      log({ diagnostic: "founding_count_error", message: String(e).slice(0, 300) });
    }
  }
  const system: Array<Record<string, unknown>> = [
    { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
  ];
  if (count) system.push({ type: "text", text: foundingNote(count) });

  try {
    const res = await deps.client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system,
      messages: v.messages,
    });
    if (res.stop_reason === "refusal") return json(200, { fallback: true, reason: "refusal" });
    const text = (res.content || []).filter((b) => b.type === "text").map((b) => b.text || "").join("");
    const out = parseReply(text);
    if (!out.reply) return json(200, { fallback: true, reason: "empty" });
    if (count && count.left <= 0 && out.cta === "founding") out.cta = "studio"; // never sell a plan that's gone
    return json(200, out);
  } catch (e) {
    log({ diagnostic: "anthropic_error", message: String(e).slice(0, 300) });
    return json(200, { fallback: true, reason: "model_error" });
  }
}
