import { preview } from './preview.mjs';
import { configuration } from './configuration.mjs';
import { adminAuth } from './admin-auth.mjs';
import { contentAdmin } from './content-admin.mjs';
import { catalogAdmin } from './catalog-admin.mjs';
// Default deployment remains closed; PREVIEW_MODE is enabled only in local config.
function reply(request, body, status) {
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (env.ADMIN_AUTH_ENABLED === '1' && pathname.startsWith('/api/auth/')) {
      try {
        const response = await adminAuth(request, env);
        const headers = new Headers(response.headers);
        headers.set('X-Content-Type-Options', 'nosniff');
        headers.set('X-Robots-Tag', 'noindex, nofollow');
        headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        return new Response(response.body, {status:response.status, headers});
      } catch {
        return reply(request, {error:'Autentificarea nu este disponibilă momentan.'},503);
      }
    }
    const validate = env.PREVIEW_MODE === '1' && request.method === 'POST' && pathname === '/api/configuration/validate';
    const editContent = env.PREVIEW_MODE === '1' && env.CONTENT_ADMIN_ENABLED === '1' && env.ADMIN_AUTH_ENABLED === '1' && pathname === '/api/admin/site-content';
    const editCatalog = env.PREVIEW_MODE === '1' && env.CATALOG_ADMIN_ENABLED === '1' && env.ADMIN_AUTH_ENABLED === '1' && pathname === '/api/admin/catalog';
    if (!['GET', 'HEAD'].includes(request.method) && !validate && !editContent && !editCatalog) {
      return reply(request, { error: 'Migrarea este în curs. Scrierile sunt dezactivate.' }, 503);
    }
    if (pathname === '/healthz') {
      try {
        const check = await env.DB.prepare('SELECT 1 AS ok').first();
        if (check?.ok !== 1) throw new Error('Database unavailable');
        return reply(request, { ok: true, stage: 'migration-foundation', storefrontReady: false }, 200);
      } catch {
        return reply(request, { ok: false, stage: 'migration-foundation', storefrontReady: false }, 503);
      }
    }
    if (env.PREVIEW_MODE === '1') {
      try {
        const response=await (editCatalog ? catalogAdmin(request,env) : editContent ? contentAdmin(request,env) : validate ? configuration(request,env) : preview(request,env));
        const headers=new Headers(response.headers);
        headers.set('X-Content-Type-Options','nosniff');
        headers.set('X-Robots-Tag','noindex, nofollow');
        headers.set('Cache-Control','no-store');
        headers.set('Referrer-Policy','same-origin');
        headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src https://www.google.com https://maps.google.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
      } catch {
        return reply(request,{error:'Previzualizarea nu este disponibilă.'},503);
      }
    }
    return reply(request, { message: 'DMS — versiunea Cloudflare este în pregătire.', storefrontReady: false }, 503);
  },
};
