import { NextResponse } from "next/server";

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return NextResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

const MAX_BODY_BYTES = 256 * 1024;

type ParsedJson = { ok: true; data: unknown } | { ok: false; response: Response };

export async function readJson(req: Request): Promise<ParsedJson> {
  const text = await req.text();
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: apiError(413, "payload_too_large", "Request body is over 256 KB."),
    };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: apiError(400, "invalid_json", "Request body is not valid JSON."),
    };
  }
}
