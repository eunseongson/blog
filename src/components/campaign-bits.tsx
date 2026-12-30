"use client";

import { Ban, CalendarCheck, CircleCheck, FilePen, MapPinCheck, Plus, type LucideIcon } from "lucide-react";
import { useCampaignSheet } from "@/components/campaign-sheet";
import { dday, diffDays } from "@/lib/dates";
import { isOpen, STATUS_LABEL, type Campaign, type Status } from "@/lib/types";

const STATUS_STYLE: Record<Status, string> = {
  selected: "bg-blue-soft text-blue",
  visited: "bg-amber-soft text-amber",
  drafting: "bg-amber-soft text-amber",
  published: "bg-green-soft text-green",
  canceled: "bg-paper text-sub",
};

const STATUS_ICON: Record<Status, LucideIcon> = {
  selected: CalendarCheck,
  visited: MapPinCheck,
  drafting: FilePen,
  published: CircleCheck,
  canceled: Ban,
};

export function StatusTag({ status }: { status: Status }) {
  const Icon = STATUS_ICON[status];
  return <span className={`tag ${STATUS_STYLE[status]}`}><Icon size={13} /> {STATUS_LABEL[status]}</span>;
}

export function DueText({ campaign, today }: { campaign: Campaign; today: string }) {
  if (!campaign.due_date || !isOpen(campaign)) return null;
  const urgent = diffDays(campaign.due_date, today) <= 2;
  return <span className={`text-sm font-bold tabular-nums ${urgent ? "text-coral" : "text-sub"}`}>{dday(campaign.due_date, today)}</span>;
}

export function AddCampaignButton() {
  const { create } = useCampaignSheet();
  return (
    <button className="btn btn-main" onClick={() => create()}>
      <Plus size={17} /> 협찬 등록
    </button>
  );
}

export function EditCampaign({ campaign, className, children }: { campaign: Campaign; className?: string; children: React.ReactNode }) {
  const { edit } = useCampaignSheet();
  return (
    <button className={className} onClick={() => edit(campaign)}>
      {children}
    </button>
  );
}
