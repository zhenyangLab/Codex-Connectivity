'use strict';

// Node's environment proxy support configures global agents. Some WebSocket
// clients pass their own createConnection callback, which makes Node skip the
// global agent unless the request also supplies an explicit agent. This
// process-local preload adds an env-aware agent only to external WebSocket
// upgrade requests launched by the Codex Connectivity shortcut.
(() => {
  if (process.env.GOD_NODE_WS_PROXY_HOOK !== '1' || process.env.NODE_USE_ENV_PROXY !== '1') {
    return;
  }

  const http = require('node:http');
  const https = require('node:https');

  function headerValue(headers, name) {
    if (!headers) return '';
    const expected = name.toLowerCase();
    if (Array.isArray(headers)) {
      for (let i = 0; i + 1 < headers.length; i += 2) {
        if (String(headers[i]).toLowerCase() === expected) return String(headers[i + 1]);
      }
      return '';
    }
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === expected) {
        return Array.isArray(value) ? value.join(',') : String(value);
      }
    }
    return '';
  }

  function isWebSocketUpgrade(headers) {
    const upgrade = headerValue(headers, 'upgrade').trim().toLowerCase();
    const connection = headerValue(headers, 'connection')
      .split(',')
      .map((value) => value.trim().toLowerCase());
    return upgrade === 'websocket' && connection.includes('upgrade');
  }

  function isLoopback(host) {
    let value = String(host || '').toLowerCase();
    if (value.startsWith('[')) value = value.slice(1, value.indexOf(']'));
    else if ((value.match(/:/g) || []).length === 1) value = value.replace(/:\d+$/, '');
    return value === 'localhost' || value.endsWith('.localhost') || value === '::1' || value.startsWith('127.');
  }

  function hasProxy(protocol) {
    if (protocol === 'https:') {
      return Boolean(process.env.HTTPS_PROXY || process.env.https_proxy || process.env.ALL_PROXY || process.env.all_proxy);
    }
    return Boolean(process.env.HTTP_PROXY || process.env.http_proxy || process.env.ALL_PROXY || process.env.all_proxy);
  }

  function patchRequest(module, protocol) {
    const originalRequest = module.request;
    const proxyAgent = new module.Agent({ proxyEnv: process.env });

    module.request = function requestWithWebSocketProxy(...args) {
      let optionsIndex = 0;
      if (typeof args[0] === 'string' || args[0] instanceof URL) {
        optionsIndex = 1;
        if (args.length <= optionsIndex || args[optionsIndex] == null || typeof args[optionsIndex] === 'function') {
          args.splice(optionsIndex, 0, {});
        }
      }

      const suppliedOptions = args[optionsIndex];
      if (!suppliedOptions || typeof suppliedOptions !== 'object') {
        return originalRequest.apply(this, args);
      }

      if (
        suppliedOptions.agent == null &&
        typeof suppliedOptions.createConnection === 'function' &&
        isWebSocketUpgrade(suppliedOptions.headers) &&
        !isLoopback(suppliedOptions.hostname || suppliedOptions.host) &&
        hasProxy(protocol)
      ) {
        args[optionsIndex] = { ...suppliedOptions, agent: proxyAgent };
      }

      return originalRequest.apply(this, args);
    };
  }

  patchRequest(http, 'http:');
  patchRequest(https, 'https:');
})();
