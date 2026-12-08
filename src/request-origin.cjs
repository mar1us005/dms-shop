'use strict';
// cloudOrigin is set by the internal Cloudflare request bridge, never by headers.
module.exports=(req,authority)=>req.cloudOrigin||`http://${authority}`;
