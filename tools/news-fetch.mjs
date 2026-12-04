import { setTimeout as delay } from 'node:timers/promises';

export class NewsError extends Error {}

export function requestClient({ requests, timeout = 9000, maxBytes = 5_000_000, retries = 1, binary = false, onResponse }) {
  return async function request(url, options = {}) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (requests-- <= 0) throw new NewsError('request budget exhausted');
      let wait = 400;
      try {
        const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
        onResponse?.(response);
        if (!response.ok) {
          await response.body?.cancel();
          if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt === retries) {
            throw new NewsError('HTTP ' + response.status);
          }
          const retry = response.headers.get('retry-after');
          if (retry) {
            wait = /^\d+$/.test(retry) ? Number(retry) * 1000 : Math.max(0, Date.parse(retry) - Date.now());
            if (!Number.isFinite(wait) || wait > 3000) throw new NewsError('HTTP ' + response.status + ' (retry deferred)');
          }
        } else {
          const chunks = [];
          let bytes = 0;
          for await (const chunk of response.body) {
            bytes += chunk.byteLength;
            if (bytes > maxBytes) throw new NewsError('response size limit exceeded');
            chunks.push(chunk);
          }
          const body = Buffer.concat(chunks);
          return binary ? body : body.toString('utf8');
        }
      } catch (error) {
        if (error instanceof NewsError) throw error;
        if (attempt === retries) {
          throw new NewsError(error.name === 'TimeoutError' ? 'timeout' : 'network response failed');
        }
      }
      await delay(wait);
    }
  };
}
