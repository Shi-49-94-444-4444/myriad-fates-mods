// Lõi cập nhật hàng loạt cho MỌI mod cài từ link (cả bộ mod nội bộ lẫn mọi mod ngoài: .zip lớn hỗ trợ HTTP Range, .zip thường, .js lẻ)
// 100% không chạm luật game (không mod.patch / mod.modify -> không khóa Tỉ thí).

export const MOD_ID = 'cap_nhat_mod_hang_loat';
const DB_NAME = 'tu-tien-mods';
const DB_VERSION = 4;
const AUTO_KEY = 'vk:mods:auto_update';
const SESSION_AUTO_KEY = 'vk:mods:auto_checked_v2';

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

// Bảng CRC32 chuẩn IEEE 802.3 để so khớp file trong Central Directory khi kiểm bằng HTTP Range
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32Bytes(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) {
    c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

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

export function extractJsVersion(jsText) {
  const head = String(jsText || '').slice(0, 2000);
  const m1 = head.match(/@version\s+([^\s]+)/i);
  if (m1) return m1[1].trim();
  const m2 = head.match(/\bversion\s*[:=]\s*["']([^"']+)["']/i);
  if (m2) return m2[1].trim();
  return '';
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

function normalizeZipEntryPaths(rawNames) {
  const hasRoot = rawNames.some((n) => n === 'mod.yaml' || n === 'mod.yml' || n === 'main.js');
  let stripPrefix = '';
  if (!hasRoot && rawNames.length) {
    const firstParts = rawNames[0].split('/');
    if (firstParts.length > 1) {
      const cand = `${firstParts[0]}/`;
      if (rawNames.every((n) => n.startsWith(cand))) stripPrefix = cand;
    }
  }
  return stripPrefix;
}

/**
 * Đọc bảng mục lục (Central Directory) từ phần đuôi tệp .zip (dùng cho HTTP Range probe, chỉ tốn vài KB ngay cả với mod ảnh 20 MB).
 */
export function parseCentralDirectory(cdBytes, cdCount) {
  const view = new DataView(cdBytes.buffer, cdBytes.byteOffset, cdBytes.byteLength);
  const dec = new TextDecoder('utf-8');
  const raw = [];
  let pos = 0;
  for (let i = 0; i < cdCount; i++) {
    if (pos + 46 > cdBytes.length || view.getUint32(pos, true) !== 0x02014b50) {
      throw new Error('Mục lục .zip không hợp lệ');
    }
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compSize = view.getUint32(pos + 20, true);
    const uncompSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const lfhOffset = view.getUint32(pos + 42, true);
    const rawName = dec.decode(cdBytes.subarray(pos + 46, pos + 46 + nameLen)).replace(/\\/g, '/').replace(/^\/+/, '');
    pos += 46 + nameLen + extraLen + commentLen;
    if (!rawName || rawName.endsWith('/') || rawName.startsWith('__MACOSX/') || rawName.includes('..')) continue;
    raw.push({ rawName, method, crc, compSize, uncompSize, lfhOffset });
  }
  const prefix = normalizeZipEntryPaths(raw.map((e) => e.rawName));
  return raw
    .map((e) => ({ ...e, relPath: prefix ? e.rawName.slice(prefix.length) : e.rawName }))
    .filter((e) => e.relPath);
}

/**
 * Giải nén đầy đủ tệp .zip chuẩn (Store=0 và Deflate=8, tự bóc thư mục bọc ngoài).
 */
export async function parseMinimalZipEntries(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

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
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (cdOffset + cdSize > bytes.length) throw new Error('Tệp .zip tải chưa đủ');

  const entries = parseCentralDirectory(bytes.subarray(cdOffset, cdOffset + cdSize), cdCount);
  const map = new Map();

  for (const e of entries) {
    if (e.lfhOffset + 30 > bytes.length || view.getUint32(e.lfhOffset, true) !== 0x04034b50) {
      throw new Error(`Thiếu header tệp trong .zip: ${e.relPath}`);
    }
    const lNameLen = view.getUint16(e.lfhOffset + 26, true);
    const lExtraLen = view.getUint16(e.lfhOffset + 28, true);
    const dataStart = e.lfhOffset + 30 + lNameLen + lExtraLen;
    const compData = bytes.subarray(dataStart, dataStart + e.compSize);

    let u8;
    if (e.method === 0) u8 = compData.slice();
    else if (e.method === 8) u8 = await inflateRawBytes(compData);
    else throw new Error(`Phương thức nén zip không hỗ trợ (${e.method}): ${e.relPath}`);
    map.set(e.relPath, u8);
  }
  return map;
}

/**
 * Thăm dò gói .zip ngoài bằng HTTP Range (chỉ đọc phần đuôi mục lục + mod.yaml, không tải cả gói nhiều MB).
 * Trả về null nếu máy chủ không hỗ trợ Range (lúc đó rơi về tải đầy đủ bình thường).
 */
async function probeRemoteZipViaRange(url, fetchImpl) {
  try {
    const readRange = async (start, end) => {
      const res = await fetchImpl(url, {
        cache: 'no-store',
        headers: { Range: `bytes=${start}-${end}` },
      });
      if (res.status !== 206) return null;
      const cr = res.headers?.get?.('content-range') || '';
      const m = cr.match(/bytes\s+(\d+)-(\d+)\/(\d+)/i);
      const totalSize = m ? Number(m[3]) : 0;
      const buf = new Uint8Array(await res.arrayBuffer());
      return { buf, totalSize };
    };

    // Bước 1: xin 1 byte đầu để biết tổng kích thước tệp (tránh tải dư)
    const head = await readRange(0, 0);
    if (!head || !head.totalSize || head.totalSize < 22) return null;
    const totalSize = head.totalSize;

    // Bước 2: đọc tối đa 65 KB cuối để tìm EOCD + Central Directory
    const tailLen = Math.min(totalSize, 65557);
    const tailStart = totalSize - tailLen;
    const tailRes = await readRange(tailStart, totalSize - 1);
    if (!tailRes) return null;
    const tail = tailRes.buf;
    const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);

    let eocd = -1;
    for (let p = tail.length - 22; p >= 0; p--) {
      if (view.getUint32(p, true) === 0x06054b50) {
        eocd = p;
        break;
      }
    }
    if (eocd < 0) return null;

    const cdCount = view.getUint16(eocd + 10, true);
    const cdSize = view.getUint32(eocd + 12, true);
    const cdOffset = view.getUint32(eocd + 16, true);

    let cdBytes;
    if (cdOffset >= tailStart && cdOffset + cdSize <= totalSize) {
      const localOff = cdOffset - tailStart;
      cdBytes = tail.subarray(localOff, localOff + cdSize);
    } else {
      const cdRes = await readRange(cdOffset, cdOffset + cdSize - 1);
      if (!cdRes) return null;
      cdBytes = cdRes.buf;
    }

    const entries = parseCentralDirectory(cdBytes, cdCount);

    // Bước 3: nếu có mod.yaml, chỉ đọc đúng dải byte nhỏ của mod.yaml để lấy số phiên bản
    let meta = null;
    const yamlEntry = entries.find((e) => e.relPath === 'mod.yaml' || e.relPath === 'mod.yml');
    if (yamlEntry && yamlEntry.compSize < 128 * 1024) {
      const spanEnd = Math.min(totalSize - 1, yamlEntry.lfhOffset + 30 + 512 + yamlEntry.compSize);
      const yRes = await readRange(yamlEntry.lfhOffset, spanEnd);
      if (yRes && yRes.buf.length >= 30) {
        const yv = new DataView(yRes.buf.buffer, yRes.buf.byteOffset, yRes.buf.byteLength);
        if (yv.getUint32(0, true) === 0x04034b50) {
          const nLen = yv.getUint16(26, true);
          const eLen = yv.getUint16(28, true);
          const ds = 30 + nLen + eLen;
          if (ds + yamlEntry.compSize <= yRes.buf.length) {
            const comp = yRes.buf.subarray(ds, ds + yamlEntry.compSize);
            const rawYaml = yamlEntry.method === 0
              ? comp
              : yamlEntry.method === 8
                ? await inflateRawBytes(comp)
                : null;
            if (rawYaml) {
              meta = extractManifestFromYaml(new TextDecoder('utf-8').decode(rawYaml));
            }
          }
        }
      }
    }

    return { totalSize, entries, meta };
  } catch {
    return null;
  }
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

async function zipDirectoryMatchesInstalled(rec, entries) {
  const files = rec?.files || {};
  const dropped = rec?.dropped || {};
  const activeEntries = entries.filter((e) => dropped[e.relPath] !== e.crc);
  if (activeEntries.length !== Object.keys(files).length) return false;
  for (const e of activeEntries) {
    const stored = files[e.relPath];
    if (!stored) return false;
    const size = stored instanceof Blob ? stored.size : stored.byteLength;
    if (size !== e.uncompSize) return false;
  }
  for (const e of activeEntries) {
    const u8 = await readStoredFileBytes(files[e.relPath]);
    if (!u8 || crc32Bytes(u8) !== e.crc) return false;
  }
  return true;
}

// =========================================================================
// KHO INDEXEDDB `tu-tien-mods` (CHỈ THAO TÁC KHI ĐỌC / GÁN LINK / CẬP NHẬT)
// =========================================================================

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

export async function readAllStoredMods() {
  const db = await openModsDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('mods', 'readonly');
      const req = tx.objectStore('mods').getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error || new Error('Không đọc được danh sách mod'));
    });
  } finally {
    db.close();
  }
}

export async function readUrlInstalledMods() {
  const all = await readAllStoredMods();
  return all.filter((m) => {
    if (!m) return false;
    const u = String(m.url || m.sourceUrl || '').trim();
    if (!/^https?:\/\//i.test(u)) return false;
    if (m.url !== u) m.url = u;
    return m.source === 'url' || m.origin === 'url' || !m.source || /^https?:\/\//i.test(u);
  });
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

/**
 * Gán đường dẫn cập nhật (.zip / .js) cho một mod trước đó được cài từ tệp, để đưa vào danh sách kiểm & cập nhật hàng loạt.
 */
export async function attachUrlToInstalledMod(modId, rawUrl, saveFn = putModRecordToDb, readFn = readAllStoredMods) {
  const cleaned = String(rawUrl || '').trim();
  if (!/^https?:\/\/\S+/i.test(cleaned)) {
    throw new Error('Link phải bắt đầu bằng https:// hoặc http://');
  }
  const all = await readFn();
  const rec = all.find((m) => m?.id === modId);
  if (!rec) throw new Error('Không tìm thấy mod này trong kho trình duyệt');
  const next = { ...rec, source: 'url', url: cleaned, label: cleaned };
  await saveFn(next);
  return next;
}

export function isAutoUpdateEnabled() {
  try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; }
}

export function setAutoUpdateEnabled(on) {
  try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch {}
}

export function getSessionAutoKey() {
  return SESSION_AUTO_KEY;
}

// =========================================================================
// KIỂM TRA & CẬP NHẬT HÀNG LOẠT CHO CẢ BỘ MOD LẪN MỌI MOD NGOÀI
// =========================================================================

export async function checkUrlModsForUpdates(installedRecordsOrCb, fetchImpl = globalThis.fetch) {
  let onProgress = null;
  let records;
  if (typeof installedRecordsOrCb === 'function') {
    onProgress = installedRecordsOrCb;
    records = await readUrlInstalledMods();
  } else if (Array.isArray(installedRecordsOrCb)) {
    records = installedRecordsOrCb;
  } else {
    records = await readUrlInstalledMods();
  }
  const outdated = [];
  const upToDate = [];
  const errors = [];

  if (!records.length) return { total: 0, outdated, upToDate, errors };
  try { onProgress?.(`Đang kiểm ${records.length} mod cài từ link...`); } catch {}

  // Tầng 1: gom chung các mod dùng manifest.json (1 lần tải ~100ms cho cả bộ mod)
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

  // Đối chiếu song song từng mod (hỗ trợ cả mod có manifest lẫn mod ngoài bất kỳ)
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
            downloadSize: Number(fromManifest.size) || 0,
            prefetchedBuffer: null,
          });
        } else {
          upToDate.push(rec);
        }
        return;
      }

      const isJsUrl = /\.m?js(\?|$)/i.test(rec.url);

      // Tầng 2: thăm dò gói .zip ngoài bằng HTTP Range (tiết kiệm băng thông cho mod lớn như Họa Đồ Giám)
      if (!isJsUrl) {
        const probed = await probeRemoteZipViaRange(rec.url, fetchImpl);
        if (probed) {
          const same = await zipDirectoryMatchesInstalled(rec, probed.entries);
          if (same) {
            upToDate.push(rec);
          } else {
            outdated.push({
              record: rec,
              remoteVersion: probed.meta?.version || 'bản mới',
              downloadUrl: rec.url,
              downloadSize: probed.totalSize,
              prefetchedBuffer: null,
            });
          }
          return;
        }
      }

      // Tầng 3: tải trực tiếp (máy chủ không hỗ trợ Range hoặc mod là tệp .js lẻ)
      try {
        const res = await fetchImpl(rec.url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const ctype = res.headers?.get?.('content-type') || '';
        const isJs = isJsUrl || /javascript/i.test(ctype);

        if (isJs) {
          const oldBytes = await readStoredFileBytes(rec.files?.['main.js']);
          const newBytes = new Uint8Array(buf);
          if (!bytesEqual(oldBytes, newBytes)) {
            const ver = extractJsVersion(new TextDecoder('utf-8').decode(newBytes)) || 'bản mới';
            outdated.push({
              record: rec,
              remoteVersion: ver,
              downloadUrl: rec.url,
              downloadSize: newBytes.byteLength,
              prefetchedBuffer: buf,
              isJs: true,
            });
          } else {
            upToDate.push(rec);
          }
          return;
        }

        const entries = await parseMinimalZipEntries(buf);
        const yamlU8 = entries.get('mod.yaml') || entries.get('mod.yml');
        const meta = yamlU8 ? extractManifestFromYaml(new TextDecoder('utf-8').decode(yamlU8)) : null;
        const remoteVer = meta?.version || '?';

        let changed = false;
        if (remoteVer !== '?' && rec.version && remoteVer !== rec.version) {
          changed = true;
        } else if (entries.size !== Object.keys(rec.files || {}).length) {
          changed = true;
        } else {
          for (const [rel, u8] of entries.entries()) {
            const oldU8 = await readStoredFileBytes(rec.files?.[rel]);
            if (!bytesEqual(oldU8, u8)) {
              changed = true;
              break;
            }
          }
        }

        if (changed) {
          outdated.push({
            record: rec,
            remoteVersion: remoteVer !== '?' ? remoteVer : 'bản mới',
            downloadUrl: rec.url,
            downloadSize: buf.byteLength,
            prefetchedBuffer: buf,
            entries,
            meta,
          });
        } else {
          upToDate.push(rec);
        }
      } catch (err) {
        const msg = err?.message || String(err);
        errors.push({
          record: rec,
          message: /failed to fetch/i.test(msg) ? 'không kết nối được hoặc máy chủ chặn CORS' : msg,
        });
      }
    }),
  );

  return { total: records.length, outdated, upToDate, errors };
}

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
    const jsVer = extractJsVersion(new TextDecoder('utf-8').decode(u8));
    const nextRec = {
      ...record,
      version: jsVer || record.version || '?',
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
