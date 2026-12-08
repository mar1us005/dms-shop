(() => {
  const markup =
    '<div class="header-wrap"><header class="header"><div class="header-main"><button id="mobile-menu" type="button" aria-haspopup="dialog" aria-controls="catalog-dialog" aria-expanded="false"><span class="catalog-menu-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></span><span>Catalog</span><span class="catalog-popup-arrow" aria-hidden="true"></span></button><a class="brand" href="/" aria-label="DMS — Acasă"><img class="dms-logo" src="assets/brand/dms-logo-black-v1.svg" alt="DMS" width="79" height="36"></a><form id="search-form" role="search" action="catalog.html"><input id="search" name="q" type="search" placeholder="Caută un produs sau cod" aria-label="Caută produse"><button aria-label="Caută" type="submit"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button></form></div><div class="header-actions"><a class="header-account" href="account.html" aria-label="Intră în cont"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 19.2a6.5 6.5 0 0 1 13 0"/></svg><span class="header-action-label">Cont</span></a><button class="header-favorites" type="button" data-open-favorites aria-label="Deschide produsele favorite"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><span class="header-action-label">Favorite</span><span data-favorites-count hidden aria-hidden="true">0</span></button><a class="header-compare" href="compare.html" aria-label="Compară produse"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v17M8 21h8M4 7h16M6 7l-3 7m3-7 3 7M18 7l-3 7m3-7 3 7"/><path d="M3 14a3 3 0 0 0 6 0H3Zm12 0a3 3 0 0 0 6 0h-6Z"/></svg><span class="header-action-label">Comparare</span><span data-compare-count hidden aria-hidden="true">0</span></a><button class="cart-toggle" id="open-cart"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h2l3 12h11l2-8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span class="header-action-label">Coș</span> <span id="cart-count" hidden aria-hidden="true">0</span></button><nav class="dms-language-switch" data-language-switch aria-label="Limba / Язык"><a href="/?lang=ro" hreflang="ro" lang="ro" data-language="ro">RO</a><a href="/?lang=ru" hreflang="ru" lang="ru" data-language="ru">RU</a></nav></div></header><div class="dms-subnav"><nav class="dms-subnav-links" aria-label="Acces rapid"><a class="is-sale" href="catalog.html?offers=1"><span class="dms-subnav-tag" aria-hidden="true">%</span><span>Reduceri</span></a><a href="catalog.html?new=1"><span>Produse noi</span></a><a href="catalog.html?recommended=1"><span>PC-uri asamblate</span></a><a class="is-accent" href="bundles.html"><span class="dms-subnav-tag" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h16v4H4zM5 13v7h14v-7M12 9v11"/><path d="M12 9C10.5 5.5 7 5.5 7 7.5S10 9 12 9c2 0 5 .5 5-1.5S13.5 5.5 12 9"/></svg></span><span>Pachete și cadouri</span></a><a class="is-accent" href="configurator.html"><span class="dms-subnav-tag" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg></span><span>Configurator PC</span></a></nav><p class="dms-subnav-info"><a href="contact.html">Ridicare din showroom, fără taxă.</a><span>Luni–vineri, 09:00–18:00</span></p></div>\n<nav class="nav" hidden style="display:none" aria-label="Navigare principală"><a href="/" aria-current="page">Acasă</a><a href="catalog.html">Produse</a><a href="configurator.html">Configurator PC</a><a href="bundles.html">Pachete și cadouri</a><a href="#office">Contact</a><span class="nav-note">Română · MDL</span></nav></div>';
  window.DMSSharedHeader = () => {
    document.body.classList.add("shared-chrome");
    const host = document.getElementById("shop-header");
    if (host && !host.dataset.shared) {
      if (!host.querySelector('.header')) host.innerHTML = markup;
      host.dataset.shared = "1";
      const searchScript = document.createElement("script");
      searchScript.src = "interior-search.js";
      document.head.append(searchScript);
      const search = document.getElementById("search");
      search.value = new URLSearchParams(location.search).get("q") || "";
      document
        .getElementById("open-cart")
        .addEventListener("click", () => (location.href = "cart.html"));
      const favorite = host.querySelector("[data-open-favorites]");
      favorite.addEventListener(
        "click",
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          location.href = "favorite.html";
        },
        true,
      );
    }
    const actions = document.querySelector('.header-actions');
    if(actions) for(const selector of ['.header-compare','.header-favorites','.cart-toggle','.header-account','[data-language-switch]']){
      const action=actions.querySelector(selector);if(action&&action!==actions.lastElementChild)actions.append(action);
    }
    document
      .querySelector(".header-account")
      ?.setAttribute("href", "account.html");
    document
      .getElementById("mobile-menu")
      ?.setAttribute("aria-label", "Catalog");
    document
      .getElementById("open-cart")
      ?.setAttribute("aria-label", "Coșul meu");
    document.querySelectorAll('.header-actions > a,.header-actions > button').forEach(action=>{
      action.title=action.getAttribute('aria-label')||action.textContent.trim();
    });
  };
  document.addEventListener("DOMContentLoaded", window.DMSSharedHeader);
})();
/* Keep all three counters synchronized, including the homepage's existing markup. */
(() => {
  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch {
      return fallback;
    }
  };
  window.DMSHeaderSync = () => {
    const header = document.querySelector(".header");
    if (!header) return;
    const compare = header.querySelector(".header-compare");
    if (compare && !compare.querySelector("[data-compare-count]")) {
      const badge = document.createElement("span");
      badge.dataset.compareCount = "";
      badge.hidden = true;
      compare.append(badge);
    }
    const favorites = read("demotrade-favorites", []),
      selection = read("demotrade-compare", []),
      cart = read("demotrade-demo-cart", {}),
      bundles = read("dms-cart-bundles", {});
    const sum = (value) =>
      Object.values(value || {})
        .filter((n) => Number.isSafeInteger(n) && n > 0)
        .reduce((s, n) => s + n, 0);
    // Use the cart's normalization so its observer and this observer cannot fight
    // over different counts when old/corrupt storage contains invalid quantities.
    const legacy = Array.isArray(bundles)
      ? Object.fromEntries(
          bundles.filter((id) => typeof id === "string").map((id) => [id, 1]),
        )
      : bundles;
    const bundleQuantities =
      window.DMSBundleCart?.quantities() ||
      Object.fromEntries(
        Object.entries(legacy || {})
          .filter(
            ([id, n]) =>
              id.length > 0 &&
              id.length < 100 &&
              Number.isSafeInteger(n) &&
              n > 0 &&
              n <= 100,
          )
          .slice(0, 20),
      );
    const bundleSelection=read('dms-compare-bundles',[]),bundleCompareCount=Array.isArray(bundleSelection)?new Set(bundleSelection.filter(id=>typeof id==='string'&&id.length<100)).size:0;
    const dock=document.querySelector('.mobile-dock');dock?.querySelector('[data-dock=compare]')?.setAttribute('href',bundleCompareCount&&(!Array.isArray(selection)||!selection.length)?'compare.html?bundles=1':'compare.html');if(compare)compare.setAttribute('href',bundleCompareCount&&(!Array.isArray(selection)||!selection.length)?'compare.html?bundles=1':'compare.html');
    const counts = [
      [
        "[data-favorites-count]",
        Array.isArray(favorites)
          ? new Set(favorites.filter((n) => Number.isSafeInteger(n) && n > 0))
              .size + (Array.isArray(read('dms-favorite-bundles', [])) ? new Set(read('dms-favorite-bundles', []).filter(id=>typeof id==='string'&&id.length<100)).size : 0)
          : 0,
      ],
      [
        "[data-compare-count]",
        Array.isArray(selection)
          ? new Set(
              selection
                .filter((p) => p && Number.isSafeInteger(p.id) && p.id > 0)
                .map((p) => p.id),
            ).size + bundleCompareCount
          : 0,
      ],
      ["#cart-count", sum(cart) + sum(bundleQuantities) + (window.PCCart?.count()||0)],
    ];
    for (const [selector, count] of counts)
      for (const badge of [...header.querySelectorAll(selector), ...(dock && dock !== header ? dock.querySelectorAll(selector.replace("#cart-count", "[data-cart-count]")) : [])]) {
        const text = String(count);
        if (badge.textContent !== text) badge.textContent = text;
        if (badge.hidden !== (count === 0)) badge.hidden = count === 0;
        badge.setAttribute("aria-hidden", "true");
      }
  };
  document.addEventListener("DOMContentLoaded", () => {
    if (!document.querySelector('script[src*="contact-widget.js"]')) {
      const widget = document.createElement('script');
      widget.src = 'contact-widget.js?v=polish-20261015';
      document.body.append(widget);
    }
    // „Cumpără într-un clic” de pe cardurile de produs; o singură încărcare pe pagină.
    if (!document.querySelector('script[src*="one-click.js"]')) {
      const oneClick = document.createElement('script');
      oneClick.src = 'one-click.js?v=1';
      document.body.append(oneClick);
    }
    window.DMSHeaderSync();
    const header = document.querySelector(".header");
    if (!header) return;
    new MutationObserver(window.DMSHeaderSync).observe(header, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    new ResizeObserver(() =>
      document.documentElement.style.setProperty(
        "--dms-header-height",
        header.closest(".header-wrap").getBoundingClientRect().height + "px",
      ),
    ).observe(header);
    // Antetul pleacă la derulare în jos și revine la derulare în sus; rămâne cât timp un meniu e deschis sau căutarea are focus.
    const bar = document.getElementById("shop-header") || header.closest(".header-wrap");
    const root = document.documentElement;
    let lastY = window.scrollY, ticking = false;
    const busy = () =>
      document.querySelector("dialog[open]") ||
      (bar.contains(document.activeElement) && document.activeElement.matches("input,textarea,select"));
    const update = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY), dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      root.classList.toggle("dms-header-hidden", dy > 0 && y > bar.offsetHeight && !busy());
      lastY = y;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    bar.addEventListener("focusin", () => root.classList.remove("dms-header-hidden"));
    document.addEventListener("click", (e) => {
      if (e.target.closest?.("#mobile-menu,.dock-catalog")) root.classList.remove("dms-header-hidden");
    }, true);
  });
  window.addEventListener("storage", window.DMSHeaderSync);

  // Telefon: navigația stă jos, identică pe toate paginile. Plata rămâne fără distrageri.
  async function mountMobileDock() {
    if (document.querySelector(".mobile-dock") || !document.querySelector(".header") || /\/pay\.html$/.test(location.pathname)) return;
    await window.DMSI18n?.ready;
    const label = (text) => window.DMSI18n?.t(text) || text;
    const icon = (key) => window.DMSIcons.svg({ catalog: "grid", favorites: "heart" }[key] || key, 22);
    const link = (href, text, key, count = "") => '<a href="' + href + '" data-dock="' + key + '"' + (location.pathname.endsWith("/" + href) ? ' aria-current="page"' : "") + ">" + icon(key) + (count && '<b class="dock-count" ' + count + " hidden></b>") + "<span>" + label(text) + "</span></a>";
    const nav = document.createElement("nav");
    nav.className = "mobile-dock";
    nav.setAttribute("aria-label", label("Navigare rapidă"));
    nav.innerHTML = link("catalog.html", "Catalog", "catalog") + link("compare.html", "Comparare", "compare", "data-compare-count") + link("favorite.html", "Favorite", "favorites", "data-favorites-count") + link("cart.html", "Coș", "cart", "data-cart-count") + '<button type="button" class="dock-chat">' + icon("chat") + "<span>" + label("Chat") + "</span></button>";
    nav.querySelector(".dock-chat").addEventListener("click", () => document.querySelector(".dms-contact-launch")?.click());
    document.body.append(nav);
    const search = document.getElementById("search");
    if (search && matchMedia("(max-width:800px)").matches) search.placeholder = label("Caută produse");
    window.DMSHeaderSync();
  }
  document.addEventListener("DOMContentLoaded", mountMobileDock);
})();
