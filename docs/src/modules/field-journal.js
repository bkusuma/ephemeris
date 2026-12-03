/**
 * Chapter V — Local-First Field Observer's Journal & "Visible Tonight" Celestial Catalog
 * Persists 100% locally in IndexedDB (with localStorage fallback) — zero backend, zero tracking.
 */

import { DEEP_SKY_OBJECTS } from '../data/deep-sky.js';
import { dateToJD, equatorialToHorizontal } from '../core/astronomy.js';
import { store, journalDB } from '../core/store.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function initFieldJournal({ notify, onLocateOnSky }) {
  const searchInput = document.getElementById('catalog-search');
  const typeSelect = document.getElementById('catalog-type-filter');
  const visibleOnlyBtn = document.getElementById('catalog-visible-only');
  const catalogTbody = document.getElementById('catalog-tbody');
  const progressText = document.getElementById('catalog-progress-text');

  const formEl = document.getElementById('journal-form');
  const targetInput = document.getElementById('journal-target');
  const instrumentInput = document.getElementById('journal-instrument');
  const seeingSelect = document.getElementById('journal-seeing');
  const notesInput = document.getElementById('journal-notes');
  const entriesListEl = document.getElementById('journal-entries');
  const exportJsonBtn = document.getElementById('journal-export-json');
  const exportMdBtn = document.getElementById('journal-export-md');
  const exportCsvBtn = document.getElementById('journal-export-csv');
  const importInput = document.getElementById('journal-import-input');

  let visibleOnly = false;
  let entries = [];
  let observedSet = journalDB.getObservedSet();

  function renderCatalog() {
    if (!catalogTbody) return;
    const st = store.get();
    const jd = dateToJD(st.simTimeMs);
    const query = (searchInput?.value || '').trim().toLowerCase();
    const typeFilter = typeSelect?.value || 'all';

    const enriched = DEEP_SKY_OBJECTS.map(obj => {
      const hor = equatorialToHorizontal(obj.ra, obj.dec, jd, st.lat, st.lon);
      return { ...obj, alt: hor.alt, az: hor.az, observed: observedSet.has(obj.id) };
    });

    const filtered = enriched.filter(obj => {
      if (visibleOnly && obj.alt < 10) return false;
      if (typeFilter !== 'all' && !obj.type.toLowerCase().includes(typeFilter)) return false;
      if (query) {
        const hay = `${obj.id} ${obj.name} ${obj.type} ${obj.con} ${obj.notes}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    // Sort highest above horizon first
    filtered.sort((a, b) => b.alt - a.alt);

    if (progressText) {
      const pct = Math.round((observedSet.size / DEEP_SKY_OBJECTS.length) * 100);
      progressText.textContent = `${observedSet.size} / ${DEEP_SKY_OBJECTS.length} logged (${pct}%) · Showing ${filtered.length}`;
    }

    if (filtered.length === 0) {
      catalogTbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:1.5rem;">No objects match the current sky filter. Try disabling “Above 10° Now” or clearing the search query.</td></tr>`;
      return;
    }

    catalogTbody.innerHTML = filtered.slice(0, 30).map(obj => {
      const isUp = obj.alt >= 10;
      const altBadge = isUp
        ? `<span class="status-badge status-badge--up">▲ ${obj.alt.toFixed(0)}°</span>`
        : `<span class="status-badge status-badge--set">${obj.alt >= 0 ? `Low ${obj.alt.toFixed(0)}°` : 'Below'}</span>`;
      return `
        <tr>
          <td>
            <label style="display:inline-flex;align-items:center;gap:0.45rem;cursor:pointer;">
              <input type="checkbox" data-check-obs="${obj.id}" ${obj.observed ? 'checked' : ''} aria-label="Mark ${escapeHtml(obj.id)} observed" />
              <strong class="mono">${escapeHtml(obj.id)}</strong>
            </label>
          </td>
          <td>
            <div style="font-weight:500;">${escapeHtml(obj.name)}</div>
            <div style="font-size:0.75rem;color:var(--ink-muted);">${escapeHtml(obj.type)} · ${escapeHtml(obj.con)}</div>
          </td>
          <td class="mono">${obj.mag.toFixed(1)}m</td>
          <td class="mono">${obj.distLy >= 1e6 ? `${(obj.distLy / 1e6).toFixed(1)}M ly` : `${obj.distLy.toLocaleString()} ly`}</td>
          <td>${altBadge}</td>
          <td style="text-align:right;white-space:nowrap;">
            <button type="button" class="btn btn--sm btn--ghost" data-prefill-id="${obj.id}" data-prefill-name="${escapeHtml(obj.id + ' — ' + obj.name)}">Log</button>
            ${obj.alt >= 0 ? `<button type="button" class="btn btn--sm btn--ghost" data-locate-sky="${obj.id}">Sky</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');
  }

  catalogTbody?.addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-check-obs]');
    if (!cb) return;
    observedSet = journalDB.toggleObserved(cb.dataset.checkObs);
    renderCatalog();
  });

  catalogTbody?.addEventListener('click', (e) => {
    const logBtn = e.target.closest('[data-prefill-id]');
    if (logBtn) {
      prefillTarget({ id: logBtn.dataset.prefillId, name: logBtn.dataset.prefillName });
      return;
    }
    const skyBtn = e.target.closest('[data-locate-sky]');
    if (skyBtn) {
      onLocateOnSky?.(skyBtn.dataset.locateSky);
    }
  });

  searchInput?.addEventListener('input', renderCatalog);
  typeSelect?.addEventListener('change', renderCatalog);
  visibleOnlyBtn?.addEventListener('click', () => {
    visibleOnly = !visibleOnly;
    visibleOnlyBtn.setAttribute('aria-pressed', String(visibleOnly));
    renderCatalog();
  });

  async function loadAndRenderEntries() {
    entries = await journalDB.getAll();
    renderEntries();
  }

  function renderEntries() {
    if (!entriesListEl) return;
    if (entries.length === 0) {
      entriesListEl.innerHTML = `<p style="color:var(--ink-muted);font-size:0.86rem;">No observing sessions recorded yet. Log a celestial target using the form above.</p>`;
      return;
    }

    entriesListEl.innerHTML = entries.map(e => {
      const stars = '★'.repeat(Math.max(1, Math.min(5, e.seeing))) + '☆'.repeat(Math.max(0, 5 - e.seeing));
      const dtDisplay = (e.dateIso || '').replace('T', ' ').slice(0, 16) + ' UTC';
      return `
        <article class="journal-entry">
          <div class="journal-entry-head">
            <span class="journal-entry-title">${escapeHtml(e.objectName)}</span>
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <span class="journal-entry-meta">${escapeHtml(dtDisplay)}</span>
              <button type="button" class="btn btn--sm btn--ghost" data-delete-entry="${escapeHtml(e.id)}" aria-label="Delete log entry">Remove</button>
            </div>
          </div>
          <div class="journal-entry-meta">
            ${escapeHtml(e.location)} · ${escapeHtml(e.instrument)} · Bortle ${e.bortle} · Seeing ${stars}
          </div>
          ${e.notes ? `<p class="journal-entry-notes">${escapeHtml(e.notes)}</p>` : ''}
        </article>
      `;
    }).join('');
  }

  entriesListEl?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-entry]');
    if (!btn) return;
    await journalDB.remove(btn.dataset.deleteEntry);
    await loadAndRenderEntries();
    notify('Removed observing log entry from local storage.');
  });

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const objectName = targetInput?.value.trim();
    if (!objectName) return;
    const st = store.get();
    const matchedObj = DEEP_SKY_OBJECTS.find(
      o => objectName.toUpperCase().startsWith(o.id.toUpperCase())
    );
    await journalDB.put({
      objectId: matchedObj?.id || '',
      objectName,
      dateIso: new Date(st.simTimeMs).toISOString(),
      location: st.locationName,
      instrument: instrumentInput?.value.trim() || 'Unaided Eye',
      seeing: Number(seeingSelect?.value || 4),
      bortle: st.bortle,
      notes: notesInput?.value.trim() || ''
    });
    if (matchedObj && !observedSet.has(matchedObj.id)) {
      observedSet = journalDB.toggleObserved(matchedObj.id);
      renderCatalog();
    }
    if (targetInput) targetInput.value = '';
    if (notesInput) notesInput.value = '';
    await loadAndRenderEntries();
    notify(`Saved “${objectName}” to your local IndexedDB Field Journal.`);
  });

  function prefillTarget({ id, name }) {
    if (targetInput) {
      targetInput.value = name || id;
      targetInput.focus();
    }
    const sec = document.getElementById('chapter-journal');
    sec?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    notify(`Ready to log ${name || id} in your Field Journal.`);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = filename;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportJsonBtn?.addEventListener('click', () => {
    const payload = {
      schema: 'ephemeris.field-journal.v1',
      exportedAt: new Date().toISOString(),
      observedIds: [...observedSet],
      entries
    };
    downloadFile(`ephemeris-journal-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
    notify('Exported complete Field Journal & checklist backup (JSON).');
  });

  exportMdBtn?.addEventListener('click', () => {
    const lines = [
      '# EPHEMERIS — Field Observer’s Journal',
      `_Exported ${new Date().toISOString()} · ${entries.length} Sessions · ${observedSet.size}/${DEEP_SKY_OBJECTS.length} Catalog Objects Logged_`,
      ''
    ];
    for (const e of entries) {
      lines.push(`## ${e.objectName}`);
      lines.push(`- **Date (UTC):** ${e.dateIso}`);
      lines.push(`- **Observatory:** ${e.location} (Bortle ${e.bortle})`);
      lines.push(`- **Instrument:** ${e.instrument} · **Seeing:** ${e.seeing}/5`);
      if (e.notes) lines.push(`\n${e.notes}`);
      lines.push('');
    }
    downloadFile(`ephemeris-journal-${new Date().toISOString().slice(0, 10)}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    notify('Exported Field Journal Monograph (Markdown).');
  });

  exportCsvBtn?.addEventListener('click', () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['DateUTC', 'Object', 'Location', 'Bortle', 'Instrument', 'Seeing', 'Notes'].join(','),
      ...entries.map(e => [q(e.dateIso), q(e.objectName), q(e.location), e.bortle, q(e.instrument), e.seeing, q(e.notes)].join(','))
    ];
    downloadFile(`ephemeris-journal-${new Date().toISOString().slice(0, 10)}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
    notify('Exported Field Journal table (CSV).');
  });

  importInput?.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.entries)) {
        await journalDB.replaceAll(parsed.entries);
      }
      if (Array.isArray(parsed.observedIds)) {
        observedSet = journalDB.setObservedList(parsed.observedIds);
      }
      await loadAndRenderEntries();
      renderCatalog();
      notify(`Imported ${parsed.entries?.length || 0} sessions cleanly.`);
    } catch {
      notify('Could not import file — expected a valid EPHEMERIS JSON backup.');
    } finally {
      importInput.value = '';
    }
  });

  store.subscribe((_st, patch) => {
    if ('lat' in patch || 'lon' in patch || 'simTimeMs' in patch) {
      renderCatalog();
    }
  });

  renderCatalog();
  loadAndRenderEntries();

  return { prefillTarget, renderCatalog };
}
