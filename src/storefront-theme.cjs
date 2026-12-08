// Small render-blocking stylesheet: current public theme before first paint.
// Whitelisted values only; never contains customer data or private settings.
module.exports = function themeCss(content, business) {
  const defaults = {action:'#D60918',secondary:'#202024',surface:'#FAFAFA'};
  const color = key => /^#[a-f0-9]{6}$/i.test(content.theme?.[key]) ? content.theme[key] : defaults[key];
  const fonts = {Inter:'Inter, system-ui, sans-serif',Arial:'Arial, sans-serif',Georgia:'Georgia, serif','system-ui':'system-ui, sans-serif'};
  let css = ':is(#storefront-theme,body.cms-theme){--home-action:'+color('action')+';--home-secondary:'+color('secondary')+';--home-surface:'+color('surface')+';font-family:'+(fonts[business.font]||fonts.Inter)+'}';
  if(content.theme?.motion === false) css += 'html{scroll-behavior:auto!important}body.cms-theme *,body.cms-theme *::before,body.cms-theme *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}';
  for(const [key,selector] of Object.entries(content.sections||{})) if(content.visible?.[key]===false) css += 'body.dms-home '+selector+'{display:none!important}';
  if(!business.configurator) css += 'a[href*="configurator.html"],.rail-build{display:none!important}';
  if(!business.bundles) css += 'a[href*="bundles.html"],#home-bundle-section,#rail-bundles{display:none!important}';
  if(!business.mascots) css += '[src*="/mascot/"]{display:none!important}';
  return css;
};
