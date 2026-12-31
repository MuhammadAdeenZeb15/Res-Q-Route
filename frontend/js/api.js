window.api = (() => {
  const cfg = window.RESQ_CONFIG;
  if (cfg.DEMO_MODE) return window.createDemoApi();
  return async (path, opts = {}) => {
    let res;
    const headers = opts.body ? {'Content-Type': 'application/json'} : {};
    try { res = await fetch(cfg.API_BASE + path, {headers, ...opts}); }
    catch { throw new Error('Cannot reach the server. Start the backend, then try again.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'The server could not do that.');
    return data;
  };
})();
