import { NextResponse } from "next/server";
import { fetchReelStats, toErrorResponse } from "@/lib/instagram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const username = searchParams.get("username") ?? "";
  const shortcode = searchParams.get("shortcode") ?? "";

  try {
    const payload = await fetchReelStats(username, shortcode);
    return NextResponse.json(payload);
  } catch (error) {
    const response = toErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
