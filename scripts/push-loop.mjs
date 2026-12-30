// 로컬에서 매일 아침 8시(한국) 이후에 한 번 알림을 보낸다.
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1)];
    }),
);

const secret = env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET이 없습니다.");
  process.exit(1);
}

async function tick() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  if (hour < 8) return;
  const res = await fetch("http://localhost:3000/api/push/dispatch", {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.text();
  console.log(new Date().toISOString(), res.status, body);
}

await tick();
setInterval(() => {
  tick().catch((error) => console.error(error));
}, 60_000);
