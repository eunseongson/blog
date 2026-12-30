import type { Metadata } from "next";
import { getCampaigns, getPlatforms } from "@/lib/data";
import { todayKST } from "@/lib/dates";
import { CampaignList } from "@/components/campaign-list";

export const metadata: Metadata = { title: "협찬 리스트" };

export default async function CampaignsPage() {
  const [campaigns, platforms] = await Promise.all([getCampaigns(), getPlatforms()]);
  return <CampaignList campaigns={campaigns} platformNames={Object.fromEntries(platforms.map((p) => [p.id, p.name]))} today={todayKST()} />;
}
