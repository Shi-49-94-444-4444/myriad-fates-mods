// Mô-đun sâu đánh giá từng ô vật phẩm trong Tiệm (Mua/Bán) và Túi đồ để tô viền lấp lánh theo ngữ cảnh:
//   - buy_cheap   (Đỏ): giá rẻ / mua lời chênh lệch vùng
//   - sell_good   (Xanh lá): giá tốt / đúng giá đỉnh nên bán tại đây
//   - upgrade     (Vàng kim): đột phá đúng tầng, bí phương chưa học, nâng cấp lò/túi/phương tiện, bảo vật ẩn, tiến hóa ngự linh
//   - build_match (Xanh lam): công pháp / pháp khí hợp linh căn, hệ đang tu, ý cảnh, đạo thống và đúng cảnh giới
//   - craft_need  (Tím lưu ly): chủ liệu bí phương đã học, phụ liệu vượt phẩm giảm hỏng, dẫn dược cùng hệ/tương sinh
// 100% chỉ đọc (không mod.patch, không khóa Tỉ thí).

import { inspectSingleItemPrice } from './market_engine.js';

const ELEM_LABELS = {
  kim: 'Kim',
  moc: 'Mộc',
  thuy: 'Thủy',
  hoa: 'Hỏa',
  tho: 'Thổ',
  loi: 'Lôi',
  bang: 'Băng',
  phong: 'Phong',
  am: 'Ám',
  quang: 'Quang',
  vo_sac: 'Vô sắc',
};

const REALM_NAMES = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];

const EQUIP_SLOT_LABELS = {
  tru_vat: 'Trữ vật',
  di_lai: 'Phương tiện',
  luyen_dan: 'Lò đan',
  luyen_bao: 'Lò khí',
  che_phu: 'Bút phù',
  tran_phap: 'Bàn trận',
  di_hoa: 'Dị hỏa',
};

const EVIL_TAGS = new Set(['ma', 'thi', 'quy', 'doc', 'hop_hoan', 'nghich']);

export const HIGHLIGHT_META = Object.freeze({
  buy_cheap: { id: 'buy_cheap', label: 'Giá rẻ nên mua', short: 'Giá rẻ', color: '#dc2626' },
  sell_good: { id: 'sell_good', label: 'Giá tốt nên bán', short: 'Bán lời', color: '#16a34a' },
  upgrade: { id: 'upgrade', label: 'Đột phá / Nâng cấp', short: 'Nâng cấp', color: '#d97706' },
  build_match: { id: 'build_match', label: 'Hợp hệ đang tu', short: 'Hợp hệ', color: '#0284c7' },
  craft_need: { id: 'craft_need', label: 'Luyện chế cần', short: 'Luyện chế', color: '#9333ea' },
});

// Ngũ hành tương sinh (dẫn dược sinh xuất phẩm -> tăng hạng Trung/Thượng)
const SHENG_MAP = {
  moc: 'hoa',
  hoa: 'tho',
  tho: 'kim',
  kim: 'thuy',
  thuy: 'moc',
};

function getGradeRank(tt, item) {
  const g = Number(item?.pham_cap) || 1;
  try {
    const pham = tt?.core?.['character/pham'];
    if (pham?.gradeRank) return Math.max(1, Number(pham.gradeRank(g)) || g);
  } catch {}
  return g === 8 ? 100 : Math.max(1, g);
}

function getRealmName(tt, realmIdx) {
  const list = tt?.core?.['kernel/realms']?.CANH_GIOI;
  return list?.[realmIdx]?.ten || REALM_NAMES[realmIdx] || `Cảnh giới ${realmIdx}`;
}

function guideRelationFallback(danItem, outItem) {
  const a = Array.isArray(danItem?.he) ? danItem.he[0] : '';
  const b = Array.isArray(outItem?.he) ? outItem.he[0] : '';
  if (!a || !b || a === 'vo_sac' || b === 'vo_sac') return undefined;
  if (a === b) return 'cung';
  if (SHENG_MAP[a] === b) return 'sinh';
  return undefined;
}

/**
 * Dựng hồ sơ nhanh của nhân vật hiện tại (< 0.5ms) để đánh giá hàng chục ô vật phẩm trong Tiệm/Túi mà không tốn CPU.
 */
export function buildCharacterProfile(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  const content = tt?.content;
  if (!nv || !content) return null;

  const realm = Number(nv.canhGioi) || 0;
  const nextRealm = realm + 1;
  const rootElems = new Set(Array.isArray(nv.linhCan?.he) ? nv.linhCan.he : []);
  const meridianElems = new Set();
  const meridianItemIds = new Set();
  let isBodyCultivator = false;
  let isSwordCultivator = false;

  for (const m of nv.kinhMach?.manh || []) {
    if (!m?.item) continue;
    meridianItemIds.add(m.item);
    const it = content.items?.get?.(m.item);
    if (!it) continue;
    for (const h of it.he || []) {
      if (h && h !== 'vo_sac') meridianElems.add(h);
    }
    if (Array.isArray(it.tag)) {
      if (it.tag.includes('the')) isBodyCultivator = true;
      if (it.tag.includes('kiem')) isSwordCultivator = true;
    }
  }

  const intentElems = new Set();
  for (const [k, rec] of Object.entries(nv.yCanh || {})) {
    const lv = typeof rec === 'number' ? rec : Number(rec?.tang ?? rec?.diem ?? 0);
    if (lv >= 1) {
      if (k === 'the') isBodyCultivator = true;
      else if (k === 'kiem') isSwordCultivator = true;
      else if (ELEM_LABELS[k]) intentElems.add(k);
    }
  }

  // Đường tu (chính / trung / tà) để không gợi ý đồ ma đạo cho người tu chính đạo thuần
  const isEvilPath = nv.duongTu === 'ta' || nv.duongTu === 'ma' || (Number(nv.chiSo?.ma_khi) || 0) >= 30;
  const isStrictRighteous = !isEvilPath && (nv.duongTu === 'chinh' || (Number(nv.chiSo?.chinh_khi) || 0) >= 20);

  // Nghề đang theo & các bí phương đã học
  const activeProfs = new Set();
  for (const [prof, info] of Object.entries(nv.nghe || {})) {
    if (info && (Number(info.bac) >= 0 || Number(info.kinhNghiem) > 0)) activeProfs.add(prof);
  }
  const learnedRecipeIds = new Set(Array.isArray(nv.donPhuong) ? nv.donPhuong : []);
  const learnedRecipes = [];
  const mainMatToRecipes = new Map();

  for (const dpId of learnedRecipeIds) {
    const dp = content.donPhuong?.get?.(dpId);
    if (!dp) continue;
    const outItem = dp.ra ? content.items?.get?.(dp.ra) : null;
    const outGrade = outItem ? getGradeRank(tt, outItem) : 1;
    // Chỉ ưu tiên các bí phương còn giá trị ở cảnh giới hiện tại trở lên (tránh gợi ý rác bậc quá thấp)
    if (outGrade + 2 < Math.max(1, realm)) continue;
    const rec = { dp, outItem, outGrade };
    learnedRecipes.push(rec);
    for (const c of dp.chu || []) {
      if (!c?.id) continue;
      let arr = mainMatToRecipes.get(c.id);
      if (!arr) { arr = []; mainMatToRecipes.set(c.id, arr); }
      arr.push(rec);
    }
  }

  // Nguyên liệu tiến hóa Ngự linh đang nuôi
  const evoNeeded = new Map();
  for (const fam of nv.nguLinh || []) {
    const enemyDef = fam?.loaiId ? content.enemies?.get?.(fam.loaiId) : (fam?.template ? content.enemies?.get?.(fam.template) : null);
    for (const ev of enemyDef?.tien_hoa || []) {
      for (const [matId, needQty] of Object.entries(ev?.lieu || {})) {
        const have = Number(nv.tuiDo?.[matId]) || 0;
        if (have < Number(needQty || 1)) {
          evoNeeded.set(matId, { famName: fam.ten || enemyDef?.ten || 'Ngự linh', need: Number(needQty || 1), have });
        }
      }
    }
  }

  // Đánh giá điểm trang bị đang đeo (doTot) để nhận ra món mới trong tiệm có thật sự mạnh hơn không
  const tuiDoMod = tt?.core?.['character/tui_do'];
  const equippedScores = new Map();
  for (const slotKey of Object.keys(EQUIP_SLOT_LABELS)) {
    try {
      const curId = tuiDoMod?.dangDeo ? tuiDoMod.dangDeo(nv, slotKey) : null;
      const sc = curId && tuiDoMod?.doTot ? Number(tuiDoMod.doTot(nv, content, curId)) || 0 : 0;
      equippedScores.set(slotKey, { id: curId || '', score: sc });
    } catch {
      equippedScores.set(slotKey, { id: '', score: 0 });
    }
  }

  // Kiểm tra đang bị thương / hỏa độc và đã có đan chữa chưa
  const injury = Number(nv.thuongThe) || 0;
  const fireToxin = Number(nv.fireToxin) || 0;
  let hasHealPill = false;
  let hasDetoxPill = false;
  for (const [id, qty] of Object.entries(nv.tuiDo || {})) {
    if (!qty || qty <= 0) continue;
    const it = content.items?.get?.(id);
    if (!it || it.loai !== 'dan_duoc') continue;
    if (it.dung?.some?.((d) => d.thuong_the < 0 || d.chua_thuong)) hasHealPill = true;
    if (it.dung?.some?.((d) => d.hoa_doc < 0)) hasDetoxPill = true;
  }

  // Mức phẩm tối thiểu của công pháp / pháp khí đang xếp để lọc bớt đồ yếu hơn hẳn
  let bestMeridianGrade = 0;
  for (const id of meridianItemIds) {
    const it = content.items?.get?.(id);
    if (it) bestMeridianGrade = Math.max(bestMeridianGrade, getGradeRank(tt, it));
  }

  return {
    nv,
    realm,
    nextRealm,
    rootElems,
    meridianElems,
    meridianItemIds,
    intentElems,
    isBodyCultivator,
    isSwordCultivator,
    isEvilPath,
    isStrictRighteous,
    activeProfs,
    learnedRecipeIds,
    learnedRecipes,
    mainMatToRecipes,
    evoNeeded,
    equippedScores,
    injury,
    fireToxin,
    hasHealPill,
    hasDetoxPill,
    bestMeridianGrade,
    tuiDo: nv.tuiDo || {},
  };
}

function evaluateUpgradeSignals(tt, item, profile, offer = null) {
  const reasons = [];
  const content = tt?.content;
  const owned = Number(profile.tuiDo[item.id]) || 0;

  // 1. Đồ phủ bụi ẩn bảo vật (đã soi thấy linh khí ẩn giấu)
  if (offer?.treasure && offer?.hint) {
    reasons.push('Vật lạ ẩn linh khí (có thể là bảo vật)');
  }

  // 2. Đan / vật trợ đột phá cho cảnh giới kế tiếp
  if (item.dot_pha && Number(item.dot_pha.canh_gioi) === profile.nextRealm && owned < 2) {
    const bonus = item.dot_pha.ti_le ? ` (+${Math.round(item.dot_pha.ti_le * 100)}%)` : '';
    reasons.push(`Trợ đột phá ${getRealmName(tt, profile.nextRealm)}${bonus}${owned ? ` · mới có ${owned}` : ''}`);
  }

  // 3. Bí phương chưa học thuộc nghề đang theo & hợp cảnh giới
  if (item.loai === 'don_phuong' && item.day && !profile.learnedRecipeIds.has(item.day) && owned === 0) {
    const dp = content?.donPhuong?.get?.(item.day);
    if (dp && (profile.activeProfs.size === 0 || profile.activeProfs.has(dp.nghe))) {
      const outIt = dp.ra ? content.items?.get?.(dp.ra) : null;
      const outGrade = outIt ? getGradeRank(tt, outIt) : getGradeRank(tt, item);
      if (outGrade >= Math.max(1, profile.realm) && outGrade <= profile.realm + 3) {
        reasons.push(`Bí phương chưa học (${outIt?.ten || dp.ten || 'hợp nghề hiện tại'})`);
      }
    }
  }

  // 4. Nâng cấp Trữ vật / Phương tiện / Dụng cụ luyện chế / Dị hỏa
  // Nếu shop bán nhiều món cùng 1 ô (vd 5 cái lò đan), chỉ đánh dấu món TỐT NHẤT dùng được ở cảnh giới này (bestShopUpgradeBySlot)
  const tuiDoMod = tt?.core?.['character/tui_do'];
  const slotKey = tuiDoMod?.oTrangBiCua ? tuiDoMod.oTrangBiCua(content, item.id) : null;
  if (slotKey && EQUIP_SLOT_LABELS[slotKey] && owned === 0) {
    const cur = profile.equippedScores.get(slotKey) || { id: '', score: 0 };
    const reqRealm = Number(item.canh_gioi) || 0;
    const isCraftTool = ['luyen_dan', 'luyen_bao', 'che_phu', 'tran_phap'].includes(slotKey);
    const profOk = !isCraftTool || profile.activeProfs.size === 0 || profile.activeProfs.has(slotKey);
    const bestInShopId = offer?._bestSlotItemId;
    const allowedByShopPick = !bestInShopId || bestInShopId === item.id;
    if (profOk && allowedByShopPick && reqRealm <= profile.realm && cur.id !== item.id) {
      let candScore = getGradeRank(tt, item) * 10;
      try {
        if (tuiDoMod?.doTot) candScore = Number(tuiDoMod.doTot(profile.nv, content, item.id)) || candScore;
      } catch {}
      if (!cur.id || candScore > cur.score) {
        const slotLbl = EQUIP_SLOT_LABELS[slotKey];
        reasons.push(
          isCraftTool
            ? `${slotLbl} tốt nhất tiệm, mạnh hơn đồ đang đeo (giảm tỉ lệ hỏng)`
            : `${slotLbl} nâng cấp tốt nhất tiệm cho cảnh giới hiện tại`,
        );
      }
    }
  }

  // 5. Nguyên liệu tiến hóa Ngự linh đang nuôi
  const evo = profile.evoNeeded.get(item.id);
  if (evo) {
    reasons.push(`Cần để tiến hóa ${evo.famName} (thiếu ${Math.max(1, evo.need - evo.have)})`);
  }

  // 6. Đan trị thương / giải hỏa độc khi đang cần gấp
  if (item.loai === 'dan_duoc' && Array.isArray(item.dung)) {
    if (profile.fireToxin >= 15 && !profile.hasDetoxPill && item.dung.some((d) => d.hoa_doc < 0)) {
      reasons.push('Giải hỏa độc đang tích tụ');
    }
    if (profile.injury >= 1 && !profile.hasHealPill && item.dung.some((d) => d.thuong_the < 0 || d.chua_thuong)) {
      reasons.push('Chữa thương thế hiện tại');
    }
  }

  return reasons;
}

function evaluateBuildMatchSignals(tt, item, profile) {
  if (item.loai !== 'cong_phap' && item.loai !== 'phap_khi') return [];
  const owned = Number(profile.tuiDo[item.id]) || 0;
  if (owned > 0 || profile.meridianItemIds.has(item.id)) return [];

  // Bỏ qua đồ ma/tà nếu người chơi đang đi chính đạo thuần
  if (profile.isStrictRighteous && Array.isArray(item.tag) && item.tag.some((t) => EVIL_TAGS.has(t))) {
    return [];
  }

  const reqRealm = Number(item.canh_gioi) || 0;
  const gRank = getGradeRank(tt, item);
  // Chỉ gợi ý đồ dùng được ở cảnh giới này (hoặc trên 1 bậc để chuẩn bị) và không quá yếu so với cảnh giới
  if (reqRealm > profile.realm + 1) return [];
  const minUsefulGrade = Math.max(1, profile.realm);
  if (gRank < minUsefulGrade && gRank < profile.bestMeridianGrade) return [];

  const matched = [];
  const itemElems = (item.he || []).filter((h) => h && h !== 'vo_sac');

  const rootHit = itemElems.filter((h) => profile.rootElems.has(h));
  if (rootHit.length) {
    matched.push(`hợp Linh căn ${rootHit.map((h) => ELEM_LABELS[h] || h).join('/')}`);
  }
  const kmHit = itemElems.filter((h) => profile.meridianElems.has(h) && !rootHit.includes(h));
  if (kmHit.length) {
    matched.push(`cùng hệ Kinh mạch (${kmHit.map((h) => ELEM_LABELS[h] || h).join('/')})`);
  }
  const intentHit = itemElems.filter((h) => profile.intentElems.has(h));
  if (intentHit.length) {
    matched.push(`hợp Ý cảnh ${intentHit.map((h) => ELEM_LABELS[h] || h).join('/')}`);
  }
  if (profile.isBodyCultivator && Array.isArray(item.tag) && item.tag.includes('the')) {
    matched.push('hợp lối Thể tu');
  }
  if (profile.isSwordCultivator && Array.isArray(item.tag) && item.tag.includes('kiem')) {
    matched.push('hợp lối Kiếm tu');
  }

  if (!matched.length) return [];
  const realmNote = reqRealm > profile.realm ? ` · dùng ở ${getRealmName(tt, reqRealm)}` : '';
  return [`${item.loai === 'cong_phap' ? 'Công pháp' : 'Pháp khí'} ${matched.slice(0, 2).join(', ')}${realmNote}`];
}

function evaluateCraftNeedSignals(tt, item, profile) {
  if (!['linh_duoc', 'yeu_tai', 'nguyen_lieu'].includes(item.loai)) return [];
  if (!profile.learnedRecipes.length) return [];

  const reasons = [];
  const owned = Number(profile.tuiDo[item.id]) || 0;
  const craftBase = tt?.core?.['progress/craft_base'];
  const gRank = getGradeRank(tt, item);

  // 1. Chủ liệu trực tiếp của bí phương đã học
  const mainRecs = profile.mainMatToRecipes.get(item.id) || [];
  if (mainRecs.length && owned < 8) {
    const names = mainRecs.slice(0, 2).map((r) => r.outItem?.ten || r.dp.ten || r.dp.id).join(', ');
    reasons.push(`Chủ liệu luyện ${names}${owned > 0 ? ` (đang có ${owned})` : ' (chưa có)'}`);
  }

  // 2. Phụ liệu vượt phẩm (giảm tỉ lệ hỏng) hoặc Dẫn dược cùng hệ (giảm hỏng) / tương sinh (tăng hạng Thượng)
  let bestSideNote = '';
  let bestGuideNote = '';
  for (const { dp, outItem } of profile.learnedRecipes) {
    if (!outItem) continue;
    // Phụ liệu vượt phẩm
    if (!bestSideNote && Array.isArray(dp.phu) && owned < 6) {
      for (const req of dp.phu) {
        const fits = craftBase?.fitsSide
          ? craftBase.fitsSide(item, req)
          : (item.loai === req.loai && (!req.he || (item.he || []).some((h) => req.he.includes(h))) && gRank >= (req.pham ?? 1));
        const reqGrade = Number(req.pham) || 1;
        if (fits && gRank > reqGrade) {
          bestSideNote = `Phụ liệu vượt ${gRank - reqGrade} phẩm cho ${outItem.ten} (giảm tỉ lệ hỏng)`;
          break;
        }
      }
    }
    // Dẫn dược hợp hệ (chỉ linh dược / yêu tài)
    if (!bestGuideNote && (item.loai === 'linh_duoc' || item.loai === 'yeu_tai') && gRank >= Math.max(1, profile.realm) && owned < 6) {
      const rel = craftBase?.guideRelation ? craftBase.guideRelation(item, outItem) : guideRelationFallback(item, outItem);
      if (rel === 'cung') {
        bestGuideNote = `Dẫn dược cùng hệ cho ${outItem.ten} (giảm tỉ lệ hỏng)`;
      } else if (rel === 'sinh') {
        bestGuideNote = `Dẫn dược tương sinh cho ${outItem.ten} (tăng tỉ lệ hạng Trung/Thượng)`;
      }
    }
    if (bestSideNote && bestGuideNote) break;
  }

  if (bestSideNote) reasons.push(bestSideNote);
  if (bestGuideNote && !reasons.length) reasons.push(bestGuideNote);
  return reasons;
}

/**
 * Tìm món nâng cấp tốt nhất (dùng được ở cảnh giới hiện tại) cho từng ô trang bị trong danh sách offers của tiệm,
 * tránh tình trạng tiệm bán 5 cái lò đan thì cả 5 cái đều phát sáng vàng.
 */
export function findBestShopUpgradePerSlot(tt, offers, profile) {
  const bestBySlot = new Map();
  const content = tt?.content;
  const tuiDoMod = tt?.core?.['character/tui_do'];
  if (!content || !tuiDoMod?.oTrangBiCua || !Array.isArray(offers) || !profile) return bestBySlot;

  for (const off of offers) {
    if (!off?.itemId || off.fake || (off.stock !== undefined && off.stock <= 0)) continue;
    const item = content.items?.get?.(off.itemId);
    if (!item || (Number(item.canh_gioi) || 0) > profile.realm) continue;
    const slotKey = tuiDoMod.oTrangBiCua(content, item.id);
    if (!slotKey || !EQUIP_SLOT_LABELS[slotKey]) continue;
    let sc = getGradeRank(tt, item) * 10;
    try {
      if (tuiDoMod.doTot) sc = Number(tuiDoMod.doTot(profile.nv, content, item.id)) || sc;
    } catch {}
    const prev = bestBySlot.get(slotKey);
    if (!prev || sc > prev.score || (sc === prev.score && (off.unitPrice || 0) < (prev.price || Infinity))) {
      bestBySlot.set(slotKey, { id: item.id, score: sc, price: off.unitPrice || 0 });
    }
  }
  return bestBySlot;
}

/**
 * Đánh giá 1 vật phẩm trong ngữ cảnh:
 * - mode: 'buy' (tab Mua ở tiệm) | 'sell' (tab Bán ở tiệm) | 'bag' (Túi đồ nhân vật)
 * - liveEntry: offerView (khi mode='buy') hoặc sellView (khi mode='sell') từ tt.game.shopView()
 * Trả về: { kind, meta, reasons[] } hoặc null nếu không cần nổi bật.
 */
export function evaluateItemHighlight(tt, itemId, { mode = 'buy', liveEntry = null, profile = null, priceInfo = undefined, bestShopSlots = null } = {}) {
  const content = tt?.content;
  const item = content?.items?.get?.(itemId);
  if (!item || !item.gia) return null;

  // Bỏ qua hàng giả, hàng hết, hoặc món bị khóa mua (trừ trường hợp chỉ thiếu linh thạch vẫn đáng chú ý)
  if (mode === 'buy') {
    if (liveEntry?.fake || (liveEntry?.stock !== undefined && liveEntry.stock <= 0)) return null;
    if (liveEntry?.lockedReason && liveEntry.lockCode !== 'short_funds') return null;
  }
  if (mode === 'sell' && (liveEntry?.locked || liveEntry?.lockedReason)) {
    return null;
  }

  const pInfo = priceInfo !== undefined ? priceInfo : inspectSingleItemPrice(tt, itemId);

  // ========================== CHẾ ĐỘ BÁN / TÚI ĐỒ ==========================
  if (mode === 'sell' || mode === 'bag') {
    // Tiệm không chuyên loại này hoặc đang bị ép giá -> không bao giờ báo "nên bán"!
    if (liveEntry?.offTrade || liveEntry?.squeezed) return null;

    // Không bao giờ khuyên bán công pháp/pháp khí đang xếp kinh mạch, đan đột phá tầng kế tiếp, bí phương chưa học hoặc đồ đã khóa
    const prof = profile || buildCharacterProfile(tt);
    if (prof?.meridianItemIds?.has(itemId)) return null;
    if (item.dot_pha && Number(item.dot_pha.canh_gioi) === prof?.nextRealm) return null;
    if (item.loai === 'don_phuong' && item.day && !prof?.learnedRecipeIds?.has(item.day)) return null;
    if (mode === 'bag') {
      try {
        const tuiDo = tt?.core?.['character/tui_do'];
        if (tuiDo?.daKhoa && tuiDo.daKhoa(prof?.nv, itemId)) return null;
      } catch {}
    }

    const reasons = [];
    let isGoodSell = false;

    if (pInfo?.isLocalPeak) {
      isGoodSell = true;
      reasons.push(`Đúng giá đỉnh toàn bản đồ (${pInfo.localSell} LT), nên bán tại đây`);
    } else if (liveEntry?.trend === 'up' && Number(liveEntry.trendPct) >= 12) {
      isGoodSell = true;
      reasons.push(`Tiệm đang thu cao hơn thường +${Math.round(liveEntry.trendPct)}% (${liveEntry.unitPrice} LT)`);
    } else if (
      pInfo &&
      pInfo.localSell > 0 &&
      pInfo.bestPrice > 0 &&
      pInfo.localSell >= pInfo.bestPrice * 0.92 &&
      (pInfo.bestPrice - (pInfo.minHumanSell || 0)) >= 15
    ) {
      isGoodSell = true;
      reasons.push(`Gần giá đỉnh tại đây (${pInfo.localSell}/${pInfo.bestPrice} LT), bán được giá`);
    }

    if (!isGoodSell) return null;
    return {
      kind: 'sell_good',
      meta: HIGHLIGHT_META.sell_good,
      reasons,
    };
  }

  // ========================== CHẾ ĐỘ MUA TRONG TIỆM ==========================
  const prof = profile || buildCharacterProfile(tt);
  if (!prof) return null;

  const cheapReasons = [];
  const unitPrice = Number(liveEntry?.unitPrice) || Number(pInfo?.localBuy) || Number(item.gia) || 0;
  const currency = liveEntry?.currency || 'linh_thach';
  const isOverpricedHere = liveEntry?.trend === 'up' && Number(liveEntry.trendPct) >= 5;
  if (currency === 'linh_thach' && unitPrice > 0 && !isOverpricedHere) {
    if (liveEntry?.trend === 'down' && Number(liveEntry.trendPct) <= -12) {
      cheapReasons.push(`Giá tiệm rẻ hơn thường ${Math.abs(Math.round(liveEntry.trendPct))}% (${unitPrice} LT)`);
    }
    const arbProfit = pInfo?.bestPrice ? Math.round(pInfo.bestPrice - unitPrice) : (pInfo?.localBuyProfit || 0);
    if (arbProfit >= Math.max(30, Math.round(unitPrice * 0.25))) {
      cheapReasons.push(`Chở sang ${pInfo.bestCityName} bán lời +${arbProfit} LT/món`);
    }
  }

  let offerForUpgrade = liveEntry;
  if (bestShopSlots && bestShopSlots.size) {
    const tuiDoMod = tt?.core?.['character/tui_do'];
    const sk = tuiDoMod?.oTrangBiCua ? tuiDoMod.oTrangBiCua(content, item.id) : null;
    if (sk && bestShopSlots.has(sk)) {
      offerForUpgrade = { ...(liveEntry || {}), _bestSlotItemId: bestShopSlots.get(sk).id };
    }
  }

  const upgradeReasons = evaluateUpgradeSignals(tt, item, prof, offerForUpgrade);
  const buildReasons = evaluateBuildMatchSignals(tt, item, prof);
  const craftReasons = evaluateCraftNeedSignals(tt, item, prof);

  // Độ ưu tiên màu viền ở tab Mua:
  // 1) Bảo vật ẩn & Đan đột phá đúng tầng -> luôn Vàng kim để không bỏ lỡ
  // 2) Giá rẻ / Mua lời rõ -> Đỏ lấp lánh (đúng yêu cầu: viền đỏ = giá rẻ nên mua)
  // 3) Nâng cấp trang bị / Bí phương / Tiến hóa ngự linh -> Vàng kim
  // 4) Công pháp / Pháp khí hợp hệ đang tu -> Xanh lam
  // 5) Nguyên liệu / Dẫn dược luyện chế cần -> Tím lưu ly
  const isCriticalUpgrade = Boolean(
    (liveEntry?.treasure && liveEntry?.hint) ||
    (item.dot_pha && Number(item.dot_pha.canh_gioi) === prof.nextRealm && (Number(prof.tuiDo[item.id]) || 0) < 2),
  );

  let chosenKind = '';
  if (isCriticalUpgrade && upgradeReasons.length) {
    chosenKind = 'upgrade';
  } else if (cheapReasons.length) {
    chosenKind = 'buy_cheap';
  } else if (upgradeReasons.length) {
    chosenKind = 'upgrade';
  } else if (buildReasons.length) {
    chosenKind = 'build_match';
  } else if (craftReasons.length) {
    chosenKind = 'craft_need';
  }

  if (!chosenKind) return null;

  // Gom đầy đủ mọi lý do để hiện rõ khi rê chuột (ưu tiên lý do của nhóm màu chính lên đầu)
  const orderedReasons = chosenKind === 'buy_cheap'
    ? [...cheapReasons, ...upgradeReasons, ...buildReasons, ...craftReasons]
    : chosenKind === 'upgrade'
      ? [...upgradeReasons, ...cheapReasons, ...buildReasons, ...craftReasons]
      : chosenKind === 'build_match'
        ? [...buildReasons, ...cheapReasons, ...upgradeReasons, ...craftReasons]
        : [...craftReasons, ...cheapReasons, ...upgradeReasons, ...buildReasons];

  return {
    kind: chosenKind,
    meta: HIGHLIGHT_META[chosenKind],
    reasons: orderedReasons.slice(0, 3),
  };
}
