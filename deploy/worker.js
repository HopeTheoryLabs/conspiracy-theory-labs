/**
 * Static assets, plus one small route: /recite
 *
 * The recitation CDN sends no CORS header, so the browser cannot decode the file
 * for the reverb. This route passes the same file back from our own origin.
 * The reciter is fixed here, so this cannot act as an open proxy.
 */
/* 64 kbps is clear for speech, and one ayah is about a third of the size. */
const AUDIO_EDITIONS = {
  'ar.abdulbasitmurattal': '64/ar.abdulbasitmurattal',
  'ar.alafasy': '64/ar.alafasy',
};

const CDN = 'https://cdn.islamic.network/quran/audio';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/recite') {
      const n = Number(url.searchParams.get('n'));
      const path = AUDIO_EDITIONS[url.searchParams.get('e') ?? ''];
      if (!path || !Number.isInteger(n) || n < 1 || n > 6236) {
        return new Response('bad request', { status: 400 });
      }
      const up = await fetch(`${CDN}/${path}/${n}.mp3`, {
        cf: { cacheEverything: true, cacheTtl: 31536000 },
      });
      if (!up.ok || !up.body) return new Response('no audio', { status: 404 });
      return new Response(up.body, {
        headers: {
          'content-type': 'audio/mpeg',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=31536000, immutable',
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
