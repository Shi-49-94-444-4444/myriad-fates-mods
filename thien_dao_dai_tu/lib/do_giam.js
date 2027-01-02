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
  phap_bao: 'Pháp bảo',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  don_phuong: 'Bí phương',
  bi_phuong: 'Bí phương',
  di_hoa: 'Dị Hỏa',
  trung_thu: 'Trứng thú',
  khoi_loi: 'Khôi lỗi',
  puppet_part: 'Bộ phận khôi lỗi',
  tran_ban: 'Trận bàn',
  tran_van: 'Trận văn',
  lenh_bai: 'Lệnh bài',
  dung_cu: 'Dụng cụ',
  tru_vat: 'Túi / Nhẫn trữ vật',
  phuong_tien: 'Phương tiện',
  linh_duoc: 'Linh dược',
  nguyen_lieu: 'Nguyên liệu',
  yeu_tai: 'Yêu tài',
  yeu_dan: 'Yêu đan',
  dac_san: 'Hàng buôn',
  hang_buon: 'Hàng buôn',
  tien_ich: 'Tiện ích',
  manh_kinh_mach: 'Mảnh kinh mạch',
  khac: 'Khác',
};

export function formatKindLabel(id) {
  if (!id) return 'Khác';
  if (KIND_LABELS[id]) return KIND_LABELS[id];
  const clean = String(id).trim();
  if (!clean || /^[a-z0-9_]+$/.test(clean)) return 'Khác';
  return clean;
}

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

  // 2. Động Phủ Tùy Thân
  const cave = getCaveState(meta);
  for (const [id, q] of Object.entries(cave.portableCave?.kho || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
  for (const e of cave.vault || []) if (e?.itemId) unlocked.add(e.itemId);
  for (const n of cave.savedNatals || []) {
    const nid = n?.natal?.item || n?.natal?.itemId || n?.natal?.id;
    if (nid) unlocked.add(nid);
  }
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

const _sourceCache = { seed: '', map: new Map() };
const _contentIndexCache = new WeakMap();

function getSourceCacheFor(tt) {
  const seed = `${tt?.state?.()?.run?.seed || 'none'}|${tt?.state?.()?.run?.nhanVat?.canhGioi ?? 0}`;
  if (_sourceCache.seed !== seed) {
    _sourceCache.seed = seed;
    _sourceCache.map.clear();
  }
  return _sourceCache.map;
}

function cleanDisplayTitle(raw) {
  const s = String(raw || '').trim();
  if (!s || s.includes('{')) return '';
  return s;
}

function collectIdsFromSpec(val, out) {
  if (!val) return;
  if (typeof val === 'string') {
    if (val.startsWith('item.')) out.add(val);
    return;
  }
  if (Array.isArray(val)) {
    for (const v of val) collectIdsFromSpec(v, out);
    return;
  }
  if (typeof val === 'object') {
    if (typeof val.id === 'string' && val.id.startsWith('item.')) out.add(val.id);
    if (typeof val.item === 'string' && val.item.startsWith('item.')) out.add(val.item);
    if (Array.isArray(val.items)) collectIdsFromSpec(val.items, out);
  }
}

const SKIP_SCAN_KEYS = new Set(['requires', 'remove_item', 'ban', 'ban_loai', 'cost', 'costs', 'tieu', 'mat_vat', 'dau_gia', 'ke_hang', 'vars']);

function scanNodeForGrants(node, grantOut, buyOut) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) scanNodeForGrants(item, grantOut, buyOut);
    return;
  }
  // Chỉ nhận vật phẩm thực sự THƯỞNG / ĐỔI / LĨNH NGỘ / RƠI (không tính requires, remove_item, ban)
  if (node.add_item !== undefined) collectIdsFromSpec(node.add_item, grantOut);
  if (node.roi_quy !== undefined) collectIdsFromSpec(node.roi_quy, grantOut);
  if (node.linh_ngo !== undefined) collectIdsFromSpec(node.linh_ngo, grantOut);
  if (node.doi !== undefined) collectIdsFromSpec(node.doi, grantOut);
  if (node.mua !== undefined) collectIdsFromSpec(node.mua, buyOut);
  for (const [k, v] of Object.entries(node)) {
    if (SKIP_SCAN_KEYS.has(k) || k === 'add_item' || k === 'roi_quy' || k === 'linh_ngo' || k === 'doi' || k === 'mua') continue;
    if (v && typeof v === 'object') scanNodeForGrants(v, grantOut, buyOut);
  }
}

function addMapSet(map, key, val) {
  if (!key || !val) return;
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(val);
}

const CHAIN_ID_RE = /^ev\.(kn_|arc_|chain_|gate_|blank_sky|tortoise|heaven_chosen|treaty|beast_emperor|hundred_shrines|blood_rite|abyss)/i;

/**
 * Quét 1 lần duy nhất toàn bộ `content.encounters`, `content.enemies`, `content.donPhuong` (lưu WeakMap)
 * để bắt đủ các nguồn mà `lookup.generalSources` gốc bỏ sót:
 * - Đấu giá (`ev.dau_gia_hoi.dau_gia.lo` như Thiên Nguyên Quả, Tẩy Tủy Đan...)
 * - Chuỗi sự kiện (`weight: 0` / arc / chain) & Bí cảnh (`ev.bc_*`, `tags.noi: ['bi_canh']`)
 * - Boss & yêu thú cảnh giới cao (`muc === 'boss'` hoặc vượt cảnh giới hiện tại)
 * - Tiệm bán cố định (`cua_hang` có hiệu ứng `mua`)
 */
function getContentSourceIndex(content) {
  if (!content || typeof content !== 'object') return null;
  const cached = _contentIndexCache.get(content);
  if (cached) return cached;

  const auctionsByItem = new Map();
  const fixedShopsByItem = new Map();
  const secretRealmsByItem = new Map();
  const chainsByItem = new Map();
  const eventsByItem = new Map();
  const enemiesByItem = new Map();
  const recipesByItem = new Map();

  // 1. Encounters (đấu giá, tiệm, chuỗi sự kiện, bí cảnh, sự kiện thường)
  if (content.encounters && typeof content.encounters.values === 'function') {
    for (const enc of content.encounters.values()) {
      if (!enc || !enc.id) continue;
      const title = cleanDisplayTitle(enc.ten) || cleanDisplayTitle(enc.tieu_de);

      // Đấu giá (`dau_gia.lo`)
      if (enc.dau_gia && Array.isArray(enc.dau_gia.lo)) {
        const aucName = title || 'Đại hội đấu giá';
        for (const lot of enc.dau_gia.lo) {
          if (lot?.id) addMapSet(auctionsByItem, lot.id, aucName);
        }
      }

      const grants = new Set();
      const buys = new Set();
      if (enc.choices) scanNodeForGrants(enc.choices, grants, buys);
      if (enc.scenes) scanNodeForGrants(enc.scenes, grants, buys);
      if (enc.effects) scanNodeForGrants(enc.effects, grants, buys);

      if (enc.kind === 'cua_hang') {
        const shopName = title || 'Tiệm phường thị';
        for (const id of buys) addMapSet(fixedShopsByItem, id, shopName);
        continue;
      }

      // Sự kiện / Chuỗi sự kiện / Bí cảnh
      const encLabel = title || enc.id;
      const noiTags = Array.isArray(enc.tags?.noi) ? enc.tags.noi : [];
      const isSecretRealm = noiTags.includes('bi_canh') || Boolean(enc.tags?.bi_canh) || /^ev\.bc_/i.test(enc.id);
      const isChain =
        Boolean(enc.requires?.chain || enc.requires?.not?.chain) ||
        CHAIN_ID_RE.test(enc.id) ||
        ((enc.weight !== undefined && Number(enc.weight) <= 0) && !isSecretRealm);

      for (const id of grants) {
        if (isSecretRealm) addMapSet(secretRealmsByItem, id, encLabel);
        else if (isChain) addMapSet(chainsByItem, id, encLabel);
        else addMapSet(eventsByItem, id, encLabel);
      }
    }
  }

  // 2. Enemies / Bosses / Families / Tribes
  const pushEnemyDrop = (id, ten, isBoss) => {
    if (!id || !ten) return;
    let arr = enemiesByItem.get(id);
    if (!arr) {
      arr = [];
      enemiesByItem.set(id, arr);
    }
    if (!arr.some((x) => x.ten === ten)) arr.push({ ten, isBoss });
  };
  const extractDropIds = (roi, out) => {
    if (!roi) return;
    if (typeof roi === 'string' && roi.startsWith('item.')) out.add(roi);
    else if (Array.isArray(roi)) for (const r of roi) extractDropIds(r, out);
    else if (typeof roi === 'object') {
      if (typeof roi.id === 'string' && roi.id.startsWith('item.')) out.add(roi.id);
      for (const v of Object.values(roi)) {
        if (Array.isArray(v) || (v && typeof v === 'object')) extractDropIds(v, out);
      }
    }
  };
  if (content.enemies && typeof content.enemies.values === 'function') {
    for (const en of content.enemies.values()) {
      if (!en?.roi) continue;
      const ids = new Set();
      extractDropIds(en.roi, ids);
      const isBoss = en.muc === 'boss';
      for (const id of ids) pushEnemyDrop(id, en.ten || en.id, isBoss);
    }
  }
  if (content.enemyFamilies && typeof content.enemyFamilies.values === 'function') {
    for (const fam of content.enemyFamilies.values()) {
      if (!fam?.roi) continue;
      const ids = new Set();
      extractDropIds(fam.roi, ids);
      for (const id of ids) pushEnemyDrop(id, fam.ten || fam.id, false);
    }
  }
  if (content.tocYeu && typeof content.tocYeu.values === 'function') {
    for (const tr of content.tocYeu.values()) {
      if (!tr?.roi) continue;
      const ids = new Set();
      extractDropIds(tr.roi, ids);
      for (const id of ids) pushEnemyDrop(id, `Yêu tộc ${tr.ten || tr.id}`, false);
    }
  }

  // 3. Bí phương / Công thức luyện chế
  const recMap = content.donPhuong || content.recipes;
  if (recMap && typeof recMap.values === 'function') {
    for (const rec of recMap.values()) {
      if (rec?.ra && !recipesByItem.has(rec.ra)) recipesByItem.set(rec.ra, rec.ten || rec.id);
      if (rec?.ra_cuc && !recipesByItem.has(rec.ra_cuc)) recipesByItem.set(rec.ra_cuc, rec.ten || rec.id);
    }
  }

  const index = {
    auctionsByItem,
    fixedShopsByItem,
    secretRealmsByItem,
    chainsByItem,
    eventsByItem,
    enemiesByItem,
    recipesByItem,
  };
  _contentIndexCache.set(content, index);
  return index;
}

function fmtNameList(list, max = 3) {
  const arr = [...new Set(list)].filter(Boolean);
  if (arr.length <= max) return arr.join(', ');
  return `${arr.slice(0, max).join(', ')} và ${arr.length - max} nơi khác`;
}

/**
 * Tra NGUỒN GỐC THẬT của vật phẩm trực tiếp từ engine game (`core/world/lookup` + chỉ mục sự kiện/đấu giá/bí cảnh/boss)
 * kết hợp Wiki & công thức luyện chế. Được cache theo từng món (chỉ gọi cho các dòng đang hiển thị -> siêu nhanh).
 * Trả về: `{ text, inShops, shops, auctions, hasRecipe, tagLabel }`.
 */
export function resolveDoGiamItemSource(tt, it) {
  if (!it || !it.id) return { text: 'Khám phá thế giới / bí cảnh', inShops: false, shops: [], auctions: [], hasRecipe: false, tagLabel: 'Cơ duyên' };
  const cache = getSourceCacheFor(tt);
  const hit = cache.get(it.id);
  if (hit) return hit;

  const lookup = tt?.core?.['world/lookup'];
  const ctx = typeof tt?.game?.readCtx === 'function' ? tt.game.readCtx() : null;
  const idx = getContentSourceIndex(tt?.content);

  const shopSet = new Set();
  const auctionSet = new Set();
  const lines = [];

  // 1. Ưu tiên tuyệt đối dữ liệu runtime từ engine `core/world/lookup` & `tt.content` (WIKI_CODEX chỉ làm fallback cuối)
  if (lookup?.generalShops && ctx) {
    try {
      const gs = lookup.generalShops(ctx, it);
      if (Array.isArray(gs?.shops)) for (const s of gs.shops) shopSet.add(s);
      if (Array.isArray(gs?.auctions)) for (const a of gs.auctions) auctionSet.add(a);
    } catch {}
  }
  if (idx?.fixedShopsByItem.has(it.id)) {
    for (const s of idx.fixedShopsByItem.get(it.id)) shopSet.add(s);
  }
  if (idx?.auctionsByItem.has(it.id)) {
    for (const a of idx.auctionsByItem.get(it.id)) auctionSet.add(a);
  }

  const shops = [...shopSet];
  const auctions = [...auctionSet];
  const chains = idx?.chainsByItem.has(it.id) ? [...idx.chainsByItem.get(it.id)] : [];
  const secretRealms = idx?.secretRealmsByItem.has(it.id) ? [...idx.secretRealmsByItem.get(it.id)] : [];
  const events = idx?.eventsByItem.has(it.id) ? [...idx.eventsByItem.get(it.id)] : [];
  const enemies = idx?.enemiesByItem.has(it.id) ? idx.enemiesByItem.get(it.id) : [];

  // 2. Đọc chuỗi mô tả nguồn thật từ engine `core/world/lookup.generalSources`
  let hasGenericUnknown = false;
  if (lookup?.generalSources && ctx) {
    try {
      const rawLines = lookup.generalSources(ctx, it.id);
      if (Array.isArray(rawLines)) {
        for (const ln of rawLines) {
          const s = String(ln || '').trim();
          if (!s) continue;
          if (/Chưa ai nghe nói/i.test(s)) {
            hasGenericUnknown = true;
            continue;
          }
          if (!lines.includes(s)) lines.push(s);
        }
      }
    } catch {}
  }

  // 3. Bổ sung nguồn Đấu giá thực tế (bắt được `ev.dau_gia_hoi.dau_gia.lo` như Thiên Nguyên Quả!)
  if (auctions.length && !lines.some((l) => /đấu giá/i.test(l))) {
    lines.push(`Đấu giá tại ${fmtNameList(auctions, 3)}${!shops.length ? ' (không bán ở tiệm thường)' : ''}.`);
  }

  // 4. Bổ sung Tiệm bán nếu `generalSources` chưa ghi nhận (vd tiệm mod ngoài hoặc khi chưa vào kiếp)
  if (shops.length && !lines.some((l) => /Có thể mua ở/i.test(l))) {
    lines.push(`Có thể mua ở: ${fmtNameList(shops, 3)}.`);
  }

  // 5. Bổ sung Chuỗi sự kiện / Bí cảnh / Sự kiện đặc biệt (bắt cả `weight: 0` mà game gốc bỏ qua!)
  if (chains.length && !lines.some((l) => /Chuỗi sự kiện/i.test(l))) {
    lines.push(`Chuỗi sự kiện: ${fmtNameList(chains, 3)}.`);
  }
  if (secretRealms.length && !lines.some((l) => /Bí cảnh/i.test(l))) {
    lines.push(`Bí cảnh: ${fmtNameList(secretRealms, 3)}.`);
  }
  if (events.length && !chains.length && !lines.some((l) => /Sự kiện:|thưởng khi làm việc|cơ duyên hiếm/i.test(l))) {
    lines.push(`Sự kiện: ${fmtNameList(events, 3)}.`);
  }

  // 6. Bổ sung Boss / Yêu thú cảnh giới cao nếu `generalSources` ẩn vì vượt cảnh giới
  if (enemies.length && !lines.some((l) => /hay mang thứ này|Rơi từ/i.test(l))) {
    const bosses = enemies.filter((e) => e.isBoss).map((e) => e.ten);
    const mobs = enemies.filter((e) => !e.isBoss).map((e) => e.ten);
    if (bosses.length) lines.push(`Rơi từ Boss: ${fmtNameList(bosses, 3)}.`);
    else if (mobs.length) lines.push(`Rơi từ yêu thú: ${fmtNameList(mobs, 3)}.`);
  }

  // 7. Bổ sung công thức luyện chế (ưu tiên dữ liệu runtime trước, fallback WIKI_CODEX)
  let hasRecipe = lines.some((l) => /Luyện từ|Luyện chế/i.test(l));
  if (!hasRecipe) {
    if (idx?.recipesByItem.has(it.id)) {
      lines.push(`Luyện từ ${idx.recipesByItem.get(it.id)}.`);
      hasRecipe = true;
    } else if (WIKI_CODEX.recipeByOut[it.ten]) {
      lines.push(WIKI_CODEX.recipeByOut[it.ten]);
      hasRecipe = true;
    }
  }

  // 7b. Fallback từ WIKI_CODEX chỉ khi dữ liệu runtime của game không tìm thấy nguồn nào
  if (!lines.length && WIKI_CODEX.relicSources[it.id]) {
    lines.push(WIKI_CODEX.relicSources[it.id]);
  }

  // 8. Kiểm tra đổi cống hiến tông môn (`sectLine`)
  let hasSect = false;
  if (lookup?.sectLine && ctx) {
    try {
      const sl = lookup.sectLine(ctx, it);
      if (sl?.text) {
        hasSect = true;
        if (!lines.some((l) => l.includes('Tông môn'))) lines.push(sl.text);
      }
    } catch {}
  }

  if (it.xuat_xu && !lines.some((l) => l.includes(it.xuat_xu))) {
    const nationName = ctx?.world?.nationName?.(it.xuat_xu) || it.xuat_xu;
    lines.push(`Đặc sản ${nationName}.`);
  }
  if (Array.isArray(it.nguon) && it.nguon.length) {
    lines.push(`Nguồn: ${it.nguon.join(', ')}.`);
  }

  const inShops = shops.length > 0;
  const inAuction = auctions.length > 0;
  const isBossDrop = enemies.some((e) => e.isBoss);
  const joined = lines.join(' · ');

  let tagLabel = 'Cơ duyên';
  if (inShops) tagLabel = 'Bán ở tiệm';
  else if (inAuction) tagLabel = 'Đấu giá';
  else if (chains.length) tagLabel = 'Chuỗi sự kiện';
  else if (secretRealms.length) tagLabel = 'Bí cảnh';
  else if (hasRecipe) tagLabel = 'Luyện chế';
  else if (hasSect) tagLabel = 'Tông môn';
  else if (isBossDrop) tagLabel = 'Rơi từ Boss';
  else if (enemies.length || /hay mang thứ này|Rơi từ yêu thú/i.test(joined)) tagLabel = 'Đánh quái';
  else if (/Mọc ở|câu được/i.test(joined)) tagLabel = 'Thu thập';
  else if (events.length || /thưởng khi làm việc|cơ duyên hiếm|Sự kiện:/i.test(joined)) tagLabel = 'Sự kiện';
  else if (it.theo_kiep || Number(it.pham_cap) === 8) tagLabel = 'Kỳ vật';

  const fallbackText = it.theo_kiep
    ? 'Kỳ vật sự kiện / bí cảnh (mang qua luân hồi, không bán ở tiệm).'
    : hasGenericUnknown
      ? 'Cơ duyên / sự kiện đặc biệt (không bán ở tiệm thường).'
      : 'Cơ duyên / sự kiện đặc biệt (không bán ở tiệm thường).';

  const result = {
    text: joined || fallbackText,
    inShops,
    shops,
    auctions,
    hasRecipe,
    tagLabel,
  };
  cache.set(it.id, result);
  return result;
}

function buildQuickSearchHint(it) {
  if (!it) return '';
  const parts = [];
  if (WIKI_CODEX.relicSources[it.id]) parts.push(WIKI_CODEX.relicSources[it.id]);
  if (WIKI_CODEX.recipeByOut[it.ten]) parts.push(WIKI_CODEX.recipeByOut[it.ten]);
  if (it.xuat_xu) parts.push(it.xuat_xu);
  if (Array.isArray(it.nguon) && it.nguon.length) parts.push(it.nguon.join(' '));
  return parts.join(' ');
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
    .map(([id, count]) => ({ id, label: formatKindLabel(id), count }))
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

/**
 * Gợi ý theo đúng cảnh giới hiện tại, dùng runtime content registry.
 */
export function getRealmRecommendations(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return { realmIndex: 0, realmName: 'Phàm Nhân', sections: [] };

  const realms = getDynamicRealms(tt);
  const cg = Math.max(0, Number(nv.canhGioi) || 0);
  const nextCg = Math.min(realms.length - 1, cg + 1);
  const realmName = realms[cg]?.ten || realmNameOf(tt, cg);
  const nextRealmName = realms[nextCg]?.ten || '';
  const bag = nv.tuiDo || {};
  const allItems = [...(tt.content?.items?.values?.() || [])];
  const KIND_VI = {
    cong_phap: 'Công pháp',
    phap_khi: 'Pháp khí',
    tru_vat: 'Trữ vật',
    phuong_tien: 'Phương tiện',
    dung_cu: 'Dụng cụ',
    dan_duoc: 'Đan dược',
    phu_luc: 'Phù lục',
    nguyen_lieu: 'Nguyên liệu',
  };

  const nextSlug = String(realms[nextCg]?.id || '').toLowerCase();
  const nextWords = nextRealmName.toLowerCase();
  const dotRealmOf = (it) => Number(it?.dot_pha?.canh_gioi ?? it?.dot_pha);
  const cultRealmOf = (it) => Number(it?.tu_luyen?.canh_gioi);
  let pills = allItems.filter((it) => {
    if (!it) return false;
    const dotRealm = dotRealmOf(it);
    const cultRealm = cultRealmOf(it);
    if (dotRealm === nextCg || cultRealm === nextCg) return true;
    const isDan = it.loai === 'dan_duoc' || /đan|hoàn|lộ|dịch/i.test(it.ten || '');
    if (!isDan) return false;
    const hay = `${it.id || ''} ${it.ten || ''} ${it.mo_ta || ''}`.toLowerCase();
    if (hay.includes('đột phá') && (Number(it.canh_gioi) === cg || Number(it.canh_gioi) === nextCg)) return true;
    if (nextSlug && hay.includes(nextSlug)) return true;
    if (nextWords && nextWords.length >= 4 && hay.includes(nextWords)) return true;
    if (nextCg === 3 && /kết\s*kim\s*đan|ngưng\s*kim|kết\s*đan/i.test(hay)) return true;
    if (nextCg === 2 && /trúc\s*cơ\s*đan/i.test(hay)) return true;
    if (nextCg === 4 && /nguyên\s*anh|hóa\s*anh|ngưng\s*anh/i.test(hay)) return true;
    if (nextCg === 5 && /hóa\s*thần|phá\s*cảnh|thần\s*linh/i.test(hay)) return true;
    return false;
  });
  if (!pills.length) {
    pills = allItems
      .filter((it) => {
        if (!it || it.loai !== 'dan_duoc') return false;
        const dotRealm = dotRealmOf(it);
        const cultRealm = cultRealmOf(it);
        if (dotRealm === nextCg || cultRealm === nextCg) return true;
        return !Number.isFinite(dotRealm) && !Number.isFinite(cultRealm) && Number(it.canh_gioi) === nextCg;
      })
      .sort((a, b) => (Number(b.pham_cap) || 0) - (Number(a.pham_cap) || 0) || (Number(b.gia) || 0) - (Number(a.gia) || 0));
  }
  const pillCards = pills.slice(0, 5).map((it) => ({
    itemId: it.id,
    name: it.ten || it.id,
    owned: (Number(bag[it.id]) || 0) > 0,
    note: (Number(bag[it.id]) || 0) > 0 ? `Đã có ×${bag[it.id]}` : `Chưa có · hỗ trợ tiến cảnh ${nextRealmName}`,
  }));

  const topGear = allItems
    .filter((it) => it && Number(it.canh_gioi) === cg && ['cong_phap', 'phap_khi', 'tru_vat', 'phuong_tien', 'dung_cu'].includes(it.loai))
    .sort((a, b) => (Number(b.pham_cap) || 0) - (Number(a.pham_cap) || 0) || (Number(b.gia) || 0) - (Number(a.gia) || 0))
    .slice(0, 6)
    .map((it) => ({
      itemId: it.id,
      name: it.ten || it.id,
      owned: (Number(bag[it.id]) || 0) > 0,
      note: `${KIND_VI[it.loai] || it.loai} · Phẩm ${it.pham_cap || 1}${(Number(bag[it.id]) || 0) > 0 ? ' (đã có)' : ''}`,
    }));

  const dongPhuTips = [];
  if (cg <= 1) {
    dongPhuTips.push({ name: 'Lập Động phủ cạnh Linh mạch cấp 1–2', note: 'Trồng linh dược chủ liệu cho Trúc Cơ Đan ngay từ Luyện Khí.' });
    dongPhuTips.push({ name: 'Mở Kho & đặt Trận pháp phòng hộ cơ bản', note: 'Tránh bị cướp và tiết kiệm ô túi đồ.' });
  } else if (cg <= 3) {
    dongPhuTips.push({ name: 'Khai Ao Linh Ngư & Chuồng Linh Cầm', note: 'Nuôi giống cá hiếm / linh cầm sinh sản thụ động mỗi năm.' });
    dongPhuTips.push({ name: 'Nâng cấp Lò Đan / Lò Khí tại Động phủ', note: 'Luyện đan đột phá Kết Đan / Nguyên Anh đỡ tốn phí thuê lò.' });
  } else {
    dongPhuTips.push({ name: 'Chuyển phủ về Linh mạch cao cấp + Truyền Tống Trận', note: 'Rút ngắn thời gian di chuyển liên quốc gia khi đi săn & buôn.' });
    dongPhuTips.push({ name: 'Tích lũy Động Phủ Luân Hồi & cất đồ Khắc Ấn', note: 'Mở rộng kho Luân Hồi và lưu Bản Mệnh Pháp Bảo chuẩn bị cho kiếp sau.' });
  }

  return {
    realmIndex: cg,
    realmName,
    nextRealmName,
    sections: [
      { id: 'breakthrough', title: `Đan đột phá & tu luyện (${nextRealmName || realmName})`, items: pillCards },
      { id: 'gear', title: `Đồ & Công pháp đầu bảng bậc ${realmName}`, items: topGear },
      { id: 'dong_phu', title: `Bố trí Động phủ tối ưu cho ${realmName}`, tips: dongPhuTips },
    ],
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
    const source = buildQuickSearchHint(it);
    const realmName = realms[cg]?.ten || realmNameOf(tt, cg);
    const loaiLabel = formatKindLabel(it.loai);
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
