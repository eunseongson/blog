"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
}

function iphone() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

function urlBase64ToUint8Array(base64: string) {
  const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js");
}

export function PushSetup({ compact = false }: { compact?: boolean }) {
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [home, setHome] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const apply = (next: { supported: boolean; home: boolean; enabled: boolean }) => {
      if (cancelled) return;
      setSupported(next.supported);
      setHome(next.home);
      setEnabled(next.enabled);
      setReady(true);
    };
    if (!ok) {
      queueMicrotask(() => apply({ supported: false, home: !iphone() || standalone(), enabled: false }));
      return () => {
        cancelled = true;
      };
    }
    registration()
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => apply({ supported: true, home: !iphone() || standalone(), enabled: Boolean(sub) && Notification.permission === "granted" }))
      .catch(() => apply({ supported: false, home: !iphone() || standalone(), enabled: false }));
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setMessage("");
    try {
      if (iphone() && !standalone()) {
        setMessage("아이폰에서는 홈 화면 아이콘으로 연 뒤에 알림을 켤 수 있어요.");
        return;
      }
      if (!window.isSecureContext) {
        setMessage("아이폰 알림은 HTTPS 주소에서만 켤 수 있어요.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("아이폰 설정에서 협찬노트 알림을 허용해 주세요.");
        return;
      }
      const keyRes = await fetch("/api/push/key");
      const { key } = await keyRes.json();
      if (!keyRes.ok || !key) throw new Error("알림 키를 불러오지 못했어요.");
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
      const saved = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      const savedBody = await saved.json().catch(() => ({}));
      if (!saved.ok) throw new Error(savedBody.error || "알림을 저장하지 못했어요.");
      setEnabled(true);
      setMessage("알림을 켰어요. 시험 알림을 보내 확인할 수 있어요.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "알림을 켜지 못했어요. 홈 화면 앱에서 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMessage("");
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? "아이폰으로 시험 알림을 보냈어요." : data.error || "시험 알림을 보내지 못했어요.");
    setBusy(false);
  }

  async function disable() {
    setBusy(true);
    setMessage("");
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setEnabled(false);
    setMessage("알림을 껐어요.");
    setBusy(false);
  }

  if (!ready) return null;
  if (compact && enabled) return null;

  return (
    <section className={compact ? "card mt-4 p-4 md:hidden" : "card mt-6 p-5"}>
      <h2 className="flex items-center gap-2 font-bold"><Bell size={18} className="text-main" /> 아이폰 알림</h2>
      <p className="mt-1 text-sm text-sub">
        방문 당일, 마감 전날, 마감 당일 아침에 아이폰 알림으로 알려드려요. 시계 앱 알람이 아니라 잠금 화면 알림이에요.
      </p>
      {!supported && <p className="mt-3 text-sm text-coral">이 브라우저에서는 알림을 받을 수 없어요.</p>}
      {supported && !home && <p className="mt-3 text-sm font-medium">홈 화면의 협찬노트 아이콘으로 연 다음 알림을 켜 주세요.</p>}
      {supported && home && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!enabled && <button className="btn btn-main" disabled={busy} onClick={enable}>알림 켜기</button>}
          {enabled && <button className="btn btn-main" disabled={busy} onClick={test}>시험 알림 보내기</button>}
          {enabled && !compact && <button className="btn" disabled={busy} onClick={disable}>알림 끄기</button>}
        </div>
      )}
      {message && <p role="status" className="mt-3 text-sm font-medium">{message}</p>}
    </section>
  );
}
