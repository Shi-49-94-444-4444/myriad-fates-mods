// Cập Nhật Mod Hàng Loạt — Mod độc lập 100% chỉ đọc (không khóa Tỉ thí)
// Hỗ trợ Kiểm tất cả, Cập nhật tất cả, Tự động cập nhật (Bật/Tắt) cho mọi mod cài từ link (nội bộ lẫn mod ngoài)
// và Gán link cập nhật cho mod cài từ tệp ngay trong màn hình Mods.

import {
  MOD_ID,
  readAllStoredMods,
  readUrlInstalledMods,
  checkUrlModsForUpdates,
  installUpdatedModRecord,
  attachUrlToInstalledMod,
  isAutoUpdateEnabled,
  setAutoUpdateEnabled,
  getSessionAutoKey,
} from './lib/updater_core.js';

const ICON_REFRESH =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>' +
  '<path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>' +
  '</svg>';

const ICON_DOWNLOAD =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>' +
  '</svg>';

function formatBytes(n) {
  const v = Number(n) || 0;
  if (v <= 0) return '';
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${Math.round(v / 1024)} KB`;
  return `${(v / (1024 * 1024)).toFixed(1)} MB`;
}

function showReloadBanner(updatedList, tt) {
  if (typeof document === 'undefined' || !document.body || !updatedList.length) return;
  document.querySelectorAll('.vk-auto-banner').forEach((n) => n.remove());

  const bar = document.createElement('div');
  bar.className = 'vk-auto-banner';
  const names = updatedList.slice(0, 3).map((x) => `${x.name} ${x.version}`).join(', ');
  const more = updatedList.length > 3 ? ` và ${updatedList.length - 3} mod khác` : '';

  const txt = document.createElement('span');
  txt.className = 'vk-auto-txt';
  txt.textContent = `Đã tự cập nhật ${updatedList.length} mod (${names}${more}). Tải lại để áp dụng.`;

  const btnReload = document.createElement('button');
  btnReload.type = 'button';
  btnReload.className = 'vk-upd-btn is-primary';
  btnReload.textContent = 'Tải lại';
  btnReload.onclick = () => location.reload();

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'vk-upd-btn';
  btnClose.textContent = 'Để sau';
  btnClose.onclick = () => bar.remove();

  bar.append(txt, btnReload, btnClose);
  document.body.append(bar);
  try {
    tt?.ui?.toast?.(`Đã tự cập nhật ${updatedList.length} mod mới — bấm Tải lại để áp dụng.`);
  } catch {}
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__vkBatchModUpdaterV2) return;
    window.__vkBatchModUpdaterV2 = true;

    const state = {
      busy: false,
      trackedCount: null,
      fileModCount: 0,
      lastCheck: null,
      updatedCount: 0,
      showDetails: false,
      showLinkPanel: false,
      statusText: '',
    };

    let barEl = null;

    const refreshCounts = async () => {
      try {
        const all = await readAllStoredMods();
        const urlMods = all.filter((m) => m && m.source === 'url' && m.url);
        const fileMods = all.filter((m) => m && m.source !== 'url');
        state.trackedCount = urlMods.length;
        state.fileModCount = fileMods.length;
        renderBar();
      } catch {}
    };

    const renderBar = () => {
      if (!barEl || !barEl.isConnected) return;
      const btnCheck = barEl.querySelector('.vk-upd-check');
      const btnUpdate = barEl.querySelector('.vk-upd-apply');
      const btnReload = barEl.querySelector('.vk-upd-reload');
      const btnLink = barEl.querySelector('.vk-upd-link-toggle');
      const sw = barEl.querySelector('.vk-upd-sw');
      const st = barEl.querySelector('.vk-upd-status');
      const detailBox = barEl.querySelector('.vk-upd-details');
      const linkBox = barEl.querySelector('.vk-upd-link-panel');
      const autoOn = isAutoUpdateEnabled();

      if (btnCheck) btnCheck.disabled = state.busy;
      if (btnUpdate) {
        const n = state.lastCheck?.outdated?.length || 0;
        btnUpdate.disabled = state.busy || (state.lastCheck !== null && n === 0);
        btnUpdate.className = `vk-upd-btn vk-upd-apply${n > 0 ? ' is-primary' : ''}`;
        btnUpdate.innerHTML = `${ICON_DOWNLOAD} <span>${n > 0 ? `Cập nhật tất cả (${n})` : 'Cập nhật tất cả'}</span>`;
      }
      if (btnReload) btnReload.hidden = state.updatedCount <= 0;
      if (btnLink) {
        btnLink.hidden = state.fileModCount <= 0;
        btnLink.textContent = state.showLinkPanel ? 'Ẩn gán link' : `Gán link (${state.fileModCount})`;
      }
      if (sw) {
        sw.classList.toggle('on', autoOn);
        sw.setAttribute('aria-checked', String(autoOn));
      }
      if (st) {
        if (state.statusText) {
          st.textContent = state.statusText;
        } else if (state.trackedCount !== null) {
          st.textContent = state.trackedCount > 0
            ? `Đang theo dõi ${state.trackedCount} mod cài từ link${autoOn ? ' · Tự động cập nhật đang bật' : ''}`
            : 'Chưa có mod cài từ link. Cài từ link hoặc bấm Gán link để theo dõi cập nhật.';
        } else {
          st.textContent = 'Kiểm và cập nhật một lần cho mọi mod cài từ link';
        }
      }

      if (detailBox) {
        detailBox.replaceChildren();
        const chk = state.lastCheck;
        const hasEntries = chk && (chk.outdated.length > 0 || chk.errors.length > 0);
        detailBox.hidden = !hasEntries;
        if (hasEntries) {
          for (const item of chk.outdated) {
            const row = document.createElement('div');
            row.className = 'vk-upd-item is-new';
            const sizeTxt = formatBytes(item.downloadSize);
            row.textContent = `${item.record.name}: ${item.record.version || '?'} → ${item.remoteVersion}${sizeTxt ? ` (${sizeTxt})` : ''}`;
            detailBox.append(row);
          }
          for (const err of chk.errors) {
            const row = document.createElement('div');
            row.className = 'vk-upd-item is-err';
            row.textContent = `${err.record.name}: ${err.message}`;
            detailBox.append(row);
          }
        }
      }

      if (linkBox) {
        linkBox.hidden = !state.showLinkPanel || state.fileModCount <= 0;
        if (!linkBox.hidden) {
          void populateLinkPanel(linkBox);
        }
      }
    };

    const populateLinkPanel = async (linkBox) => {
      try {
        const all = await readAllStoredMods();
        const fileMods = all.filter((m) => m && m.source !== 'url');
        linkBox.replaceChildren();
        if (!fileMods.length) {
          linkBox.hidden = true;
          return;
        }
        const hint = document.createElement('div');
        hint.className = 'vk-upd-link-hint';
        hint.textContent = 'Gán link .zip hoặc .js cho mod cài từ tệp để đưa vào danh sách Kiểm tất cả / Cập nhật tất cả:';
        linkBox.append(hint);

        for (const m of fileMods) {
          const r = document.createElement('div');
          r.className = 'vk-upd-link-row';
          const nm = document.createElement('span');
          nm.className = 'vk-upd-link-name';
          nm.textContent = `${m.name || m.id} (${m.version || '?'})`;
          const inp = document.createElement('input');
          inp.type = 'url';
          inp.className = 'vk-upd-link-inp';
          inp.placeholder = 'Dán link .zip hoặc .js của mod này…';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'vk-upd-btn';
          btn.textContent = 'Gán link';
          btn.onclick = async () => {
            btn.disabled = true;
            try {
              await attachUrlToInstalledMod(m.id, inp.value);
              state.lastCheck = null;
              state.statusText = `Đã gán link cập nhật cho ${m.name || m.id}. Bấm Kiểm tất cả để kiểm tra.`;
              await refreshCounts();
            } catch (err) {
              state.statusText = `Chưa gán được link: ${err?.message || err}`;
              renderBar();
            } finally {
              btn.disabled = false;
            }
          };
          r.append(nm, inp, btn);
          linkBox.append(r);
        }
      } catch {}
    };

    const runCheckAll = async () => {
      if (state.busy) return null;
      state.busy = true;
      state.statusText = 'Đang kiểm bản mới cho mọi mod cài từ link…';
      renderBar();
      try {
        const recs = await readUrlInstalledMods();
        state.trackedCount = recs.length;
        if (!recs.length) {
          state.lastCheck = { total: 0, outdated: [], upToDate: [], errors: [] };
          state.busy = false;
          state.statusText = 'Chưa có mod nào cài từ link (hãy cài từ link hoặc bấm Gán link).';
          renderBar();
          return state.lastCheck;
        }
        const res = await checkUrlModsForUpdates(recs);
        state.lastCheck = res;
        state.busy = false;
        if (res.outdated.length) {
          state.statusText = `Có ${res.outdated.length}/${res.total} mod có bản mới${res.errors.length ? ` · ${res.errors.length} lỗi kết nối` : ''}.`;
        } else if (res.errors.length) {
          state.statusText = `${res.upToDate.length} mod đã mới nhất · ${res.errors.length} link lỗi kết nối.`;
        } else {
          state.statusText = `Tất cả ${res.total} mod cài từ link đều đã ở bản mới nhất.`;
        }
        renderBar();
        return res;
      } catch (err) {
        state.busy = false;
        state.statusText = `Lỗi kiểm bản mới: ${err?.message || err}`;
        renderBar();
        return null;
      }
    };

    const runUpdateAll = async () => {
      if (state.busy) return;
      let checkRes = state.lastCheck;
      if (!checkRes || !checkRes.outdated.length) {
        checkRes = await runCheckAll();
      }
      if (!checkRes || !checkRes.outdated.length) return;

      state.busy = true;
      const queue = [...checkRes.outdated];
      const done = [];
      const failed = [];
      renderBar();

      try {
        for (let i = 0; i < queue.length; i++) {
          const item = queue[i];
          state.statusText = `Đang cập nhật ${i + 1}/${queue.length}: ${item.record.name}…`;
          renderBar();
          try {
            const saved = await installUpdatedModRecord(item);
            done.push(saved);
          } catch (err) {
            failed.push(`${item.record.name} (${err?.message || err})`);
          }
        }

        if (done.length) {
          state.updatedCount += done.length;
          state.lastCheck = {
            ...checkRes,
            outdated: checkRes.outdated.filter((x) => !done.some((d) => d.id === x.record.id)),
            upToDate: [...checkRes.upToDate, ...done],
          };
          state.statusText = failed.length
            ? `Đã cập nhật ${done.length} mod (${failed.length} lỗi). Bấm Tải lại để áp dụng.`
            : `Đã cập nhật xong ${done.length} mod. Bấm Tải lại để áp dụng.`;
          try {
            tt?.ui?.toast?.(`Đã cập nhật ${done.length} mod — bấm Tải lại để áp dụng.`);
          } catch {}
        } else if (failed.length) {
          state.statusText = `Chưa cập nhật được: ${failed[0]}`;
        }
      } finally {
        state.busy = false;
        renderBar();
      }
    };

    const mountBarIfNeeded = () => {
      const toolbar = document.querySelector('.mod-hang-cu');
      if (!toolbar || !toolbar.parentElement) return;
      if (toolbar.parentElement.querySelector('.vk-upd-bar')) return;

      const bar = document.createElement('div');
      bar.className = 'vk-upd-bar';

      const topRow = document.createElement('div');
      topRow.className = 'vk-upd-top';

      const left = document.createElement('div');
      left.className = 'vk-upd-actions';

      const btnCheck = document.createElement('button');
      btnCheck.type = 'button';
      btnCheck.className = 'vk-upd-btn vk-upd-check';
      btnCheck.innerHTML = `${ICON_REFRESH} <span>Kiểm tất cả</span>`;
      btnCheck.onclick = () => void runCheckAll();

      const btnUpdate = document.createElement('button');
      btnUpdate.type = 'button';
      btnUpdate.className = 'vk-upd-btn vk-upd-apply';
      btnUpdate.innerHTML = `${ICON_DOWNLOAD} <span>Cập nhật tất cả</span>`;
      btnUpdate.onclick = () => void runUpdateAll();

      const btnReload = document.createElement('button');
      btnReload.type = 'button';
      btnReload.className = 'vk-upd-btn is-primary vk-upd-reload';
      btnReload.textContent = 'Tải lại';
      btnReload.hidden = state.updatedCount <= 0;
      btnReload.onclick = () => location.reload();

      const btnLink = document.createElement('button');
      btnLink.type = 'button';
      btnLink.className = 'vk-upd-btn vk-upd-link-toggle';
      btnLink.hidden = true;
      btnLink.onclick = () => {
        state.showLinkPanel = !state.showLinkPanel;
        renderBar();
      };

      const autoWrap = document.createElement('label');
      autoWrap.className = 'vk-upd-auto';
      autoWrap.title = 'Khi bật, mỗi lần mở game sẽ tự kiểm và tải sẵn bản mới cho mọi mod cài từ link';
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.className = 'mod-sw vk-upd-sw';
      sw.onclick = (ev) => {
        ev.preventDefault();
        const next = !isAutoUpdateEnabled();
        setAutoUpdateEnabled(next);
        state.statusText = next ? 'Đã bật tự động cập nhật khi mở game' : 'Đã tắt tự động cập nhật';
        renderBar();
      };
      const lbl = document.createElement('span');
      lbl.textContent = 'Tự động cập nhật';
      autoWrap.append(sw, lbl);

      left.append(btnCheck, btnUpdate, btnReload, btnLink, autoWrap);
      topRow.append(left);

      const st = document.createElement('div');
      st.className = 'vk-upd-status';

      const details = document.createElement('div');
      details.className = 'vk-upd-details';
      details.hidden = true;

      const linkPanel = document.createElement('div');
      linkPanel.className = 'vk-upd-link-panel';
      linkPanel.hidden = true;

      bar.append(topRow, st, details, linkPanel);
      toolbar.insertAdjacentElement('afterend', bar);
      barEl = bar;
      renderBar();
      void refreshCounts();
    };

    // Theo dõi nhẹ: gắn thanh khi mở màn Mods và tự cập nhật số lượng khi vừa cài thêm mod mới
    let lastRowCount = -1;
    let queued = false;
    const obs = new MutationObserver(() => {
      if (queued) return;
      const toolbar = document.querySelector('.mod-hang-cu');
      if (!toolbar) {
        lastRowCount = -1;
        return;
      }
      const needsMount = !toolbar.parentElement?.querySelector('.vk-upd-bar');
      const rowCount = document.querySelectorAll('.mod-ds .mod-dong').length;
      if (!needsMount && rowCount === lastRowCount) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (needsMount) mountBarIfNeeded();
        if (rowCount !== lastRowCount) {
          lastRowCount = rowCount;
          void refreshCounts();
        }
      });
    });
    obs.observe(document.body, { childList: true, subtree: true });
    mountBarIfNeeded();

    // Tự động cập nhật chạy ngầm 1 lần mỗi phiên mở game khi công tắc đang bật
    if (isAutoUpdateEnabled()) {
      const sKey = getSessionAutoKey();
      let alreadyRan = false;
      try { alreadyRan = sessionStorage.getItem(sKey) === '1'; } catch {}
      if (!alreadyRan) {
        try { sessionStorage.setItem(sKey, '1'); } catch {}
        setTimeout(async () => {
          try {
            const recs = await readUrlInstalledMods();
            if (!recs.length) return;
            const res = await checkUrlModsForUpdates(recs);
            state.lastCheck = res;
            state.trackedCount = recs.length;
            if (!res.outdated.length) return;
            const updated = [];
            for (const item of res.outdated) {
              try {
                updated.push(await installUpdatedModRecord(item));
              } catch {}
            }
            if (updated.length) {
              state.updatedCount += updated.length;
              state.lastCheck = {
                ...res,
                outdated: res.outdated.filter((x) => !updated.some((u) => u.id === x.record.id)),
                upToDate: [...res.upToDate, ...updated],
              };
              state.statusText = `Đã tự cập nhật ${updated.length} mod. Bấm Tải lại để áp dụng.`;
              renderBar();
              showReloadBanner(updated, tt);
            }
          } catch {}
        }, 1600);
      }
    }
  },
});
