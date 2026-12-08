import {storefrontFetch} from './full-worker.mjs';
export {DMSStore} from './store-object.mjs';
// The public build has no migration/test dispatcher, even if a temporary
// credential were accidentally left in the account configuration.
export default {fetch(request,env){
  if(/^\/__(?:migration|test)(?:\/|$)/.test(new URL(request.url).pathname))return new Response('Not found',{status:404});
  return storefrontFetch(request,env);
}};
