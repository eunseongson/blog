import { authDisabled } from "@/lib/auth-bypass";
import { requireUser } from "@/lib/supabase/server";
import { getPlatforms } from "@/lib/data";
import { Nav } from "@/components/nav";
import { ToastProvider } from "@/components/toast";
import { CampaignSheetProvider } from "@/components/campaign-sheet";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const platforms = await getPlatforms();
  return (
    <ToastProvider>
      <CampaignSheetProvider platforms={platforms}>
        <Nav email={authDisabled() ? "임시 사용" : (user.email ?? "내 계정")} />
        <main className="px-4 pt-5 pb-28 md:ml-52 md:px-8 md:pt-7 md:pb-12">{children}</main>
      </CampaignSheetProvider>
    </ToastProvider>
  );
}
