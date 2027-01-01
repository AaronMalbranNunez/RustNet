(() => {
    if (window.__rustnetAuditHooked) return;
    window.__rustnetAuditHooked = true;

    const MAX_ERRORS = 100;
    const MAX_NET = 150;
    const state = (window.__rustnetAuditState = {
      errors: [],
      network: [],
    });

    const hostNow = (location.hostname || '').toLowerCase();
    const isGoogleCore =
      hostNow === 'google.com' ||
      /^www\.google\.[a-z.]+$/.test(hostNow) ||
      /^accounts\.google\.[a-z.]+$/.test(hostNow) ||
      hostNow === 'mail.google.com' ||
      hostNow === 'recaptcha.net' ||
      hostNow.endsWith('.recaptcha.net') ||
      hostNow === 'gstatic.com' ||
      hostNow.endsWith('.gstatic.com');
    if (isGoogleCore) return;

    const nowTime = () => {
      const d = new Date();
      return d.toTimeString().slice(0, 8);
    };

    const pushError = (item) => {
      state.errors.unshift({ ...item, timestamp: nowTime() });
      if (state.errors.length > MAX_ERRORS) state.errors.length = MAX_ERRORS;
    };

    const pushNet = (item) => {
      state.network.unshift({ ...item, timestamp: nowTime() });
      if (state.network.length > MAX_NET) state.network.length = MAX_NET;
    };

    const isExtErr = (v) => /(chrome|moz|safari-web|edge)-extension:\/\//i.test(String(v || ''));

    window.addEventListener('error', (ev) => {
      if (isExtErr(ev && ev.filename) || isExtErr(ev && ev.error && ev.error.stack)) return;
      const msg = ev && ev.message ? String(ev.message) : 'Runtime script error';
      const src = ev && ev.filename ? String(ev.filename) + (ev.lineno ? ':' + ev.lineno : '') : '';
      pushError({ kind: 'error', message: msg, source: src });
    });

    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev && ev.reason;
      if (isExtErr(reason && reason.stack) || isExtErr(reason)) return;
      const msg = reason && reason.message ? String(reason.message) : String(reason || 'Unhandled rejection');
      pushError({ kind: 'unhandledrejection', message: msg });
    });

    // Wrap window.fetch safely (handles getter-only descriptors)
    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
      const canOverride = !desc || desc.writable || desc.configurable;
      if (canOverride && typeof window.fetch === 'function') {
        const origFetch = window.fetch.bind(window);
        const wrappedFetch = async function (...args) {
          const start = performance.now();
          const req = args[0];
          const init = args[1] || {};
          const url = typeof req === 'string' ? req : (req && req.url) ? String(req.url) : '';
          const method = String((init && init.method) || (req && req.method) || 'GET').toUpperCase();
          try {
            const res = await origFetch(...args);
            const durationMs = Math.round(performance.now() - start);
            let payloadBytes = Number(res.headers && res.headers.get ? res.headers.get('content-length') : 0) || 0;
            if (!payloadBytes && res.clone && res.status !== 204 && res.type !== 'opaque') {
              res.clone().text().then((txt) => {
                const entry = state.network.find((n) => n.url === url && n.method === method && !n.payloadBytes);
                if (entry && txt) entry.payloadBytes = txt.length;
              }).catch(() => {});
            }
            pushNet({
              kind: 'fetch',
              url,
              method,
              status: res.status || 0,
              ok: Boolean(res.ok),
              durationMs,
              payloadBytes,
            });
            if (res.status >= 400) {
              pushError({ kind: 'fetch', message: method + ' ' + url + ' → ' + res.status, source: url, status: res.status });
            }
            return res;
          } catch (err) {
            const durationMs = Math.round(performance.now() - start);
            const msg = String((err && err.message) || err || 'Network error');
            pushNet({
              kind: 'fetch',
              url,
              method,
              status: 0,
              ok: false,
              durationMs,
              payloadBytes: 0,
              error: msg,
            });
            pushError({ kind: 'fetch', message: method + ' ' + url + ' → ' + msg, source: url, status: 0 });
            throw err;
          }
        };
        if (desc && !desc.writable && desc.configurable) {
          Object.defineProperty(window, 'fetch', {
            value: wrappedFetch,
            configurable: true,
            writable: true,
            enumerable: Boolean(desc.enumerable),
          });
        } else {
          window.fetch = wrappedFetch;
        }
      }
    } catch {}

    // Wrap XMLHttpRequest
    if (typeof window.XMLHttpRequest === 'function') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (method, url, ...rest) {
        this.__rnMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || ''), start: 0 };
        return origOpen.call(this, method, url, ...rest);
      };
      XMLHttpRequest.prototype.send = function (...args) {
        const meta = this.__rnMeta;
        if (meta) {
          meta.start = performance.now();
          this.addEventListener('loadend', () => {
            const durationMs = Math.round(performance.now() - meta.start);
            const status = this.status || 0;
            let payloadBytes = 0;
            try {
              const cl = this.getResponseHeader('content-length');
              payloadBytes = cl ? Number(cl) || 0 : (typeof this.responseText === 'string' ? this.responseText.length : 0);
            } catch {}
            pushNet({
              kind: 'xhr',
              url: meta.url,
              method: meta.method,
              status,
              ok: status >= 200 && status < 400,
              durationMs,
              payloadBytes,
            });
            if (status === 0 || status >= 400) {
              pushError({
                kind: 'xhr',
                message: meta.method + ' ' + meta.url + ' → ' + (status || 'Network error'),
                source: meta.url,
                status,
              });
            }
          });
        }
        return origSend.apply(this, args);
      };
    }
  })();