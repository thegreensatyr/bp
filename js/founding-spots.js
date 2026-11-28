// Founding Member spot counter (cap 50), read live from the database.
// Source of truth: public.founding_spots() — counts paid Founding accounts the Stripe
// webhook recorded (owner/test accounts excluded, refunds freed). Returns three numbers only.
//
// What it does on the page:
//  - [data-fs="note"] elements get "X of 50 spots left" (or "sold out").
//  - At 0 left, every link to signup.html?tier=founding_member becomes a Studio trial link.
//  - Sets window.BP_FOUNDING = {cap, taken, left} and fires a "bp:founding" event
//    (the Ask BrandParent chat uses it).
// If the count can't be read, nothing changes: the page keeps its original wording.
(function () {
  if (window.__bpFounding) return;
  window.__bpFounding = true;

  var URL = 'https://owxaolqikmgtlegtficq.supabase.co/rest/v1/rpc/founding_spots';
  var KEY = 'sb_publishable_CnL2RSce0asA5t3nh14lhA_KtDcbDRR';

  function valid(d) {
    return d && typeof d.cap === 'number' && typeof d.left === 'number' &&
      typeof d.taken === 'number' && d.left >= 0 && d.left <= d.cap;
  }

  function apply(d) {
    window.BP_FOUNDING = d;
    var soldOut = d.left <= 0;
    var notes = document.querySelectorAll('[data-fs="note"]');
    for (var i = 0; i < notes.length; i++) {
      notes[i].textContent = soldOut
        ? 'sold out'
        : d.left + ' of ' + d.cap + ' spots left';
    }
    if (soldOut) {
      var links = document.querySelectorAll('a[href*="tier=founding_member"]');
      for (var j = 0; j < links.length; j++) {
        var a = links[j];
        a.setAttribute('href', a.getAttribute('href').replace('tier=founding_member', 'tier=studio'));
        a.textContent = a.getAttribute('data-fs-soldout') || 'Founding is sold out · Try Studio free';
      }
      var hide = document.querySelectorAll('[data-fs="hide-when-sold-out"]');
      for (var k = 0; k < hide.length; k++) hide[k].style.display = 'none';
      document.documentElement.setAttribute('data-founding', 'sold-out');
    }
    try {
      window.dispatchEvent(new CustomEvent('bp:founding', { detail: d }));
    } catch (e) { /* very old browser: the chat simply keeps its default answer */ }
  }

  function load() {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    fetch(URL, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: '{}',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (timer) clearTimeout(timer); if (valid(d)) apply(d); })
      .catch(function () { if (timer) clearTimeout(timer); /* keep the static wording */ });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load);
  else load();

  // Exposed so signup.html can re-check right before checkout.
  window.BPFoundingCheck = function () {
    return fetch(URL, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: '{}'
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return valid(d) ? d : null; })
      .catch(function () { return null; });
  };
})();
