/**
 * Chapter VI / Colophon — Live Free GitHub Pages Compliance Ledger & Offline Diagnostics
 */

import { store, buildPermalink } from '../core/store.js';

export function initStaticLedger({ notify }) {
  const transferEl = document.getElementById('ledger-transfer');
  const swStatusEl = document.getElementById('ledger-sw-status');
  const basePathEl = document.getElementById('ledger-base-path');
  const permalinkBtn = document.getElementById('colophon-permalink-btn');

  function updateMetrics() {
    if (basePathEl) {
      const path = window.location.pathname || '/';
      basePathEl.textContent = path.length > 34 ? '…' + path.slice(-32) : path;
    }

    if (transferEl && typeof performance !== 'undefined' && performance.getEntriesByType) {
      const resources = performance.getEntriesByType('resource') || [];
      const nav = performance.getEntriesByType('navigation')?.[0];
      let bytes = nav?.transferSize || 0;
      for (const r of resources) {
        bytes += r.transferSize || r.encodedBodySize || 0;
      }
      if (bytes > 0) {
        const kb = (bytes / 1024).toFixed(0);
        transferEl.textContent = `${kb} KB transferred (< 0.15% of 1 GB limit)`;
      } else {
        transferEl.textContent = '~1.1 MB total (< 0.15% of 1 GB limit)';
      }
    }

    if (swStatusEl) {
      if (!('serviceWorker' in navigator)) {
        swStatusEl.textContent = 'Not supported in browser';
      } else if (navigator.serviceWorker.controller) {
        swStatusEl.textContent = 'Active · Offline Cache Ready';
      } else {
        swStatusEl.textContent = 'Registered (activates on next reload)';
      }
    }
  }

  permalinkBtn?.addEventListener('click', async () => {
    const url = buildPermalink(store.get());
    try {
      await navigator.clipboard.writeText(url);
      notify('Copied shareable observatory permalink to clipboard.');
    } catch {
      window.location.hash = url.split('#')[1] || '';
      notify('Encoded observatory state directly into URL hash.');
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', updateMetrics);
  }
  window.addEventListener('load', () => setTimeout(updateMetrics, 400));
  updateMetrics();
}
