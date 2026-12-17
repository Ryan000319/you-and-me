interface PagesContext {
  request: Request;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, x-api-key, anthropic-version',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const apiKey = context.request.headers.get('x-api-key')?.trim() || '';
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Missing x-api-key header.' }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...CORS_HEADERS,
        },
      },
    );
  }

  const anthropicVersion =
    context.request.headers.get('anthropic-version')?.trim() || '2023-06-01';

  let bodyText: string;
  try {
    bodyText = await context.request.text();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Unable to read request payload.' }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...CORS_HEADERS,
        },
      },
    );
  }

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': anthropicVersion,
      },
      body: bodyText,
    });

    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...CORS_HEADERS,
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Failed to reach Anthropic API.' }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...CORS_HEADERS,
        },
      },
    );
  }
}
