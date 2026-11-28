/* BrandParent "Ask BrandParent" sales guide.
 * One file, no dependencies. Include with:  <script src="js/closer.js" defer></script>
 * (blog pages: src="../js/closer.js"). Works without the server: if the AI is
 * unreachable it answers from the scripted topics below.
 * Honest by design: says it is an AI, never invents urgency, spot counts or discounts,
 * and every button goes to the real signup/checkout links used on the pricing section.
 */
(function () {
  "use strict";
  if (window.__bpCloser) return;
  window.__bpCloser = true;

  var script = document.currentScript;
  var ROOT = new URL((script && script.getAttribute("data-root")) || "../", script ? script.src : location.href); // js/closer.js -> site root
  var FOUNDER_EMAIL = "thegreensatyr@gmail.com";
  var FN_URL = "https://owxaolqikmgtlegtficq.supabase.co/functions/v1/sales-chat";
  var PUB_KEY = "sb_publishable_CnL2RSce0asA5t3nh14lhA_KtDcbDRR";
  var LIVE_HOSTS = ["brandparent.app", "www.brandparent.app"];
  var OFFLINE = (script && script.hasAttribute("data-offline")) || LIVE_HOSTS.indexOf(location.hostname) === -1;
  var MAX_INPUT = 500;

  function href(path) { return new URL(path, ROOT).toString(); }
  // Live Founding count from js/founding-spots.js (null when unknown).
  function founding() {
    var d = window.BP_FOUNDING;
    return d && typeof d.left === "number" && typeof d.cap === "number" ? d : null;
  }
  function soldOut() { var d = founding(); return !!(d && d.left <= 0); }
  var CTA = {
    founding: { label: "Become a Founding Member ($97 once)", url: function () { return href("signup.html?tier=founding_member"); } },
    studio: { label: "Start the 7-day Studio trial", url: function () { return href("signup.html?tier=studio"); } },
    annual: { label: "Start Studio Annual (7-day trial)", url: function () { return href("signup.html?tier=studio&billing=annual"); } },
    demo: { label: "Try the live demo (no signup)", url: function () { return href("demo.html"); } },
    email: { label: "Email the founder", url: function () { return "mailto:" + FOUNDER_EMAIL + "?subject=" + encodeURIComponent("BrandParent question"); } }
  };

  // ---------- Scripted answers (used offline, and when the AI is down) ----------
  var T = {
    what: { a: "BrandParent is for one person running several brands. Each brand gets its own cubicle with its own accounts and voice, so a post never goes out under the wrong name. Bleed Check flags words that belong to another brand before you publish, and nothing posts until you approve it.", cta: "demo" },
    platforms: { a: "Live today: Bluesky, Tumblr, LinkedIn (personal profile), Discord (channel webhook) and Mastodon. TikTok connects, but posts stay private until TikTok finishes reviewing the app. Facebook and Instagram are waiting on Meta's review and aren't open to new members yet. Pinterest is coming soon. No X/Twitter, Threads or YouTube.", cta: "demo" },
    get price() {
      if (soldOut()) return { a: "Founding Member ($97 once) is sold out. Studio is $27 a month, or $288 a year ($24 a month), both with a 7-day free trial. Every plan has unlimited brands and AI Caption Optimization.", cta: "studio" };
      return { a: "Founding Member is $97 once for lifetime access, with a full refund within 14 days. Studio is $27 a month, or $288 a year ($24 a month), both with a 7-day free trial. Every plan has unlimited brands and AI Caption Optimization. $97 once is less than four months of Studio.", cta: "none" };
    },
    refund: { a: "Founding Member: full refund if you ask within 14 days. Studio: the 7-day trial is free, and it renews unless you cancel before the trial ends. To cancel, email the founder from your account email. Studio periods already started aren't refunded, except where the law requires it.", cta: "email" },
    lifetime: { a: "Straight answer: nobody can promise the future. What's true today: Founding is paid once and never renews, and you get a full refund if you ask within 14 days.", cta: "founding" },
    clients: { a: "Founding Member is for one person and their own brands, not client or agency work. If you post for clients, email the founder before you buy so you get the right plan.", cta: "email" },
    trial: { a: "There's no free plan. Studio and Studio Annual both start with a 7-day free trial. It renews automatically unless you cancel before the trial ends. Founding Member has no trial, but it has a 14-day full refund. You can also try the live demo with no signup.", cta: "studio" },
    setup: { a: "About 15 minutes. A guided Launch Quest walks you through naming your first brand, teaching it your voice, connecting an account and sending your first post.", cta: "demo" },
    ai: { a: "The AI never posts for you. AI Caption Optimization polishes a caption in each brand's voice, and the voice interview fills in the brand profile, but nothing goes out until you approve it.", cta: "demo" },
    media: { a: "Each post can carry up to 4 PNG or JPEG images (8 MB each), or one MP4 video up to 90 seconds and 50 MB.", cta: "demo" },
    missing: { a: "Not offered: X/Twitter, Threads, YouTube, Lemon8, analytics or reporting, video clipping and first-comment posting. If one of those is a must for you, BrandParent may not fit yet.", cta: "email" },
    get spots() {
      var d = founding();
      if (!d) return { a: "I can't see how many Founding spots are left right now. The founder can tell you by email.", cta: "email" };
      if (d.left <= 0) return { a: "Founding Member is sold out: all " + d.cap + " spots are taken. Studio is still open, with a 7-day free trial.", cta: "studio" };
      return { a: d.left + " of " + d.cap + " Founding spots are left. That count comes straight from completed checkouts. Once they're gone, Founding closes and Studio stays open.", cta: "none" };
    },
    human: { a: "I'm an AI guide, not a person. For anything I can't answer, the founder reads every email.", cta: "email" },
    unknown: { a: "I don't have a sure answer to that, and I won't guess. The founder can answer you directly by email.", cta: "email" }
  };
  var KEYS = [
    ["human", /\b(human|real person|robot|are you (an? )?(ai|bot))\b/i],
    ["spots", /\b(spots?|sold out|how many (are )?left|remaining)\b/i],
    ["clients", /\b(client|clients|agency|agencies|customers'? accounts|freelanc)/i],
    ["lifetime", /\b(lifetime|shut ?down|go(es)? under|out of business|forever)\b/i],
    ["refund", /\b(refund|money back|cancel|cancell?ation)\b/i],
    ["trial", /\b(trial|free|try it)\b/i],
    ["missing", /\b(twitter|\bx\b|threads|youtube|lemon8|analytics|stats|reporting|clip|first comment)\b/i],
    ["platforms", /\b(platform|bluesky|tumblr|linkedin|discord|mastodon|tiktok|facebook|instagram|\bfb\b|\big\b|pinterest|where.*post|which (sites|apps))\b/i],
    ["price", /\b(price|pricing|cost|how much|\$|plan|plans|studio|founding|annual|monthly|cheap|expensive)\b/i],
    ["setup", /\b(setup|set up|onboard|how long|start(ed)?|launch quest)\b/i],
    ["ai", /\b(ai|auto[- ]?post|caption|voice|write for me)\b/i],
    ["media", /\b(image|images|photo|video|mp4|upload|file size|mb)\b/i],
    ["what", /\b(what is|what's|what does|explain|how does it work|bleed|cubicle)\b/i]
  ];
  function scripted(text) {
    for (var i = 0; i < KEYS.length; i++) if (KEYS[i][1].test(text)) return T[KEYS[i][0]];
    return T.unknown;
  }

  // ---------- Styles (uses the page's own tokens, with the site defaults as fallback) ----------
  var css = [
    ".bpc-root{--bpc-ink:var(--ink,#1c1b2e);--bpc-ink-soft:var(--ink-soft,#2a2940);--bpc-cream:var(--cream,#faf7f2);--bpc-paper:var(--paper,#fff);--bpc-brand:var(--brand,#9B7FC4);--bpc-deep:var(--brand-deep,#5B4A7E);--bpc-silver:var(--silver,#c9c6d3);--bpc-muted:var(--muted,#6b6880);--bpc-line:var(--line,#e8e4dc);font-family:'Inter',system-ui,sans-serif;color:var(--bpc-ink);line-height:1.5;font-size:15px}",
    ".bpc-root *{box-sizing:border-box}",
    ".bpc-launch{position:fixed;right:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:10px;padding:13px 20px 13px 16px;border-radius:999px;border:none;cursor:pointer;background:var(--bpc-ink);color:#fff;font:600 .95rem 'Inter',system-ui,sans-serif;box-shadow:0 10px 28px rgba(28,27,46,.28);transition:transform .15s,box-shadow .15s}",
    ".bpc-launch:hover{transform:translateY(-2px);box-shadow:0 14px 34px rgba(28,27,46,.34)}",
    ".bpc-launch:focus-visible,.bpc-root button:focus-visible,.bpc-root a:focus-visible,.bpc-root textarea:focus-visible{outline:3px solid var(--bpc-brand);outline-offset:2px}",
    ".bpc-dot{width:26px;height:26px;border-radius:50%;background:var(--bpc-brand);display:grid;place-items:center;font-family:'Fraunces',serif;font-weight:700;font-size:.85rem;color:#fff}",
    ".bpc-teaser{position:fixed;right:20px;bottom:84px;z-index:2147483000;max-width:290px;background:var(--bpc-paper);border:1px solid var(--bpc-line);border-radius:16px;padding:14px 38px 14px 16px;box-shadow:0 12px 32px rgba(28,27,46,.16);font-size:.92rem;cursor:pointer}",
    ".bpc-teaser b{font-family:'Fraunces',serif}",
    ".bpc-x{position:absolute;top:6px;right:8px;border:none;background:none;font-size:1.2rem;line-height:1;color:var(--bpc-muted);cursor:pointer;padding:4px}",
    ".bpc-panel{position:fixed;right:20px;bottom:20px;z-index:2147483001;width:380px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100vh - 40px);display:flex;flex-direction:column;background:var(--bpc-cream);border:1px solid var(--bpc-line);border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(28,27,46,.28)}",
    ".bpc-panel[hidden],.bpc-teaser[hidden],.bpc-launch[hidden]{display:none}",
    ".bpc-head{background:var(--bpc-ink);color:#fff;padding:16px 18px;display:flex;align-items:center;gap:12px}",
    ".bpc-head h2{font-family:'Fraunces',serif;font-size:1.15rem;margin:0;line-height:1.2;color:#fff}",
    ".bpc-head p{margin:2px 0 0;font-size:.78rem;color:var(--bpc-silver)}",
    ".bpc-head .bpc-x{position:static;margin-left:auto;color:#fff;font-size:1.5rem}",
    ".bpc-log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px}",
    ".bpc-msg{max-width:88%;padding:10px 14px;border-radius:16px;white-space:pre-wrap;word-wrap:break-word}",
    ".bpc-bot{align-self:flex-start;background:var(--bpc-paper);border:1px solid var(--bpc-line);border-bottom-left-radius:6px}",
    ".bpc-me{align-self:flex-end;background:var(--bpc-deep);color:#fff;border-bottom-right-radius:6px}",
    ".bpc-typing{color:var(--bpc-muted);font-style:italic}",
    ".bpc-chips{display:flex;flex-wrap:wrap;gap:8px}",
    ".bpc-chip{border:1.5px solid var(--bpc-ink);background:transparent;color:var(--bpc-ink);border-radius:999px;padding:7px 13px;font:600 .84rem 'Inter',system-ui,sans-serif;cursor:pointer}",
    ".bpc-chip:hover{background:var(--bpc-ink);color:#fff}",
    ".bpc-cta{display:inline-block;align-self:flex-start;text-decoration:none;background:var(--bpc-ink);color:#fff;border-radius:999px;padding:10px 18px;font-weight:600;font-size:.9rem;transition:transform .15s}",
    ".bpc-cta:hover{transform:translateY(-1px)}",
    ".bpc-cta.bpc-soft{background:var(--bpc-silver);color:var(--bpc-ink)}",
    ".bpc-form{display:flex;gap:8px;padding:12px;border-top:1px solid var(--bpc-line);background:var(--bpc-paper)}",
    ".bpc-form textarea{flex:1;resize:none;height:44px;border:1.5px solid var(--bpc-line);border-radius:14px;padding:11px 12px;font:inherit;font-size:.93rem;color:var(--bpc-ink);background:#fff}",
    ".bpc-send{border:none;border-radius:999px;background:var(--bpc-ink);color:#fff;padding:0 18px;font-weight:600;cursor:pointer}",
    ".bpc-send:disabled{opacity:.5;cursor:default}",
    ".bpc-foot{font-size:.72rem;color:var(--bpc-muted);padding:0 14px 10px;background:var(--bpc-paper)}",
    ".bpc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
    "@media (max-width:520px){.bpc-panel{right:0;bottom:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0}.bpc-launch{right:14px;bottom:14px}.bpc-teaser{right:14px;bottom:76px}}",
    "@media (prefers-reduced-motion:reduce){.bpc-launch,.bpc-cta{transition:none}.bpc-launch:hover,.bpc-cta:hover{transform:none}}",
    "@media print{.bpc-root{display:none}}"
  ].join("\n");

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function build() {
    var style = el("style"); style.textContent = css; document.head.appendChild(style);
    var root = el("div", "bpc-root"); document.body.appendChild(root);

    var launch = el("button", "bpc-launch");
    launch.type = "button";
    launch.setAttribute("aria-haspopup", "dialog");
    launch.setAttribute("aria-expanded", "false");
    launch.appendChild(el("span", "bpc-dot", "B"));
    launch.appendChild(el("span", null, "Questions? Ask BrandParent"));
    root.appendChild(launch);

    var teaser = el("div", "bpc-teaser"); teaser.hidden = true;
    var tb = el("b", null, "Deciding on a plan?"); teaser.appendChild(tb);
    teaser.appendChild(document.createTextNode(" I can help you pick the right one in three quick questions, including when BrandParent isn't a fit."));
    var tx = el("button", "bpc-x", "×"); tx.type = "button"; tx.setAttribute("aria-label", "Dismiss"); teaser.appendChild(tx);
    root.appendChild(teaser);

    var panel = el("div", "bpc-panel"); panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "bpc-title");
    var head = el("div", "bpc-head");
    head.appendChild(el("span", "bpc-dot", "B"));
    var hw = el("div"); var h2 = el("h2", null, "Ask BrandParent"); h2.id = "bpc-title"; hw.appendChild(h2);
    hw.appendChild(el("p", null, "AI guide · straight answers")); head.appendChild(hw);
    var close = el("button", "bpc-x", "×"); close.type = "button"; close.setAttribute("aria-label", "Close chat"); head.appendChild(close);
    panel.appendChild(head);

    var log = el("div", "bpc-log"); log.setAttribute("aria-live", "polite"); log.setAttribute("role", "log"); panel.appendChild(log);

    var form = el("form", "bpc-form");
    var lab = el("label", "bpc-sr", "Your question"); lab.setAttribute("for", "bpc-input"); form.appendChild(lab);
    var input = el("textarea"); input.id = "bpc-input"; input.maxLength = MAX_INPUT; input.placeholder = "Ask anything about BrandParent…"; input.rows = 1;
    form.appendChild(input);
    var send = el("button", "bpc-send", "Send"); send.type = "submit"; form.appendChild(send);
    panel.appendChild(form);
    panel.appendChild(el("div", "bpc-foot", "AI assistant. Don't share passwords or card numbers. Chats aren't saved."));
    root.appendChild(panel);

    // ---------- state ----------
    var history = []; // [{role, content}] alternating, starts with user
    var started = false, busy = false, lastFocus = null;

    function scrollEnd() { log.scrollTop = log.scrollHeight; }
    function say(text, who) { var m = el("div", "bpc-msg " + (who === "me" ? "bpc-me" : "bpc-bot"), text); log.appendChild(m); scrollEnd(); return m; }
    function ctaBtn(key, soft) {
      if (key === "founding" && soldOut()) key = "studio"; // never offer a plan that's gone
      var c = CTA[key]; if (!c) return null;
      var a = el("a", "bpc-cta" + (soft ? " bpc-soft" : ""), c.label); a.href = c.url();
      if (key === "email") a.rel = "noopener";
      log.appendChild(a); scrollEnd(); return a;
    }
    function chips(list) {
      var wrap = el("div", "bpc-chips");
      list.forEach(function (c) {
        var b = el("button", "bpc-chip", c[0]); b.type = "button";
        b.addEventListener("click", function () { wrap.remove(); c[1](); });
        wrap.appendChild(b);
      });
      log.appendChild(wrap); scrollEnd(); return wrap;
    }
    function record(user, bot) {
      // keep the history the server expects: alternating, starting with the user
      if (history.length && history[history.length - 1].role === "user") history[history.length - 1].content += "\n" + user;
      else history.push({ role: "user", content: user });
      history.push({ role: "assistant", content: bot });
      var size = function () { return history.reduce(function (n, m) { return n + m.content.length; }, 0); };
      while (history.length > 24 || (history.length > 2 && size() > 12000)) history.splice(0, 2);
    }
    function answer(userText, t) { say(t.a); record(userText, t.a); if (t.cta && t.cta !== "none") ctaBtn(t.cta); mainChips(); }

    function mainChips() {
      chips([
        ["Which plan fits me?", planFit],
        ["Where does it post?", function () { say("Where does it post today?", "me"); answer("Where does it post today?", T.platforms); }],
        ["What if it's not for me?", function () { say("What if it's not for me?", "me"); answer("What if it's not for me?", T.refund); }],
        ["Try the demo", function () { say("Can I try it first?", "me"); say("Yes. The live demo needs no signup."); record("Can I try it first?", "Yes. The live demo needs no signup."); ctaBtn("demo"); }]
      ]);
    }

    function planFit() {
      say("Which plan fits me?", "me");
      say("Three quick questions. First: how many brands do you post for?");
      chips([
        ["Just one", function () {
          say("Just one", "me");
          var a = "Honest answer: BrandParent is built for people juggling two or more brands. With one brand you may not need it yet. The demo shows how it would work if you add another.";
          say(a); record("I only post for one brand. Which plan fits me?", a); ctaBtn("demo"); mainChips();
        }],
        ["2 or 3", function () { say("2 or 3", "me"); q2(); }],
        ["4 or more", function () { say("4 or more", "me"); q2(); }]
      ]);
    }
    function q2() {
      say("Are they all your own brands, or do you post for clients?");
      chips([
        ["All mine", function () { say("All mine", "me"); q3(); }],
        ["Some are clients", function () {
          say("Some are clients", "me");
          say(T.clients.a); record("I post for several brands, some for clients. Which plan fits me?", T.clients.a); ctaBtn("email"); mainChips();
        }]
      ]);
    }
    function q3() {
      say("Last one: would you rather pay once, or try it free first?");
      chips([
        ["Pay once", function () {
          say("Pay once", "me");
          if (soldOut()) {
            var s = "Founding Member is sold out, so the lowest price now is Studio Annual: $288 a year ($24 a month), with a 7-day free trial. It renews each year unless you cancel.";
            say(s); record("I run several brands of my own and would rather pay once. Which plan?", s); ctaBtn("annual"); ctaBtn("demo", true); mainChips();
            return;
          }
          var a = "Then Founding Member fits: $97 once for lifetime access, unlimited brands, and a full refund if you ask within 14 days. That's less than four months of Studio.";
          say(a); record("I run several brands of my own and would rather pay once. Which plan?", a); ctaBtn("founding"); ctaBtn("demo", true); mainChips();
        }],
        ["Try first", function () {
          say("Try first", "me");
          var a = "Then start Studio: 7 days free, then $27 a month. It renews unless you cancel before the trial ends. Studio Annual is $288 a year ($24 a month) with the same trial.";
          say(a); record("I run several brands of my own and want to try it first. Which plan?", a); ctaBtn("studio"); ctaBtn("annual", true); mainChips();
        }]
      ]);
    }

    function greet() {
      if (started) return; started = true;
      say("Hi, I'm BrandParent's AI guide. I'll give you straight answers, including what it doesn't do yet. What would you like to know?");
      mainChips();
    }

    function ask(text) {
      text = (text || "").trim().slice(0, MAX_INPUT);
      if (!text || busy) return;
      say(text, "me");
      if (/(?:\d[ -]?){13,19}/.test(text) || /password\s*(is|[:=])/i.test(text)) {
        var w = "Please don't share card numbers or passwords here. I never need them.";
        say(w); record(text.replace(/\d/g, "•"), w); return;
      }
      if (OFFLINE) { answer(text, scripted(text)); return; }
      busy = true; send.disabled = true;
      var typing = say("Thinking…"); typing.classList.add("bpc-typing");
      var msgs = history.slice();
      if (msgs.length && msgs[msgs.length - 1].role === "user") msgs[msgs.length - 1] = { role: "user", content: msgs[msgs.length - 1].content + "\n" + text };
      else msgs.push({ role: "user", content: text });
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
      fetch(FN_URL, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: PUB_KEY },
        body: JSON.stringify({ messages: msgs }),
        signal: ctl ? ctl.signal : undefined
      }).then(function (r) { return r.ok ? r.json() : { fallback: true }; })
        .catch(function () { return { fallback: true }; })
        .then(function (d) {
          clearTimeout(timer); typing.remove(); busy = false; send.disabled = false;
          if (!d || d.fallback || !d.reply) { answer(text, scripted(text)); return; }
          say(d.reply); record(text, d.reply);
          if (d.cta && d.cta !== "none") ctaBtn(d.cta);
        });
    }

    // ---------- open / close ----------
    function open() {
      lastFocus = document.activeElement;
      teaser.hidden = true; panel.hidden = false; launch.hidden = true;
      launch.setAttribute("aria-expanded", "true");
      greet();
      setTimeout(function () { input.focus(); }, 30);
      try { sessionStorage.setItem("bpc_teased", "1"); } catch (e) { /* ignore */ }
    }
    function shut() {
      panel.hidden = true; launch.hidden = false;
      launch.setAttribute("aria-expanded", "false");
      (lastFocus && lastFocus.focus ? lastFocus : launch).focus();
    }
    launch.addEventListener("click", open);
    close.addEventListener("click", shut);
    teaser.addEventListener("click", function (e) { if (e.target === tx) return; open(); });
    tx.addEventListener("click", function () { teaser.hidden = true; try { sessionStorage.setItem("bpc_teased", "1"); } catch (e) { /* ignore */ } });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; ask(v); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); } });

    // One gentle, dismissible hint when the visitor reaches pricing. Never opens by itself.
    var pricing = document.getElementById("pricing");
    var teased = false; try { teased = sessionStorage.getItem("bpc_teased") === "1"; } catch (e) { /* ignore */ }
    if (pricing && !teased && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (ents) {
        if (ents.some(function (x) { return x.isIntersecting; })) {
          io.disconnect();
          if (panel.hidden) teaser.hidden = false;
          try { sessionStorage.setItem("bpc_teased", "1"); } catch (e) { /* ignore */ }
        }
      }, { threshold: 0.25 });
      io.observe(pricing);
    }

    // Any link on the page with data-bp-ask opens the guide.
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-bp-ask]") : null;
      if (t) { e.preventDefault(); open(); }
    });

    // Stay clear of a fixed bottom bar (the demo page has one).
    function lift() {
      var bar = document.querySelector(".demo-cta");
      var h = bar && getComputedStyle(bar).position === "fixed" ? bar.offsetHeight : 0;
      launch.style.bottom = h ? (h + 14) + "px" : "";
      teaser.style.bottom = h ? (h + 78) + "px" : "";
    }
    lift(); window.addEventListener("resize", lift);

    window.BrandParentGuide = { open: open, close: shut };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
