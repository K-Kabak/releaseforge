import { NextRequest, NextResponse } from "next/server";
export async function POST(req: NextRequest) {
  const origin = process.env.APP_URL || "http://localhost:3000";
  if (req.headers.get("origin") !== origin)
    return new Response("Forbidden", { status: 403 });
  const code = (await req.formData()).get("code");
  if (typeof code !== "string" || code.length !== 43)
    return new Response("Invalid link", { status: 400 });
  const result = await fetch(origin + "/api/v1/redeem", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!result.ok)
    return new Response("Open a fresh store preview in ReleaseForge.", {
      status: 401,
    });
  const { secret } = await result.json();
  const response = NextResponse.redirect(
    new URL("/", process.env.DEMO_URL || "http://localhost:3001"),
    303,
  );
  response.cookies.set("orbit", secret, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    maxAge: 3600,
    path: "/",
  });
  return response;
}
