// Lõi tính điểm & tối ưu tổ hợp Kinh Mạch (dùng engine computeMeridianEffects + taoBenTa + itemSet + combo)
// 100% chỉ đọc trong lúc tính toán, áp dụng qua lệnh chuẩn goHetManh/datManh -> không khóa Tỉ thí

import {
  MAIN_GOALS,
  SEARCH_DEPTHS,
  isEvilItem,
  itemMatchesTag,
  tagRankWeight,
  isFamiliarSlotUnlocker,
  computeItemPriorityScore,
  classifyHttPiece,
  getMeridiansApi,
  evaluateMeridians,
  isMeridianPiece,
  pieceRealmOf,
  itemRealmForOptimizer,
  gradeRankForOptimizer,
} from './build_catalog.js';

export const MOD_ID = 'kinh_mach_sach_luoc';
const KEY_LOADOUTS = `mod:${MOD_ID}:loadouts`;

export const GOALS = MAIN_GOALS;
export { SEARCH_DEPTHS };

const COMBO_LABELS = {
  no_doc: 'Nổ độc/thiêu',
  phe_tram_doc: 'Phệ trăm độc',
  bang_phong_nhanh: 'Hàn kích',
  bang_phong: 'Băng phong',
  troi_roi_chem: 'Trói rồi chém',
  pha_giap_quet: 'Phá giáp quét',
  pha_giap_tram: 'Phá giáp trảm',
  xe_thuan: 'Xé thuẫn',
  an_kich: 'Ấn kích',
  tuyet_mach: 'Tuyệt mạch',
  ngu_phong_sat_chieu: 'Ngự phong sát chiêu',
  cuong_the: 'Cường thể',
  huyet_chien: 'Huyết chiến',
  hoa_thieu_thuan: 'Hỏa thiêu thuẫn',
  kim_cuong: 'Kim cương',
  doat_ma_tinh: 'Đoạt ma tinh',
  ma_niem: 'Ma niệm',
  thu_tran: 'Thú trận',
  tich_the_nhanh: 'Tích thế nhanh',
  hop_kich_mo_duong: 'Hợp kích mở đường',
};

const FALLBACK_COMBO_PAIRS = [
  { id: 'no_doc', a: (effs) => effs.has('poison') || effs.has('burn') || effs.has('bleed'), b: (effs) => effs.has('detonate') },
  { id: 'bang_phong', a: (effs) => effs.has('chill'), b: (_e, ch) => (!ch.dang || ch.dang === 'cong') && (Number(ch.uy) || 0) >= 1.2 },
  { id: 'troi_roi_chem', a: (_e, ch) => ch.dang === 'khong_che', b: (_e, ch) => (!ch.dang || ch.dang === 'cong') && (Number(ch.uy) || 0) >= 1.2 },
  { id: 'pha_giap_tram', a: (effs) => effs.has('sunder'), b: (_e, ch) => (!ch.dang || ch.dang === 'cong') && (Number(ch.uy) || 0) >= 1.15 },
  { id: 'xe_thuan', a: (effs) => effs.has('shieldBreak'), b: (_e, ch) => (!ch.dang || ch.dang === 'cong') && (Number(ch.uy) || 0) >= 1.15 },
  { id: 'an_kich', a: (effs) => effs.has('mark'), b: (_e, ch) => Array.isArray(ch.markTriggers) && ch.markTriggers.length > 0 },
  { id: 'tuyet_mach', a: (effs) => effs.has('decay'), b: (effs) => effs.has('poison') || effs.has('burn') || effs.has('bleed') },
  { id: 'kim_cuong', a: (_e, ch) => ch.dang === 'thu', b: (effs, ch) => ch.dang === 'hoi_phuc' || effs.has('regen') },
];

export function normalizeOptimizerConfig(goalOrConfig) {
  if (goalOrConfig && goalOrConfig._norm) return goalOrConfig;
  if (typeof goalOrConfig === 'string') {
    return {
      _norm: true,
      goal: goalOrConfig || 'can_bang',
      tags: [],
      splashSlots: [],
      allowChinh: true,
      allowTa: true,
      minRealm: -1,
      realmPolicy: 'prefer',
      balanceSpirit: true,
      depth: 'deep',
    };
  }
  const c = goalOrConfig && typeof goalOrConfig === 'object' ? goalOrConfig : {};
  const validKinds = new Set(['thu', 'khoi_loi', 'trung', 'thi', 'hon']);
  return {
    _norm: true,
    goal: typeof c.goal === 'string' ? c.goal : 'can_bang',
    tags: Array.isArray(c.tags) ? [...new Set(c.tags.filter((x) => typeof x === 'string' && x.includes(':')))] : [],
    splashSlots: Array.isArray(c.splashSlots) ? [...new Set(c.splashSlots.filter((x) => validKinds.has(x)))] : [],
    allowChinh: c.allowChinh !== false,
    allowTa: c.allowTa !== false,
    minRealm: Number.isFinite(Number(c.minRealm)) ? Number(c.minRealm) : -1,
    realmPolicy: c.realmPolicy === 'strict' ? 'strict' : 'prefer',
    balanceSpirit: c.balanceSpirit !== false,
    depth: SEARCH_DEPTHS.some((d) => d.value === c.depth) ? c.depth : 'deep',
  };
}

// Cache nhẹ theo đối tượng `item` để không gọi lặp isEvilItem / classifyHttPiece / itemMatchesTag hàng chục nghìn lần trong vòng lặp tối ưu
const _itemStaticCache = new WeakMap();
function getItemStaticMeta(tt, it) {
  let m = _itemStaticCache.get(it);
  if (!m) {
    const nl = it.ngu_linh;
    const nlKind = nl?.loai ? (nl.loai === 'linh_thu' ? 'thu' : nl.loai) : '';
    m = {
      evil: isEvilItem(tt, it),
      httCls: classifyHttPiece(it),
      nlKind,
      hasTamPhap: nlKind ? isFamiliarSlotUnlocker(it, nlKind) : false,
      tagCache: new Map(),
    };
    _itemStaticCache.set(it, m);
  }
  return m;
}
function itemMatchesTagCached(tt, it, meta, tag) {
  let hit = meta.tagCache.get(tag);
  if (hit === undefined) {
    hit = itemMatchesTag(tt, it, tag);
    meta.tagCache.set(tag, hit);
  }
  return hit;
}

function cloneNvWithManh(nv, manh) {
  return {
    ...nv,
    kinhMach: {
      ...nv.kinhMach,
      manh: manh.map((m) => ({ ...m })),
    },
  };
}

function layoutFingerprint(manh) {
  if (!manh.length) return '';
  return [...manh]
    .map((m) => `${m.item}@${m.x},${m.y},${m.xoay || 0}`)
    .sort()
    .join(';');
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function analyzeCombos(tt, chieuList) {
  const realSkills = chieuList.filter((c) => c && c.id !== 'chieu.chan_nguyen' && !/chân nguyên kích/i.test(c.ten || ''));
  if (!realSkills.length) return { comboCount: 0, avoidCount: 0, comboNames: [] };

  const comboMod = tt?.core?.['combat/combo'];
  const names = [];
  let comboCount = 0;
  let avoidCount = 0;

  if (comboMod?.comboTags && comboMod?.comboCount) {
    try {
      const uys = realSkills.map((c) => Number(c.uy) || 0).sort((a, b) => a - b);
      const heavyCut = uys[Math.floor(uys.length * 0.7)] || 0;
      const tagged = realSkills.map((c) => ({
        tags: comboMod.comboTags(c, { heavy: (Number(c.uy) || 0) >= heavyCut && heavyCut > 0 }),
      }));
      comboCount = Number(comboMod.comboCount(tagged, 'spell')) || 0;
      if (comboMod.avoidCount) {
        avoidCount = Number(comboMod.avoidCount(tagged, 'spell', realSkills.map((c) => Number(c.hoi) ?? 9))) || 0;
      }
    } catch {}
  }

  // Lấy tên combo dễ đọc để hiện trong bảng so sánh
  const perSkillEffs = realSkills.map((c) => new Set((c.effects || []).map((e) => e?.kind).filter(Boolean)));
  for (const rule of FALLBACK_COMBO_PAIRS) {
    const idxA = realSkills.findIndex((c, i) => rule.a(perSkillEffs[i], c));
    if (idxA < 0) continue;
    const idxB = realSkills.findIndex((c, i) => i !== idxA && rule.b(perSkillEffs[i], c));
    if (idxB >= 0) names.push(COMBO_LABELS[rule.id] || rule.id);
  }
  if (comboCount === 0 && names.length > 0) comboCount = names.length;

  return { comboCount, avoidCount, comboNames: names.slice(0, 4) };
}

function analyzeSets(tt, thongManh) {
  const setMod = tt?.core?.['character/itemSet'];
  const content = tt?.content;
  if (!setMod?.activeSets || !content?.itemSets || !thongManh.length) {
    return { setScore: 0, activeSetNames: [], fullSetUltCount: 0 };
  }
  try {
    const actives = setMod.activeSets(thongManh, content) || [];
    let setScore = 0;
    let fullSetUltCount = 0;
    const activeSetNames = [];
    for (const a of actives) {
      const def = content.itemSets.get(a.setId);
      const tiers = Array.isArray(a.tiers) ? a.tiers : [];
      if (!tiers.length) continue;
      setScore += tiers.length * (def?.mon?.length >= 6 ? 1.6 : 1);
      const maxTier = def ? Math.max(0, ...Object.keys(def.bac || {}).map(Number)) : 0;
      const hasUlt = Boolean(def && a.count >= (def.mon?.length || 99) && def.bac?.[maxTier]?.chieu);
      if (hasUlt) {
        setScore += 2.5;
        fullSetUltCount += 1;
      }
      activeSetNames.push(`${def?.ten || a.setId} (${a.count}/${def?.mon?.length || a.count}${hasUlt ? ' · Tuyệt chiêu' : ''})`);
    }
    return { setScore, activeSetNames, fullSetUltCount };
  } catch {
    return { setScore: 0, activeSetNames: [], fullSetUltCount: 0 };
  }
}

/**
 * Đánh giá cấu hình bằng chính hàm engine thật (computeMeridianEffects + taoBenTa + itemSet + combo),
 * tính đầy đủ cân đối Linh lực xoay chiêu, 5 dòng Ngự linh, bộ đồ, combo và độ khớp tiêu chí.
 */
export function evaluateLayout(tt, nv, manh, goalOrConfig = null, { fastMode = false } = {}) {
  const content = tt.content;
  const kmMod = getMeridiansApi(tt);
  const combatMod = tt.core?.['combat/setup'];
  const statsMod = tt.core?.['character/stats'];
  if (!kmMod || !(kmMod.computeMeridianEffects || kmMod.tinhKinhMach)) return null;

  const cfg = goalOrConfig ? normalizeOptimizerConfig(goalOrConfig) : null;
  const simNv = cloneNvWithManh(nv, manh);
  const kq = evaluateMeridians(tt, simNv, content, 'player');
  if (!kq) return null;
  let benTa = null;
  if (!fastMode) {
    try {
      if (combatMod?.taoBenTa) benTa = combatMod.taoBenTa(simNv, content);
    } catch {}
  }

  const spellRaw = Number(kq.biDong?.phap_luc) || 0;
  let spellCap = 0;
  try {
    if (statsMod?.spellCapacityOf) spellCap = statsMod.spellCapacityOf(nv.canhGioi || 0, nv.tieuCanhGioi || 0);
  } catch {}
  const estSpellPower = benTa?.spellPower ?? (
    spellCap > 0 && spellRaw > spellCap
      ? spellCap + (spellRaw - spellCap) * 0.35
      : spellRaw
  );
  const baseHpRef = Math.max(100, Number(nv.khiHuyetToiDa) || (100 + (Number(nv.canhGioi) || 0) * 320));
  const estMaxHp = benTa?.khiHuyetToiDa ?? (baseHpRef * (1 + (Number(kq.biDong?.khi_huyet) || 0)) + (Number(kq.bodyHp) || 0));

  const rawChieuList = benTa?.chieu || kq.chieu || [];
  const uyFactor = benTa ? 1 : Math.max(1, (estSpellPower > 10 ? estSpellPower : 60 + (Number(nv.canhGioi) || 0) * 45) * 0.85);
  const chieuList = benTa
    ? rawChieuList
    : rawChieuList.map((c) => (c && (Number(c.uy) || 0) > 0 && (Number(c.uy) || 0) < 12 ? { ...c, uy: (Number(c.uy) || 0) * uyFactor } : c));
  const activeSkills = chieuList.filter((c) => c && c.id !== 'chieu.chan_nguyen' && !/chân nguyên kích/i.test(c.ten || ''));
  const atkSkills = chieuList.filter((c) => !c.dang || c.dang === 'cong' || c.dang === 'khong_che');
  const defSkills = chieuList.filter((c) => c.dang === 'thu' || c.dang === 'hoi_phuc');
  const shieldSkills = chieuList.filter((c) => c.dang === 'thu');
  const healSkills = chieuList.filter((c) => c.dang === 'hoi_phuc' || (c.effects || []).some((e) => e?.kind === 'regen' || e?.kind === 'steal'));
  const ctrlSkills = chieuList.filter((c) => c.dang === 'khong_che' || (c.effects || []).some((e) => e?.kind === 'chill' || e?.kind === 'slow'));
  const dotSkills = chieuList.filter((c) => (c.effects || []).some((e) => ['poison', 'burn', 'bleed', 'detonate', 'decay'].includes(e?.kind)));
  const sunderSkills = chieuList.filter((c) => (c.effects || []).some((e) => ['sunder', 'shieldBreak', 'mark'].includes(e?.kind)));
  const reflectSkills = chieuList.filter((c) => (c.effects || []).some((e) => ['reflect', 'endure', 'afterimage'].includes(e?.kind)));

  const maxAtk = atkSkills.reduce((mx, c) => Math.max(mx, Number(c.uy) || 0), 0);
  const sumTopAtk = [...atkSkills]
    .sort((a, b) => (b.uy || 0) - (a.uy || 0))
    .slice(0, 3)
    .reduce((s, c) => s + (Number(c.uy) || 0), 0);

  // Tính cân đối Linh lực thực chiến: so Linh lực hồi/hiệp & trần Linh lực với chi phí xoay top 3 chiêu chủ lực
  const linhLuc = Math.round((benTa?.linhLucMoiLuot || kq.linhLuc || 0) * 10) / 10;
  const linhLucToiDa = Math.round((kq.linhLucToiDa || linhLuc * 3) * 10) / 10;
  const paidSkills = activeSkills
    .filter((c) => (Number(c.phi) || 0) > 0)
    .sort((a, b) => ((Number(b.uy) || 0) + (b.dang === 'cong' ? 15 : 35)) - ((Number(a.uy) || 0) + (a.dang === 'cong' ? 15 : 35)));
  const coreRotation = paidSkills.slice(0, 3);
  const perTurnDemand = coreRotation.reduce((s, c) => s + (Number(c.phi) || 0) / (Math.max(0, Number(c.hoi) || 0) + 1), 0);
  const peakSkillPhi = coreRotation.reduce((mx, c) => Math.max(mx, Number(c.phi) || 0), 0);
  const spiritDemand = coreRotation.length ? Math.round(Math.max(perTurnDemand, peakSkillPhi * 0.45) * 10) / 10 : 0;
  const canCastPeak = peakSkillPhi <= 0 || linhLucToiDa >= peakSkillPhi;
  const spiritCoverage = spiritDemand > 0 ? Math.min(200, Math.round((linhLuc / spiritDemand) * 100)) : 100;
  let spiritStatus = 'none';
  let spiritLabel = 'Không tốn LL';
  if (spiritDemand > 0) {
    if (!canCastPeak || spiritCoverage < 55) {
      spiritStatus = 'nghen';
      spiritLabel = `Nghẽn LL (${spiritCoverage}%)`;
    } else if (spiritCoverage < 85) {
      spiritStatus = 'thieu';
      spiritLabel = `Thiếu LL (${spiritCoverage}%)`;
    } else if (spiritCoverage <= 135) {
      spiritStatus = 'du';
      spiritLabel = `Đủ xoay chiêu (${spiritCoverage}%)`;
    } else {
      spiritStatus = 'du_doi';
      spiritLabel = `Dư dả LL (${spiritCoverage}%)`;
    }
  }

  const allEvaluated = (kq.manh || []).filter(Boolean);
  const thongManh = allEvaluated.filter((m) => m.thong);
  const connectedCount = thongManh.length;
  const connectedArtifacts = thongManh.filter((m) => m.item?.loai === 'phap_khi');
  const kinhLoTotal = connectedArtifacts.reduce((sum, m) => sum + (Number(m.kinhLo) || 1), 0);
  const kinhLoAvg = connectedArtifacts.length ? kinhLoTotal / connectedArtifacts.length : 0;
  const kinhLoRoutes = connectedArtifacts.map((m) => ({
    item: m.item.ten || m.item.id,
    factor: Math.round((Number(m.kinhLo) || 1) * 100) / 100,
    path: (Array.isArray(m.kinhLoDuong) ? m.kinhLoDuong : [])
      .map((idx) => kq.manh?.[idx]?.item?.ten || kq.manh?.[idx]?.item?.id)
      .filter(Boolean),
  }));
  const totalCount = manh.length;

  // Thống kê Ngự linh (5 dòng), hình học (Huyệt vị, Tương sinh), tỉ lệ Tà đạo và độ khớp tiêu chí
  const nguLinh = {
    thu: { hasTamPhap: false, count: 0, factor: 0, discount: 0, support: 0 },
    khoi_loi: { hasTamPhap: false, count: 0, factor: 0, discount: 0, support: 0 },
    trung: { hasTamPhap: false, count: 0, factor: 0, discount: 0, support: 0 },
    thi: { hasTamPhap: false, count: 0, factor: 0, discount: 0, support: 0 },
    hon: { hasTamPhap: false, count: 0, factor: 0, discount: 0, support: 0 },
  };

  let acupointHits = 0;
  let generators = 0;
  let totalCells = 0;
  let evilCells = 0;
  let matchedPieceCount = 0;
  let matchedWeightedFactor = 0;
  const coveredTags = new Set();
  let belowMinRealmCount = 0;
  let wrongPathCount = 0;
  let httPowerScore = 0;
  const httCounts = { cuu_bi: 0, thap_hung: 0, luc_tu: 0, tien_de: 0, thai_so_kiem: 0 };

  const bothPathsOff = cfg ? (!cfg.allowChinh && !cfg.allowTa) : false;

  for (const m of thongManh) {
    const it = m.item;
    if (!it) continue;
    const cells = Array.isArray(m.o) ? m.o.length : 1;
    const heSo = Number(m.heSo) || 1;
    totalCells += cells;
    acupointHits += Number(m.acupoints) || 0;
    generators += Number(m.generators) || 0;

    const sm = getItemStaticMeta(tt, it);
    const httCls = sm.httCls;
    if (httCls) {
      httCounts[httCls] += 1;
      const baseHtt = httCls === 'tien_de' ? 420 : httCls === 'cuu_bi' ? 360 : httCls === 'thap_hung' ? 320 : 280;
      httPowerScore += baseHtt * heSo;
    }

    const evil = sm.evil;
    if (evil) evilCells += cells;

    if (cfg) {
      if (!bothPathsOff) {
        if (evil && !cfg.allowTa) wrongPathCount += 1;
        if (!evil && !cfg.allowChinh) wrongPathCount += 1;
      }
      if (cfg.minRealm >= 0 && itemRealmForOptimizer(tt, it) < cfg.minRealm) {
        belowMinRealmCount += 1;
      }
      if (cfg.tags.length) {
        let weightedHits = 0;
        for (let ti = 0; ti < cfg.tags.length; ti++) {
          const t = cfg.tags[ti];
          if (itemMatchesTagCached(tt, it, sm, t)) {
            weightedHits += tagRankWeight(ti);
            coveredTags.add(t);
          }
        }
        if (weightedHits > 0) {
          matchedPieceCount += 1;
          matchedWeightedFactor += heSo * weightedHits;
        }
      }
    }

    const nl = it.ngu_linh;
    if (nl && sm.nlKind) {
      const bucket = nguLinh[sm.nlKind];
      if (bucket) {
        bucket.count += 1;
        bucket.factor += heSo;
        if (sm.hasTamPhap) bucket.hasTamPhap = true;
        if (nl.giam_gia) bucket.discount = Math.max(bucket.discount, Number(nl.giam_gia) || 0);
        if (nl.duong_thuong) bucket.support += Number(nl.duong_thuong) * 100;
        if (nl.hoi_con) bucket.support += Number(nl.hoi_con) * 60;
        if (nl.duong_thi) bucket.support += 80;
        if (nl.chua_hon) bucket.support += Number(nl.chua_hon) * 1.5;
      }
    }
  }

  const cs = kq.biDong?.chi_so || {};
  const setInfo = analyzeSets(tt, thongManh);
  const comboInfo = analyzeCombos(tt, chieuList);

  const coveredTagRankSum = cfg
    ? cfg.tags.reduce((s, t, i) => s + (coveredTags.has(t) ? tagRankWeight(i) : 0), 0)
    : 0;
  const splashUnlocked = cfg
    ? cfg.splashSlots.filter((k) => Boolean(nguLinh[k]?.hasTamPhap))
    : [];

  return {
    maxHp: Math.round(estMaxHp || 0),
    spellPower: Math.round(estSpellPower || 0),
    spellRaw: Math.round(spellRaw),
    spellCap: Math.round(spellCap),
    hoThe: Math.round((benTa?.hoThe || kq.biDong?.ho_the || 0) * 1000) / 10,
    tocDoTu: Math.round((kq.biDong?.toc_do || 0) * 1000) / 10,
    dotPha: Math.round((kq.biDong?.dot_pha || 0) * 1000) / 10,
    khangTamMa: Math.round((kq.biDong?.khang_tam_ma || 0) * 1000) / 10,
    anTuc: Math.round(Number(kq.biDong?.an_tuc) || 0),
    chiSo: {
      dao_tam: Math.round(Number(cs.dao_tam) || 0),
      ngo_tinh: Math.round(Number(cs.ngo_tinh) || 0),
      can_cot: Math.round(Number(cs.can_cot) || 0),
      than_thuc: Math.round(Number(cs.than_thuc) || 0),
      than_phap: Math.round(Number(cs.than_phap) || 0),
      khi_van: Math.round(Number(cs.khi_van) || 0),
    },
    linhLuc,
    linhLucToiDa,
    spiritDemand,
    peakSkillPhi,
    canCastPeak,
    spiritCoverage,
    spiritStatus,
    spiritLabel,
    maxAtk: Math.round(maxAtk),
    sumTopAtk: Math.round(sumTopAtk),
    activeSkillCount: activeSkills.length,
    defSkillCount: defSkills.length,
    shieldSkillCount: shieldSkills.length,
    healSkillCount: healSkills.length,
    ctrlSkillCount: ctrlSkills.length,
    dotSkillCount: dotSkills.length,
    sunderSkillCount: sunderSkills.length,
    reflectSkillCount: reflectSkills.length,
    diemNghich: kq.diemNghich || 0,
    connectedCount,
    connectedArtifactCount: connectedArtifacts.length,
    kinhLoTotal: Math.round(kinhLoTotal * 100) / 100,
    kinhLoAvg: Math.round(kinhLoAvg * 100) / 100,
    kinhLoRoutes,
    brokenCount: Math.max(0, totalCount - connectedCount),
    totalCount,
    perksCount: (kq.perks || []).length,
    hoUng: Number(kq.hoUng) || 0,
    acupointHits,
    generators,
    evilShare: totalCells > 0 ? evilCells / totalCells : 0,
    setScore: setInfo.setScore,
    activeSetNames: setInfo.activeSetNames,
    fullSetUltCount: setInfo.fullSetUltCount,
    comboCount: comboInfo.comboCount,
    avoidCount: comboInfo.avoidCount,
    comboNames: comboInfo.comboNames,
    nguLinh,
    matchedPieceCount,
    matchedWeightedFactor: Math.round(matchedWeightedFactor * 100) / 100,
    coveredTagCount: coveredTags.size,
    coveredTagRankSum: Math.round(coveredTagRankSum * 100) / 100,
    splashUnlocked,
    belowMinRealmCount,
    wrongPathCount,
    httPowerScore: Math.round(httPowerScore),
    httCounts,
  };
}

/**
 * Chấm điểm tổng hợp theo mục tiêu chính, thứ tự ưu tiên #1/#2/#3, +1 slot Ngự linh,
 * công tắc Cân đối Linh lực (Hồi/Dùng) vs Dồn full sát thương, Bộ đồ, Combo và ngưỡng cảnh giới.
 */
export function scoreLayout(m, goalOrConfig) {
  if (!m) return -1e9;
  const cfg = normalizeOptimizerConfig(goalOrConfig);
  const goal = cfg.goal;
  const tags = cfg.tags;
  const tagRank = new Map(tags.map((t, i) => [t, tagRankWeight(i)]));
  const weightOf = (t) => tagRank.get(t) || 0;

  const discordPenalty = m.diemNghich * 260;
  const brokenPenalty = m.brokenCount * 190;
  const avoidPenalty = m.avoidCount * 150;
  const wrongPathPenalty = m.wrongPathCount * 2200;
  const evilTipPenalty = cfg.allowChinh && !cfg.allowTa && m.evilShare >= 0.25 ? 1800 : 0;
  const minRealmPenalty = cfg.minRealm >= 0
    ? m.belowMinRealmCount * (cfg.realmPolicy === 'strict' ? 100000 : 18)
    : 0;

  // Điểm cân đối Linh lực (Hồi/Dùng): Bật -> siết chặt đủ LL xoay chiêu; Tắt -> Dồn full sát thương, bỏ qua thiếu LL!
  const balanceSpirit = cfg.balanceSpirit !== false;
  let spiritTerm = balanceSpirit ? m.linhLuc * 24 : m.linhLuc * 4;
  if (balanceSpirit && m.spiritDemand > 0 && goal !== 'tu_luyen') {
    const peakPen = m.canCastPeak ? 0 : 520;
    const deficitPen = m.spiritCoverage < 85 ? (85 - m.spiritCoverage) * 8.2 : 0;
    const balanceBonus = Math.min(120, m.spiritCoverage) * 2.8;
    spiritTerm = balanceBonus + m.linhLuc * 20 - deficitPen - peakPen;
  }

  // Cộng hưởng bộ lớn Hồng Trần Tiên (Cửu Bí 9 món, Thập Hung 10 món, Lục Tự 6 món, Tiên Đế, Thái Sơ Kiếm)
  const hc = m.httCounts || {};
  const httSynergyBonus =
    (Number(m.httPowerScore) || 0) +
    (hc.cuu_bi >= 2 ? hc.cuu_bi * hc.cuu_bi * 55 : 0) +
    (hc.thap_hung >= 2 ? hc.thap_hung * hc.thap_hung * 45 : 0) +
    (hc.luc_tu >= 2 ? hc.luc_tu * hc.luc_tu * 50 : 0) +
    (hc.thai_so_kiem >= 2 ? hc.thai_so_kiem * 180 : 0) +
    (hc.tien_de >= 2 ? hc.tien_de * 210 : 0);

  const synergyBonus =
    m.setScore * 145 +
    m.fullSetUltCount * 180 +
    m.comboCount * 125 +
    m.perksCount * 36 +
    m.acupointHits * 34 +
    m.generators * 22 +
    m.hoUng * 25 +
    httSynergyBonus;

  let baseScore = 0;
  if (goal === 'cong') {
    const atkMult = balanceSpirit ? 1.0 : 1.32;
    baseScore =
      m.maxAtk * 2.45 * atkMult +
      m.sumTopAtk * 1.18 * atkMult +
      m.spellPower * 1.75 * atkMult +
      spiritTerm +
      synergyBonus +
      m.maxHp * 0.08;
  } else if (goal === 'thu') {
    baseScore =
      m.maxHp * 1.35 +
      m.hoThe * 44 +
      m.shieldSkillCount * 155 +
      m.healSkillCount * 165 +
      m.reflectSkillCount * 120 +
      m.khangTamMa * 16 +
      m.maxAtk * 0.45 +
      spiritTerm * 0.8 +
      synergyBonus * 0.85;
  } else if (goal === 'tu_luyen') {
    const anyNl = tags.some((t) => t.startsWith('nl:'));
    const hasBreak = weightOf('cult:break') > 0;
    const hasStealth = weightOf('cult:stealth') > 0;
    baseScore =
      m.tocDoTu * (anyNl ? 42 : 62) +
      m.dotPha * (hasBreak ? 78 : 34) +
      m.khangTamMa * (hasBreak ? 40 : 16) +
      m.anTuc * (hasStealth ? 14 : 2) +
      m.chiSo.ngo_tinh * 18 +
      m.chiSo.dao_tam * 16 +
      m.chiSo.than_thuc * (anyNl ? 45 : 14) +
      m.chiSo.can_cot * 10 +
      m.chiSo.khi_van * 10 +
      m.linhLuc * 18 +
      m.acupointHits * 28 +
      m.generators * 20;
  } else {
    baseScore =
      m.maxAtk * 1.45 +
      m.sumTopAtk * 0.65 +
      m.spellPower * 1.05 +
      m.maxHp * 0.58 +
      m.hoThe * 20 +
      m.tocDoTu * 22 +
      m.dotPha * 12 +
      spiritTerm * 0.95 +
      synergyBonus * 0.9;
  }

  // Điểm chuyên sâu theo thứ tự ưu tiên #1 -> #2 -> #3 đã chọn!
  let tagBonus = 0;
  if (tags.length) {
    tagBonus += m.matchedWeightedFactor * 460 + m.matchedPieceCount * 170 + (m.coveredTagRankSum || 0) * 360;

    if (weightOf('sty:burst')) tagBonus += (m.maxAtk * 1.7 + m.spellPower * 1.2) * weightOf('sty:burst');
    if (weightOf('sty:dot')) tagBonus += (m.dotSkillCount * 280 + m.comboCount * 150) * weightOf('sty:dot');
    if (weightOf('sty:control')) tagBonus += (m.ctrlSkillCount * 290 + m.chiSo.than_phap * 26) * weightOf('sty:control');
    if (weightOf('sty:sunder')) tagBonus += m.sunderSkillCount * 270 * weightOf('sty:sunder');
    if (weightOf('sty:combo_set')) tagBonus += (m.setScore * 280 + m.comboCount * 240) * weightOf('sty:combo_set');
    if (weightOf('sty:ngu_linh')) {
      const nlSum = Object.values(m.nguLinh).reduce((s, b) => s + b.factor * 260 + (b.hasTamPhap ? 320 : 0) + b.support * 2.5, 0);
      tagBonus += (nlSum + m.chiSo.than_thuc * 32) * weightOf('sty:ngu_linh');
    }

    if (weightOf('def:hp')) tagBonus += (m.maxHp * 1.0 + m.chiSo.can_cot * 30) * weightOf('def:hp');
    if (weightOf('def:guard')) tagBonus += m.hoThe * 42 * weightOf('def:guard');
    if (weightOf('def:shield')) tagBonus += m.shieldSkillCount * 280 * weightOf('def:shield');
    if (weightOf('def:heal')) tagBonus += m.healSkillCount * 300 * weightOf('def:heal');
    if (weightOf('def:reflect')) tagBonus += m.reflectSkillCount * 310 * weightOf('def:reflect');
    const demW = Math.max(weightOf('def:demon'), weightOf('cult:demon'));
    if (demW) tagBonus += (m.khangTamMa * 52 + m.chiSo.dao_tam * 28) * demW;
    const stlW = Math.max(weightOf('def:stealth'), weightOf('cult:stealth'));
    if (stlW) tagBonus += m.anTuc * 18 * stlW;

    if (weightOf('cult:speed')) tagBonus += m.tocDoTu * 58 * weightOf('cult:speed');
    if (weightOf('cult:break')) tagBonus += (m.dotPha * 78 + m.khangTamMa * 38 + m.chiSo.dao_tam * 26) * weightOf('cult:break');
    if (weightOf('cult:mind')) tagBonus += (m.chiSo.ngo_tinh * 48 + m.chiSo.dao_tam * 48) * weightOf('cult:mind');
    if (weightOf('cult:sense')) tagBonus += m.chiSo.than_thuc * 60 * weightOf('cult:sense');
    if (weightOf('cult:body')) tagBonus += (m.chiSo.can_cot * 45 + m.chiSo.khi_van * 45) * weightOf('cult:body');

    // Phân hệ Ngự linh: khác rõ giữa Giao chiến (ưu tiên sức đánh & chiến đấu) vs Phòng thủ (trụ đòn) vs Tu luyện (nuôi/giảm phí/dưỡng)
    for (const kind of ['thu', 'khoi_loi', 'trung', 'thi', 'hon']) {
      const w = weightOf(`nl:${kind}`);
      if (!w) continue;
      const b = m.nguLinh[kind];
      if (!b) continue;
      if (goal === 'cong') {
        tagBonus += ((b.hasTamPhap ? 720 : 0) + b.factor * 420 + b.support * 2.5 + m.chiSo.than_thuc * 26) * w;
      } else if (goal === 'thu') {
        tagBonus += ((b.hasTamPhap ? 720 : 0) + b.factor * 380 + b.support * 3.8 + m.maxHp * 0.2) * w;
      } else {
        tagBonus += ((b.hasTamPhap ? 900 : 0) + b.factor * 540 + b.discount * 680 + b.support * 4.5 + m.chiSo.than_thuc * 48) * w;
      }
    }
  }

  // Chế độ "Mở kèm 1 slot Ngự linh": đảm bảo gắn đúng 1 Tâm pháp lấy slot, tránh chiếm quá nhiều ô của build chính!
  let splashBonus = 0;
  for (const kind of cfg.splashSlots || []) {
    const b = m.nguLinh[kind];
    if (!b) continue;
    if (b.hasTamPhap) {
      splashBonus += 2200;
      if (!weightOf(`nl:${kind}`) && b.count > 1) {
        splashBonus -= (b.count - 1) * 220;
      }
    }
  }

  return Math.round((baseScore + tagBonus + splashBonus - discordPenalty - brokenPenalty - avoidPenalty - wrongPathPenalty - evilTipPenalty - minRealmPenalty) * 10) / 10;
}

function buildCandidatePool(tt, nv, cfg, lockedIndices) {
  const content = tt.content;
  const kmMod = getMeridiansApi(tt);
  const setMod = tt.core?.['character/itemSet'];
  const curManh = nv.kinhMach?.manh || [];

  const lockedManh = [];
  const availCounts = new Map();
  const lockedCounts = new Map();

  curManh.forEach((m, idx) => {
    if (lockedIndices.has(idx)) {
      lockedManh.push({ ...m });
      if (m?.item) lockedCounts.set(m.item, (lockedCounts.get(m.item) || 0) + 1);
    } else if (m?.item) {
      availCounts.set(m.item, (availCounts.get(m.item) || 0) + 1);
    }
  });

  const placedCounts = new Map();
  for (const m of curManh) {
    if (m?.item) placedCounts.set(m.item, (placedCounts.get(m.item) || 0) + 1);
  }
  for (const [id, qty] of Object.entries(nv.tuiDo || {})) {
    const free = (Number(qty) || 0) - (placedCounts.get(id) || 0);
    if (free <= 0) continue;
    const it = content.items?.get?.(id);
    if (!it || !isMeridianPiece(tt, it)) continue;
    // Tôn trọng đúng cổng cảnh giới của Hồng Trần Tiên (`canhGioiDungManh` / `itemPlaceError`)
    const reqRealm = pieceRealmOf(tt, it);
    if (Number.isFinite(reqRealm) && reqRealm > (Number(nv.canhGioi) || 0)) continue;
    if (typeof kmMod?.itemPlaceError === 'function') {
      try {
        if (kmMod.itemPlaceError(nv, it, id)) continue;
      } catch {}
    }
    availCounts.set(id, (availCounts.get(id) || 0) + free);
  }

  const rankOfGrade = (g) => {
    return gradeRankForOptimizer(tt, g);
  };

  // Đếm bộ đồ sở hữu để ưu tiên ghép đủ bộ khi chạy chiến lược kích bộ
  const setCounts = new Map();
  for (const [id, qty] of availCounts) {
    try {
      const sid = setMod?.setIdOf?.(id);
      if (sid) setCounts.set(sid, (setCounts.get(sid) || 0) + qty);
    } catch {}
  }
  for (const [id, qty] of lockedCounts) {
    try {
      const sid = setMod?.setIdOf?.(id);
      if (sid) setCounts.set(sid, (setCounts.get(sid) || 0) + qty);
    } catch {}
  }

  const bothOff = !cfg.allowChinh && !cfg.allowTa;
  const candidates = [];
  for (const [id, cnt] of availCounts.entries()) {
    const it = content.items?.get?.(id);
    if (!it) continue;
    const evil = isEvilItem(tt, it);
    if (!bothOff) {
      if (evil && !cfg.allowTa) continue;
      if (!evil && !cfg.allowChinh) continue;
    }
    const pri = computeItemPriorityScore(tt, it, cfg);
    if (cfg.realmPolicy === 'strict' && cfg.minRealm >= 0 && pri.belowMinRealm) continue;
    const isCongPhap = it.loai === 'cong_phap' ? 1 : 0;
    const grade = rankOfGrade(it.pham_cap);
    const spiritGen = Number(it.linh_luc) || 0;
    const cellSize = Array.isArray(it.hinh) ? it.hinh.join('').replace(/[^X#1]/gi, '').length || 2 : 2;
    let setSizeOwned = 0;
    try {
      const sid = setMod?.setIdOf?.(id);
      if (sid) setSizeOwned = setCounts.get(sid) || 0;
    } catch {}
    const hasEffect = Boolean(
      (Array.isArray(it.chieu) ? it.chieu : it.chieu ? [it.chieu] : []).some((c) => (c?.effects || []).length > 0),
    );
    const take = Math.min(cnt, 2);
    for (let k = 0; k < take; k++) {
      candidates.push({
        id,
        item: it,
        isCongPhap,
        grade,
        gia: Number(it.gia) || 0,
        priority: pri.score - k * 90,
        matchCount: pri.matchCount,
        isSplashSlot: pri.isSplashSlot ? 1 : 0,
        belowMinRealm: pri.belowMinRealm,
        spiritGen,
        cellSize,
        setSizeOwned,
        hasEffect: hasEffect ? 1 : 0,
        dupIdx: k,
      });
    }
  }

  return { lockedManh, candidates };
}

function buildStrategyOrders(candidates, starts, seedNum) {
  const cap = Math.min(candidates.length, 34);
  const strategies = [
    // 0. Neo đúng 1 Tâm pháp mở slot Ngự linh (nếu chọn) -> thẻ ưu tiên #1/#2 -> công pháp dẫn mạch
    [...candidates].sort((a, b) => b.isSplashSlot - a.isSplashSlot || b.priority - a.priority || b.isCongPhap - a.isCongPhap || b.grade - a.grade).slice(0, cap),
    // 1. Neo Tâm pháp sinh Linh lực cao trước để mở mạch & đủ LL xoay chiêu
    [...candidates].sort((a, b) => b.isCongPhap - a.isCongPhap || b.spiritGen - a.spiritGen || b.priority - a.priority).slice(0, cap),
    // 2. Ưu tiên ghép Bộ đồ (itemSets có >= 2 món) trước
    [...candidates].sort((a, b) => (b.setSizeOwned >= 2 ? 1 : 0) - (a.setSizeOwned >= 2 ? 1 : 0) || b.setSizeOwned - a.setSizeOwned || b.priority - a.priority).slice(0, cap),
    // 3. Ưu tiên kỹ năng có hiệu ứng Combo trước
    [...candidates].sort((a, b) => b.matchCount - a.matchCount || b.hasEffect - a.hasEffect || b.grade - a.grade || b.priority - a.priority).slice(0, cap),
    // 4. Bậc phẩm cao nhất trước (không phân biệt công pháp/pháp khí)
    [...candidates].sort((a, b) => b.grade - a.grade || b.priority - a.priority || b.gia - a.gia).slice(0, cap),
    // 5. Công pháp khớp tiêu chí trước rồi tới mảnh gọn (dễ len kẽ Huyệt vị)
    [...candidates].sort((a, b) => b.isCongPhap - a.isCongPhap || b.matchCount - a.matchCount || a.cellSize - b.cellSize || b.grade - a.grade).slice(0, cap),
    // 6. Mảnh lớn neo trước, mảnh nhỏ trám khe sau
    [...candidates].sort((a, b) => (a.belowMinRealm ? 1 : 0) - (b.belowMinRealm ? 1 : 0) || b.cellSize - a.cellSize || b.priority - a.priority).slice(0, cap),
  ];

  const rng = mulberry32((seedNum || 2026) ^ (candidates.length * 2654435761));
  while (strategies.length < starts && candidates.length > 2) {
    const jitter = candidates.map((c) => ({
      c,
      key: c.priority + (rng() - 0.5) * 420 + (c.isCongPhap ? rng() * 140 : 0),
    }));
    jitter.sort((a, b) => b.key - a.key);
    strategies.push(jitter.slice(0, cap).map((x) => x.c));
  }

  return strategies.slice(0, Math.max(1, starts));
}

function buildDiff(curManh, bestManh) {
  const countBy = (arr) => {
    const m = new Map();
    for (const x of arr) m.set(x.item, (m.get(x.item) || 0) + 1);
    return m;
  };
  const oldC = countBy(curManh);
  const newC = countBy(bestManh);
  const added = [];
  const removed = [];
  for (const [id, c] of newC.entries()) {
    const diff = c - (oldC.get(id) || 0);
    if (diff > 0) added.push({ id, count: diff });
  }
  for (const [id, c] of oldC.entries()) {
    const diff = c - (newC.get(id) || 0);
    if (diff > 0) removed.push({ id, count: diff });
  }
  return { added, removed };
}

/**
 * Bộ chỉ mục hình học siêu tốc bằng BigInt bitmask:
 * - Gọi `kmMod.validPlacements(emptyNv, ...)` ĐÚNG 1 LẦN duy nhất cho mỗi mảnh (thay vì 500–3.000 lần qua Proxy của Hồng Trần Tiên!).
 * - Kiểm tra chồng lấn và kề cạnh dùng bitmask thay vì dựng lại bảng cho từng vị trí.
 * - Tự xếp hạng sẵn vị trí theo Huyệt vị + Kề mảnh đã đặt + Khớp hệ, chỉ đánh giá top K vị trí sáng giá nhất!
 */
function createFastPlacementIndex(nv, content, kmMod) {
  const emptyNv = cloneNvWithManh(nv, []);
  // Bảng ánh xạ tọa độ (x,y) -> chỉ số bit 0..127 không dùng chuỗi (tốc độ thanh ghi SMI!)
  const GRID_STRIDE = 32;
  const GRID_OFF = 4;
  const coordBits = new Int16Array(GRID_STRIDE * GRID_STRIDE).fill(-1);
  const acupointBits = new Uint8Array(256);
  const cellElemByBit = new Array(256);
  let nextBit = 0;

  const getBitFast = (x, y) => {
    const gx = x + GRID_OFF;
    const gy = y + GRID_OFF;
    if (gx < 0 || gx >= GRID_STRIDE || gy < 0 || gy >= GRID_STRIDE) return -1;
    return coordBits[gy * GRID_STRIDE + gx];
  };

  const ensureBit = (x, y) => {
    const gx = x + GRID_OFF;
    const gy = y + GRID_OFF;
    if (gx < 0 || gx >= GRID_STRIDE || gy < 0 || gy >= GRID_STRIDE) return -1;
    const pos = gy * GRID_STRIDE + gx;
    let b = coordBits[pos];
    if (b < 0) {
      if (nextBit >= 128) return -1;
      b = nextBit++;
      coordBits[pos] = b;
    }
    return b;
  };

  const rawCells = Array.isArray(nv?.kinhMach?.o) ? nv.kinhMach.o : [];
  for (let i = 0; i < rawCells.length; i++) {
    const c = rawCells[i];
    if (!c || typeof c.x !== 'number' || typeof c.y !== 'number') continue;
    const b = ensureBit(c.x, c.y);
    if (b >= 0) {
      if (c.huyet || c.acupoint) acupointBits[b] = 1;
      if (c.he) cellElemByBit[b] = c.he;
    }
  }
  if (Array.isArray(nv?.kinhMach?.huyet)) {
    for (let i = 0; i < nv.kinhMach.huyet.length; i++) {
      const h = nv.kinhMach.huyet[i];
      if (h && typeof h.x === 'number' && typeof h.y === 'number') {
        const b = ensureBit(h.x, h.y);
        if (b >= 0) acupointBits[b] = 1;
      }
    }
  }

  const shapeCache = new Map();
  const getShapePoints = (itemId, rot) => {
    const rNorm = ((Number(rot) || 0) % 4 + 4) % 4;
    const key = `${itemId}|${rNorm}`;
    const hit = shapeCache.get(key);
    if (hit) return hit;
    const it = content?.items?.get?.(itemId);
    let pts = null;
    if (typeof kmMod?.oHinh === 'function' && it?.hinh) {
      try {
        const res = kmMod.oHinh(it.hinh, rNorm);
        if (Array.isArray(res) && res.length) {
          pts = res.map((p) => (Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y]));
        }
      } catch {}
    }
    if (!pts) {
      const hinh = Array.isArray(it?.hinh) ? it.hinh : ['X'];
      let raw = [];
      for (let r = 0; r < hinh.length; r++) {
        const row = String(hinh[r] || '');
        for (let c = 0; c < row.length; c++) {
          if (row[c] === 'X' || row[c] === '#' || row[c] === '1') raw.push([c, r]);
        }
      }
      if (!raw.length) raw = [[0, 0]];
      for (let t = 0; t < rNorm; t++) raw = raw.map(([x, y]) => [-y, x]);
      let minX = Infinity, minY = Infinity;
      for (const [x, y] of raw) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
      }
      pts = raw.map(([x, y]) => [x - minX, y - minY]);
    }
    shapeCache.set(key, pts);
    return pts;
  };

  // Mã hóa 128 bit bằng 4 số nguyên 32-bit (m0..m3 & adj a0..a3) -> 0 cấp phát BigInt, 0 tạo chuỗi!
  const maskCache = new Map();
  const buildMask4 = (itemId, x, y, rot) => {
    const pts = getShapePoints(itemId, rot);
    let m0 = 0, m1 = 0, m2 = 0, m3 = 0;
    let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
    let acu = 0;
    for (let i = 0; i < pts.length; i++) {
      const cx = x + pts[i][0];
      const cy = y + pts[i][1];
      const b = ensureBit(cx, cy);
      if (b >= 0) {
        if (b < 32) m0 |= (1 << b);
        else if (b < 64) m1 |= (1 << (b - 32));
        else if (b < 96) m2 |= (1 << (b - 64));
        else m3 |= (1 << (b - 96));
        if (acupointBits[b]) acu += 1;
      }
      // 4 ô kề cạnh
      const n0 = getBitFast(cx + 1, cy), n1 = getBitFast(cx - 1, cy), n2 = getBitFast(cx, cy + 1), n3 = getBitFast(cx, cy - 1);
      for (const nb of [n0, n1, n2, n3]) {
        if (nb < 0) continue;
        if (nb < 32) a0 |= (1 << nb);
        else if (nb < 64) a1 |= (1 << (nb - 32));
        else if (nb < 96) a2 |= (1 << (nb - 64));
        else a3 |= (1 << (nb - 96));
      }
    }
    return { m0, m1, m2, m3, a0: a0 & ~m0, a1: a1 & ~m1, a2: a2 & ~m2, a3: a3 & ~m3, acu };
  };

  const getPlacementMask = (m) => {
    const key = `${m.item}|${m.x}|${m.y}|${m.xoay || 0}`;
    let hit = maskCache.get(key);
    if (!hit) {
      hit = buildMask4(m.item, m.x, m.y, m.xoay || 0);
      if (maskCache.size < 12000) maskCache.set(key, hit);
    }
    return hit;
  };

  const baseSpotsByItem = new Map();
  const getBaseSpots = (itemId) => {
    const hit = baseSpotsByItem.get(itemId);
    if (hit) return hit;
    let raw = [];
    try {
      raw = kmMod.validPlacements(emptyNv, content, itemId, [0, 1, 2, 3]) || [];
    } catch {
      raw = [];
    }
    const it = content?.items?.get?.(itemId);
    const itElems = Array.isArray(it?.he) ? it.he : it?.he ? [it.he] : [];
    // Bảo đảm mọi ô trong raw đều có bit trước khi tính adj
    for (let i = 0; i < raw.length; i++) {
      const sp = raw[i];
      const pts = getShapePoints(itemId, sp.xoay || 0);
      for (let j = 0; j < pts.length; j++) ensureBit(sp.x + pts[j][0], sp.y + pts[j][1]);
    }
    const enriched = new Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      const sp = raw[i];
      const mk = buildMask4(itemId, sp.x, sp.y, sp.xoay || 0);
      const pts = getShapePoints(itemId, sp.xoay || 0);
      let elemHits = 0;
      if (itElems.length) {
        for (let j = 0; j < pts.length; j++) {
          const b = getBitFast(sp.x + pts[j][0], sp.y + pts[j][1]);
          if (b >= 0 && cellElemByBit[b] && itElems.includes(cellElemByBit[b])) elemHits += 1;
        }
      }
      maskCache.set(`${itemId}|${sp.x}|${sp.y}|${sp.xoay || 0}`, mk);
      enriched[i] = {
        spot: sp,
        m0: mk.m0, m1: mk.m1, m2: mk.m2, m3: mk.m3,
        geomScore: mk.acu * 42 + elemHits * 14,
      };
    }
    enriched.sort((a, b) => b.geomScore - a.geomScore);
    baseSpotsByItem.set(itemId, enriched);
    return enriched;
  };

  const getValidSpotsFast = (placed, itemId, maxSpots = 14) => {
    const base = getBaseSpots(itemId);
    if (!base.length) return [];
    let o0 = 0, o1 = 0, o2 = 0, o3 = 0;
    let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let i = 0; i < placed.length; i++) {
      const pm = getPlacementMask(placed[i]);
      o0 |= pm.m0; o1 |= pm.m1; o2 |= pm.m2; o3 |= pm.m3;
      a0 |= pm.a0; a1 |= pm.a1; a2 |= pm.a2; a3 |= pm.a3;
    }
    const hasPlaced = placed.length > 0;
    const limit = Math.max(4, Math.min(maxSpots, 16));
    const adjList = [];
    const freeList = [];
    for (let i = 0; i < base.length; i++) {
      const e = base[i];
      if ((e.m0 & o0) | (e.m1 & o1) | (e.m2 & o2) | (e.m3 & o3)) continue;
      if (hasPlaced && ((e.m0 & a0) | (e.m1 & a1) | (e.m2 & a2) | (e.m3 & a3))) {
        adjList.push(e.spot);
        if (adjList.length >= limit) return adjList;
      } else {
        freeList.push(e.spot);
      }
    }
    if (adjList.length >= limit) return adjList.slice(0, limit);
    const out = adjList;
    const need = limit - out.length;
    if (freeList.length <= need) return out.concat(freeList);
    const step = Math.max(1, Math.floor(freeList.length / need));
    for (let i = 0; i < freeList.length && out.length < limit; i += step) out.push(freeList[i]);
    return out;
  };

  return { getValidSpotsFast };
}

/**
 * Bộ tối ưu tổ hợp bất đồng bộ nhiều giai đoạn (chạy theo lát cắt 14ms để không đơ game
 * và cập nhật trực tiếp bộ đếm số phép tính + nút Dừng ngay cho người chơi).
 */
export function startOptimizationSearch(tt, nv, goalOrConfig, lockedIndices = new Set(), callbacks = {}) {
  const { onProgress, onDone, lockModes = null } = callbacks;
  const content = tt.content;
  const kmMod = getMeridiansApi(tt);
  const cfg = normalizeOptimizerConfig(goalOrConfig);
  const depthDef = SEARCH_DEPTHS.find((d) => d.value === cfg.depth) || SEARCH_DEPTHS[1];

  if (!kmMod?.validPlacements || !(kmMod.computeMeridianEffects || kmMod.tinhKinhMach)) {
    onDone?.(null);
    return { cancel() {}, stopAndFinish() {} };
  }

  const startTime = Date.now();
  const curManh = nv.kinhMach?.manh || [];
  const beforeFull = evaluateLayout(tt, nv, curManh, cfg, { fastMode: false });
  const before = evaluateLayout(tt, nv, curManh, cfg, { fastMode: true });
  const beforeScore = scoreLayout(before, cfg);

  const { lockedManh, candidates } = buildCandidatePool(tt, nv, cfg, lockedIndices);
  let strategies = buildStrategyOrders(candidates, depthDef.starts, curManh.length * 31 + cfg.tags.length * 97);
  const maxEvals = depthDef.maxEvals;
  const isInfinite = maxEvals === Infinity;
  let infiniteCycle = 0;

  let evalCount = 0;
  let cancelled = false;
  let forceFinish = false;
  let stopReason = null;
  let timerId = null;
  let rafId = null;
  const stagnationWindowMs = 3000;
  const startedAt = Date.now();
  let lastScoreImprovementAt = startedAt;
  let lastNewLayoutAt = startedAt;

  const scheduleNext = (fn) => {
    // Dùng setTimeout(0) để nhường luồng giữa các lát tìm kiếm khi nhiều mod cùng chạy.
    timerId = setTimeout(fn, 0);
  };
  const clearScheduled = () => {
    if (timerId !== null) { clearTimeout(timerId); timerId = null; }
    if (rafId !== null && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(rafId); rafId = null; }
  };

  // Luôn đưa các mảnh đã khóa lên đầu (0..lockedCount-1) để local search không bao giờ động vào mảnh khóa
  const normalizedInitManh = [
    ...lockedManh.map((m) => ({ ...m })),
    ...curManh.filter((_, idx) => !lockedIndices.has(idx)).map((m) => ({ ...m })),
  ];
  const seenScores = new Map();
  const elites = [];
  let bestState = { manh: normalizedInitManh, metrics: before, score: beforeScore };

  const pushElite = (state) => {
    const fp = layoutFingerprint(state.manh);
    if (elites.some((e) => e.fp === fp)) return;
    elites.push({ ...state, fp });
    elites.sort((a, b) => b.score - a.score);
    if (elites.length > 4) elites.length = 4;
    if (state.score > bestState.score) {
      bestState = { manh: state.manh.map((m) => ({ ...m })), metrics: state.metrics, score: state.score };
      lastScoreImprovementAt = Date.now();
    }
  };
  pushElite(bestState);

  const evalCandidate = (manh) => {
    const fp = layoutFingerprint(manh);
    const cached = seenScores.get(fp);
    if (cached) return cached;
    evalCount += 1;
    const met = evaluateLayout(tt, nv, manh, cfg, { fastMode: true });
    const sc = scoreLayout(met, cfg);
    lastNewLayoutAt = Date.now();
    const res = { metrics: met, score: sc };
    if (seenScores.size < 16000) seenScores.set(fp, res);
    return res;
  };

  const fastGrid = createFastPlacementIndex(nv, content, kmMod);
  const getValidSpots = (placed, itemId, maxSpots = 14) => fastGrid.getValidSpotsFast(placed, itemId, maxSpots);

  // Mỗi pha đều kiểm ngân sách sau từng phép tính; một lần đánh giá đơn lẻ vẫn có thể vượt ngân sách lát cắt.
  let phase = 'multi_start'; // 'multi_start' | 'local_relocate' | 'local_swap' | 'local_ruin' | 'done'
  let phaseLabel = 'Khởi tạo nhiều hướng xếp';
  let stratIdx = 0;
  let passIdx = 0;
  let candIdx = 0;
  let curPlaced = null;
  let curRemaining = null;
  let curBestScore = -1e9;
  let curBestMet = null;
  // Con trỏ nội bộ của multi_start (không bao giờ chạy hết 48 spots mới yield!)
  let msCand = null;
  let msSpots = null;
  let msSpotIdx = 0;
  let msBestSpot = null;
  let msSpotBestScore = -1e9;
  let msSpotBestMet = null;

  // Trạng thái Phase 2 (Local Search) với con trỏ mịn cho từng pha
  let eliteIdx = 0;
  let localRound = 0;
  let localImproved = false;
  let pieceCursor = 0;
  let workingManh = null;
  let workingScore = -1e9;
  let workingMet = null;
  const lockedCount = lockedManh.length;

  // Con trỏ nội bộ local_relocate
  let relBase = null;
  let relPiece = null;
  let relSpots = null;
  let relSpotIdx = 0;
  let relBestSpot = null;
  let relBestSc = -1e9;
  let relBestM = null;

  // Con trỏ nội bộ local_swap
  let swapBase = null;
  let swapUnused = null;
  let swapCandIdx = 0;
  let swapSpots = null;
  let swapSpotIdx = 0;

  // Con trỏ nội bộ local_ruin
  let ruinPairIdx = 0;
  let ruinPairs = [];
  let ruinCur = null;
  let ruinCurEv = null;
  let ruinPool = null;
  let ruinAddStep = 0;
  let ruinCandIdx = 0;
  let ruinSpots = null;
  let ruinSpotIdx = 0;
  let ruinStepBestSpot = null;
  let ruinStepBestEv = null;
  let ruinStepPickedId = null;

  const initStrategy = () => {
    const order = strategies[stratIdx];
    curPlaced = lockedManh.map((m) => ({ ...m }));
    const ev = evalCandidate(curPlaced);
    curBestMet = ev.metrics;
    curBestScore = ev.score;
    curRemaining = [...order];
    passIdx = 0;
    candIdx = 0;
    msCand = null;
    msSpots = null;
    phaseLabel = `Khởi tạo hướng ${stratIdx + 1}/${strategies.length}`;
  };

  const restartInfiniteCycle = () => {
    infiniteCycle += 1;
    const seed = curManh.length * 31 + cfg.tags.length * 97 + infiniteCycle * 7919;
    strategies = buildStrategyOrders(candidates, depthDef.starts, seed);
    stratIdx = 0;
    phase = 'multi_start';
    phaseLabel = `Vô hạn · Chu kỳ ${infiniteCycle + 1} · seed mới`;
    initStrategy();
  };

  const initLocalElite = (nextPhase) => {
    const el = elites[eliteIdx] || elites[0];
    workingManh = el.manh.map((m) => ({ ...m }));
    workingScore = el.score;
    workingMet = el.metrics;
    pieceCursor = lockedCount;
    relBase = null; relSpots = null;
    swapBase = null; swapUnused = null; swapSpots = null;
    ruinCur = null; ruinPool = null; ruinSpots = null;
    phase = nextPhase;
    if (nextPhase === 'local_ruin') {
      ruinPairs = [];
      const unlockedIdx = [];
      for (let i = lockedCount; i < workingManh.length; i++) unlockedIdx.push(i);
      for (let a = 0; a < unlockedIdx.length; a++) {
        for (let b = a + 1; b < unlockedIdx.length && ruinPairs.length < 18; b++) {
          ruinPairs.push([unlockedIdx[a], unlockedIdx[b]]);
        }
      }
      ruinPairIdx = 0;
      phaseLabel = `Phá kẹt 2 mảnh · Vòng ${localRound + 1}`;
    } else if (nextPhase === 'local_swap') {
      phaseLabel = `Thử thay mảnh từ túi · Vòng ${localRound + 1}`;
    } else {
      phaseLabel = `Xoay & dời vị trí Huyệt · Vòng ${localRound + 1}`;
    }
  };

  const unusedPoolFor = (placed) => {
    const used = new Map();
    for (const m of placed) used.set(m.item, (used.get(m.item) || 0) + 1);
    const out = [];
    const seenIds = new Set();
    for (const c of candidates) {
      if (seenIds.has(c.id)) continue;
      const totalAvail = candidates.filter((x) => x.id === c.id).length;
      if ((used.get(c.id) || 0) < totalAvail) {
        seenIds.add(c.id);
        out.push(c);
      }
    }
    return out.sort((a, b) => b.priority - a.priority || b.grade - a.grade);
  };

  if (strategies.length > 0 && candidates.length > 0) {
    initStrategy();
  } else {
    phase = 'done';
  }

  const finish = () => {
    clearScheduled();
    const elapsedMs = Math.max(1, Date.now() - startTime);
    // Đánh giá CHÍNH XÁC top elite bằng `fastMode: false` (gọi cả `taoBenTa` của Hồng Trần Tiên) để chọn bộ mạnh nhất thực tế!
    let finalManh = bestState.manh;
    let afterFull = evaluateLayout(tt, nv, finalManh, cfg, { fastMode: false });
    let afterFullScore = scoreLayout(afterFull, cfg);
    for (const el of elites.slice(0, 3)) {
      if (!el?.manh || layoutFingerprint(el.manh) === layoutFingerprint(finalManh)) continue;
      const fm = evaluateLayout(tt, nv, el.manh, cfg, { fastMode: false });
      const fs = scoreLayout(fm, cfg);
      if (fs > afterFullScore) {
        finalManh = el.manh;
        afterFull = fm;
        afterFullScore = fs;
      }
    }
    if (lockModes instanceof Map && lockModes.size) {
      const itemLocks = new Set();
      const positionLocks = [];
      const exactProtected = new Set(
        [...lockedIndices].map((idx) => {
          const m = curManh[idx];
          return m ? `${m.item}@${m.x},${m.y},${m.xoay || 0}` : '';
        }).filter(Boolean),
      );
      const isExactProtected = (m) => exactProtected.has(`${m.item}@${m.x},${m.y},${m.xoay || 0}`);
      for (const [idx, mode] of lockModes.entries()) {
        const m = curManh[idx];
        if (!m?.item || mode < 1 || mode > 2) continue;
        if (mode === 1) itemLocks.add(m.item);
        if (mode === 2) positionLocks.push({ item: m.item, x: Number(m.x), y: Number(m.y) });
      }

      const tryInsertAt = (placed, itemId, x, y, allowAnyRotation = true) => {
        const base = placed.filter((m) => !(Number(m.x) === x && Number(m.y) === y));
        const spots = fastGrid.getValidSpotsFast(base, itemId, 100);
        const candidates = spots.filter((sp) =>
          Number(sp.x) === x && Number(sp.y) === y &&
          (allowAnyRotation || Number(sp.xoay || 0) === 0),
        );
        let best = null;
        let bestEv = null;
        for (const sp of candidates) {
          const ev = evalCandidate([...base, sp]);
          if (!bestEv || ev.score > bestEv.score) {
            best = sp;
            bestEv = ev;
          }
        }
        return best ? { placed: [...base, best], ev: bestEv } : null;
      };

      let enforced = finalManh.map((m) => ({ ...m }));
      for (const lock of positionLocks) {
        const atPosition = enforced.find((m) =>
          m.item === lock.item && Number(m.x) === lock.x && Number(m.y) === lock.y,
        );
        if (atPosition) {
          if (isExactProtected(atPosition)) continue;
          const base = enforced.filter((m) => m !== atPosition);
          const spots = fastGrid.getValidSpotsFast(base, lock.item, 100)
            .filter((sp) => Number(sp.x) === lock.x && Number(sp.y) === lock.y);
          let best = null;
          let bestEv = null;
          for (const sp of spots) {
            const ev = evalCandidate([...base, sp]);
            if (!bestEv || ev.score > bestEv.score) {
              best = sp;
              bestEv = ev;
            }
          }
          if (best) enforced = [...base, best];
          continue;
        }

        const targetProtected = enforced.find((m) =>
          Number(m.x) === lock.x && Number(m.y) === lock.y && isExactProtected(m),
        );
        if (targetProtected) continue;
        const elsewhere = enforced.findIndex((m) => m.item === lock.item && !isExactProtected(m));
        const base = elsewhere >= 0
          ? enforced.filter((_, idx) => idx !== elsewhere)
          : enforced.filter((m) => !(Number(m.x) === lock.x && Number(m.y) === lock.y));
        const inserted = tryInsertAt(base, lock.item, lock.x, lock.y, true);
        if (inserted) enforced = inserted.placed;
      }

      for (const itemId of itemLocks) {
        if (enforced.some((m) => m.item === itemId)) continue;
        const spots = fastGrid.getValidSpotsFast(enforced, itemId, 14);
        let best = null;
        let bestEv = null;
        for (const sp of spots) {
          const ev = evalCandidate([...enforced, sp]);
          if (!bestEv || ev.score > bestEv.score) {
            best = sp;
            bestEv = ev;
          }
        }
        if (best) enforced = [...enforced, best];
      }
      finalManh = enforced;
    }

    afterFull = evaluateLayout(tt, nv, finalManh, cfg, { fastMode: false });
    afterFullScore = scoreLayout(afterFull, cfg);
    const { added, removed } = buildDiff(curManh, finalManh);
    const result = {
      goal: cfg.goal,
      config: cfg,
      manh: finalManh,
      before: beforeFull,
      after: afterFull,
      beforeScore: scoreLayout(beforeFull, cfg),
      afterScore: afterFullScore,
      evalCount,
      elapsedMs,
      strategiesTested: Math.min(strategies.length, stratIdx + (phase === 'multi_start' ? 1 : 0)),
      added,
      removed,
      stopReason,
    };
    onDone?.(result);
  };

  let lastProgressAt = 0;
  const emitProgress = (force = false) => {
    if (!onProgress) return;
    const now = Date.now();
    if (!force && now - lastProgressAt < 80) return;
    lastProgressAt = now;
    onProgress({
      evalCount,
      targetEvals: maxEvals,
      phaseLabel,
      bestScore: bestState.score,
      beforeScore,
      elapsedMs: now - startTime,
      bestMetrics: bestState.metrics,
    });
  };

  const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

  const stepSlice = () => {
    timerId = null;
    rafId = null;
    if (cancelled) return;
    if (forceFinish || phase === 'done' || evalCount >= maxEvals) {
      finish();
      return;
    }

    // Giới hạn ngân sách làm việc mỗi lát khoảng 7 ms để nhường luồng thường xuyên hơn.
    const sliceDeadline = nowMs() + 7;

    while (nowMs() < sliceDeadline && evalCount < maxEvals && !forceFinish && phase !== 'done') {
      if (phase === 'multi_start') {
        if (!msSpots) {
          if (candIdx >= curRemaining.length) {
            passIdx += 1;
            candIdx = 0;
            if (passIdx >= 2) {
              pushElite({ manh: curPlaced, metrics: curBestMet, score: curBestScore });
              stratIdx += 1;
              if (stratIdx < strategies.length) {
                initStrategy();
              } else {
                eliteIdx = 0;
                localRound = 0;
                localImproved = false;
                initLocalElite('local_relocate');
              }
              continue;
            }
          }
          const cand = curRemaining[candIdx++];
          if (!cand) continue;
          const spots = getValidSpots(curPlaced, cand.id, stratIdx < 4 ? 14 : 10);
          if (!spots.length) continue;
          msCand = cand;
          msSpots = spots;
          msSpotIdx = 0;
          msBestSpot = null;
          msSpotBestScore = curBestScore;
          msSpotBestMet = curBestMet;
          continue;
        }

        const spot = msSpots[msSpotIdx++];
        const ev = evalCandidate([...curPlaced, spot]);
        if (!(passIdx === 0 && ev.metrics.brokenCount > curBestMet.brokenCount && msCand.isCongPhap === 0)) {
          if (ev.score > msSpotBestScore) {
            msSpotBestScore = ev.score;
            msBestSpot = spot;
            msSpotBestMet = ev.metrics;
          }
        }
        if (msSpotIdx >= msSpots.length || evalCount >= maxEvals) {
          if (msBestSpot) {
            curPlaced.push(msBestSpot);
            curBestScore = msSpotBestScore;
            curBestMet = msSpotBestMet;
            curRemaining[candIdx - 1] = null;
            if (curBestScore > bestState.score) {
              bestState = { manh: curPlaced.map((m) => ({ ...m })), metrics: curBestMet, score: curBestScore };
              lastScoreImprovementAt = Date.now();
            }
          }
          msCand = null;
          msSpots = null;
        }
      } else if (phase === 'local_relocate') {
        if (!relSpots) {
          if (pieceCursor >= workingManh.length) {
            pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
            initLocalElite('local_swap');
            continue;
          }
          const idx = pieceCursor++;
          relPiece = workingManh[idx];
          relBase = workingManh.filter((_, i) => i !== idx);
          relSpots = getValidSpots(relBase, relPiece.item, 14);
          relSpotIdx = 0;
          relBestSpot = null;
          relBestSc = workingScore;
          relBestM = workingMet;
          if (!relSpots.length) { relSpots = null; continue; }
          continue;
        }

        const sp = relSpots[relSpotIdx++];
        if (!(sp.x === relPiece.x && sp.y === relPiece.y && (sp.xoay || 0) === (relPiece.xoay || 0))) {
          const ev = evalCandidate([...relBase, sp]);
          if (ev.score > relBestSc + 0.5) {
            relBestSc = ev.score;
            relBestSpot = sp;
            relBestM = ev.metrics;
          }
        }
        if (relSpotIdx >= relSpots.length || evalCount >= maxEvals) {
          if (relBestSpot) {
            workingManh = [...relBase, relBestSpot];
            workingScore = relBestSc;
            workingMet = relBestM;
            localImproved = true;
            pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
          }
          relSpots = null;
          relBase = null;
        }
      } else if (phase === 'local_swap') {
        if (!swapBase) {
          if (pieceCursor >= workingManh.length) {
            pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
            initLocalElite('local_ruin');
            continue;
          }
          const idx = pieceCursor++;
          const base = workingManh.filter((_, i) => i !== idx);
          const dropEv = evalCandidate(base);
          if (dropEv.score > workingScore + 0.5) {
            workingManh = base;
            workingScore = dropEv.score;
            workingMet = dropEv.metrics;
            localImproved = true;
            pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
            continue;
          }
          swapBase = base;
          swapUnused = unusedPoolFor(base).slice(0, 12);
          swapCandIdx = 0;
          swapSpots = null;
          continue;
        }

        if (!swapSpots) {
          if (swapCandIdx >= swapUnused.length) {
            swapBase = null;
            swapUnused = null;
            continue;
          }
          const cand = swapUnused[swapCandIdx++];
          const spots = getValidSpots(swapBase, cand.id, 10);
          if (!spots.length) continue;
          swapSpots = spots;
          swapSpotIdx = 0;
          continue;
        }

        const sp = swapSpots[swapSpotIdx++];
        const next = [...swapBase, sp];
        const ev = evalCandidate(next);
        if (ev.score > workingScore + 0.5) {
          workingManh = next;
          workingScore = ev.score;
          workingMet = ev.metrics;
          localImproved = true;
          pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
          swapBase = null;
          swapUnused = null;
          swapSpots = null;
        } else if (swapSpotIdx >= swapSpots.length) {
          swapSpots = null;
        }
      } else if (phase === 'local_ruin') {
        if (!ruinCur) {
          if (ruinPairIdx >= ruinPairs.length) {
            eliteIdx += 1;
            if (eliteIdx < elites.length && evalCount < maxEvals) {
              initLocalElite('local_relocate');
            } else {
              localRound += 1;
              if (localImproved && localRound < depthDef.localRounds && evalCount < maxEvals) {
                eliteIdx = 0;
                localImproved = false;
                initLocalElite('local_relocate');
              } else {
                phase = 'done';
              }
            }
            continue;
          }
          const [iA, iB] = ruinPairs[ruinPairIdx++];
          if (iA >= workingManh.length || iB >= workingManh.length) continue;
          ruinCur = workingManh.filter((_, i) => i !== iA && i !== iB);
          ruinCurEv = evalCandidate(ruinCur);
          ruinPool = unusedPoolFor(ruinCur).slice(0, 10);
          ruinAddStep = 0;
          ruinCandIdx = 0;
          ruinSpots = null;
          ruinStepBestSpot = null;
          ruinStepBestEv = ruinCurEv;
          ruinStepPickedId = null;
          continue;
        }

        if (!ruinSpots) {
          const maxCand = Math.min(7, ruinPool.length);
          if (ruinCandIdx >= maxCand) {
            if (!ruinStepBestSpot || ruinAddStep >= 2) {
              if (ruinStepBestSpot) {
                ruinCur = [...ruinCur, ruinStepBestSpot];
                ruinCurEv = ruinStepBestEv;
              }
              if (ruinCurEv.score > workingScore + 0.5) {
                workingManh = ruinCur;
                workingScore = ruinCurEv.score;
                workingMet = ruinCurEv.metrics;
                localImproved = true;
                pushElite({ manh: workingManh, metrics: workingMet, score: workingScore });
              }
              ruinCur = null;
              ruinPool = null;
              continue;
            }
            ruinCur = [...ruinCur, ruinStepBestSpot];
            ruinCurEv = ruinStepBestEv;
            const rmIdx = ruinPool.findIndex((x) => x.id === ruinStepPickedId);
            if (rmIdx >= 0) ruinPool.splice(rmIdx, 1);
            ruinAddStep += 1;
            ruinCandIdx = 0;
            ruinStepBestSpot = null;
            ruinStepBestEv = ruinCurEv;
            ruinStepPickedId = null;
            continue;
          }
          const cand = ruinPool[ruinCandIdx++];
          const spots = getValidSpots(ruinCur, cand.id, 8);
          if (!spots.length) continue;
          ruinSpots = spots;
          ruinSpotIdx = 0;
          continue;
        }

        const sp = ruinSpots[ruinSpotIdx++];
        const ev = evalCandidate([...ruinCur, sp]);
        if (ev.score > ruinStepBestEv.score + 0.5) {
          ruinStepBestEv = ev;
          ruinStepBestSpot = sp;
          ruinStepPickedId = ruinPool[ruinCandIdx - 1]?.id || null;
        }
        if (ruinSpotIdx >= ruinSpots.length) {
          ruinSpots = null;
        }
      }
    }

    emitProgress(false);
    const now = Date.now();
    if (
      isInfinite &&
      !forceFinish &&
      (
        now - lastScoreImprovementAt >= stagnationWindowMs ||
        now - lastNewLayoutAt >= stagnationWindowMs
      )
    ) {
      stopReason = 'stagnation';
      forceFinish = true;
      finish();
      return;
    }
    if (phase === 'done' && isInfinite && !forceFinish) {
      restartInfiniteCycle();
      emitProgress(true);
      scheduleNext(stepSlice);
      return;
    }
    if (phase === 'done' || evalCount >= maxEvals || forceFinish) {
      finish();
    } else {
      scheduleNext(stepSlice);
    }
  };

  emitProgress(true);
  scheduleNext(stepSlice);

  return {
    cancel() {
      cancelled = true;
      clearScheduled();
    },
    stopAndFinish() {
      forceFinish = true;
      clearScheduled();
      finish();
    },
  };
}

/**
 * Phiên bản đồng bộ (dùng cho test TDD và gọi nhanh): chạy cùng bộ chấm điểm & đa chiến lược.
 */
export function computeSuggestion(tt, nv, goalOrConfig, lockedIndices = new Set()) {
  const content = tt.content;
  const kmMod = getMeridiansApi(tt);
  if (!kmMod?.validPlacements || !(kmMod.computeMeridianEffects || kmMod.tinhKinhMach)) return null;

  const cfg = normalizeOptimizerConfig(goalOrConfig);
  const depthDef = SEARCH_DEPTHS.find((d) => d.value === cfg.depth) || SEARCH_DEPTHS[0];
  const curManh = nv.kinhMach?.manh || [];
  const before = evaluateLayout(tt, nv, curManh, cfg);
  const beforeScore = scoreLayout(before, cfg);

  const { lockedManh, candidates } = buildCandidatePool(tt, nv, cfg, lockedIndices);
  const strategies = buildStrategyOrders(candidates, Math.min(depthDef.starts, 10), 2026);

  let evalCount = 0;
  const seen = new Map();
  const evalOne = (manh) => {
    const fp = layoutFingerprint(manh);
    if (seen.has(fp)) return seen.get(fp);
    evalCount += 1;
    const met = evaluateLayout(tt, nv, manh, cfg);
    const sc = scoreLayout(met, cfg);
    const out = { metrics: met, score: sc };
    seen.set(fp, out);
    return out;
  };

  const normalizedInit = [
    ...lockedManh.map((m) => ({ ...m })),
    ...curManh.filter((_, idx) => !lockedIndices.has(idx)).map((m) => ({ ...m })),
  ];
  let best = { manh: normalizedInit, metrics: before, score: beforeScore };

  const fastGrid = createFastPlacementIndex(nv, content, kmMod);

  for (const order of strategies) {
    const placed = lockedManh.map((m) => ({ ...m }));
    let curEv = evalOne(placed);
    const remaining = [...order];
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < remaining.length; i++) {
        const cand = remaining[i];
        if (!cand) continue;
        const sample = fastGrid.getValidSpotsFast(placed, cand.id, 12);
        if (!sample.length) continue;
        let bestSpot = null;
        let bestEv = curEv;
        for (const sp of sample) {
          const ev = evalOne([...placed, sp]);
          if (pass === 0 && ev.metrics.brokenCount > curEv.metrics.brokenCount && cand.isCongPhap === 0) continue;
          if (ev.score > bestEv.score) {
            bestEv = ev;
            bestSpot = sp;
          }
        }
        if (bestSpot) {
          placed.push(bestSpot);
          curEv = bestEv;
          remaining[i] = null;
        }
      }
    }
    if (curEv.score > best.score) {
      best = { manh: placed, metrics: curEv.metrics, score: curEv.score };
    }
  }

  // 1 vòng tối ưu cục bộ xoay/dời vị trí ngay trên kết quả tốt nhất
  const lockedCount = lockedManh.length;
  for (let i = lockedCount; i < best.manh.length; i++) {
    const piece = best.manh[i];
    const base = best.manh.filter((_, idx) => idx !== i);
    const spots = fastGrid.getValidSpotsFast(base, piece.item, 14);
    for (const sp of spots) {
      const ev = evalOne([...base, sp]);
      if (ev.score > best.score + 0.5) {
        best = { manh: [...base, sp], metrics: ev.metrics, score: ev.score };
      }
    }
  }

  const { added, removed } = buildDiff(curManh, best.manh);
  return {
    goal: cfg.goal,
    config: cfg,
    manh: best.manh,
    before,
    after: best.metrics,
    beforeScore,
    afterScore: best.score,
    evalCount,
    elapsedMs: 1,
    strategiesTested: strategies.length,
    added,
    removed,
  };
}

/**
 * Áp dụng 1 danh sách ManhDat[] bằng lệnh chuẩn của game (goHetManh + datManh),
 * KHÔNG khóa Tỉ thí và tự kiểm tra món nào còn đủ trong túi.
 */
export function applyLayoutSafe(tt, targetManh) {
  const run = tt.state?.()?.run;
  if (!run?.nhanVat) return { ok: false, msg: 'Chưa có kiếp đang chạy.' };
  const backup = (run.nhanVat.kinhMach?.manh || []).map((m) => ({ ...m }));

  try {
    tt.game.goHetManh();
  } catch (e) {
    return { ok: false, msg: `Không tháo được lưới hiện tại: ${e?.message || e}` };
  }

  let placed = 0;
  const failed = [];
  const sorted = [...targetManh].sort((a, b) => {
    const ia = tt.content?.items?.get?.(a.item)?.loai === 'cong_phap' ? 0 : 1;
    const ib = tt.content?.items?.get?.(b.item)?.loai === 'cong_phap' ? 0 : 1;
    return ia - ib;
  });

  let queue = sorted;
  for (let pass = 0; pass < 2 && queue.length; pass++) {
    const retry = [];
    for (const m of queue) {
      try {
        tt.game.datManh({ item: m.item, x: m.x, y: m.y, xoay: m.xoay });
        placed++;
      } catch {
        retry.push(m);
      }
    }
    if (retry.length === queue.length) break;
    queue = retry;
  }

  for (const m of queue) {
    failed.push(tt.content?.items?.get?.(m.item)?.ten || m.item);
  }

  if (placed === 0 && backup.length > 0 && targetManh.length > 0) {
    for (const m of backup) {
      try { tt.game.datManh(m); } catch {}
    }
    return { ok: false, msg: 'Không đặt được mảnh nào (có thể các vật phẩm không còn trong túi); đã giữ nguyên lưới cũ.' };
  }

  return {
    ok: true,
    placed,
    failed,
    msg: failed.length
      ? `Đã đặt ${placed} mảnh (bỏ qua ${failed.length} mảnh thiếu/không hợp lệ: ${failed.slice(0, 3).join(', ')}).`
      : `Đã áp dụng xong bộ trận gồm ${placed} mảnh!`,
  };
}

// =========================================================================
// SỔ BỘ TRẬN KINH MẠCH CÁ NHÂN (LƯU RIÊNG TỪNG KIẾP THEO SEED)
// =========================================================================
function loadAllLoadouts() {
  try {
    const obj = JSON.parse(localStorage.getItem(KEY_LOADOUTS) || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function getSeedLoadouts(seed) {
  if (!seed) return [];
  const all = loadAllLoadouts();
  return Array.isArray(all[seed]) ? all[seed] : [];
}

export function saveSeedLoadouts(seed, list) {
  if (!seed) return;
  const all = loadAllLoadouts();
  all[seed] = list;
  const keys = Object.keys(all);
  if (keys.length > 15) {
    for (const old of keys.slice(0, keys.length - 15)) delete all[old];
  }
  try {
    localStorage.setItem(KEY_LOADOUTS, JSON.stringify(all));
  } catch {}
}
