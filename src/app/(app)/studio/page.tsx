import type { Metadata } from "next";
import { getCampaigns, getStyleGuide, getUsage } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { isOpen } from "@/lib/types";
import { Studio } from "@/components/studio/studio";

export const metadata: Metadata = { title: "글쓰기" };

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ campaign?: string | string[] }> }) {
  const { campaign: id } = await searchParams;
  const { user } = await requireUser();
  const [campaigns, usage, guide] = await Promise.all([getCampaigns(), getUsage(), getStyleGuide()]);
  const campaign = campaigns.find((c) => c.id === id) ?? null;
  const choices = campaigns.filter((c) => isOpen(c) || c.id === campaign?.id).map((c) => ({ id: c.id, name: c.store_name }));
  return <Studio key={campaign?.id ?? "quick"} userId={user.id} campaign={campaign} choices={choices} left={usage.left} hasStyleGuide={Boolean(guide)} />;
}
