// Compatibility entry point for existing launchers and local shortcuts.
require('./scripts/sync-storefront-chrome.cjs').sync();
if(process.env.DMS_CLOUD_TEST_URL)require('./cloudflare/test-server.cjs');
else{
 require('./src/google-local-config.cjs')();
 require('./src/accent-local-config.cjs')();
 const app=require('./src/server.cjs')();
 require('node:http').createServer(app.handler).listen(app.port,app.host,()=>console.log(`DemoTrade: http://127.0.0.1:${app.port}`));
}
