import type { Metadata } from "next";
import { getCampaigns } from "@/lib/data";
import { todayKST } from "@/lib/dates";
import { CalendarView } from "@/components/calendar-view";

export const metadata: Metadata = { title: "달력" };

export default async function CalendarPage() {
  return <CalendarView campaigns={await getCampaigns()} today={todayKST()} />;
}
