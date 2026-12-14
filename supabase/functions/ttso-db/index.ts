import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_TABLES = new Set([
  "tt_users",
  "tt_sessions",
  "tt_rooms",
  "tt_room_members",
  "tt_messages",
  "tt_likes",
  "tt_blocks",
  "tt_reports",
  "tt_today_posts",
  "tt_user_settings",
  "tt_security_audit_logs",
  "tt_orders"
]);

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const verifiedHashes = new Set<string>();

Deno.serve(async (req: Request) => {
  const bridgeKey = req.headers.get("x-tt-bridge-key");
  if (!bridgeKey || bridgeKey.length < 32) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const hash = await sha256Hex(bridgeKey);
  if (!verifiedHashes.has(hash)) {
    const verifyRes = await fetch(`${supabaseUrl}/rest/v1/rpc/tt_verify_bridge_key`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      },
      body: JSON.stringify({ p_hash: hash })
    });
    const ok = verifyRes.ok ? await verifyRes.json() : false;
    if (ok !== true) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }
    verifiedHashes.add(hash);
  }

  const url = new URL(req.url);
  const marker = "/ttso-db/";
  const idx = url.pathname.indexOf(marker);
  if (idx === -1) {
    return new Response(JSON.stringify({ error: "Invalid path" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const subPath = url.pathname.slice(idx + marker.length).replace(/^\/+/, "");

  // Restricted avatar storage upload route: /ttso-db/_storage/tt-avatars/<filename>
  if (subPath.startsWith("_storage/tt-avatars/")) {
    const filename = subPath.slice("_storage/tt-avatars/".length);
    if (!/^[a-zA-Z0-9._-]{3,80}\.(jpg|png|webp)$/.test(filename) || req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Invalid storage request" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const contentType = req.headers.get("content-type") || "image/jpeg";
    const upstreamRes = await fetch(`${supabaseUrl}/storage/v1/object/tt-avatars/${filename}`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": contentType,
        "x-upsert": "true"
      },
      body: await req.arrayBuffer()
    });
    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      headers: { "Content-Type": upstreamRes.headers.get("content-type") || "application/json" }
    });
  }

  const tableName = subPath.split("/")[0];
  if (!ALLOWED_TABLES.has(tableName)) {
    return new Response(JSON.stringify({ error: "Table not allowed" }), {
      status: 403,
      headers: { "Content-Type": "application/json" }
    });
  }

  const forwardHeaders = new Headers();
  for (const h of ["content-type", "accept", "prefer", "range", "content-profile", "accept-profile"]) {
    const v = req.headers.get(h);
    if (v) forwardHeaders.set(h, v);
  }
  forwardHeaders.set("apikey", serviceKey);
  forwardHeaders.set("Authorization", `Bearer ${serviceKey}`);

  const upstreamUrl = `${supabaseUrl}/rest/v1/${subPath}${url.search}`;
  const upstreamRes = await fetch(upstreamUrl, {
    method: req.method,
    headers: forwardHeaders,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer()
  });

  const respHeaders = new Headers();
  for (const h of ["content-type", "content-range", "preference-applied"]) {
    const v = upstreamRes.headers.get(h);
    if (v) respHeaders.set(h, v);
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: respHeaders
  });
});
