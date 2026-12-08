// Start public content requests while HTML parses. No cached customer/B2B data.
(() => {
  const read = url => fetch(url).then(r => r.ok ? r.json() : null).catch(() => null);
  window.__siteContentP = read('/api/site-content');
  window.__businessP = read('/api/business');
  window.__contactP = read('/api/contact');
  if (/^\/(?:(?:ro|ru)\/)?(?:index\.html)?$/.test(location.pathname)) {
    window.__homepageP = read('/api/homepage');
  }
})();

