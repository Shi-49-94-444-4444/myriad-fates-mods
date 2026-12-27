// Bộ cập nhật hàng loạt cho mod cài từ link:
// Kiểm tất cả · Cập nhật tất cả · Tự động cập nhật (Bật/Tắt)
// 100% chỉ đọc dữ liệu game (không mod.patch / mod.modify -> không khóa Tỉ thí).

const DB_NAME = 'tu-tien-mods';
const DB_VERSION = 4;
const AUTO_KEY = 'vk:mods:auto_update';
const SESSION_AUTO_KEY = 'vk:mods:auto_checked_v1';

const TEXT_EXT_RE = /\.(ya?ml|m?js|json|csv|css|html?|md|txt)$/i;
const MIME_BY_EXT = {
  svg: 'image/svg+xml',
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
};

export function isTextAssetPath(relPath) {
  return TEXT_EXT_RE.test(String(relPath || ''));
}

export function mimeForPath(relPath) {
  const ext = String(relPath || '').split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export function compareVersions(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split(/[^\d]+/).filter(Boolean).map(Number);
  const pb = String(b || '').replace(/^v/i, '').split(/[^\d]+/).filter(Boolean).map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

export function deriveManifestUrl(modUrl) {
  try {
    const u = new URL(String(modUrl || ''), typeof location !== 'undefined' ? location.href : 'https://example.invalid/');
    const m = u.pathname.match(/^(.*)\/latest\/[^/]+\.zip$/i);
    if (!m) return null;
    return `${u.origin}${m[1]}/manifest.json`;
  } catch {
    return null;
  }
}

export function extractManifestFromYaml(yamlText) {
  const text = String(yamlText || '').replace(/^\uFEFF/, '');
  const pickScalar = (key) => {
    const re = new RegExp(`^${key}\\s*:\\s*(.+)$`, 'm');
    const m = text.match(re);
    if (!m) return '';
    return m[1].trim().replace(/^["']|["']$/g, '').trim();
  };
  const devicesMatch = text.match(/^devices\s*:\s*\[([^\]]+)\]/m);
  const devices = devicesMatch
    ? devicesMatch[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
    : undefined;
  const highSpecRaw = pickScalar('highSpec');
  const highSpec = highSpecRaw === 'true' ? true : highSpecRaw === 'false' ? false : undefined;
  return {
    id: pickScalar('id'),
    name: pickScalar('name'),
    version: pickScalar('version'),
    ...(devices ? { devices } : {}),
    ...(highSpec !== undefined ? { highSpec } : {}),
  };
}

async function inflateRawBytes(u8) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ DecompressionStream');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const writeP = writer.write(u8).then(() => writer.close());
  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await writeP;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/**
 * Đọc tệp .zip chuẩn (hỗ trợ cả Store=0 và Deflate=8, tự bóc thư mục bọc ngoài nếu có).
 */
export async function parseMinimalZipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder('utf-8');

  // Tìm End of Central Directory (0x06054b50)
  const minPos = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let p = bytes.length - 22; p >= minPos; p--) {
    if (view.getUint32(p, true) === 0x06054b50) {
      eocd = p;
      break;
    }
  }
  if (eocd < 0) throw new Error('Tệp .zip không hợp lệ (thiếu EOCD)');

  const cdCount = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const rawFiles = [];

  let pos = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) {
      throw new Error('Cấu trúc thư mục trung tâm .zip bị lỗi');
    }
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const lfhOffset = view.getUint32(pos + 42, true);
    const rawName = dec.decode(bytes.subarray(pos + 46, pos + 46 + nameLen)).replace(/\\/g, '/').replace(/^\/+/, '');
    pos += 46 + nameLen + extraLen + commentLen;

    if (!rawName || rawName.endsWith('/') || rawName.startsWith('__MACOSX/') || rawName.includes('..')) continue;
    if (lfhOffset + 30 > bytes.length || view.getUint32(lfhOffset, true) !== 0x04034b50) {
      throw new Error(`Thiếu header tệp trong .zip: ${rawName}`);
    }
    const lNameLen = view.getUint16(lfhOffset + 26, true);
    const lExtraLen = view.getUint16(lfhOffset + 28, true);
    const dataStart = lfhOffset + 30 + lNameLen + lExtraLen;
    const compData = bytes.subarray(dataStart, dataStart + compSize);

    let contentU8;
    if (method === 0) {
      contentU8 = compData.slice();
    } else if (method === 8) {
      contentU8 = await inflateRawBytes(compData);
    } else {
      throw new Error(`Phương thức nén zip không hỗ trợ (${method}): ${rawName}`);
    }
    rawFiles.push([rawName, contentU8]);
  }

  // Bóc lớp thư mục bọc chung nếu mọi tệp đều nằm trong 1 thư mục con chứa mod.yaml / main.js
  let stripPrefix = '';
  const hasRootManifest = rawFiles.some(([n]) => n === 'mod.yaml' || n === 'mod.yml' || n === 'main.js');
  if (!hasRootManifest && rawFiles.length) {
    const firstParts = rawFiles[0][0].split('/');
    if (firstParts.length > 1) {
      const cand = `${firstParts[0]}/`;
      if (rawFiles.every(([n]) => n.startsWith(cand))) {
        stripPrefix = cand;
      }
    }
  }

  const map = new Map();
  for (const [name, data] of rawFiles) {
    const rel = stripPrefix ? name.slice(stripPrefix.length) : name;
    if (rel) map.set(rel, data);
  }
  return map;
}

function openModsDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không khả dụng'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const stores = { snapshots: 'at', mods: 'id', handles: 'key', yearMarks: 'year' };
      for (const [s, kp] of Object.entries(stores)) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: kp });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không mở được kho mod'));
  });
}

export async function readUrlInstalledMods() {
  const db = await openModsDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('mods', 'readonly');
      const req = tx.objectStore('mods').getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        resolve(list.filter((m) => m && m.source === 'url' && typeof m.url === 'string' && m.url.trim()));
      };
      req.onerror = () => reject(req.error || new Error('Không đọc được danh sách mod'));
    });
  } finally {
    db.close();
  }
}

async function putModRecordToDb(record) {
  const db = await openModsDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('mods', 'readwrite');
      tx.objectStore('mods').put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Không lưu được bản mod mới'));
      tx.onabort = () => reject(tx.error || new Error('Giao dịch lưu mod bị hủy'));
    });
  } finally {
    db.close();
  }
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'mod-changed', id: record.id });
  } catch {}
}

export function isAutoUpdateEnabled() {
  try {
    return localStorage.getItem(AUTO_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAutoUpdateEnabled(on) {
  try {
    localStorage.setItem(AUTO_KEY, on ? '1' : '0');
  } catch {}
}

async function readStoredFileBytes(val) {
  if (!val) return null;
  if (val instanceof Uint8Array) return val;
  if (val instanceof ArrayBuffer) return new Uint8Array(val);
  if (typeof Blob !== 'undefined' && val instanceof Blob) return new Uint8Array(await val.arrayBuffer());
  return null;
}

function bytesEqual(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Kiểm tra toàn bộ mod cài từ link:
 * - Gom chung các mod dùng manifest.json vào đúng 1 request nhẹ (~100ms).
 * - Các mod từ link khác (vd: Họa Đồ Giám, Trợ Lý Mèo...) kiểm tra thẳng file .zip / .js từ link.
 */
export async function checkUrlModsForUpdates(installedRecords, fetchImpl = globalThis.fetch) {
  const records = Array.isArray(installedRecords) ? installedRecords : [];
  const outdated = [];
  const upToDate = [];
  const errors = [];

  if (!records.length) return { total: 0, outdated, upToDate, errors };

  // 1. Tải trước mọi manifest.json duy nhất (mỗi nguồn chỉ gọi 1 lần)
  const manifestMap = new Map();
  const manifestUrls = [...new Set(records.map((r) => deriveManifestUrl(r.url)).filter(Boolean))];

  await Promise.all(
    manifestUrls.map(async (mUrl) => {
      try {
        const res = await fetchImpl(mUrl, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (json && Array.isArray(json.mods)) {
          const byId = new Map();
          for (const item of json.mods) {
            if (item?.id) byId.set(item.id, item);
          }
          manifestMap.set(mUrl, byId);
        }
      } catch {}
    }),
  );

  // 2. Đối chiếu từng mod cài từ link
  await Promise.all(
    records.map(async (rec) => {
      const mUrl = deriveManifestUrl(rec.url);
      const fromManifest = mUrl ? manifestMap.get(mUrl)?.get(rec.id) : null;
      if (fromManifest?.version) {
        if (compareVersions(fromManifest.version, rec.version) > 0) {
          outdated.push({
            record: rec,
            remoteVersion: fromManifest.version,
            downloadUrl: rec.url,
            prefetchedBuffer: null,
          });
        } else {
          upToDate.push(rec);
        }
        return;
      }

      // Mod từ nguồn ngoài không có manifest.json: kiểm tra trực tiếp file .zip / .js
      try {
        const res = await fetchImpl(rec.url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const isJs = /\.m?js(\?|$)/i.test(rec.url) || /javascript/i.test(res.headers?.get?.('content-type') || '');

        if (isJs) {
          const oldBytes = await readStoredFileBytes(rec.files?.['main.js']);
          const newBytes = new Uint8Array(buf);
          if (!bytesEqual(oldBytes, newBytes)) {
            outdated.push({ record: rec, remoteVersion: 'mới', downloadUrl: rec.url, prefetchedBuffer: buf, isJs: true });
          } else {
            upToDate.push(rec);
          }
          return;
        }

        const entries = await parseMinimalZipEntries(buf);
        const yamlU8 = entries.get('mod.yaml') || entries.get('mod.yml');
        const meta = yamlU8 ? extractManifestFromYaml(new TextDecoder('utf-8').decode(yamlU8)) : null;
        const remoteVer = meta?.version || '?';
        if (remoteVer !== '?' && rec.version && remoteVer !== rec.version) {
          outdated.push({ record: rec, remoteVersion: remoteVer, downloadUrl: rec.url, prefetchedBuffer: buf, entries, meta });
        } else if (meta?.id && entries.size !== Object.keys(rec.files || {}).length) {
          outdated.push({ record: rec, remoteVersion: remoteVer, downloadUrl: rec.url, prefetchedBuffer: buf, entries, meta });
        } else {
          // So khớp nội dung main.js đề phòng tác giả cập nhật không đổi số bản
          const oldMain = await readStoredFileBytes(rec.files?.['main.js']);
          const newMain = entries.get('main.js');
          if (newMain && oldMain && !bytesEqual(oldMain, newMain)) {
            outdated.push({ record: rec, remoteVersion: remoteVer, downloadUrl: rec.url, prefetchedBuffer: buf, entries, meta });
          } else {
            upToDate.push(rec);
          }
        }
      } catch (err) {
        errors.push({ record: rec, message: err?.message || String(err) });
      }
    }),
  );

  return { total: records.length, outdated, upToDate, errors };
}

/**
 * Tải gói mới, kiểm tra hợp lệ và ghi đè trực tiếp bản ghi tương ứng trong kho tu-tien-mods (đúng chuẩn 0.3.5k).
 */
export async function installUpdatedModRecord(item, fetchImpl = globalThis.fetch, saveFn = putModRecordToDb) {
  const { record } = item;
  let buf = item.prefetchedBuffer;
  let isJs = !!item.isJs;

  if (!buf) {
    const res = await fetchImpl(item.downloadUrl || record.url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    isJs = /\.m?js(\?|$)/i.test(record.url) || /javascript/i.test(res.headers?.get?.('content-type') || '');
    buf = await res.arrayBuffer();
  }

  const now = Date.now();
  if (isJs) {
    const u8 = new Uint8Array(buf);
    if (!u8.byteLength) throw new Error('Tệp .js rỗng');
    const nextRec = {
      ...record,
      files: { 'main.js': u8.slice().buffer },
      updatedAt: now,
    };
    await saveFn(nextRec);
    return nextRec;
  }

  const entries = item.entries || (await parseMinimalZipEntries(buf));
  const yamlU8 = entries.get('mod.yaml') || entries.get('mod.yml');
  if (!yamlU8 && !entries.has('main.js')) {
    throw new Error('Gói tải về không có mod.yaml hoặc main.js');
  }
  const meta = item.meta || (yamlU8 ? extractManifestFromYaml(new TextDecoder('utf-8').decode(yamlU8)) : {});
  if (meta.id && record.id && meta.id !== record.id) {
    throw new Error(`Lệch mã mod (${meta.id} ≠ ${record.id})`);
  }

  const filesObj = {};
  for (const [relPath, u8] of entries.entries()) {
    filesObj[relPath] = isTextAssetPath(relPath)
      ? u8.slice().buffer
      : new Blob([u8], { type: mimeForPath(relPath) });
  }

  const nextRec = {
    id: record.id,
    name: meta.name || record.name || record.id,
    version: meta.version || item.remoteVersion || record.version || '?',
    ...(meta.devices ? { devices: meta.devices } : (record.devices ? { devices: record.devices } : {})),
    ...(meta.highSpec !== undefined ? { highSpec: meta.highSpec } : (record.highSpec !== undefined ? { highSpec: record.highSpec } : {})),
    source: 'url',
    url: record.url,
    label: record.label || record.url,
    files: filesObj,
    addedAt: record.addedAt || now,
    updatedAt: now,
  };

  await saveFn(nextRec);
  return nextRec;
}

// =========================================================================
// GIAO DIỆN GẮN VÀO MÀN HÌNH MODS + TỰ ĐỘNG CẬP NHẬT LÚC MỞ GAME
// =========================================================================

const ICON_REFRESH =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>' +
  '<path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>' +
  '</svg>';

const ICON_DOWNLOAD =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>' +
  '</svg>';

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

export function initBatchModUpdater(tt) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__vkBatchModUpdaterV1) return;
  window.__vkBatchModUpdaterV1 = true;

  const state = {
    busy: false,
    lastCheck: null,
    updatedCount: 0,
    statusText: '',
  };

  let barEl = null;

  const renderBar = () => {
    if (!barEl || !barEl.isConnected) return;
    const btnCheck = barEl.querySelector('.vk-upd-check');
    const btnUpdate = barEl.querySelector('.vk-upd-apply');
    const btnReload = barEl.querySelector('.vk-upd-reload');
    const sw = barEl.querySelector('.vk-upd-sw');
    const st = barEl.querySelector('.vk-upd-status');
    const autoOn = isAutoUpdateEnabled();

    if (btnCheck) {
      btnCheck.disabled = state.busy;
    }
    if (btnUpdate) {
      const n = state.lastCheck?.outdated?.length || 0;
      btnUpdate.disabled = state.busy || (state.lastCheck !== null && n === 0);
      btnUpdate.className = `vk-upd-btn vk-upd-apply${n > 0 ? ' is-primary' : ''}`;
      btnUpdate.innerHTML = `${ICON_DOWNLOAD} <span>${n > 0 ? `Cập nhật tất cả (${n})` : 'Cập nhật tất cả'}</span>`;
    }
    if (btnReload) {
      btnReload.hidden = state.updatedCount <= 0;
    }
    if (sw) {
      sw.classList.toggle('on', autoOn);
      sw.setAttribute('aria-checked', String(autoOn));
    }
    if (st) {
      st.textContent = state.statusText || (autoOn ? 'Tự động cập nhật đang bật' : 'Kiểm và cập nhật một lần cho mọi mod cài từ link');
    }
  };

  const runCheckAll = async () => {
    if (state.busy) return null;
    state.busy = true;
    state.statusText = 'Đang kiểm bản mới cho các mod cài từ link…';
    renderBar();
    try {
      const recs = await readUrlInstalledMods();
      if (!recs.length) {
        state.lastCheck = { total: 0, outdated: [], upToDate: [], errors: [] };
        state.statusText = 'Chưa có mod nào cài từ link (chỉ mod cài từ link mới cập nhật online được).';
        return state.lastCheck;
      }
      const res = await checkUrlModsForUpdates(recs);
      state.lastCheck = res;
      state.busy = false;
      if (res.outdated.length) {
        const preview = res.outdated.slice(0, 3).map((x) => `${x.record.name} ${x.remoteVersion}`).join(', ');
        const extra = res.outdated.length > 3 ? ` (+${res.outdated.length - 3})` : '';
        state.statusText = `Có ${res.outdated.length}/${res.total} bản mới: ${preview}${extra}`;
      } else if (res.errors.length) {
        state.statusText = `${res.upToDate.length} mod đã mới nhất · ${res.errors.length} link không kết nối được.`;
      } else {
        state.statusText = `Tất cả ${res.total} mod cài từ link đều đã ở bản mới nhất.`;
      }
      renderBar();
      return res;
    } catch (err) {
      state.statusText = `Lỗi kiểm bản mới: ${err?.message || err}`;
      return null;
    } finally {
      state.busy = false;
      renderBar();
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

    const autoWrap = document.createElement('label');
    autoWrap.className = 'vk-upd-auto';
    autoWrap.title = 'Khi bật, game sẽ tự kiểm và tải sẵn bản mod mới mỗi khi mở game';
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

    left.append(btnCheck, btnUpdate, btnReload, autoWrap);

    const st = document.createElement('div');
    st.className = 'vk-upd-status';
    bar.append(left, st);

    toolbar.insertAdjacentElement('afterend', bar);
    barEl = bar;
    renderBar();
  };

  let queued = false;
  const obs = new MutationObserver(() => {
    if (queued) return;
    if (!document.querySelector('.mod-hang-cu')) return;
    if (document.querySelector('.vk-upd-bar')) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      mountBarIfNeeded();
    });
  });
  obs.observe(document.body, { childList: true, subtree: true });
  mountBarIfNeeded();

  // Tự động cập nhật chạy ngầm 1 lần mỗi phiên mở game khi công tắc đang bật
  if (isAutoUpdateEnabled()) {
    let alreadyRan = false;
    try { alreadyRan = sessionStorage.getItem(SESSION_AUTO_KEY) === '1'; } catch {}
    if (!alreadyRan) {
      try { sessionStorage.setItem(SESSION_AUTO_KEY, '1'); } catch {}
      setTimeout(async () => {
        try {
          const recs = await readUrlInstalledMods();
          if (!recs.length) return;
          const res = await checkUrlModsForUpdates(recs);
          state.lastCheck = res;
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
}
