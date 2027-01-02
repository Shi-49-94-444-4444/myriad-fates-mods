// Mô-đun sâu tính tỉ lệ % rơi đồ chính xác cho từng quái/địch thủ theo công thức thật của 0.3.5k
// Kết hợp: enemy.roi + clanDrops + beastCore + familiarLoot (trứng) + tableDropChances + jackpot + ảnh vật phẩm & chân dung quái

const GRADE_COLORS = {
  1: '#5c5549',
  2: '#3c6e47',
  3: '#2e5d88',
  4: '#6e3f8c',
  5: '#b85c14',
  6: '#b53a86',
  7: '#a62626',
  8: '#8a4fc0',
  10: '#b87d00',
  11: '#d91656',
  12: '#0d7c8c',
};

const KIND_LABELS = {
  cong_phap: 'Công pháp',
  phap_khi: 'Pháp khí',
  phap_bao: 'Pháp bảo',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  nguyen_lieu: 'Nguyên liệu',
  linh_duoc: 'Linh dược',
  yeu_tai: 'Yêu tài',
  yeu_dan: 'Yêu đan',
  don_phuong: 'Bí phương',
  trung_thu: 'Trứng linh thú',
  tru_vat: 'Trữ vật',
  phuong_tien: 'Phương tiện',
  dung_cu: 'Dụng cụ',
  tran_ban: 'Trận bàn',
  tran_van: 'Trận văn',
  lenh_bai: 'Lệnh bài',
  puppet_part: 'Bộ phận khôi lỗi',
  khoi_loi: 'Khôi lỗi',
  di_hoa: 'Dị hỏa',
  dac_san: 'Hàng buôn',
  tien_ich: 'Tiện ích',
  khac: 'Khác',
};

const RISK_META = {
  an_toan: { label: 'Dễ thắng', tone: 'safe' },
  ngang_suc: { label: 'Thắng nhưng mang thương', tone: 'warn' },
  hiem: { label: 'Khó thắng', tone: 'danger' },
  tu_dia: { label: 'Tử địa, chớ dại', tone: 'fatal' },
  unknown: { label: 'Thần thức không dò ra', tone: 'fatal' },
};

const RANK_LABELS = {
  lau_la: 'Lâu la',
  thuong: 'Thường',
  tinh_anh: 'Tinh anh',
  boss: 'Thủ lĩnh',
};

const EGG_RATES = {
  thuong: 0.03,
  tinh_anh: 0.1,
  boss: 0.35,
  than_thu: 0.15,
};

const JACKPOT_RATES = {
  lau_la: 0.0088,
  thuong: 0.026,
  tinh_anh: 0.075,
  boss: 0.088,
};

// Bảng tỉ lệ roi_quy chính xác của engine 0.3.5k (Cji theo bậc phẩm 1..8, Nfr theo cấp địch)
const RARE_GRADE_CHANCE = [1, 0.7, 0.4, 0.1, 0.062, 0.044, 0.026, 0.013];
const RARE_RANK_MULT = { lau_la: 0.5, thuong: 1, tinh_anh: 1.2, boss: 1.5 };

const CLAN_DROP_MULT = 0.4;
const EGG_KINDS_FALLBACK = ['thu', 'co'];

function matchNumericExpr(val, expr) {
  if (typeof expr === 'number') return val === expr;
  if (typeof expr !== 'string') return true;
  const m = expr.trim().match(/^(==|!=|<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return true;
  const rhs = Number(m[2]);
  switch (m[1]) {
    case '==': return val === rhs;
    case '!=': return val !== rhs;
    case '<=': return val <= rhs;
    case '>=': return val >= rhs;
    case '<': return val < rhs;
    case '>': return val > rhs;
    default: return true;
  }
}

function passesDropCondition(cond, run) {
  if (!cond || typeof cond !== 'object') return true;
  const realm = run?.nhanVat?.canhGioi ?? 0;
  if (cond.canh_gioi !== undefined && !matchNumericExpr(realm, cond.canh_gioi)) return false;
  if (cond.flag && !run?.flags?.[cond.flag]) return false;
  if (cond.not_flag && run?.flags?.[cond.not_flag]) return false;
  return true;
}

function getGradeRank(tt, item) {
  const g = Number(item?.pham_cap) || 1;
  try {
    const pham = tt?.core?.['character/gradeOrder'] || tt?.core?.['character/pham'];
    if (pham?.gradeRank) return Math.max(1, Number(pham.gradeRank(g)) || g);
    const gradeMod = tt?.core?.['character/grades'];
    if (gradeMod?.gradeRankOf) return Math.max(1, Number(gradeMod.gradeRankOf(item)) || g);
  } catch {}
  return Math.max(1, g);
}

// Bộ đệm nhẹ cho kết quả tính rơi đồ theo (enemyId, rank, lootKey) để rê chuột < 0.3ms
let dropProfileCache = { key: '', map: new Map() };

function getPatchExports(modName) {
  try {
    const entry = globalThis.__tuTienPatch?.[modName];
    if (!Array.isArray(entry) || typeof entry[1] !== 'function') return null;
    const names = String(entry[0] || '').split(',');
    const vals = entry[1]();
    const out = {};
    names.forEach((n, i) => { out[n.trim()] = vals[i]; });
    return out;
  } catch {
    return null;
  }
}

/**
 * Tra đường dẫn ảnh thật của vật phẩm (kể cả bí phương ghép 2 lớp và ảnh SVG của mod ngoài).
 */
export function resolveItemArt(tt, item) {
  if (!item) return null;
  const assets = getPatchExports('hud/art/assets');
  try {
    if (assets?.itemArt) {
      const art = assets.itemArt(item, tt?.content);
      if (art?.src) {
        return {
          src: art.src,
          goc: art.goc || '',
          glyphUrl: art.chieu?.url || '',
        };
      }
    }
    if (assets?.itemIcon && item.id) {
      const src = assets.itemIcon(item.id);
      if (src) return { src, goc: '', glyphUrl: '' };
    }
  } catch {}
  return null;
}

/**
 * Tra đường dẫn chân dung của quái / địch thủ.
 */
export function resolveEnemyArt(tt, enemy) {
  if (!enemy || !tt?.content) return '';
  const combatArt = getPatchExports('hud/art/combatArt');
  try {
    if (combatArt?.enemyArt) {
      const url = combatArt.enemyArt(tt.content, enemy, '');
      if (typeof url === 'string' && url) return url;
    }
  } catch {}
  return '';
}

export function formatDropPercent(chance, { estimate = false, extraGuaranteed = 0, extraChance = 0 } = {}) {
  const prefix = estimate ? '~' : '';
  if (extraGuaranteed >= 1) {
    if (extraChance > 0.005) {
      const pExtra = extraChance >= 0.1 ? Math.round(extraChance * 100) : Math.round(extraChance * 1000) / 10;
      return `${extraGuaranteed} (+${pExtra}% thêm 1)`;
    }
    return `100% ×${extraGuaranteed}`;
  }
  const pct = Math.max(0, Math.min(1, Number(chance) || 0)) * 100;
  if (pct >= 99.95) return '100%';
  if (pct >= 10) return `${prefix}${Math.round(pct)}%`;
  if (pct >= 1) return `${prefix}${Math.round(pct * 10) / 10}%`;
  return `${prefix}${Math.max(0.1, Math.round(pct * 10) / 10)}%`;
}

/**
 * Đánh giá độ khó giao đấu của 1 kẻ địch bằng chính core/encounter/choice_risk của game.
 */
export function assessEnemyRisk(tt, enemyId, rank = 'thuong') {
  if (!enemyId) return null;
  let risk = null;
  try {
    if (typeof tt?.game?.huntRisk === 'function' && (rank === 'thuong' || rank === 'tinh_anh')) {
      risk = tt.game.huntRisk(enemyId, rank === 'tinh_anh');
    }
  } catch {}
  if (!risk) {
    try {
      const choiceRisk = tt?.core?.['encounter/choice_risk'];
      const ctx = tt?.game?.readCtx?.();
      if (choiceRisk?.combatRisk && ctx) {
        risk = choiceRisk.combatRisk(ctx, enemyId, { combat: enemyId, muc: rank });
      }
    } catch {}
  }
  if (!risk?.level) return null;
  const meta = RISK_META[risk.level] || { label: risk.level, tone: 'warn' };
  return {
    level: risk.level,
    label: meta.label,
    tone: meta.tone,
    realm: risk.realm || '',
  };
}

/**
 * Tính đầy đủ bảng vật phẩm rơi & tỉ lệ % cho 1 quái/địch thủ theo cấp bậc (thuong / tinh_anh / boss).
 */
export function computeEnemyDropProfile(tt, enemyId, opts = {}) {
  const content = tt?.content;
  const enemy = content?.enemies?.get?.(enemyId);
  if (!enemy) return null;

  const rank = opts.rank || enemy.muc || 'thuong';
  const baseCtx = opts.ctx || tt?.game?.readCtx?.() || null;
  const run = baseCtx?.run || tt?.state?.()?.run;
  const diff = run?.difficulty || 'normal';
  const playerRealm = run?.nhanVat?.canhGioi ?? 0;
  const cacheKey = `${run?.seed ?? 0}|${diff}|${playerRealm}|${content?.items?.size ?? 0}`;

  if (dropProfileCache.key !== cacheKey) {
    dropProfileCache = { key: cacheKey, map: new Map() };
  }
  const itemKey = `${enemyId}|${rank}`;
  if (!opts.noCache && dropProfileCache.map.has(itemKey)) {
    return dropProfileCache.map.get(itemKey);
  }

  const lootMod = tt?.core?.['combat/loot'];
  const huntMod = tt?.core?.['world/hunt'];
  const famLoot = tt?.core?.['combat/familiarLoot'];

  const entryMap = new Map();
  const mergeDrop = (itemId, chance, {
    estimate = false,
    source = 'fixed',
    qty = 1,
    guaranteed = 0,
    extraChance = 0,
  } = {}) => {
    const it = content.items?.get?.(itemId);
    if (!it || (!guaranteed && chance <= 0)) return;
    const p = Math.min(1, Math.max(0, Number(chance) || 0));
    const prev = entryMap.get(itemId);
    if (prev) {
      prev.chance = 1 - (1 - prev.chance) * (1 - p);
      if (!estimate) prev.estimate = false;
      if (guaranteed > prev.guaranteed) {
        prev.guaranteed = guaranteed;
        prev.extraChance = extraChance;
      }
      if (qty > prev.qty) prev.qty = qty;
      return;
    }
    entryMap.set(itemId, {
      id: itemId,
      ten: it.ten || itemId,
      loai: it.loai || 'khac',
      kindLabel: KIND_LABELS[it.loai] || 'Vật phẩm',
      phamCap: Number(it.pham_cap) || 1,
      color: GRADE_COLORS[it.pham_cap] || '#5c5549',
      chance: guaranteed >= 1 ? 1 : p,
      estimate,
      source,
      qty,
      guaranteed,
      extraChance,
      art: resolveItemArt(tt, it),
    });
  };

  // 1. Đồ rơi cố định trên định nghĩa kẻ địch (enemy.roi)
  let stonesMin = 0;
  let stonesMax = 0;
  for (const eff of enemy.roi || []) {
    if (!eff || typeof eff !== 'object') continue;
    if (!passesDropCondition(eff.if, run)) continue;
    const rawP = typeof eff.if?.ngau_nhien === 'number' ? eff.if.ngau_nhien : 1;

    if (eff.add_item !== undefined) {
      const id = typeof eff.add_item === 'string' ? eff.add_item : eff.add_item?.id;
      const qty = typeof eff.add_item === 'object' ? (Number(eff.add_item.so) || 1) : 1;
      const partFactor = lootMod?.beastPartChance ? lootMod.beastPartChance(content, rank, eff) : 1;
      if (id) mergeDrop(id, rawP * partFactor, { estimate: false, source: 'fixed', qty });
    } else if (eff.roi_quy !== undefined) {
      const id = typeof eff.roi_quy === 'string' ? eff.roi_quy : eff.roi_quy?.id;
      const it = id ? content.items?.get?.(id) : null;
      if (id && it) {
        const repeatable = it.loai === 'yeu_tai' || it.loai === 'nguyen_lieu';
        if (!repeatable && run?.flags?.[`roi_quy.${id}`]) continue;
        const gRank = Math.min(RARE_GRADE_CHANCE.length, getGradeRank(tt, it));
        const baseRare = RARE_GRADE_CHANCE[gRank - 1] ?? 0.013;
        const rankMult = RARE_RANK_MULT[rank] ?? 1;
        const uuTien = typeof eff.uu_tien === 'number' ? eff.uu_tien : 1;
        const rareP = Math.min(1, baseRare * rankMult * uuTien) * rawP;
        mergeDrop(id, rareP, { estimate: false, source: 'rare', qty: 1 });
      }
    } else if (eff.linh_thach !== undefined && enemy.loai !== 'yeu_thu') {
      if (typeof eff.linh_thach === 'number' && eff.linh_thach > 0) {
        stonesMin += rawP >= 0.99 ? eff.linh_thach : 0;
        stonesMax += eff.linh_thach;
      } else if (eff.linh_thach && typeof eff.linh_thach === 'object') {
        const mn = Number(eff.linh_thach.min ?? eff.linh_thach.tu) || 0;
        const mx = Number(eff.linh_thach.max ?? eff.linh_thach.den ?? mn) || 0;
        if (mx > 0) {
          stonesMin += rawP >= 0.99 ? mn : 0;
          stonesMax += mx;
        }
      }
    }
  }

  // 2. Đồ rơi theo Tộc Yêu (clanDrops)
  if (baseCtx && huntMod?.clanDrops) {
    try {
      for (const cd of huntMod.clanDrops(baseCtx, enemy) || []) {
        if (cd?.id && cd.ti_le > 0) {
          mergeDrop(cd.id, cd.ti_le * CLAN_DROP_MULT, { estimate: false, source: 'clan' });
        }
      }
    } catch {}
  } else if (enemy.toc && content.tocYeu?.get) {
    const clan = content.tocYeu.get(`toc.${enemy.toc}`);
    for (const cd of clan?.roi || []) {
      if (cd.canh_gioi && (enemy.canh_gioi < cd.canh_gioi[0] || enemy.canh_gioi > cd.canh_gioi[1])) continue;
      if (cd.id && cd.ti_le > 0) mergeDrop(cd.id, cd.ti_le * CLAN_DROP_MULT, { estimate: false, source: 'clan' });
    }
  }

  // 3. Yêu đan (beastCore / beastCoreChance)
  if (enemy.loai === 'yeu_thu' && !enemy.guong) {
    let coreInfo = null;
    try {
      if (baseCtx && lootMod?.beastCore) coreInfo = lootMod.beastCore(baseCtx, enemy, rank);
      else if (baseCtx && lootMod?.beastCoreChance) {
        const bc = lootMod.beastCoreChance(baseCtx, enemy, rank);
        if (bc) coreInfo = { id: bc.id, rate: { chac: bc.chance >= 1 ? 1 : 0, them: bc.chance < 1 ? bc.chance : 0 } };
      }
    } catch {}
    if (coreInfo?.id) {
      const chac = Number(coreInfo.rate?.chac) || 0;
      const them = Number(coreInfo.rate?.them) || 0;
      mergeDrop(coreInfo.id, chac >= 1 ? 1 : them, {
        estimate: false,
        source: 'core',
        guaranteed: chac,
        extraChance: chac >= 1 ? them : 0,
      });
    }
  }

  // 4. Trứng linh thú / cổ trùng (familiarLoot)
  if (!enemy.ky_trung && Array.isArray(enemy.ngu_linh?.loai)) {
    const eggKinds = famLoot?.__modPrivate?.EGG_KINDS || EGG_KINDS_FALLBACK;
    const validKinds = enemy.ngu_linh.loai.filter((k) => eggKinds.includes(k));
    if (validKinds.length) {
      const isDiv = famLoot?.isDivine
        ? Boolean(famLoot.isDivine(enemy))
        : Boolean(enemy.tag?.includes('than_thu') || enemy.ho_quai === 'ho_quai.than_thu');
      const eggRate = isDiv ? (rank === 'boss' ? EGG_RATES.than_thu : 0) : (EGG_RATES[rank === 'lau_la' ? 'thuong' : rank] ?? 0);
      if (eggRate > 0) {
        try {
          const headId = famLoot?.evolutionHead ? famLoot.evolutionHead(content, enemy.id) : enemy.id;
          const eggItem = famLoot?.eggItemFor ? famLoot.eggItemFor(content, headId) : null;
          if (eggItem?.id) {
            mergeDrop(eggItem.id, eggRate, { estimate: false, source: 'egg' });
          }
        } catch {}
      }
    }
  }

  // 5. Bảng rơi chiến lợi phẩm tổng quát (tableDropChances)
  const extraTableItems = [];
  if (lootMod?.tableDropChances) {
    try {
      const tblMap = lootMod.tableDropChances(content, enemy, rank);
      if (tblMap && typeof tblMap.entries === 'function') {
        for (const [id, prob] of tblMap.entries()) {
          if (!prob || prob < 0.005) continue;
          const it = content.items?.get?.(id);
          if (!it) continue;
          if (it.loai === 'yeu_tai' || entryMap.has(id)) {
            mergeDrop(id, prob, { estimate: true, source: 'table' });
          } else {
            extraTableItems.push({
              id,
              ten: it.ten || id,
              loai: it.loai || 'khac',
              kindLabel: KIND_LABELS[it.loai] || 'Vật phẩm',
              phamCap: Number(it.pham_cap) || 1,
              color: GRADE_COLORS[it.pham_cap] || '#5c5549',
              chance: Math.min(1, prob),
              estimate: true,
              source: 'table',
              qty: 1,
              guaranteed: 0,
              extraChance: 0,
              art: resolveItemArt(tt, it),
            });
          }
        }
      }
    } catch {}
  }

  const finalizeRow = (d) => ({
    ...d,
    chanceText: formatDropPercent(d.chance, {
      estimate: d.estimate,
      extraGuaranteed: d.guaranteed,
      extraChance: d.extraChance,
    }),
    qtyText: d.qty > 1 && !d.guaranteed ? `×${d.qty}` : '',
  });

  const primaryDrops = [...entryMap.values()]
    .sort((a, b) => {
      const aFix = a.source === 'core' || a.source === 'fixed' || a.source === 'egg' ? 1 : 0;
      const bFix = b.source === 'core' || b.source === 'fixed' || b.source === 'egg' ? 1 : 0;
      return b.chance - a.chance || bFix - aFix || a.ten.localeCompare(b.ten, 'vi');
    })
    .map(finalizeRow);

  const tableExtras = extraTableItems
    .sort((a, b) => b.chance - a.chance || b.phamCap - a.phamCap || a.ten.localeCompare(b.ten, 'vi'))
    .slice(0, 5)
    .map(finalizeRow);

  // 6. Cơ hội rơi đồ hiếm (Jackpot)
  let jackpotPct = 0;
  try {
    const hasTable = lootMod?.enemyLootTable ? Boolean(lootMod.enemyLootTable(content, enemy)) : enemy.roi_bang !== false;
    if (hasTable && !enemy.guong) {
      jackpotPct = Math.round((JACKPOT_RATES[rank] ?? JACKPOT_RATES.thuong) * 1000) / 10;
    }
  } catch {}

  const stonesText = stonesMax > 0
    ? (stonesMin > 0 && stonesMin !== stonesMax ? `${stonesMin}–${stonesMax} LT` : `~${stonesMax} LT`)
    : '';

  const out = {
    enemyId: enemy.id,
    enemyName: enemy.ten || enemy.id,
    rank,
    rankLabel: RANK_LABELS[rank] || 'Thường',
    portraitUrl: resolveEnemyArt(tt, enemy),
    primaryDrops: primaryDrops.slice(0, 8),
    morePrimaryCount: Math.max(0, primaryDrops.length - 8),
    tableExtras,
    jackpotPct,
    stonesText,
  };

  if (dropProfileCache.map.size > 160) dropProfileCache.map.clear();
  dropProfileCache.map.set(itemKey, out);
  return out;
}
