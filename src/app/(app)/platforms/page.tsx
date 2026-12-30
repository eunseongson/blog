import type { Metadata } from "next";
import { getCampaigns, getPlatforms } from "@/lib/data";
import { PlatformList } from "@/components/platform-list";

export const metadata: Metadata = { title: "협찬 사이트" };

export default async function PlatformsPage() {
  const [campaigns, platforms] = await Promise.all([getCampaigns(), getPlatforms()]);
  const counts: Record<string, number> = {};
  for (const c of campaigns) if (c.platform_id) counts[c.platform_id] = (counts[c.platform_id] ?? 0) + 1;
  return <PlatformList platforms={platforms} counts={counts} />;
}
