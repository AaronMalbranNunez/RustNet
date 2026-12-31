(() => {
    const innerWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    const scrollWidth = document.documentElement ? document.documentElement.scrollWidth : innerWidth;
    const selOf = (el) => {
      if (!el || !el.tagName) return 'el';
      let s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id;
      else if (el.className && typeof el.className === 'string') {
        const cls = el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2);
        if (cls.length) s += '.' + cls.join('.');
      }
      return s;
    };
    const overflow = [];
    const seen = new Set();
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      if (overflow.length >= 40) break;
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'meta' || tag === 'link') continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > innerWidth + 2) {
        const selector = selOf(el);
        const key = selector + ':' + Math.round(rect.right);
        if (seen.has(key)) continue;
        seen.add(key);
        const overflowPx = Math.round(rect.right - innerWidth);
        overflow.push({
          selector,
          label: (el.innerText || el.getAttribute('aria-label') || selector).trim().slice(0, 48),
          detail: 'right ' + Math.round(rect.right) + 'px > viewport ' + innerWidth + 'px (+' + overflowPx + 'px)',
          rightPx: Math.round(rect.right),
          overflowPx,
          viewportWidth: innerWidth,
        });
      }
    }
    return { innerWidth, scrollWidth, overflow };
  })();