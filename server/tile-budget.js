// A tile's total budget covers all providers, headers, and the response body.
export async function fetchTileWithinBudget(urls, { timeoutMs = 6000, fetchFn = fetch, headers = {}, onAttempt = () => {} } = {}) {
  const deadline = Date.now() + timeoutMs;
  for (let i = 0; i < urls.length; i++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const budget = Math.max(1, Math.floor(remaining / (urls.length - i)));
    const ctl = new AbortController();
    let timer;
    const started = Date.now();
    try {
      const work = (async () => {
        const r = await fetchFn(urls[i], { headers, signal: ctl.signal });
        if (!r.ok) throw new Error('tile-http-' + r.status);
        const body = Buffer.from(await r.arrayBuffer());
        if (body.length < 100) throw new Error('tile-empty');
        return body;
      })();
      const body = await Promise.race([work, new Promise((_, reject) => {
        timer = setTimeout(() => { ctl.abort(); reject(new Error('tile-timeout')); }, budget);
      })]);
      onAttempt({ provider: i, elapsedMs: Date.now() - started, ok: true });
      return body;
    } catch (e) {
      onAttempt({ provider: i, elapsedMs: Date.now() - started, ok: false, reason: String(e.message).slice(0, 80) });
    } finally { clearTimeout(timer); }
  }
  return null;
}
