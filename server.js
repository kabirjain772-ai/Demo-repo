const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = __dirname;
const port = Number(process.env.PORT) || 3000;
const siteUrl = (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']]
]);
const rateLimits = new Map();
const maxRequestsPerMinute = 90;

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

function getClientKey(request) {
  const forwardedFor = request.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string') {
    const proxyAddress = forwardedFor.split(',').pop()?.trim();
    if (proxyAddress) return proxyAddress;
  }
  return request.socket.remoteAddress || 'unknown';
}

function isRateLimited(request) {
  const now = Date.now();
  const key = getClientKey(request);
  let entry = rateLimits.get(key);
  if (!entry || now - entry.startedAt >= 60_000) {
    entry = { startedAt: now, count: 0 };
    rateLimits.set(key, entry);
  }
  entry.count += 1;
  return entry.count > maxRequestsPerMinute;
}

async function proxyGet(response, upstreamUrl) {
  let upstream;
  try {
    upstream = await fetch(upstreamUrl, {
      headers: { 'User-Agent': 'AtmosWeather/1.0 (public weather website)' },
      signal: AbortSignal.timeout(15_000)
    });
  } catch (error) {
    console.error(`Upstream request failed for ${upstreamUrl.hostname}:`, error);
    sendJson(response, 502, { error: 'An upstream weather or location service could not be reached. Please try again.' });
    return;
  }
  if (!upstream.ok) {
    sendJson(response, 502, { error: 'An upstream weather or location service is temporarily unavailable.' });
    return;
  }
  const body = await upstream.text();
  response.writeHead(200, {
    'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=60'
  });
  response.end(body);
}

function apiUrl(base, parameters) {
  const target = new URL(base);
  target.search = parameters.toString();
  return target;
}

function getWeatherForecastUrl(requestUrl) {
  const allowed = new Set([
    'latitude', 'longitude', 'current', 'hourly', 'forecast_days', 'timezone', 'wind_speed_unit'
  ]);
  for (const key of requestUrl.searchParams.keys()) {
    if (!allowed.has(key)) return null;
  }
  const latitude = Number(requestUrl.searchParams.get('latitude'));
  const longitude = Number(requestUrl.searchParams.get('longitude'));
  const forecastDays = Number(requestUrl.searchParams.get('forecast_days') || '2');
  const currentFields = new Set([
    'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day', 'precipitation',
    'rain', 'showers', 'snowfall', 'weather_code', 'wind_speed_10m'
  ]);
  const hourlyFields = new Set([
    'temperature_2m', 'weather_code', 'precipitation_probability', 'precipitation',
    'rain', 'showers', 'snowfall', 'wind_speed_10m'
  ]);
  const requestedCurrent = (requestUrl.searchParams.get('current') || '').split(',').filter(Boolean);
  const requestedHourly = (requestUrl.searchParams.get('hourly') || '').split(',').filter(Boolean);
  const windUnit = requestUrl.searchParams.get('wind_speed_unit') || 'kmh';
  const timezone = requestUrl.searchParams.get('timezone') || 'auto';
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
    || !Number.isInteger(forecastDays) || forecastDays < 1 || forecastDays > 16
    || requestedCurrent.some((field) => !currentFields.has(field))
    || requestedHourly.some((field) => !hourlyFields.has(field))
    || !['kmh', 'ms', 'mph', 'kn'].includes(windUnit)
    || timezone.length > 64) return null;
  return apiUrl('https://api.open-meteo.com/v1/forecast', requestUrl.searchParams);
}

async function handleApi(request, response, requestUrl) {
  if (isRateLimited(request)) {
    sendJson(response, 429, { error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  if (requestUrl.pathname === '/api/geocode') {
    const name = requestUrl.searchParams.get('name')?.trim();
    if (!name || name.length > 120) {
      sendJson(response, 400, { error: 'Enter a place name of up to 120 characters.' });
      return;
    }
    const parameters = new URLSearchParams({ name, count: '20', language: 'en', format: 'json' });
    const countryCode = requestUrl.searchParams.get('countryCode');
    if (countryCode && /^[A-Z]{2}$/i.test(countryCode)) parameters.set('countryCode', countryCode.toUpperCase());
    await proxyGet(response, apiUrl('https://geocoding-api.open-meteo.com/v1/search', parameters));
    return;
  }

  if (requestUrl.pathname === '/api/forecast') {
    const target = getWeatherForecastUrl(requestUrl);
    if (!target) {
      sendJson(response, 400, { error: 'The forecast request contains invalid coordinates or unsupported forecast parameters.' });
      return;
    }
    await proxyGet(response, target);
    return;
  }

  if (requestUrl.pathname === '/api/countries/capital') {
    await proxyGet(response, new URL('https://countriesnow.space/api/v0.1/countries/capital'));
    return;
  }

  if (requestUrl.pathname === '/api/wikidata') {
    const action = requestUrl.searchParams.get('action');
    if (!['wbsearchentities', 'wbgetentities'].includes(action)) {
      sendJson(response, 400, { error: 'Unsupported Wikidata lookup.' });
      return;
    }
    const allowed = new Set(['action', 'search', 'language', 'format', 'type', 'limit', 'origin', 'ids', 'props', 'languages']);
    for (const key of requestUrl.searchParams.keys()) {
      if (!allowed.has(key)) {
        sendJson(response, 400, { error: 'Unsupported Wikidata query parameter.' });
        return;
      }
    }
    await proxyGet(response, apiUrl('https://www.wikidata.org/w/api.php', requestUrl.searchParams));
    return;
  }

  sendJson(response, 404, { error: 'API route not found.' });
}

function getRequestOrigin(request) {
  if (siteUrl) return siteUrl;
  const host = request.headers.host;
  if (!host || !/^[a-z0-9.:[\]-]+$/i.test(host)) return '';
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
  return `${protocol}://${host}`;
}

function sendText(response, status, body, contentType = 'text/plain; charset=utf-8') {
  response.writeHead(status, { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=3600' });
  response.end(body);
}

async function serveStatic(response, pathname, request) {
  const file = publicFiles.get(pathname);
  if (!file) {
    sendText(response, 404, 'Not found.');
    return;
  }

  const filePath = path.join(root, file[0]);
  let contents = await fs.readFile(filePath);
  if (file[0] === 'index.html') {
    const origin = getRequestOrigin(request);
    const html = contents.toString('utf8').replaceAll('__SITE_URL__', origin);
    contents = Buffer.from(html);
  }

  response.writeHead(200, {
    'Content-Type': file[1],
    'Cache-Control': ['index.html', 'app.js', 'styles.css'].includes(file[0]) ? 'no-cache' : 'public, max-age=3600'
  });
  response.end(contents);
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'HEAD') {
    const originalEnd = response.end.bind(response);
    response.end = (...args) => typeof args[0] === 'function'
      ? originalEnd(args[0])
      : originalEnd();
  }
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");

  try {
    const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      sendJson(response, 405, { error: 'Method not allowed.' });
      return;
    }
    if (requestUrl.pathname === '/healthz') {
      sendJson(response, 200, { status: 'ok' });
      return;
    }
    if (requestUrl.pathname === '/robots.txt') {
      const origin = getRequestOrigin(request);
      sendText(response, 200, `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
      return;
    }
    if (requestUrl.pathname === '/sitemap.xml') {
      const origin = getRequestOrigin(request);
      const escapedOrigin = origin.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      sendText(response, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escapedOrigin}/</loc></url></urlset>\n`, 'application/xml; charset=utf-8');
      return;
    }
    if (requestUrl.pathname === '/llms.txt') {
      const origin = getRequestOrigin(request);
      sendText(response, 200, `# Atmos Weather\n\n> Animated worldwide weather forecasts and a short-term weather-hazard screening.\n\nAtmos provides current conditions and 24-hour forecasts for searchable places, including cities, villages, islands, territories, countries, and regions. Country searches use the capital forecast; supported region searches use a verified capital. The hazard panel screens forecast weather, not long-term disaster probability or official alerts.\n\n- Website: ${origin}/\n- Weather source: https://open-meteo.com/\n`);
      return;
    }
    if (requestUrl.pathname.startsWith('/api/')) {
      await handleApi(request, response, requestUrl);
      return;
    }
    await serveStatic(response, requestUrl.pathname, request);
  } catch (error) {
    console.error('Request failed:', error);
    if (!response.headersSent) sendJson(response, 500, { error: 'The server could not complete this request.' });
    else response.destroy();
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Atmos Weather server listening on port ${port}`);
});
