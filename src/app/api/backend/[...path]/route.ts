import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROXY_COOKIE_PATH = "/api/backend";
const REQUEST_HEADERS_TO_REMOVE = [
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];
const RESPONSE_HEADERS_TO_REMOVE = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "set-cookie",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

function getBackendApiUrl(): URL {
  const configuredUrl = process.env.BACKEND_API_URL?.trim();

  if (!configuredUrl) {
    throw new Error("BACKEND_API_URL is required.");
  }

  const url = new URL(configuredUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("BACKEND_API_URL must use HTTP or HTTPS.");
  }

  url.pathname = url.pathname.replace(/\/+$/, "");
  url.search = "";
  url.hash = "";
  return url;
}

function buildUpstreamUrl(request: Request, path: string[]): URL {
  const upstreamUrl = getBackendApiUrl();
  const encodedPath = path
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  upstreamUrl.pathname = `${upstreamUrl.pathname}/${encodedPath}`;
  upstreamUrl.search = new URL(request.url).search;
  return upstreamUrl;
}

function createUpstreamHeaders(request: Request): Headers {
  const headers = new Headers(request.headers);
  for (const name of REQUEST_HEADERS_TO_REMOVE) headers.delete(name);

  const requestUrl = new URL(request.url);
  headers.set("x-forwarded-host", requestUrl.host);
  headers.set("x-forwarded-proto", requestUrl.protocol.slice(0, -1));
  return headers;
}

function getSetCookieHeaders(headers: Headers): string[] {
  return headers.getSetCookie();
}

function rewriteSetCookie(cookie: string): string {
  const attributes = cookie
    .split(";")
    .map((part) => part.trim())
    .filter((part) => !/^domain=/i.test(part) && !/^path=/i.test(part));

  attributes.push(`Path=${PROXY_COOKIE_PATH}`);
  return attributes.join("; ");
}

function createClientHeaders(upstreamResponse: Response): Headers {
  const headers = new Headers(upstreamResponse.headers);
  for (const name of RESPONSE_HEADERS_TO_REMOVE) headers.delete(name);
  headers.set("cache-control", "no-store");

  for (const cookie of getSetCookieHeaders(upstreamResponse.headers)) {
    headers.append("set-cookie", rewriteSetCookie(cookie));
  }

  return headers;
}

async function proxyRequest(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  try {
    const { path } = await context.params;
    if (!Array.isArray(path) || path.length === 0) {
      return NextResponse.json(
        { message: "An API path is required." },
        { status: 400 },
      );
    }

    const method = request.method.toUpperCase();
    const upstreamRequest: RequestInit & { duplex: "half" } = {
      method,
      headers: createUpstreamHeaders(request),
      body: method === "GET" || method === "HEAD" ? undefined : request.body,
      cache: "no-store",
      redirect: "manual",
      duplex: "half",
    };
    const upstreamResponse = await fetch(
      buildUpstreamUrl(request, path),
      upstreamRequest,
    );

    return new Response(method === "HEAD" ? null : upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: createClientHeaders(upstreamResponse),
    });
  } catch (error) {
    console.error("Backend proxy request failed", error);
    return NextResponse.json(
      { message: "The backend service is currently unavailable." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const HEAD = proxyRequest;
export const OPTIONS = proxyRequest;
