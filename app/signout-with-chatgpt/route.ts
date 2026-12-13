import { NextResponse } from "next/server";
import { LOCAL_AUTH_COOKIE, safeRelativeReturnPath } from "@/app/chatgpt-auth";

function handleSignOut(req: Request, status: number) {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto =
    req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const origin = host ? `${proto}://${host}` : url.origin;
  const isHttps = proto === "https";

  const returnTo = safeRelativeReturnPath(
    url.searchParams.get("return_to") ?? "/",
  );
  const redirectUrl = new URL(returnTo, origin);
  const response = NextResponse.redirect(redirectUrl, status);
  response.headers.set("Cache-Control", "private, no-store");
  response.cookies.set(LOCAL_AUTH_COOKIE, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
  });
  return response;
}

export async function GET(req: Request) {
  return handleSignOut(req, 302);
}

export async function POST(req: Request) {
  return handleSignOut(req, 303);
}
