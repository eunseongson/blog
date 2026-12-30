import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized, dispatchDaily } from "@/lib/push";

async function run(request: NextRequest) {
  if (!cronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "허용되지 않은 요청이에요." }, { status: 401 });
  }
  const result = await dispatchDaily(request.nextUrl.searchParams.get("force") === "1");
  return NextResponse.json(result);
}

export const GET = run;
export const POST = run;
