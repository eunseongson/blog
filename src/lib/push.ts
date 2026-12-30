import "server-only";
import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { todayKST } from "@/lib/dates";
import { buildReminder, type Reminder } from "@/lib/reminders";
import type { Campaign } from "@/lib/types";

const CAMPAIGN_COLUMNS =
  "id, platform_id, store_name, status, visit_date, due_date, keywords, min_chars, min_keyword_count, benefit_desc, benefit_value, published_url, memo";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`환경변수 ${name}이(가) 없습니다.`);
  return value;
}

export function vapidPublicKey() {
  return required("VAPID_PUBLIC_KEY");
}

function admin() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function configure() {
  webpush.setVapidDetails(required("VAPID_SUBJECT"), required("VAPID_PUBLIC_KEY"), required("VAPID_PRIVATE_KEY"));
}

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

async function sendOne(sub: Sub, reminder: Reminder) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(reminder),
    );
    return true;
  } catch (error) {
    const status = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : 0;
    if (status === 404 || status === 410) {
      await admin().from("push_subscriptions").delete().eq("id", sub.id);
    } else {
      console.error("푸시 발송 실패", status || error);
    }
    return false;
  }
}

export async function sendToUser(userId: string, reminder: Reminder) {
  configure();
  const { data, error } = await admin().from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").eq("user_id", userId);
  if (error) throw new Error(error.message);
  const results = await Promise.all((data as Sub[]).map((sub) => sendOne(sub, reminder)));
  return results.filter(Boolean).length;
}

/** 매일 아침 한 번, 구독한 사용자에게 오늘 일정을 보낸다. */
export async function dispatchDaily(force = false) {
  configure();
  const today = todayKST();
  const db = admin();
  const { data: subs, error } = await db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (error) throw new Error(error.message);
  const byUser = new Map<string, Sub[]>();
  for (const sub of (subs ?? []) as Sub[]) {
    byUser.set(sub.user_id, [...(byUser.get(sub.user_id) ?? []), sub]);
  }

  let sent = 0;
  for (const [userId, userSubs] of byUser) {
    if (!force) {
      const { data: already } = await db.from("push_dispatches").select("user_id").eq("user_id", userId).eq("sent_on", today).maybeSingle();
      if (already) continue;
    }
    const { data: campaigns, error: campaignError } = await db.from("campaigns").select(CAMPAIGN_COLUMNS).eq("user_id", userId).limit(1000);
    if (campaignError) throw new Error(campaignError.message);
    const reminder = buildReminder((campaigns ?? []) as Campaign[], today);
    if (!reminder) {
      if (!force) await db.from("push_dispatches").upsert({ user_id: userId, sent_on: today });
      continue;
    }
    const ok = (await Promise.all(userSubs.map((sub) => sendOne(sub, reminder)))).some(Boolean);
    if (ok) {
      sent += 1;
      await db.from("push_dispatches").upsert({ user_id: userId, sent_on: today });
    }
  }
  return { today, users: byUser.size, sent };
}

export function cronAuthorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && header === `Bearer ${secret}`);
}
