// EFEL · push-send (efel-prod97)
// Καλείται από τη βάση (pg_net) για κάθε νέα ειδοποίηση: στέλνει Web Push σε όλες τις συσκευές του χρήστη.
// Πιστοποίηση: header x-efel-key = μυστικό του Vault (efel_push_key). Κλειδιά VAPID από το Vault μέσω efel_push_config().
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
let cfg: Record<string, string> | null = null;

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!cfg) {
    const { data, error } = await sb.rpc("efel_push_config");
    if (error || !data?.efel_push_key) return json({ error: "config" }, 500);
    cfg = data as Record<string, string>;
    webpush.setVapidDetails(cfg.efel_vapid_subject || "mailto:admin@efel.invalid", cfg.efel_vapid_public, cfg.efel_vapid_private);
  }
  if (req.headers.get("x-efel-key") !== cfg.efel_push_key) return json({ error: "forbidden" }, 403);
  let id: number;
  try { id = Number((await req.json()).id); } catch { return json({ error: "body" }, 400); }
  if (!Number.isFinite(id)) return json({ error: "id" }, 400);

  const { data: n } = await sb.from("notifications").select("id,user_id,kind,title,body,url,ref").eq("id", id).maybeSingle();
  if (!n) return json({ error: "not found" }, 404);
  const { data: subs } = await sb.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", n.user_id);
  const payload = JSON.stringify({ title: n.title, body: n.body || "", url: n.url || "#home", tag: `${n.kind}:${n.ref || n.id}`, id: n.id });
  let sent = 0, gone = 0;
  const errors: string[] = [];
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await sb.from("push_subscriptions").delete().eq("id", s.id); gone++; }
      else errors.push(String(code || (e as Error).message).slice(0, 120));
    }
  }
  if (sent) await sb.from("notifications").update({ pushed_at: new Date().toISOString() }).eq("id", id);
  return json({ sent, gone, errors });
});
