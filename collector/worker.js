// NCC Blocklist collector: a Cloudflare Worker (free plan) with a D1 database bound as DB.
// Network Command Center installs that chose to join send the domain names of ads that slipped past their blocklist.
// Stored per domain: which random install ids reported it, and when. No IP addresses, device names or anything else
// is stored. The list maintainer's computer reads /candidates once a day, re-checks every domain against well-known ad
// lists itself, and adds the ones reported by at least 3 different installs.
//
// POST /report      {"install":"<32 hex>","domains":["ads.example.com", ...]}   (max 50 domains, 1 report per hour)
// GET  /candidates?min=3&days=30   -> {"domains":[{"d":"ads.example.com","installs":4}, ...]}
// GET  /              -> a short text saying what this is

// Tables (created once, see schema.sql): reports(domain, install, ts) and installs(install, last).
const DOMAIN = /^(?=.{3,253}$)([a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z][a-z0-9-]{1,62}$/;
const PRIVATE = /(\.lan|\.local|\.home\.arpa|\.internal|\.localdomain|ts\.net|attlocal\.net|\.arpa)$/;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/report") {
      let body;
      try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
      const install = String(body.install || "");
      if (!/^[0-9a-f]{32}$/.test(install)) return json({ error: "bad install id" }, 400);
      const id = await sha(install); // only a hash of the random id is kept
      const now = Math.floor(Date.now() / 1000);
      const last = await env.DB.prepare("SELECT last FROM installs WHERE install = ?").bind(id).first("last");
      if (last && now - last < 3600) return json({ error: "too soon" }, 429);
      const domains = [...new Set((Array.isArray(body.domains) ? body.domains : []).map((d) => String(d).toLowerCase()))]
        .filter((d) => DOMAIN.test(d) && !PRIVATE.test(d)).slice(0, 50);
      const stmts = domains.map((d) =>
        env.DB.prepare("INSERT INTO reports (domain, install, ts) VALUES (?, ?, ?) ON CONFLICT (domain, install) DO UPDATE SET ts = excluded.ts").bind(d, id, now));
      stmts.push(env.DB.prepare("INSERT INTO installs (install, last) VALUES (?, ?) ON CONFLICT (install) DO UPDATE SET last = excluded.last").bind(id, now));
      await env.DB.batch(stmts);
      return json({ ok: true, accepted: domains.length });
    }
    if (req.method === "GET" && url.pathname === "/candidates") {
      const min = Math.max(1, Math.min(100, parseInt(url.searchParams.get("min") || "3", 10) || 3));
      const days = Math.max(1, Math.min(90, parseInt(url.searchParams.get("days") || "30", 10) || 30));
      const since = Math.floor(Date.now() / 1000) - days * 86400;
      const r = await env.DB.prepare(
        "SELECT domain AS d, COUNT(*) AS installs FROM reports WHERE ts >= ? GROUP BY domain HAVING COUNT(*) >= ? ORDER BY installs DESC LIMIT 2000"
      ).bind(since, min).all();
      return json({ domains: r.results || [] });
    }
    if (url.pathname === "/") {
      return new Response("NCC Blocklist collector: https://github.com/ollietech02/ncc-blocklist\n", {
        headers: { "content-type": "text/plain" } });
    }
    return json({ error: "not found" }, 404);
  },
};
