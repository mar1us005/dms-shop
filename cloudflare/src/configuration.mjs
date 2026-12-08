import compatibility from '../../src/compatibility.cjs';
import extras from '../../public/config-extras.js';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
async function document(db, path) {
  const row = await db.prepare('SELECT content_type, body FROM preview_documents WHERE path=?').bind(path).first();
  return row ? JSON.parse(row.body) : null;
}

// Validation only: does not reserve stock, create an order or change the catalog.
export async function configuration(request, env) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return Response.json({error:'Cerere nepermisă.'}, {status:403});
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return Response.json({error:'Este necesar formatul JSON.'}, {status:415});
  }
  let data;
  const reader = request.body?.getReader();
  if (!reader) return Response.json({error:'Configurație invalidă.'}, {status:400});
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64000) {
        await reader.cancel();
        return Response.json({error:'Cerere prea mare.'}, {status:413});
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
    data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  } catch {
    return Response.json({error:'Configurație invalidă.'}, {status:400});
  } finally { reader.releaseLock(); }
  if (!object(data) || !object(data.selection) || (data.cart !== undefined && !object(data.cart)) ||
      Object.keys(data.selection).length > 100 || Object.keys(data.cart || {}).length > 1000 ||
      Object.values(data.selection).some(id => !['string','number'].includes(typeof id) || !Number.isSafeInteger(Number(id)) || Number(id)<0) ||
      Object.values(data.cart || {}).some(qty => !Number.isSafeInteger(qty) || qty<0 || qty>100000000)) {
    return Response.json({error:'Configurație sau cantități invalide.'}, {status:400});
  }
  const [catalog, nomenclator, business] = await Promise.all([
    document(env.DB,'/api/products'), document(env.DB,'/api/nomenclator'), document(env.DB,'/api/business'),
  ]);
  if (!catalog || !nomenclator || !business) return Response.json({error:'Catalogul nu este disponibil.'},{status:503});
  if (!business.configurator) return Response.json({error:'Configuratorul este dezactivat.'},{status:404});
  try { return Response.json(extras.evaluate(compatibility.evaluate(data.selection,catalog.products,data.cart || {},nomenclator),data.extras||{},catalog.products,data.cart||{},nomenclator)); }
  catch(error) { return Response.json({error:error.message},{status:400}); }
}
