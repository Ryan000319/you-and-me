interface PagesContext {
  request: Request;
}

const MAX_BODY_BYTES = 131_072; // 128 KB
const UPSTREAM_TIMEOUT_MS = 25_000;

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://you-and-me.pages.dev',
  'https://you-and-me-6yk.pages.dev',
  'https://youandme.app',
]);

function isAllowedOrigin(origin: string, requestUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.origin !== origin || parsed.username || parsed.password) {
    return false;
  }
  try {
    if (parsed.origin === new URL(requestUrl).origin) {
      return true;
    }
  } catch {
    // Ignore malformed request URL
  }
  if (STATIC_ALLOWED_ORIGINS.has(parsed.origin)) {
    return true;
  }
  if (
    parsed.protocol === 'https:' &&
    !parsed.port &&
    /^[a-z0-9-]+(\.[a-z0-9-]+)*\.you-and-me\.pages\.dev$/i.test(parsed.hostname)
  ) {
    return true;
  }
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }
  return false;
}

function buildCorsHeaders(request: Request): {
  headers: Record<string, string>;
  originAllowed: boolean;
} {
  const origin = request.headers.get('Origin')?.trim() || '';
  const base: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-api-key, anthropic-version',
  };
  if (!origin) {
    return { headers: base, originAllowed: true };
  }
  if (isAllowedOrigin(origin, request.url)) {
    return {
      headers: {
        ...base,
        'Access-Control-Allow-Origin': origin,
      },
      originAllowed: true,
    };
  }
  return { headers: { Vary: 'Origin' }, originAllowed: false };
}

function jsonError(
  error: string,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

async function readBodyWithinLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; reason: 'too_large' | 'read_error' }> {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader.trim());
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
  }

  try {
    if (request.body && typeof request.body.getReader === 'function') {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, reason: 'too_large' };
        }
        chunks.push(value);
      }

      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true, text: new TextDecoder().decode(combined) };
    }

    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
    return { ok: true, text };
  } catch {
    return { ok: false, reason: 'read_error' };
  }
}

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonError('Origin not allowed.', 403, cors.headers);
  }
  return new Response(null, {
    status: 204,
    headers: cors.headers,
  });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const cors = buildCorsHeaders(context.request);
  if (!cors.originAllowed) {
    return jsonError('Origin not allowed.', 403, cors.headers);
  }

  const contentLengthHeader = context.request.headers.get('Content-Length');
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader.trim());
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return jsonError(
        'Payload Too Large. Maximum request body size is 128 KB.',
        413,
        cors.headers,
      );
    }
  }

  const apiKey = context.request.headers.get('x-api-key')?.trim() || '';
  if (!apiKey) {
    return jsonError('Missing x-api-key header.', 400, cors.headers);
  }

  const anthropicVersion =
    context.request.headers.get('anthropic-version')?.trim() || '2023-06-01';

  const bodyResult = await readBodyWithinLimit(context.request, MAX_BODY_BYTES);
  if (!bodyResult.ok) {
    if (bodyResult.reason === 'too_large') {
      return jsonError(
        'Payload Too Large. Maximum request body size is 128 KB.',
        413,
        cors.headers,
      );
    }
    return jsonError('Unable to read request payload.', 400, cors.headers);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': anthropicVersion,
      },
      body: bodyResult.text,
      signal: controller.signal,
    });

    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...cors.headers,
      },
    });
  } catch (err) {
    const isTimeout =
      controller.signal.aborted ||
      (typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err as { name?: unknown }).name === 'AbortError');
    return jsonError(
      isTimeout
        ? 'Upstream Anthropic API request timed out.'
        : 'Failed to reach Anthropic API.',
      isTimeout ? 504 : 502,
      cors.headers,
    );
  } finally {
    clearTimeout(timer);
  }
}
