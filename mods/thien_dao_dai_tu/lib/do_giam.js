// Đồ Giám Vạn Kiếp — đọc trực tiếp 100% dữ liệu thật từ tt.content (game gốc + mọi mod ngoài như Hồng Trần Tiên / Thái Hư / mod tương lai)
// kết hợp chú giải cách kiếm từ WikiVanKiep (kdarknessk1402) & Vạn Kiếp Cẩm Nang.
// Sắp xếp theo Cảnh giới -> Loại, hỗ trợ lọc đầy đủ (Cảnh giới, Loại, Kỳ vật, Chưa mở, Đồ Mod, Tìm kiếm) và xem hết không giới hạn.

import { WIKI_CODEX } from './wiki_codex_data.js';
import { getDynamicRealms, realmNameOf } from './runtime_bus.js';
import { getCaveState } from './dong_phu_luan_hoi.js';

const KEY_DISCOVERED = 'mod:thien_dao_dai_tu:do_giam_seen';

export const KIND_LABELS = {
  bao_vat: 'Bảo vật / Kỳ vật',
  cong_phap: 'Công pháp / Tâm pháp',
  phap_khi: 'Pháp khí',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  don_phuong: 'Bí phương',
  di_hoa: 'Dị Hỏa',
  trung_thu: 'Trứng thú',
  khoi_loi: 'Bộ phận khôi lỗi',
  tran_ban: 'Trận bàn',
  dung_cu: 'Dụng cụ',
  tru_vat: 'Túi / Nhẫn trữ vật',
  phuong_tien: 'Phương tiện',
  linh_duoc: 'Linh dược',
  nguyen_lieu: 'Nguyên liệu',
  yeu_tai: 'Yêu tài',
  dac_san: 'Hàng buôn',
};

function loadDiscoveredSet() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const arr = JSON.parse(localStorage.getItem(KEY_DISCOVERED) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveDiscoveredSet(set) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY_DISCOVERED, JSON.stringify([...set]));
    }
  } catch {}
}

export function isModAddedItem(it) {
  if (!it || !it.id) return false;
  const id = String(it.id);
  if ((Number(it.canh_gioi) || 0) >= 6) return true;
  if ((Number(it.pham_cap) || 0) >= 9) return true;
  if (id.includes(':')) return true;
  if (/^(hrt_|thai_hu_|dh_|dt_|qcbh_|mod_)/i.test(id)) return true;
  return false;
}

export function collectUnlockedIds(tt) {
  const unlocked = loadDiscoveredSet();
  const st = tt?.state?.() || {};
  const meta = st.meta || {};
  const run = st.run || {};
  const nv = run.nhanVat || {};

  // 1. Meta relics & memories (sống qua luân hồi)
  for (const id of meta?.tienLo?.relics || []) unlocked.add(id);
  for (const id of meta?.vatTheoKiep || []) unlocked.add(id);
  for (const id of meta?.kyUcCo?.congPhap || []) unlocked.add(id);

  // 2. Động Phủ Luân Hồi
  const cave = getCaveState(meta);
  for (const e of cave.vault || []) if (e?.itemId) unlocked.add(e.itemId);
  if (cave.savedNatal?.itemId) unlocked.add(cave.savedNatal.itemId);

  // 3. Toàn bộ kho kiếp hiện tại (túi, kinh mạch, trang bị, bí phương, động phủ, chỗ cất)
  for (const [id, q] of Object.entries(nv.tuiDo || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
  for (const m of nv.kinhMach?.manh || []) if (m?.item) unlocked.add(m.item);
  for (const id of nv.kinhMach?.daLinhNgo || []) unlocked.add(id);
  for (const v of Object.values(nv.trangBi || {})) {
    const id = typeof v === 'string' ? v : v?.id;
    if (id) unlocked.add(id);
  }
  if (nv.natal?.itemId) unlocked.add(nv.natal.itemId);
  for (const pl of Object.values(run.noiChon || {})) {
    for (const [id, q] of Object.entries(pl?.dongPhu?.kho || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
    for (const [id, q] of Object.entries(pl?.cat || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
  }

  saveDiscoveredSet(unlocked);
  return unlocked;
}

function buildLiveSourceText(tt, it) {
  if (!it) return '';
  if (WIKI_CODEX.relicSources[it.id]) return WIKI_CODEX.relicSources[it.id];
  const parts = [];
  if (WIKI_CODEX.recipeByOut[it.ten]) parts.push(WIKI_CODEX.recipeByOut[it.ten]);

  // Quét trực tiếp trong tt.content.recipes nếu là đồ mới hoặc đồ mod ngoài
  if (!parts.length && tt?.content?.recipes) {
    for (const rec of tt.content.recipes.values()) {
      if (rec?.ra === it.id || rec?.ra_cuc === it.id) {
        parts.push(`Luyện chế: ${rec.ten || rec.id}`);
        break;
      }
    }
  }
  if (it.xuat_xu) parts.push(`Đặc sản vùng: ${it.xuat_xu}`);
  if (it.nguon && Array.isArray(it.nguon) && it.nguon.length) parts.push(`Nguồn: ${it.nguon.join(', ')}`);
  if (it.theo_kiep && !parts.length) parts.push('Kỳ vật sự kiện / bí cảnh (mang qua luân hồi)');
  if (!parts.length && (Number(it.gia) || 0) > 0) parts.push('Tiệm phường thị / rơi từ yêu thú & sự kiện');
  return parts.join(' · ') || 'Khám phá thế giới / bí cảnh';
}

/**
 * Thu thập siêu dữ liệu trực tiếp từ engine (mọi cảnh giới đang nạp, mọi loại vật phẩm, số đồ Mod, trạng thái mod cảnh giới ngoài).
 */
export function getDoGiamMeta(tt) {
  const realms = getDynamicRealms(tt);
  const itemsMap = tt?.content?.items;
  const kindCounts = new Map();
  let totalItems = 0;
  let modItemCount = 0;

  if (itemsMap && typeof itemsMap.values === 'function') {
    for (const it of itemsMap.values()) {
      if (!it || !it.id) continue;
      totalItems += 1;
      if (isModAddedItem(it)) modItemCount += 1;
      const k = it.loai || 'khac';
      kindCounts.set(k, (kindCounts.get(k) || 0) + 1);
    }
  }

  const kinds = [...kindCounts.entries()]
    .map(([id, count]) => ({ id, label: KIND_LABELS[id] || id, count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));

  // Kiểm tra xem có mod cảnh giới ngoài (như Hồng Trần Tiên) đang cài nhưng bị dừng vì lệch bản game không
  let stoppedRealmMod = '';
  const modsList = Array.isArray(tt?.mods) ? tt.mods : [];
  if (realms.length <= 6) {
    const hrt = modsList.find((m) => /hong.?tran|chan.?tien|tien.?de/i.test(`${m?.id || ''} ${m?.name || ''}`));
    if (hrt) stoppedRealmMod = hrt.name || hrt.id || 'Hồng Trần Tiên';
  }

  return {
    realms,
    kinds,
    totalItems,
    modItemCount,
    modRealmCount: realms.filter((r) => r.index >= 6).length,
    stoppedRealmMod,
  };
}

export function buildDoGiamEntries(
  tt,
  { onlyRelics = false, realmFilter = -1, kindFilter = 'all', onlyMod = false, query = '', onlyMissing = false } = {},
) {
  const itemsMap = tt?.content?.items;
  if (!itemsMap) return [];
  const unlocked = collectUnlockedIds(tt);
  const realms = getDynamicRealms(tt);
  const q = String(query || '').trim().toLowerCase();

  const out = [];
  for (const it of itemsMap.values()) {
    if (!it || !it.id) continue;
    const isRelic = Boolean(it.theo_kiep || Number(it.pham_cap) === 8);
    if (onlyRelics && !isRelic) continue;

    const isMod = isModAddedItem(it);
    if (onlyMod && !isMod) continue;

    const cg = Math.max(0, Number(it.canh_gioi) || 0);
    if (realmFilter >= 0 && cg !== realmFilter) continue;
    if (kindFilter && kindFilter !== 'all' && (it.loai || 'khac') !== kindFilter) continue;

    const isUnlocked = unlocked.has(it.id);
    if (onlyMissing && isUnlocked) continue;

    const ten = it.ten || it.id;
    const source = buildLiveSourceText(tt, it);
    const realmName = realms[cg]?.ten || realmNameOf(tt, cg);
    const loaiLabel = KIND_LABELS[it.loai] || it.loai || 'Khác';
    if (
      q &&
      !ten.toLowerCase().includes(q) &&
      !it.id.toLowerCase().includes(q) &&
      !source.toLowerCase().includes(q) &&
      !realmName.toLowerCase().includes(q) &&
      !loaiLabel.toLowerCase().includes(q)
    ) {
      continue;
    }

    out.push({
      id: it.id,
      ten,
      loai: it.loai || 'khac',
      loaiLabel,
      canhGioi: cg,
      realmName,
      phamCap: Number(it.pham_cap) || 1,
      gia: Number(it.gia) || 0,
      isRelic,
      isMod,
      isUnlocked,
      source,
    });
  }

  out.sort((a, b) =>
    a.canhGioi - b.canhGioi ||
    a.loaiLabel.localeCompare(b.loaiLabel, 'vi') ||
    b.phamCap - a.phamCap ||
    a.ten.localeCompare(b.ten, 'vi'),
  );
  return out;
}

export function summarizeDoGiam(entries) {
  const total = entries.length;
  let unlocked = 0;
  let relicsTotal = 0;
  let relicsUnlocked = 0;
  let modTotal = 0;
  for (const e of entries) {
    if (e.isUnlocked) unlocked += 1;
    if (e.isRelic) {
      relicsTotal += 1;
      if (e.isUnlocked) relicsUnlocked += 1;
    }
    if (e.isMod) modTotal += 1;
  }
  const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  return { total, unlocked, missing: total - unlocked, pct, relicsTotal, relicsUnlocked, modTotal };
}
