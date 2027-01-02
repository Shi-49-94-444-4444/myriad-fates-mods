const __subModQueue = [];
// Khắc Ấn Linh Vận — 36 dòng 5 bậc (Linh Ấn · Huyền Văn · Đạo Vận · Thái Cổ Ấn · Hỗn Độn Ấn)
// Hỗ trợ Công pháp, Pháp khí, Phương tiện / Tọa kỵ & Túi / Nhẫn trữ vật.
import {
  MOD_ID,
  TIERS,
  AFFIXES,
  GRADE_TIER_WEIGHTS,
  COMBAT_SEAL_SCALE,
  resolveAffixKind,
  resolveItemGradeRank,
  resolveEnemyGradeRank,
  isUniqueSacredItem,
  rollAffix,
  buildVariantPatch,
  detectVariantMeta,
  formatAffixSummary,
} from './lib/affixes.js';
import {
  getRelicRollRewardForRealm,
  getRelicSealStore,
  syncRelicSealsOnStateChange,
  getBaseRelicSnapshot,
  getAllRelicItems,
  getUnlockedRelicIds,
  getCarryRelicIds,
  revertRelicSealOverlay,
  getKhaiAnChance,
  attemptKhaiAn,
  rollRelicAffixCandidate,
  applyRelicAffixSwap,
} from './lib/relic_seals.js';

const KEY_LIVE = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

const CRAFT_SOURCES = new Set(['craft', 'forge', 'refine', 'alchemy']);
const SHOP_SOURCES = new Set(['shop', 'auction', 'trade', 'market', 'buy']);
const SKIP_SOURCES = new Set(['storage', 'mod', 'load', 'restore', 'equip', 'unequip', 'move']);
const MAX_SAFE_VARIANTS = 1850;

// 10 biểu tượng SVG riêng biệt, tối giản & sắc nét cho 10 bậc Khắc Ấn
const TIER_ICON_SVG = {
  // 1. Linh Ấn — Ngôi Sao 4 Cánh
  linh: '<path d="M8 1.2L9.7 6.3L14.8 8L9.7 9.7L8 14.8L6.3 9.7L1.2 8L6.3 6.3Z"/>',
  // 2. Huyền Văn — Mặt Trăng Khuyết
  huyen: '<path d="M12.9 10.6A5.6 5.6 0 0 1 6.7 2.1a6.3 6.3 0 1 0 7.1 8.4c-.3.1-.6.1-.9.1Z"/>',
  // 3. Đạo Vận — Thái Cực Song Ngư
  dao: '<path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 1.4a5.1 5.1 0 0 1 0 10.2 2.55 2.55 0 0 1 0-5.1 2.55 2.55 0 0 0 0-5.1Zm0 1.65a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Zm0 5.1a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z"/>',
  // 4. Thái Cổ — Cổ Ấn Kim Cương
  thai_co: '<path d="M8 1.2L14.2 8L8 14.8L1.8 8L8 1.2Zm0 3.2L4.9 8L8 11.6L11.1 8L8 4.4Zm0 2.1L9.5 8L8 9.5L6.5 8L8 6.5Z"/>',
  // 5. Chí Cao — Vương Miện Đế Tôn
  chi_cao: '<path d="M2 12L1.4 4.8L5.2 7.8L8 3L10.8 7.8L14.6 4.8L14 12H2Zm.6 1.2h10.8v1.2H2.6v-1.2Z"/>',
  // 6. Thiên Đạo — Nhật Luân Bát Quang
  thien_dao: '<circle cx="8" cy="8" r="3.1"/><path d="M8 1l1 2.4H7L8 1Zm0 14l1-2.4H7L8 15ZM1 8l2.4-1v2L1 8Zm14 0-2.4-1v2L15 8ZM3.05 3.05l2.4.95-1.45 1.45-.95-2.4Zm9.9 9.9-2.4-.95 1.45-1.45.95 2.4Zm0-9.9-.95 2.4-1.45-1.45 2.4-.95Zm-9.9 9.9.95-2.4 1.45 1.45-2.4.95Z"/>',
  // 7. Hỗn Độn — Tinh Hạch Song Quỹ Đạo
  hon_don: '<circle cx="8" cy="8" r="2.2"/><ellipse cx="8" cy="8" rx="6.3" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.35" transform="rotate(-30 8 8)"/><ellipse cx="8" cy="8" rx="6.3" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.35" transform="rotate(30 8 8)"/>',
  // 8. Hồng Mông — Tạo Hóa Thanh Liên
  hong_mong: '<path d="M8 2.1C6.2 4.4 5.7 7.1 8 11.4c2.3-4.3 1.8-7 0-9.3ZM3.2 6.2c.2 3.1 1.7 5.2 4.2 5.8-1.4-2.4-1.7-4.5-4.2-5.8Zm9.6 0c-2.5 1.3-2.8 3.4-4.2 5.8 2.5-.6 4-2.7 4.2-5.8ZM4.4 13.1h7.2c-.8.9-2.1 1.3-3.6 1.3s-2.8-.4-3.6-1.3Z"/>',
  // 9. Chung Yên — Nhật Thực Phá Diệt
  chung_yen: '<circle cx="8" cy="8" r="5.4" fill="none" stroke="currentColor" stroke-width="1.45"/><path d="M1.8 14.2L14.2 1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="8" r="2.1"/>',
  // 10. Đạo Bảo — Đạo Bảo Liên Quang
  dao_bao: '<path d="M4.6 2.2h6.8l3.2 4.2L8 14.4 1.4 6.4l3.2-4.2Zm.7 1.4L3.3 6.2h9.4l-2-2.6H5.3Zm-1.7 4L8 12.6l4.4-5H3.6Z"/>',
};

function createTierIconEl(tierId, className = 'kalv-badge-ico') {
  const wrap = document.createElement('span');
  wrap.className = className;
  wrap.setAttribute('aria-hidden', 'true');
  const inner = TIER_ICON_SVG[tierId] || TIER_ICON_SVG.linh;
  wrap.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" focusable="false">${inner}</svg>`;
  return wrap;
}

function readOptionsFromMod(opts) {
  const rate = Math.max(10, Math.min(100, Number(opts?.ti_le_khac_an) || 25));
  return {
    rate,
    applyLoot: opts?.ap_dung_roi !== false,
    applyCraft: opts?.ap_dung_luyen !== false,
    applyShop: opts?.ap_dung_mua !== false,
    applyMount: opts?.ap_dung_toa_ky !== false,
    applyBag: opts?.ap_dung_tru_vat !== false,
    applyEnemy: opts?.ap_dung_dich !== false,
  };
}

/**
 * Đồng bộ cài đặt từ màn hình Mods (mod.options) với tùy chỉnh nhanh trong game:
 * nếu người chơi vừa đổi cài đặt ngoài màn hình Mods thì ưu tiên áp dụng bản mới đó.
 */
function loadLiveConfig(opts) {
  const fromOpts = readOptionsFromMod(opts);
  const snap = JSON.stringify(fromOpts);
  try {
    const prevSnap = localStorage.getItem(KEY_OPTS_SNAP);
    if (prevSnap !== snap) {
      localStorage.setItem(KEY_OPTS_SNAP, snap);
      localStorage.setItem(KEY_LIVE, snap);
      return fromOpts;
    }
    const saved = JSON.parse(localStorage.getItem(KEY_LIVE) || 'null');
    if (saved && typeof saved === 'object') {
      return { ...fromOpts, ...saved };
    }
  } catch {}
  return fromOpts;
}

function saveLiveConfig(next) {
  try {
    localStorage.setItem(KEY_LIVE, JSON.stringify(next));
  } catch {}
}

function shouldApplySource(source, cfg) {
  if (!source || SKIP_SOURCES.has(source)) return false;
  if (CRAFT_SOURCES.has(source)) return cfg.applyCraft;
  if (SHOP_SOURCES.has(source)) return cfg.applyShop;
  // Phủ cả đồ rơi, kỳ ngộ, thu hoạch lẫn các nguồn thưởng riêng từ mod ngoài (như Hồng Trần Tiên)
  return cfg.applyLoot;
}

function isKindEnabled(kind, cfg) {
  if (kind === 'gear') return true;
  if (kind === 'mount') return cfg.applyMount !== false;
  if (kind === 'bag') return cfg.applyBag !== false;
  return false;
}

let liveCfg = readOptionsFromMod({});
let activeModId = MOD_ID;
const isOwnVariantMod = (m) => m === MOD_ID || m === activeModId || m === 'thien_dao_dai_tu';

__subModQueue.push({
  id: MOD_ID,
  boot(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    liveCfg = loadLiveConfig(mod.options);

    // Hệ số rớt ấn khi hạ gục địch mang Khắc Ấn — đồng bộ trực tiếp theo tỉ lệ Khắc Ấn bạn cài (liveCfg.rate) & độ hiếm bậc ấn
    const ENEMY_SEAL_DROP_MULT = {
      linh: 1.0,
      huyen: 1.0,
      dao: 0.85,
      thai_co: 0.85,
      chi_cao: 0.70,
      thien_dao: 0.70,
      hon_don: 0.55,
      hong_mong: 0.55,
      chung_yen: 0.40,
      dao_bao: 0.40,
    };
    const computeEnemySealDropChance = (tierId) => {
      const base = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
      const mult = ENEMY_SEAL_DROP_MULT[tierId] ?? 0.7;
      return Math.min(0.9, Number((base * mult).toFixed(3)));
    };

    // Theo dõi Khắc Ấn đối thủ / yêu thú trong trận để hiển thị huy hiệu cạnh tên địch & đồng bộ tỉ lệ rớt
    const battleTrack = {
      lastBattle: null,
      lastRound: 0,
      initializedIds: new Set(),
      sealsByUnitId: new Map(), // unitId -> { affix, statsScaled: boolean }
      sealsByName: new Map(),
    };
    // Lưu kết quả roll từ createEnemyUnit (không xóa khi mô phỏng dự kiến chạy trước trận, để trận thật đọc đúng bản đã scale)
    const createdEnemyRecords = new Map(); // key -> { templateId, name, realm, affix, ts }
    const PENDING_ENEMY_TTL_MS = 120000;
    const prunePendingEnemies = () => {
      const now = Date.now();
      for (const [k, rec] of createdEnemyRecords.entries()) {
        if (!rec || now - rec.ts > PENDING_ENEMY_TTL_MS) createdEnemyRecords.delete(k);
      }
    };
    const registerActiveSealForName = (name, affix, unitId = '') => {
      if (!name) return;
      if (!affix) {
        battleTrack.sealsByName.delete(name);
        return;
      }
      const tier = TIERS[affix.tier] || TIERS.linh;
      const scale = COMBAT_SEAL_SCALE[affix.tier] || COMBAT_SEAL_SCALE.linh;
      const dropChance = computeEnemySealDropChance(affix.tier);
      battleTrack.sealsByName.set(name, {
        unitId,
        name,
        affix,
        tier,
        scale,
        dropChance,
      });
    };
    if (typeof window !== 'undefined') {
      window.__kalvActiveCombatSeals = battleTrack.sealsByName;
      window.__kalvRuntime = {
        healthy: true,
        getSnapshot: () => ({
          active: true,
          rate: Number(liveCfg.rate) || 0,
          applyLoot: liveCfg.applyLoot !== false,
          applyCraft: liveCfg.applyCraft !== false,
          applyShop: liveCfg.applyShop !== false,
          applyEnemy: liveCfg.applyEnemy !== false,
        }),
      };
    }
    // Theo dõi toàn bộ Khắc Ấn của kẻ địch bị hạ trong trận gần nhất (không dùng queue shift dễ rò sang nhánh phi chiến đấu)
    const lastBattleDropState = {
      battle: null,
      ts: 0,
      hadEnemyDown: false,
      sealedDrops: [], // [{ affixId, tierId, dropChance, rolled: false }]
    };
    const COMBAT_DROP_TTL_MS = 30000;

    // Bộ đếm bảo vệ: không bao giờ roll Khắc Ấn hay ghi đè battleTrack khi game chỉ đang chạy mô phỏng ước lượng độ khó (assessCombat / huntRisk / combatRisk)
    let riskAssessDepth = 0;
    try {
      mod.patch('core/encounter/choice_risk', 'assessCombat', (goc) => (ctx, v, e, reveal) => {
        riskAssessDepth += 1;
        try {
          return goc(ctx, v, e, reveal);
        } finally {
          riskAssessDepth = Math.max(0, riskAssessDepth - 1);
        }
      }, { expect: '50bb6bd8' });
    } catch {}

    // 0a. Scale toàn bộ chỉ số thật của địch / yêu thú mang Khắc Ấn ngay sau khi tạo unit qua `buildEnemies`
    // (dùng `buildEnemies` thay vì `createEnemyUnit` để tránh đè hàm với các mod khác như Hồng Trần Tiên)
    try {
      mod.patch('core/combat/setup', 'buildEnemies', (goc) => (ta, def, content, req = {}, build, peer = false) => {
        const unit = goc(ta, def, content, req, build, peer);
        try {
          if (riskAssessDepth > 0) return unit;
          if (!unit || !liveCfg.applyEnemy || def?.guong) return unit;
          const baseChance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
          const enemyChance = Math.min(0.65, baseChance * 0.8);
          prunePendingEnemies();
          let affix = null;
          if (enemyChance > 0 && Math.random() < enemyChance) {
            const enemyGrade = resolveEnemyGradeRank(unit.canhGioi);
            affix = rollAffix(Math.random, 'gear', { gradeRank: enemyGrade });
          }
          if (affix) {
            const scale = COMBAT_SEAL_SCALE[affix.tier] || COMBAT_SEAL_SCALE.linh;
            if (Number.isFinite(unit.khiHuyetToiDa) && unit.khiHuyetToiDa > 0) {
              const newHp = Math.max(1, Math.round(unit.khiHuyetToiDa * scale.hpMult));
              unit.khiHuyetToiDa = newHp;
              unit.khiHuyet = newHp;
              unit.khiHuyetThapNhat = newHp;
            }
            if (Number.isFinite(unit.spellPower) && unit.spellPower > 0) {
              unit.spellPower = Number((unit.spellPower * scale.powerMult).toFixed(2));
            }
            if (Number.isFinite(unit.bodyPower) && unit.bodyPower > 0) {
              unit.bodyPower = Number((unit.bodyPower * scale.powerMult).toFixed(2));
            }
            // Đồng bộ nhân uy lực (uy) trực tiếp lên từng chiêu thức & surges (PAn() đã tính sẵn uy trước khi createEnemyUnit trả về)
            if (Array.isArray(unit.chieu)) {
              unit.chieu = unit.chieu.map((sk) =>
                sk && Number.isFinite(sk.uy) ? { ...sk, uy: Number((sk.uy * scale.powerMult).toFixed(2)) } : sk,
              );
            }
            if (Array.isArray(unit.surges)) {
              unit.surges = unit.surges.map((sg) =>
                sg?.skill && Number.isFinite(sg.skill.uy)
                  ? { ...sg, skill: { ...sg.skill, uy: Number((sg.skill.uy * scale.powerMult).toFixed(2)) } }
                  : sg,
              );
            }
            if (Number.isFinite(unit.linhLucToiDa) && unit.linhLucToiDa > 0) {
              const newSp = Math.max(1, Math.round(unit.linhLucToiDa * scale.spiritMult));
              unit.linhLucToiDa = newSp;
              unit.linhLuc = newSp;
            }
            if (Number.isFinite(unit.linhLucMoiLuot) && unit.linhLucMoiLuot > 0) {
              unit.linhLucMoiLuot = Number((unit.linhLucMoiLuot * scale.spiritRegen).toFixed(2));
            }
            if (Number.isFinite(unit.hoThe)) {
              unit.hoThe = Number(Math.min(0.8, unit.hoThe + scale.guardAdd).toFixed(3));
            }
            if (Number.isFinite(unit.toc) && unit.toc > 0) {
              unit.toc = Math.max(1, Math.round(unit.toc * scale.speedMult));
            }
            if (Number.isFinite(unit.anTuc)) {
              unit.anTuc = Math.round(unit.anTuc + scale.senseAdd);
            }
            if (scale.effectResistAdd > 0) {
              unit.effectResist = Number(Math.min(0.85, (Number(unit.effectResist) || 0) + scale.effectResistAdd).toFixed(3));
            }
          }
          const tplId = String(unit.id || '');
          const uName = String(unit.ten || '').trim();
          const uRealm = Number.isFinite(Number(unit.bac)) ? Math.floor(Number(unit.bac) / 4) : (Number(unit.canhGioi) || 0);
          const rec = { templateId: tplId, name: uName, realm: uRealm, affix, ts: Date.now() };
          unit.__kalvSeal = affix ? { affixId: affix.id, tierId: affix.tier, scaled: true } : { affixId: '', tierId: '', scaled: false };
          if (tplId) {
            createdEnemyRecords.set(`tpl:${tplId}|${uName}|${uRealm}`, rec);
            createdEnemyRecords.set(`tpl:${tplId}|${uName}`, rec);
          }
          if (uName) {
            createdEnemyRecords.set(`name:${uName}|${uRealm}`, rec);
            createdEnemyRecords.set(`name:${uName}`, rec);
          }
          // Đồng bộ ngay vào sealsByName để màn hình chuẩn bị Giao chiến hiện huy hiệu Khắc Ấn tức thì
          registerActiveSealForName(uName, affix);
        } catch {}
        return unit;
      }, { expect: '978f898a' });
    } catch {}

    // 0b. Móc chiến đấu: đồng bộ huy hiệu Khắc Ấn, cấp Hộ thuẫn khai trận trên maxHp đã scale, giảm ST nhận & rớt đúng ấn địch cầm
    if (typeof mod.addCombatHooks === 'function') {
      mod.addCombatHooks({
        turnStart({ battle }) {
          if (riskAssessDepth > 0 || !liveCfg.applyEnemy || !battle) return;
          const round = Number(battle.round) || 1;
          const tranRef = tt?.state?.()?.run?.tran || null;
          const isNewBattle = tranRef
            ? tranRef !== battleTrack.lastTran
            : (round < battleTrack.lastRound || !battleTrack.lastBattle);
          if (isNewBattle) {
            battleTrack.lastTran = tranRef;
            battleTrack.lastBattle = battle;
            battleTrack.initializedIds.clear();
            battleTrack.sealsByUnitId.clear();
            lastBattleDropState.battle = tranRef || battle;
            lastBattleDropState.ts = Date.now();
            lastBattleDropState.hadEnemyDown = false;
            lastBattleDropState.sealedDrops = [];
          }
          battleTrack.lastRound = round;

          const foes = typeof battle.foes === 'function' ? battle.foes(battle.player) : [];
          const baseChance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
          const enemyChance = Math.min(0.65, baseChance * 0.8);
          prunePendingEnemies();

          for (const foe of foes) {
            if (!foe || !foe.id || battleTrack.initializedIds.has(foe.id)) continue;
            battleTrack.initializedIds.add(foe.id);

            const foeName = String(foe.name || foe.ten || '').trim();
            const foeBaseName = foeName.replace(/ \d+$/, '').trim();
            const foeTpl = String(foe.template || '');
            const foeRealm = Number(foe.realm) || 0;
            // Ưu tiên khớp tuyệt đối bản ghi đã scale từ buildEnemies (kể cả khi cảnh giới quy đổi khác nhau)
            const matchedRec =
              (foeTpl && (
                createdEnemyRecords.get(`tpl:${foeTpl}|${foeName}|${foeRealm}`) ||
                createdEnemyRecords.get(`tpl:${foeTpl}|${foeBaseName}|${foeRealm}`) ||
                createdEnemyRecords.get(`tpl:${foeTpl}|${foeName}`) ||
                createdEnemyRecords.get(`tpl:${foeTpl}|${foeBaseName}`)
              )) ||
              createdEnemyRecords.get(`name:${foeName}|${foeRealm}`) ||
              createdEnemyRecords.get(`name:${foeBaseName}|${foeRealm}`) ||
              createdEnemyRecords.get(`name:${foeName}`) ||
              createdEnemyRecords.get(`name:${foeBaseName}`) ||
              null;

            let affix = null;
            let statsScaled = false;
            if (matchedRec) {
              affix = matchedRec.affix;
              statsScaled = Boolean(affix);
            } else if (enemyChance > 0 && battle.random() < enemyChance) {
              // Fallback cho triệu hồi / tiếp viện xuất hiện giữa trận không đi qua createEnemyUnit
              const enemyGrade = resolveEnemyGradeRank(foe.realm);
              affix = rollAffix(() => battle.random(), 'gear', { gradeRank: enemyGrade });
              statsScaled = false;
            }
            if (!affix) continue;
            battleTrack.sealsByUnitId.set(foe.id, { affix, statsScaled });
            registerActiveSealForName(foeName, affix, foe.id);

            const scale = COMBAT_SEAL_SCALE[affix.tier] || COMBAT_SEAL_SCALE.linh;
            const shieldAmt = Math.max(1, Math.round((Number(foe.maxHp) || 0) * scale.shieldPct));
            if (shieldAmt > 0 && typeof battle.shield === 'function') {
              try { battle.shield(foe, shieldAmt, 5); } catch {}
            }
          }
        },

        beforeDamage({ attacker, target, damage }) {
          if (riskAssessDepth > 0 || !liveCfg.applyEnemy || typeof damage !== 'number' || !Number.isFinite(damage)) return damage;
          let next = damage;
          const atkEntry = attacker?.id ? battleTrack.sealsByUnitId.get(attacker.id) : null;
          // Chỉ nhân dmgMult ở beforeDamage cho địch fallback (chưa được scale spellPower lúc createEnemyUnit) để không nhân 2 lần
          if (atkEntry && !atkEntry.statsScaled) {
            const s = COMBAT_SEAL_SCALE[atkEntry.affix.tier];
            if (s) next *= s.dmgMult;
          }
          const defEntry = target?.id ? battleTrack.sealsByUnitId.get(target.id) : null;
          if (defEntry) {
            const s = COMBAT_SEAL_SCALE[defEntry.affix.tier];
            if (s) next *= s.takenMult;
          }
          return next !== damage ? Math.max(1, Math.round(next)) : damage;
        },

        unitDown({ unit }) {
          if (riskAssessDepth > 0 || !liveCfg.applyEnemy || !unit || unit.side !== 'enemy') return;
          const held = battleTrack.sealsByUnitId.get(unit.id)?.affix || null;
          lastBattleDropState.ts = Date.now();
          lastBattleDropState.hadEnemyDown = true;
          if (held) {
            lastBattleDropState.sealedDrops.push({
              affixId: held.id,
              tierId: held.tier,
              dropChance: computeEnemySealDropChance(held.tier),
              rolled: false,
            });
            if (lastBattleDropState.sealedDrops.length > 16) lastBattleDropState.sealedDrops.shift();
          }
        },
      });
    }

    // 0b. Đẻ sẵn Khắc Ấn trên kệ Phường thị, Vạn Bảo, Bảo Khố, Tàng Kinh Các & sàn Đấu giá theo đúng tỉ lệ hiện tại (liveCfg.rate)
    // Ràng buộc an toàn: nếu mod tắt hoặc lỗi, mọi biến thể kệ chưa mua không lưu vào save và tiệm tự trả về đồ gốc 100%
    const shelfPreviewIds = new Set();
    const hashStr32 = (str) => {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    const makeSeededRng = (seedStr) => {
      let s = hashStr32(seedStr) || 1;
      return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };
    const isVariantOwnedAnywhere = (run, vid) => {
      if (!run || !vid) return false;
      const nv = run.nhanVat;
      if (nv?.tuiDo && Number(nv.tuiDo[vid]) > 0) return true;
      if (nv?.trangBi && Object.values(nv.trangBi).includes(vid)) return true;
      if (Array.isArray(nv?.kinhMach?.manh) && nv.kinhMach.manh.some((m) => m?.item === vid)) return true;
      for (const nc of Object.values(run.noiChon || {})) {
        if (nc?.dongPhu?.kho && Number(nc.dongPhu.kho[vid]) > 0) return true;
      }
      return false;
    };
    const pruneUnusedShelfVariants = (ctx, force = false) => {
      try {
        if (!shelfPreviewIds.size || !ctx?.run?.itemVariants) return;
        if (!force && ctx.run.active) return;
        for (const vid of [...shelfPreviewIds]) {
          if (isVariantOwnedAnywhere(ctx.run, vid)) {
            shelfPreviewIds.delete(vid);
            continue;
          }
          delete ctx.run.itemVariants[vid];
          ctx.content?.items?.delete?.(vid);
          shelfPreviewIds.delete(vid);
        }
        if (ctx.run.itemVariants && !Object.keys(ctx.run.itemVariants).length) {
          ctx.run.itemVariants = undefined;
        }
      } catch {}
    };
    const safeCloneObj = (obj) => {
      try { return structuredClone(obj); }
      catch { return JSON.parse(JSON.stringify(obj)); }
    };
    const shelfResultCache = new Map();
    let lastOwnedCountRef = null;
    let lastOwnedCountKeys = -1;
    let lastOwnedCountVal = 0;
    const getOwnedVariantCountFast = (itemVariants) => {
      if (!itemVariants || typeof itemVariants !== 'object') return 0;
      const keys = Object.keys(itemVariants);
      if (itemVariants === lastOwnedCountRef && keys.length === lastOwnedCountKeys) return lastOwnedCountVal;
      let cnt = 0;
      for (let i = 0; i < keys.length; i++) {
        if (isOwnVariantMod(itemVariants[keys[i]]?.mod)) cnt++;
      }
      lastOwnedCountRef = itemVariants;
      lastOwnedCountKeys = keys.length;
      lastOwnedCountVal = cnt;
      return cnt;
    };
    const rollShelfSealVariant = (ctx, baseItem, seedKey) => {
      try {
        if (!liveCfg.applyShop || !ctx?.run || !ctx?.content?.items || !baseItem?.id) return baseItem?.id;
        const sep = tt.core?.['kernel/item_variant']?.VARIANT_SEP || '~';
        const rawId = String(baseItem.id);
        if (rawId.includes(sep) || rawId.includes('::') || baseItem.fake_of || isUniqueSacredItem(baseItem)) return baseItem.id;
        const kind = resolveAffixKind(baseItem);
        if (!kind || !isKindEnabled(kind, liveCfg)) return baseItem.id;
        const rate = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
        if (rate <= 0) return baseItem.id;

        const cacheKey = `${seedKey}|${rate}|${kind}`;
        if (shelfResultCache.has(cacheKey)) {
          const cachedId = shelfResultCache.get(cacheKey);
          if (cachedId === baseItem.id || (ctx.content.items.has(cachedId) && ctx.run.itemVariants?.[cachedId])) {
            return cachedId;
          }
        }
        if (shelfResultCache.size > 1200) shelfResultCache.clear();

        const rng = makeSeededRng(seedKey);
        if (rng() >= rate) {
          shelfResultCache.set(cacheKey, baseItem.id);
          return baseItem.id;
        }

        const gradeRank = resolveItemGradeRank(baseItem);
        const affix = rollAffix(rng, kind, { gradeRank, item: baseItem });
        if (!affix) {
          shelfResultCache.set(cacheKey, baseItem.id);
          return baseItem.id;
        }

        const patch = buildVariantPatch(baseItem, affix, kind);
        let varId = '';
        for (let attempt = 0; attempt < 8; attempt++) {
          const suffix = Math.floor(rng() * 1679616).toString(36).padStart(4, '0');
          const cand = `${baseItem.id}${sep}${suffix}`;
          const existingRec = ctx.run.itemVariants?.[cand];
          if (!ctx.content.items.has(cand) && !existingRec) {
            varId = cand;
            break;
          }
          if (existingRec && isOwnVariantMod(existingRec.mod) && existingRec.base === baseItem.id && existingRec.patch?.ten === patch.ten && existingRec.patch?.mo_ta === patch.mo_ta) {
            shelfResultCache.set(cacheKey, cand);
            return cand;
          }
        }
        if (!varId) return baseItem.id;

        let ownedCount = getOwnedVariantCountFast(ctx.run.itemVariants);
        if (ownedCount >= MAX_SAFE_VARIANTS) {
          pruneUnusedShelfVariants(ctx, true);
          lastOwnedCountKeys = -1;
          ownedCount = getOwnedVariantCountFast(ctx.run.itemVariants);
          if (ownedCount >= MAX_SAFE_VARIANTS) return baseItem.id;
        }

        const cloned = { ...safeCloneObj(baseItem), ...safeCloneObj(patch), id: varId };
        (ctx.run.itemVariants ??= {})[varId] = { mod: activeModId, base: baseItem.id, patch };
        lastOwnedCountKeys = -1;
        ctx.content.items.set(varId, cloned);
        shelfPreviewIds.add(varId);
        shelfResultCache.set(cacheKey, varId);
        return varId;
      } catch {
        return baseItem?.id;
      }
    };

    try {
      // Tương thích ngược biến thể cũ dùng '::' trong save cũ để hàm hp(id) / giao diện Bảo khố luôn hiện đúng hình đồ gốc
      mod.patch('core/kernel/item_variant', 'baseItemId', (goc) => (id) => {
        const res = goc(id);
        if (typeof res === 'string') {
          const idx = res.indexOf('::');
          if (idx >= 0) return res.slice(0, idx);
        }
        return res;
      }, { expect: '7bbd617a' });
      mod.patch('core/kernel/item_variant', 'isItemVariant', (goc) => (id) => {
        if (typeof id === 'string' && id.includes('::')) return true;
        return goc(id);
      }, { expect: '97c994ea' });
    } catch {}

    try {
      mod.patch('core/encounter/shop/shop_quality', 'shopItemId', (goc) => (ctx, enc, slot, item) => {
        const origId = goc(ctx, enc, slot, item);
        try {
          if (!item || !item.id || origId !== item.id) return origId;
          // Đồng bộ chu kỳ reset 1 năm (kB = 1) của game gốc
          const period = Math.floor(Number(ctx?.run?.nam) || 0);
          const seedKey = `${ctx?.run?.seed || 0}|${slot || ''}|${enc?.id || ''}|kalv_shelf|${item.id}|${period}`;
          return rollShelfSealVariant(ctx, item, seedKey) || origId;
        } catch {
          return origId;
        }
      }, { expect: 'a09f12ca' });
    } catch {}

    try {
      mod.patch('core/encounter/auction', 'lotItemId', (goc) => (ctx, house, period, lot) => {
        const origId = goc(ctx, house, period, lot);
        try {
          if (!lot?.itemId || origId !== lot.itemId) return origId;
          const baseItem = ctx?.content?.items?.get?.(lot.itemId);
          if (!baseItem) return origId;
          const seedKey = `${ctx?.run?.seed || 0}|auction|${house || ''}|${period || 0}|kalv_lot|${lot.itemId}`;
          return rollShelfSealVariant(ctx, baseItem, seedKey) || origId;
        } catch {
          return origId;
        }
      }, { expect: '292fed72' });
    } catch {}

    // 1. Móc nhận vật phẩm: khắc Linh Vận theo Phẩm Cấp Đồ (runtime cả game gốc & Hồng Trần Tiên) + đồng bộ chiến lợi phẩm đối thủ
    mod.addItemGainHook((ctx, { id, count, source }, h) => {
      if (!shouldApplySource(source, liveCfg)) return;
      if (!id || count <= 0) return;

      // Bỏ qua biến thể mod đã khắc rồi
      if (ctx.run?.itemVariants?.[id]) return;

      const baseItem = tt.content?.items?.get?.(id);
      const kind = resolveAffixKind(baseItem);
      if (!kind || !isKindEnabled(kind, liveCfg)) return;

      // Bỏ qua đồ giả Quỷ thị (fake_of) và Dị Bảo Nghịch Thiên (pham_cap 8)
      if (baseItem?.fake_of || isUniqueSacredItem(baseItem)) return;

      // Bảo vệ ngưỡng trần 2000 biến thể / kiếp của engine
      const ownedCount = Object.values(ctx.run?.itemVariants || {}).filter((v) => isOwnVariantMod(v?.mod)).length;
      if (ownedCount >= MAX_SAFE_VARIANTS) return;

      const chance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
      if (chance <= 0) return;

      const gradeRank = resolveItemGradeRank(baseItem);
      const withinBattleWindow = lastBattleDropState.hadEnemyDown && (Date.now() - lastBattleDropState.ts) <= COMBAT_DROP_TTL_MS;
      const isEnemyCombatDrop = source === 'loot' && (Boolean(ctx?.enemyDrop) || withinBattleWindow);

      // Khóa chặt đồ rơi từ kẻ địch: nếu địch trong trận không có Khắc Ấn (hoặc mọi ấn địch đã roll xong), tuyệt đối KHÔNG rơi xuống nhánh random ngoài trận
      if (liveCfg.applyEnemy && isEnemyCombatDrop) {
        const hasUnrolledSeal = lastBattleDropState.sealedDrops.some((s) => !s.rolled);
        if (!hasUnrolledSeal) return;
      }

      const results = [];
      let created = 0;

      for (let i = 0; i < count; i++) {
        if (ownedCount + created >= MAX_SAFE_VARIANTS) {
          results.push(id);
          continue;
        }

        // Đồ rơi từ trận vừa đánh: chỉ roll đúng Khắc Ấn địch đang cầm, tuyệt đối không rò sang random phi chiến đấu
        if (liveCfg.applyEnemy && isEnemyCombatDrop) {
          const slot = lastBattleDropState.sealedDrops.find((s) => !s.rolled);
          if (slot) {
            slot.rolled = true;
            const dropRate = Number(slot.dropChance) || 0;
            if (dropRate > 0 && h.random() < dropRate) {
              const affix = rollAffix(h.random, kind, {
                forcedAffixId: slot.affixId,
                forcedTierId: slot.tierId,
                gradeRank,
                item: baseItem,
              });
              const patch = buildVariantPatch(baseItem, affix);
              try {
                const newId = h.addItemVariant(id, patch);
                results.push(newId);
                created += 1;
                continue;
              } catch {}
            }
          }
          results.push(id);
          continue;
        }

        // Các nguồn phi chiến đấu (luyện khí, kỳ ngộ, thu hoạch, tiệm, rương tàn tích, nhiệm vụ/thưởng Hồng Trần Tiên)
        if (h.random() < chance) {
          const affix = rollAffix(h.random, kind, { gradeRank, item: baseItem });
          const patch = buildVariantPatch(baseItem, affix);
          try {
            const newId = h.addItemVariant(id, patch);
            results.push(newId);
            created += 1;
            continue;
          } catch {
            // Nếu baseId không tương thích (ví dụ biến thể từ mod khác), giữ nguyên đồ gốc an toàn
          }
        }
        results.push(id);
      }

      // Đồng bộ ngược ID biến thể Khắc Ấn sang bảng Đắc thắng (lootTally) & nhật ký nhận đồ ngay lập tức
      if (created > 0) {
        const firstVariantId = results.find((rid) => rid && rid !== id);
        if (firstVariantId) {
          try {
            if (ctx.lootTally?.items && ctx.lootTally.items[id] > 0) {
              ctx.lootTally.items[id] -= created;
              if (ctx.lootTally.items[id] <= 0) delete ctx.lootTally.items[id];
              ctx.lootTally.items[firstVariantId] = (ctx.lootTally.items[firstVariantId] || 0) + created;
            }
          } catch {}
          const baseName = String(baseItem?.ten || '');
          queueMicrotask(() => {
            try {
              const varItem = tt.content?.items?.get?.(firstVariantId);
              const varName = String(varItem?.ten || '');
              const patchEntryList = (arr, allowTextOnly) => {
                if (!Array.isArray(arr) || !arr.length) return;
                const scanCount = allowTextOnly ? 4 : 6;
                for (let idx = arr.length - 1; idx >= Math.max(0, arr.length - scanCount); idx--) {
                  const entry = arr[idx];
                  if (!entry) continue;
                  let hit = false;
                  if (Array.isArray(entry.facts)) {
                    for (const f of entry.facts) {
                      if (f && f.kind === 'item' && f.way === 'gain' && f.id === id) {
                        f.id = firstVariantId;
                        hit = true;
                      }
                    }
                  }
                  if ((hit || allowTextOnly) && baseName && varName && typeof entry.text === 'string' && entry.text.includes(baseName) && !entry.text.includes(varName)) {
                    entry.text = entry.text.replace(baseName, varName);
                    if (entry.msg) delete entry.msg;
                    if (allowTextOnly) break;
                  }
                }
              };
              patchEntryList(ctx.transcript, false);
              patchEntryList(ctx.run?.active?.transcript, false);
              patchEntryList(ctx.run?.log, true);
            } catch {}
          });
        }
      }

      return created > 0 ? results : undefined;
    });

    // 2. Dọn biến thể đã bán / bỏ không còn tồn tại trong túi, kho, trang bị hay kinh mạch
    let lastCleanupYear = -Infinity;
    mod.addTickHook((ctx, _years, h) => {
      pruneUnusedShelfVariants(ctx, false);
      const variants = ctx.run?.itemVariants;
      if (!variants) return;
      const curYear = Number(ctx.run?.nam) || 0;
      if (Math.abs(curYear - lastCleanupYear) < 5) return;
      lastCleanupYear = curYear;
      const bag = ctx.run?.nhanVat?.tuiDo;
      const equippedVals = ctx.run?.nhanVat?.trangBi ? new Set(Object.values(ctx.run.nhanVat.trangBi)) : null;
      const meridianSet = new Set((ctx.run?.nhanVat?.kinhMach?.manh || []).map((m) => m?.item).filter(Boolean));
      for (const [vid, rec] of Object.entries(variants)) {
        if (!isOwnVariantMod(rec?.mod)) continue;
        if ((bag && Number(bag[vid]) > 0) || equippedVals?.has(vid) || meridianSet.has(vid)) continue;
        try {
          h.removeItemVariant(vid);
        } catch {
          // Vật phẩm vẫn đang được giữ ở kho khác -> giữ nguyên
        }
      }
    });

    // 3. Đổi màu viền ô vật phẩm trong túi & trên lưới kinh mạch theo bậc Linh Vận
    mod.modify('itemTile', ({ item }) => {
      try {
        const meta = detectVariantMeta(item);
        if (!meta) return {};
        return { color: meta.tier.color };
      } catch {
        return {};
      }
    });

    // 4. Nổi bật nhãn bậc & thêm dòng giải thích Linh Vận trên thẻ chi tiết vật phẩm
    mod.modify('itemCard', ({ item, value }) => {
      try {
        const meta = detectVariantMeta(item);
        if (!meta) return value;
        const next = { ...value };
        if (value?.pham) {
          next.pham = {
            ...value.pham,
            label: `${value.pham.label} · ${meta.tier.label}`,
            color: meta.tier.color,
          };
        }
        const line = meta.summary
          ? `Linh Vận (${meta.affixName}): ${meta.summary}`
          : `Linh Vận: ${meta.tier.label}`;
        next.extra = [...(Array.isArray(value?.extra) ? value.extra : []), line];
        return next;
      } catch {
        return value;
      }
    });
  },

  ready(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    installItemCardSealEnhancer(tt);

    const syncRelicsNow = () => {
      try {
        const st = tt.state?.();
        if (st?.meta && tt.content) {
          syncRelicSealsOnStateChange(st.meta, st.run, tt.content);
        }
      } catch {}
    };
    syncRelicsNow();
    try { tt.subscribe?.(syncRelicsNow); } catch {}

    let activeDaoAnModal = null;
    let updateFabState = () => {};

    const openDaoAnModal = (initialTab = 'linh_van', toggle = false) => {
      if (toggle && activeDaoAnModal) {
        try { activeDaoAnModal.close(); } catch {}
        activeDaoAnModal = null;
        updateFabState();
        return;
      }
      try { activeDaoAnModal?.close?.(); } catch {}
      syncRelicsNow();

      const modalFn = mod?.ui?.kit?.modal || tt?.ui?.kit?.modal;
      if (typeof modalFn !== 'function') return;

      const h = modalFn({
        title: 'Đạo Ấn',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          let activeTab = initialTab === 'di_bao' ? 'di_bao' : 'linh_van';
          let cleanupInner = null;

          const wrap = document.createElement('div');
          wrap.className = 'kalv-modal-wrap';

          const tabBar = document.createElement('div');
          tabBar.className = 'kalv-tabs';
          const body = document.createElement('div');

          const tabs = [
            { id: 'linh_van', label: 'Linh Vận' },
            { id: 'di_bao', label: 'Dị Bảo (Tiên Lộ)' },
          ];

          const renderTab = () => {
            try { cleanupInner?.(); } catch {}
            cleanupInner = null;
            body.innerHTML = '';
            tabBar.innerHTML = '';
            for (const t of tabs) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = `kalv-tab${activeTab === t.id ? ' is-active' : ''}`;
              btn.textContent = t.label;
              btn.onclick = () => {
                if (activeTab === t.id) return;
                activeTab = t.id;
                renderTab();
              };
              tabBar.append(btn);
            }
            if (activeTab === 'di_bao') {
              cleanupInner = mountRelicSealPanel(body, tt);
            } else {
              cleanupInner = mountPanel(body, tt);
            }
          };

          wrap.append(tabBar, body);
          el.append(wrap);
          renderTab();
          return () => {
            try { cleanupInner?.(); } catch {}
          };
        },
      });
      activeDaoAnModal = h;
      updateFabState();
      h?.closed?.then?.(() => {
        if (activeDaoAnModal === h) activeDaoAnModal = null;
        updateFabState();
      });
    };

    window.__tddtOpenDaoAn = (tab = 'dao_an') => {
      const target = tab === 'di_bao' ? 'di_bao' : tab === 'tuy_chinh_an' ? 'tuy_chinh_an' : 'dao_an';
      if (typeof window.__tddtOpenHub === 'function') {
        window.__tddtOpenHub(target, false);
        return;
      }
      openDaoAnModal(target === 'di_bao' ? 'di_bao' : 'linh_van', false);
    };
    window.__tddtHubMounts = window.__tddtHubMounts || {};
    window.__tddtHubMounts.dao_an = (el) => mountPanel(el, tt, { mode: 'dao_an' });
    window.__tddtHubMounts.tuy_chinh_an = (el) => mountPanel(el, tt, { mode: 'tuy_chinh_an' });
    window.__tddtHubMounts.di_bao = (el) => mountRelicSealPanel(el, tt);
    window.__tddtGetRelicRollCount = () => {
      try {
        const st = tt.state?.();
        if (!st?.meta || !tt.content?.items) return 0;
        const store = getRelicSealStore(st.meta);
        const unlocked = getUnlockedRelicIds(st.meta, st.run, tt.content);
        let total = 0;
        for (const id of unlocked) total += Number(store.rollsByRelic[id]) || 0;
        return total;
      } catch {
        return 0;
      }
    };

    mod.ui.addPanel({
      id: 'linh_van_panel',
      title: 'Đạo Ấn · Linh Vận & Dị Bảo',
      mount(el) {
        return mountPanel(el, tt);
      },
    });
  },
});

function countOwnedByTier(tt) {
  const run = tt.state?.()?.run;
  const counts = { total: 0 };
  for (const tid of Object.keys(TIERS)) counts[tid] = 0;
  if (!run?.itemVariants) return counts;
  const tui = run.nhanVat?.tuiDo || {};
  for (const [vid, rec] of Object.entries(run.itemVariants)) {
    if (!isOwnVariantMod(rec?.mod)) continue;
    const item = tt.content?.items?.get?.(vid);
    const meta = detectVariantMeta(item);
    if (!meta) continue;
    const qty = Number(tui[vid]) || 0;
    if (qty > 0) {
      counts[meta.tier.id] = (counts[meta.tier.id] || 0) + qty;
      counts.total += qty;
    }
  }
  return counts;
}

const REVERT_SKIP_KEYS = new Set(['itemVariants', 'lichSu', 'nhatKy', 'log', 'logs']);

function countOwnVariants(tt) {
  const iv = tt.state?.()?.run?.itemVariants;
  if (!iv || typeof iv !== 'object') return 0;
  let n = 0;
  for (const rec of Object.values(iv)) {
    if (isOwnVariantMod(rec?.mod) && typeof rec?.base === 'string' && rec.base) n += 1;
  }
  return n;
}

function revertAllSealsToBase(tt) {
  const run = tt.state?.()?.run;
  if (!run?.itemVariants || typeof run.itemVariants !== 'object') {
    return { ok: true, revertedItems: 0, cleanedVariants: 0 };
  }
  const variantToBase = new Map();
  for (const [vid, rec] of Object.entries(run.itemVariants)) {
    if (isOwnVariantMod(rec?.mod) && typeof rec?.base === 'string' && rec.base) {
      variantToBase.set(vid, rec.base);
    }
  }
  if (variantToBase.size === 0) {
    return { ok: true, revertedItems: 0, cleanedVariants: 0 };
  }

  let revertedItems = 0;
  const seen = new WeakSet();

  const walk = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        const v = node[i];
        if (typeof v === 'string' && variantToBase.has(v)) {
          node[i] = variantToBase.get(v);
          revertedItems += 1;
        } else if (v && typeof v === 'object') {
          walk(v);
        }
      }
      return;
    }
    const keys = Object.keys(node);
    for (const k of keys) {
      if (!variantToBase.has(k)) continue;
      const base = variantToBase.get(k);
      const val = node[k];
      if (typeof val === 'number') {
        if (typeof node[base] === 'number') node[base] += val;
        else if (node[base] === undefined) node[base] = val;
        revertedItems += val > 0 ? val : 1;
      } else {
        if (node[base] === undefined) node[base] = val;
        revertedItems += 1;
      }
      delete node[k];
    }
    for (const k of Object.keys(node)) {
      if (REVERT_SKIP_KEYS.has(k)) continue;
      const v = node[k];
      if (typeof v === 'string' && variantToBase.has(v)) {
        node[k] = variantToBase.get(v);
        revertedItems += 1;
      } else if (v && typeof v === 'object') {
        walk(v);
      }
    }
  };

  walk(run);

  for (const vid of variantToBase.keys()) {
    delete run.itemVariants[vid];
    try {
      tt.content?.items?.delete?.(vid);
    } catch {}
  }
  try {
    revertRelicSealOverlay(tt.content);
  } catch {}

  liveCfg = {
    ...liveCfg,
    applyLoot: false,
    applyCraft: false,
    applyShop: false,
    applyEnemy: false,
  };
  saveLiveConfig(liveCfg);

  try {
    tt.events?.emit?.('state:changed');
  } catch {}

  return { ok: true, revertedItems, cleanedVariants: variantToBase.size };
}

const KIND_LABELS = {
  all: 'Tất cả',
  gear: 'Công pháp & Pháp khí',
  mount: 'Phương tiện',
  bag: 'Trữ vật',
};

function mountPanel(el, tt, { mode = 'all' } = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kalv-root';
  el.append(root);

  let activeKindFilter = 'all';
  let activeTierFilter = 'all';
  let confirmRevert = false;
  let lastRevertMsg = '';

  // Tooltip điển tích / lore thủy mặc chuẩn game khi rê chuột vào từng dòng hoặc từng bậc Linh Vận
  let tipEl = null;
  const ensureTip = () => {
    if (tipEl && tipEl.isConnected) return tipEl;
    tipEl = document.createElement('div');
    tipEl.className = 'kalv-lore-tip';
    tipEl.hidden = true;
    document.body.append(tipEl);
    return tipEl;
  };
  const hideTip = () => {
    if (tipEl) tipEl.hidden = true;
  };
  const positionTip = (ev) => {
    if (!tipEl || tipEl.hidden) return;
    const pad = 14;
    const rect = tipEl.getBoundingClientRect();
    let x = (ev.clientX || 0) + pad;
    let y = (ev.clientY || 0) + pad;
    if (x + rect.width > window.innerWidth - 10) x = (ev.clientX || 0) - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = (ev.clientY || 0) - rect.height - pad;
    x = Math.max(10, Math.min(x, window.innerWidth - rect.width - 10));
    y = Math.max(10, Math.min(y, window.innerHeight - rect.height - 10));
    tipEl.style.left = `${Math.round(x)}px`;
    tipEl.style.top = `${Math.round(y)}px`;
  };
  const bindLoreHover = (node, data) => {
    node.addEventListener('mouseenter', (ev) => {
      const tip = ensureTip();
      renderKalvTooltip(tip, data);
      tip.hidden = false;
      positionTip(ev);
    });
    node.addEventListener('mousemove', positionTip);
    node.addEventListener('mouseleave', hideTip);
  };

  const draw = () => {
    hideTip();
    root.replaceChildren();
    const counts = countOwnedByTier(tt);
    const tierList = Object.values(TIERS);

    // Thống kê hiện có trong túi theo 10 bậc (rê chuột xem điển tích, bấm vào để lọc theo bậc)
    const TIER_BG_ASSETS = {
      linh: 'assets/tier_linh_an.webp',
      huyen: 'assets/tier_huyen_van.webp',
      dao: 'assets/tier_dao_van.webp',
      thai_co: 'assets/tier_thai_co.webp',
      chi_cao: 'assets/tier_chi_cao.webp',
      thien_dao: 'assets/tier_thien_dao.webp',
      hon_don: 'assets/tier_hon_don.webp',
      hong_mong: 'assets/tier_hong_mong.webp',
      chung_yen: 'assets/tier_chung_yen.webp',
      dao_bao: 'assets/tier_dao_bao.webp',
    };
    const syncTierBg = () => {
      try {
        window.__tddtSetHubBg?.(activeTierFilter === 'all' ? null : (TIER_BG_ASSETS[activeTierFilter] || null));
      } catch {}
    };

    const stats = document.createElement('div');
    stats.className = 'kalv-stat-grid';
    for (const tier of tierList) {
      const box = document.createElement('div');
      box.className = `kalv-stat-box tier-${tier.id}${activeTierFilter === tier.id ? ' is-selected' : ''}`;
      box.style.cursor = 'pointer';
      const num = document.createElement('div');
      num.className = `kalv-stat-num tier-${tier.id}`;
      num.textContent = String(counts[tier.id] || 0);
      const lbl = document.createElement('div');
      lbl.className = 'kalv-stat-label';
      lbl.textContent = tier.label;
      box.append(num, lbl);
      const gradeNames = {
        1: 'Phàm', 2: 'Hoàng', 3: 'Huyền', 4: 'Địa',
        5: 'Thiên', 6: 'Tiên', 7: 'Thần', 8: 'Nghịch Thiên',
        10: 'Chân Tiên', 11: 'Tiên Vương', 12: 'Tiên Đế',
      };
      const gradeEntries = Object.entries(GRADE_TIER_WEIGHTS)
        .map(([g, w]) => ({ g: Number(g), pct: Number(w?.[tier.id]) || 0 }))
        .filter((x) => x.pct > 0);
      const minGrade = gradeEntries.length ? gradeNames[gradeEntries[0].g] : 'Phàm';
      const minGradeText = (minGrade === 'Nghịch Thiên' || minGrade.endsWith('+')) ? minGrade : `${minGrade} phẩm`;
      bindLoreHover(box, {
        title: tier.label,
        tier,
        lore: tier.lore,
        tierMeta: {
          minGrade: minGradeText,
          priceMult: tier.priceMult,
          rates: gradeEntries.map((x) => ({ label: gradeNames[x.g], pct: x.pct })),
        },
        enemyScale: COMBAT_SEAL_SCALE[tier.id],
        hint: 'Bấm để lọc riêng bậc này & đổi tranh nền',
      });
      box.addEventListener('click', () => {
        activeTierFilter = activeTierFilter === tier.id ? 'all' : tier.id;
        syncTierBg();
        draw();
      });
      stats.append(box);
    }
    if (mode !== 'tuy_chinh_an') root.append(stats);

    // Tùy chỉnh trực tiếp
    const cfgCard = document.createElement('div');
    cfgCard.className = 'kalv-card';
    cfgCard.append(
      kit.text({ text: 'Tùy chỉnh khắc ấn', variant: 'heading' }),
      kit.select({
        prefix: 'Tỉ lệ',
        value: String(liveCfg.rate),
        options: [
          { value: '10', label: '10% (hiếm)' },
          { value: '25', label: '25% (vừa)' },
          { value: '40', label: '40% (thường)' },
          { value: '60', label: '60% (cao)' },
          { value: '100', label: '100% (luôn khắc)' },
        ],
        onChange: (v) => {
          liveCfg = { ...liveCfg, rate: Number(v) || 25 };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đồ rơi và kỳ ngộ',
        checked: liveCfg.applyLoot,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyLoot: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Pháp khí tự luyện',
        checked: liveCfg.applyCraft,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyCraft: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đồ mua ở tiệm và đấu giá',
        checked: liveCfg.applyShop,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyShop: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Khắc lên Phương tiện / Tọa kỵ (tốc độ, bỏ chạy, ô túi)',
        checked: liveCfg.applyMount !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyMount: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Khắc lên Túi / Nhẫn trữ vật (tăng sức chứa ô túi)',
        checked: liveCfg.applyBag !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyBag: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đối thủ & Yêu thú mang Khắc Ấn (thắng trận lụm đúng ấn địch cầm)',
        checked: liveCfg.applyEnemy !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyEnemy: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
    );

    // Nút gỡ Khắc Ấn an toàn 2 bước (trả toàn bộ đồ về bản gốc trước khi tắt mod)
    const ownVarCount = countOwnVariants(tt);
    const safeBox = document.createElement('div');
    safeBox.className = 'kalv-safe-uninstall';
    const safeTitle = document.createElement('div');
    safeTitle.className = 'kalv-safe-title';
    safeTitle.textContent = 'Gỡ Khắc Ấn an toàn (trước khi tắt mod)';
    const safeDesc = document.createElement('div');
    safeDesc.className = 'kalv-safe-desc';
    safeDesc.textContent = 'Đổi toàn bộ đồ mang Khắc Ấn trong túi, trang bị, kinh mạch và động phủ về bản gốc rồi tạm tắt khắc mới. Lưu game xong tắt mod sẽ không mất đồ.';
    const safeActions = document.createElement('div');
    safeActions.className = 'kalv-safe-actions';
    if (!confirmRevert) {
      const revBtn = document.createElement('button');
      revBtn.type = 'button';
      revBtn.className = 'kalv-danger-btn';
      revBtn.disabled = ownVarCount === 0;
      revBtn.textContent = ownVarCount > 0
        ? `Trả toàn bộ đồ Khắc Ấn về bản gốc (${ownVarCount} biến thể)`
        : 'Hiện không có đồ Khắc Ấn nào cần trả';
      revBtn.addEventListener('click', () => {
        confirmRevert = true;
        draw();
      });
      safeActions.append(revBtn);
    } else {
      const yesBtn = document.createElement('button');
      yesBtn.type = 'button';
      yesBtn.className = 'kalv-danger-btn is-confirm';
      yesBtn.textContent = `Xác nhận trả ${ownVarCount} biến thể về đồ gốc?`;
      yesBtn.addEventListener('click', () => {
        const res = revertAllSealsToBase(tt);
        confirmRevert = false;
        lastRevertMsg = `Đã trả ${res.revertedItems} món (${res.cleanedVariants} biến thể) về đồ gốc và tạm tắt khắc mới. Hãy Lưu game trước khi tắt mod.`;
        try {
          tt.ui?.toast?.(lastRevertMsg);
        } catch {}
        draw();
      });
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'kalv-filter-btn';
      cancelBtn.textContent = 'Hủy';
      cancelBtn.addEventListener('click', () => {
        confirmRevert = false;
        draw();
      });
      safeActions.append(yesBtn, cancelBtn);
    }
    safeBox.append(safeTitle, safeDesc, safeActions);
    if (lastRevertMsg) {
      const statusEl = document.createElement('div');
      statusEl.className = 'kalv-safe-status';
      statusEl.textContent = lastRevertMsg;
      safeBox.append(statusEl);
    }
    if (mode !== 'dao_an') {
      cfgCard.append(safeBox);
      root.append(cfgCard);
    }

    if (mode === 'tuy_chinh_an') return;

    // Điển tích Đạo Ấn · 10 bậc có lọc nhóm & lọc bậc + tooltip điển tích khi rê chuột
    const codex = document.createElement('div');
    codex.className = 'kalv-card';
    codex.append(
      kit.text({
        text: `Điển Tích Đạo Ấn · ${tierList.length} bậc (${AFFIXES.length} ấn)`,
        variant: 'heading',
      }),
    );

    const filterBar = document.createElement('div');
    filterBar.className = 'kalv-filter-bar';
    for (const fk of ['all', 'gear', 'mount', 'bag']) {
      const cnt = fk === 'all' ? AFFIXES.length : AFFIXES.filter((a) => a.kind === fk).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `kalv-filter-btn${activeKindFilter === fk ? ' is-active' : ''}`;
      btn.textContent = `${KIND_LABELS[fk]} (${cnt})`;
      btn.addEventListener('click', () => {
        activeKindFilter = fk;
        draw();
      });
      filterBar.append(btn);
    }
    if (activeTierFilter !== 'all') {
      const clearTierBtn = document.createElement('button');
      clearTierBtn.type = 'button';
      clearTierBtn.className = 'kalv-filter-btn is-active';
      clearTierBtn.textContent = `Bậc: ${TIERS[activeTierFilter]?.label || activeTierFilter} ×`;
      clearTierBtn.addEventListener('click', () => {
        activeTierFilter = 'all';
        syncTierBg();
        draw();
      });
      filterBar.append(clearTierBtn);
    }
    codex.append(filterBar);

    const list = document.createElement('div');
    list.className = 'kalv-affix-list';
    const tierRank = Object.fromEntries(tierList.map((t, i) => [t.id, i]));
    const filtered = AFFIXES.filter((a) => {
      if (activeKindFilter !== 'all' && a.kind !== activeKindFilter) return false;
      if (activeTierFilter !== 'all' && a.tier !== activeTierFilter) return false;
      return true;
    }).sort((a, b) => (tierRank[a.tier] ?? 99) - (tierRank[b.tier] ?? 99));

    for (const a of filtered) {
      const tier = TIERS[a.tier];
      const item = document.createElement('div');
      item.className = `kalv-affix-item tier-${tier.id}`;

      const top = document.createElement('div');
      top.className = 'kalv-row';
      const title = document.createElement('strong');
      title.textContent = a.name;
      const badge = document.createElement('span');
      badge.className = `kalv-badge tier-${tier.id}`;
      badge.append(createTierIconEl(tier.id), document.createTextNode(`${tier.label} · ×${tier.priceMult}`));
      top.append(title, badge);

      const desc = document.createElement('div');
      desc.className = 'kalv-meta';
      desc.textContent = a.summary;

      item.append(top, desc);
      bindLoreHover(item, {
        title: a.name,
        tier,
        lore: a.lore || tier.lore,
        summary: a.summary,
      });
      list.append(item);
    }
    codex.append(list);
    root.append(codex);
  };

  draw();
  const unsub = tt.subscribe(draw);
  return () => {
    hideTip();
    tipEl?.remove();
    if (typeof unsub === 'function') unsub();
  };
}

// =========================================================================
// HIỂN THỊ KHUNG ẤN LINH VẬN + ĐIỂN TÍCH TRỰC TIẾP TRÊN THẺ VẬT PHẨM (.ui-the-vat)
// =========================================================================
const AFFIX_BY_NAME = new Map(AFFIXES.map((a) => [a.name, a]));
const TIERS_BY_SUFFIX_LEN = Object.values(TIERS).sort((a, b) => b.suffix.length - a.suffix.length);
const TIER_BY_LABEL = new Map(
  Object.values(TIERS).flatMap((t) =>
    [t.label, ...(t.legacyLabels || [])].map((lbl) => [lbl.toLowerCase(), t])
  )
);

// Parse dòng "[Đạo Vận · Pháp Nguyên] Pháp lực +8%, Thần thức +2, Ngộ tính +2." hoặc "[Khắc Ấn — ...]"
const SEAL_NOTE_RE = /\[(?:Khắc Ấn\s*—\s*)?([^·\]]+?)\s*·\s*([^\]]+)\]\s*([^「\n]+)?/;
const SEAL_STRIP_RE = /\s*\[(?:Khắc Ấn\s*—\s*)?[^·\]]+·\s*[^\]]+\][^\n]*(?:\s*「[^」]*」)?/g;

function parseSealSummaryRows(summary) {
  const raw = String(summary || '').replace(/\.$/, '').trim();
  if (!raw) return [];
  return raw
    .split(/\s*,\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.*?)\s*([+−-]\d[\d.,]*\s*(?:%|ô|lượt)?)$/);
      if (m) return { label: m[1].trim(), value: m[2].trim() };
      return { label: part, value: '' };
    });
}

function buildKalvScaleGridEl(cs, headingText) {
  if (!cs) return null;
  const wrap = document.createElement('div');
  wrap.className = 'kalv-tip-scale-wrap';
  if (headingText) {
    const cap = document.createElement('div');
    cap.className = 'kalv-tip-section-title';
    cap.textContent = headingText;
    wrap.append(cap);
  }
  const grid = document.createElement('div');
  grid.className = 'kalv-tip-scale-grid';
  const rows = [
    ['Khí huyết', `+${Math.round(((cs.hpMult || 1) - 1) * 100)}%`],
    ['Pháp / Thể lực', `+${Math.round(((cs.powerMult || cs.dmgMult || 1) - 1) * 100)}%`],
    ['Linh lực tối đa', `+${Math.round(((cs.spiritMult || 1) - 1) * 100)}%`],
    ['Hồi linh / lượt', `+${Math.round(((cs.spiritRegen || 1) - 1) * 100)}%`],
    ['Hộ thể', `+${Math.round((cs.guardAdd || 0) * 100)}%`],
    ['Tốc độ', `+${Math.round(((cs.speedMult || 1) - 1) * 100)}%`],
    ['Ẩn tức', `+${Number(cs.senseAdd) || 0}`],
    ['Giảm ST nhận', `−${Math.round((1 - (cs.takenMult || 1)) * 100)}%`],
    ['Hộ thuẫn mở trận', `${Math.round((cs.shieldPct || 0) * 100)}% HP`],
    ['Kháng hiệu ứng', `+${Math.round((cs.effectResistAdd || 0) * 100)}%`],
  ];
  for (let i = 0; i < rows.length; i++) {
    const [k, v] = rows[i];
    const row = document.createElement('div');
    row.className = i === rows.length - 1 && rows.length % 2 === 1 ? 'kalv-tip-scale-item kalv-tip-scale-wide' : 'kalv-tip-scale-item';
    const kEl = document.createElement('span');
    kEl.className = 'kalv-tip-scale-k';
    kEl.textContent = k;
    const vEl = document.createElement('span');
    vEl.className = 'kalv-tip-scale-v';
    vEl.textContent = v;
    row.append(kEl, vEl);
    grid.append(row);
  }
  wrap.append(grid);
  return wrap;
}

function buildKalvSummaryEl(summary) {
  const rows = parseSealSummaryRows(summary);
  const structured = rows.length > 0 && rows.some((r) => r.value);
  if (!structured) {
    const sEl = document.createElement('div');
    sEl.className = 'kalv-tip-stats';
    sEl.textContent = summary;
    return sEl;
  }
  const wrap = document.createElement('div');
  wrap.className = 'kalv-tip-scale-wrap';
  const cap = document.createElement('div');
  cap.className = 'kalv-tip-section-title';
  cap.textContent = 'Hiệu ứng Khắc Ấn';
  wrap.append(cap);
  const grid = document.createElement('div');
  grid.className = 'kalv-tip-scale-grid is-affix';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const row = document.createElement('div');
    row.className = i === rows.length - 1 && rows.length % 2 === 1 ? 'kalv-tip-scale-item kalv-tip-scale-wide' : 'kalv-tip-scale-item';
    const kEl = document.createElement('span');
    kEl.className = 'kalv-tip-scale-k';
    kEl.textContent = r.label;
    row.append(kEl);
    if (r.value) {
      const vEl = document.createElement('span');
      vEl.className = 'kalv-tip-scale-v';
      vEl.textContent = r.value;
      row.append(vEl);
    }
    grid.append(row);
  }
  wrap.append(grid);
  return wrap;
}

function renderKalvTooltip(tip, data) {
  const tier = data?.tier;
  if (!tip || !tier) return;
  tip.className = `kalv-lore-tip tier-${tier.id}`;
  tip.replaceChildren();

  const head = document.createElement('div');
  head.className = 'kalv-tip-head';
  const ttl = document.createElement('strong');
  ttl.textContent = data.title || data.affixName || tier.label;
  const bdg = document.createElement('span');
  bdg.className = `kalv-badge tier-${tier.id}`;
  bdg.append(createTierIconEl(tier.id), document.createTextNode(`${tier.label} · ×${tier.priceMult}`));
  head.append(ttl, bdg);
  tip.append(head);

  if (data.ownerNote) {
    const oEl = document.createElement('div');
    oEl.className = 'kalv-tip-owner';
    oEl.textContent = data.ownerNote;
    tip.append(oEl);
  }

  if (data.lore) {
    const lEl = document.createElement('div');
    lEl.className = 'kalv-tip-lore';
    lEl.textContent = `“${data.lore}”`;
    tip.append(lEl);
  }

  if (data.tierMeta) {
    const mWrap = document.createElement('div');
    mWrap.className = 'kalv-tip-meta-wrap';
    const metaRow = document.createElement('div');
    metaRow.className = 'kalv-tip-meta-row';
    const p1 = document.createElement('span');
    p1.className = 'kalv-tip-meta-pill';
    p1.append(document.createTextNode('Xuất hiện từ '), Object.assign(document.createElement('strong'), { textContent: data.tierMeta.minGrade }));
    const p2 = document.createElement('span');
    p2.className = 'kalv-tip-meta-pill';
    p2.append(document.createTextNode('Giá trị '), Object.assign(document.createElement('strong'), { textContent: `×${data.tierMeta.priceMult}` }));
    metaRow.append(p1, p2);
    mWrap.append(metaRow);
    if (Array.isArray(data.tierMeta.rates) && data.tierMeta.rates.length) {
      const cap = document.createElement('div');
      cap.className = 'kalv-tip-section-title';
      cap.textContent = 'Tỉ lệ theo phẩm đồ';
      const rateRow = document.createElement('div');
      rateRow.className = 'kalv-tip-rate-row';
      for (const r of data.tierMeta.rates) {
        const chip = document.createElement('span');
        chip.className = 'kalv-tip-rate-chip';
        chip.append(document.createTextNode(`${r.label} `), Object.assign(document.createElement('strong'), { textContent: `${r.pct}%` }));
        rateRow.append(chip);
      }
      mWrap.append(cap, rateRow);
    }
    tip.append(mWrap);
  }

  if (data.summary) {
    tip.append(buildKalvSummaryEl(data.summary));
  }

  if (data.enemyScale) {
    const gEl = buildKalvScaleGridEl(data.enemyScale, data.scaleHeading || 'Cường hóa kẻ địch mang bậc ấn này');
    if (gEl) tip.append(gEl);
  }

  if (typeof data.dropPct === 'number') {
    const dEl = document.createElement('div');
    dEl.className = 'kalv-tip-drop';
    const label = document.createElement('span');
    label.textContent = 'Tỉ lệ rơi Khắc Ấn khi hạ gục';
    const val = document.createElement('strong');
    val.textContent = `${data.dropPct}%`;
    dEl.append(label, val);
    tip.append(dEl);
  }

  if (data.hint) {
    const hEl = document.createElement('div');
    hEl.className = 'kalv-tip-hint';
    hEl.textContent = data.hint;
    tip.append(hEl);
  }
}

function installItemCardSealEnhancer(tt) {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.body.dataset.kalvCardEnhancer === '1') return;
  document.body.dataset.kalvCardEnhancer = '1';

  // Tooltip điển tích dùng chung khi rê chuột vào huy hiệu Khắc Ấn trên thẻ vật phẩm
  let cardTipEl = null;
  const ensureCardTip = () => {
    if (cardTipEl && cardTipEl.isConnected) return cardTipEl;
    cardTipEl = document.createElement('div');
    cardTipEl.className = 'kalv-lore-tip';
    cardTipEl.hidden = true;
    document.body.append(cardTipEl);
    return cardTipEl;
  };
  const hideCardTip = () => {
    if (cardTipEl) cardTipEl.hidden = true;
  };
  const positionCardTip = (ev) => {
    if (!cardTipEl || cardTipEl.hidden) return;
    const pad = 14;
    const rect = cardTipEl.getBoundingClientRect();
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = ev.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = ev.clientY - rect.height - pad;
    x = Math.max(10, Math.min(x, window.innerWidth - rect.width - 10));
    y = Math.max(10, Math.min(y, window.innerHeight - rect.height - 10));
    cardTipEl.style.left = `${Math.round(x)}px`;
    cardTipEl.style.top = `${Math.round(y)}px`;
  };
  const bindCardTip = (target, meta) => {
    target.addEventListener('mouseenter', (ev) => {
      const tip = ensureCardTip();
      renderKalvTooltip(tip, {
        ...meta,
        title: meta.affixName || meta.tier.label,
        scaleHeading: 'Chỉ số cường hóa của kẻ địch',
      });
      tip.hidden = false;
      positionCardTip(ev);
    });
    target.addEventListener('mousemove', positionCardTip);
    target.addEventListener('mouseleave', hideCardTip);
  };

  let cacheKey = '';
  let byTitleMap = new Map();

  const rebuildMap = () => {
    const run = tt?.state?.()?.run;
    const variants = run?.itemVariants;
    const keys = variants ? Object.keys(variants) : [];
    const nextKey = `${run?.seed || ''}|${keys.length}`;
    if (nextKey === cacheKey) return byTitleMap;
    cacheKey = nextKey;
    const map = new Map();
    if (variants) {
      for (const vid of keys) {
        const rec = variants[vid];
        if (!rec || !isOwnVariantMod(rec.mod)) continue;
        const item = tt?.content?.items?.get?.(vid) || rec.patch;
        const ten = String(item?.ten || rec?.patch?.ten || '').trim();
        if (!ten) continue;
        const meta = detectVariantMeta(item || rec.patch);
        if (!meta) continue;
        const affixObj = meta.affixName ? AFFIX_BY_NAME.get(meta.affixName) : null;
        map.set(ten, {
          tier: meta.tier,
          affixName: meta.affixName || meta.tier.label,
          summary: affixObj?.summary || meta.summary || '',
          lore: affixObj?.lore || meta.tier.lore || '',
        });
      }
    }
    byTitleMap = map;
    return byTitleMap;
  };

  const stripTierSuffix = (title, tier) => {
    if (!title || !tier) return title;
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labels = [tier.label, ...(tier.legacyLabels || [])]
      .sort((a, b) => b.length - a.length)
      .map(esc)
      .join('|');
    // Gỡ hậu tố " · <Tên Bậc>" (kể cả tên cũ trong save) ở cuối tên vật phẩm vì đã có huy hiệu ngay bên dưới
    const re = new RegExp(`\\s*[·•\\-—]+\\s*(?:${labels})\\s*$`, 'i');
    const stripped = title.replace(re, '').trim();
    return stripped || title;
  };

  const resolveCardMeta = (card) => {
    const titleEl = card.querySelector('.bnv-tt-ten, .ui-the-vat-ten, h2, h3, h4, b');
    const liveTitle = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!liveTitle) return null;
    // Nếu React vừa đổi sang vật phẩm khác, liveTitle sẽ khác kalvCleanTitle -> dùng liveTitle mới
    const isSameCleaned = Boolean(
      titleEl?.dataset?.kalvOrigTitle && titleEl.dataset.kalvCleanTitle === liveTitle
    );
    const rawTitle = isSameCleaned ? titleEl.dataset.kalvOrigTitle : liveTitle;

    const descEl = card.querySelector('.bnv-tt-mo-ta');
    const rawDesc = descEl?.dataset?.kalvRawText ?? (descEl?.textContent || '');
    const noteMatch = rawDesc.match(SEAL_NOTE_RE) || (card.textContent || '').match(SEAL_NOTE_RE);
    const parsedTierLabel = noteMatch ? noteMatch[1].trim() : '';
    const parsedAffixName = noteMatch ? noteMatch[2].trim() : '';
    const parsedSummary = noteMatch && noteMatch[3] ? noteMatch[3].replace(/\.$/, '').trim() : '';

    const map = rebuildMap();
    if (map.has(rawTitle)) {
      const m = map.get(rawTitle);
      return {
        key: `${rawTitle}|${m.tier.id}|${m.affixName}`,
        rawTitle,
        ...m,
        summary: m.summary || parsedSummary,
      };
    }

    // Chỉ nhận diện theo hậu tố "· <Tên Bậc>" (kể cả legacy) ở cuối tên hoặc dòng [Bậc · Tên Ấn] trong mô tả
    // Tuyệt đối không dùng includes(tier.label) kẻo nhận nhầm vật phẩm gốc như "Huyền Văn Phấn", "Thiên Đạo Đan"...
    let matchedTier = null;
    for (const tier of TIERS_BY_SUFFIX_LEN) {
      const suffixes = [tier.suffix, ...(tier.legacyLabels || []).map((l) => `· ${l}`)];
      if (suffixes.some((sf) => rawTitle.endsWith(sf))) {
        matchedTier = tier;
        break;
      }
    }
    if (!matchedTier && parsedTierLabel) {
      matchedTier = TIER_BY_LABEL.get(parsedTierLabel.toLowerCase()) || null;
    }
    if (!matchedTier) return null;

    const affixObj = parsedAffixName ? AFFIX_BY_NAME.get(parsedAffixName) : null;
    return {
      key: `${rawTitle}|${matchedTier.id}|${parsedAffixName}`,
      rawTitle,
      tier: matchedTier,
      affixName: affixObj?.name || parsedAffixName || matchedTier.label,
      summary: affixObj?.summary || parsedSummary || '',
      lore: affixObj?.lore || matchedTier.lore || '',
    };
  };

  const enhanceAllCards = () => {
    const cards = document.querySelectorAll('.ui-the-vat, .bnv-tt');
    if (!cards.length) return;
    for (const card of cards) {
      const meta = resolveCardMeta(card);
      const titleEl = card.querySelector('.bnv-tt-ten, .ui-the-vat-ten');
      const existingBadgeRow = card.querySelector('.kalv-card-seal-row');
      const existingNativeSec = card.querySelector('.kalv-native-section');
      const oldBox = card.querySelector('.kalv-item-seal-box');
      if (oldBox) oldBox.remove();

      if (!meta) {
        if (existingBadgeRow) existingBadgeRow.remove();
        if (existingNativeSec) existingNativeSec.remove();
        if (titleEl?.dataset) {
          delete titleEl.dataset.kalvOrigTitle;
          delete titleEl.dataset.kalvCleanTitle;
        }
        continue;
      }

      // Gỡ hậu tố " · Linh Ấn" thừa trên tiêu đề thẻ vật phẩm (vì đã hiển thị huy hiệu rực sáng ngay bên dưới)
      if (titleEl) {
        const cleanTitle = stripTierSuffix(meta.rawTitle, meta.tier);
        if (cleanTitle !== meta.rawTitle) {
          titleEl.dataset.kalvOrigTitle = meta.rawTitle;
          titleEl.dataset.kalvCleanTitle = cleanTitle;
          if ((titleEl.textContent || '').replace(/\s+/g, ' ').trim() !== cleanTitle) {
            titleEl.textContent = cleanTitle;
          }
        }
      }

      const isCompact = card.classList.contains('ui-the-vat-gon');
      const sigKey = `${meta.key}|${isCompact ? 'c' : 'f'}`;

      // 1. Huy hiệu Khắc Ấn 3 cột phát sáng (Icon riêng bậc | Bậc trên + Tên Ấn dưới | ×Hệ số) ngay DƯỚI TÊN VẬT PHẨM
      if (!existingBadgeRow || existingBadgeRow.dataset.kalvKey !== sigKey) {
        if (existingBadgeRow) existingBadgeRow.remove();
        if (titleEl && titleEl.parentNode) {
          const hasDistinctAffix = Boolean(meta.affixName && meta.affixName !== meta.tier.label);
          const tierText = String(meta.tier.label || '');
          const affixText = hasDistinctAffix ? String(meta.affixName || '') : '';
          const combinedText = hasDistinctAffix ? `${tierText} · ${affixText}` : tierText;
          const availW = titleEl.parentElement?.clientWidth || card.clientWidth || 0;
          const inNarrowPanel = Boolean(card.closest?.('.ui-trade, .ui-shop, .ui-kho, .ui-auction')) || (availW > 0 && availW < 235);

          // 3 kiểu hiển thị tự thích ứng theo độ dài tên ấn & bề rộng thực tế của khung:
          // 1) style-compact: khung rộng & tên ngắn -> 1 dòng gọn [Icon Bậc · Tên ấn] + ×N bên ngoài
          // 2) style-balanced: tên vừa -> 3 cột cân đối (Icon | 2 dòng căn giữa | [×N])
          // 3) style-stacked: tên dài hoặc khung hẹp -> 2 tầng full-width (không bao giờ cắt '...')
          let initialMode = 'style-stacked';
          if (!hasDistinctAffix) {
            initialMode = 'style-compact';
          } else if (inNarrowPanel) {
            if (combinedText.length <= 13) initialMode = 'style-compact';
            else if (affixText.length <= 8) initialMode = 'style-balanced';
          } else {
            if (affixText.length <= 10 && combinedText.length <= 21) initialMode = 'style-compact';
            else if (affixText.length <= 15) initialMode = 'style-balanced';
          }

          const buildBadgeRow = (mode) => {
            const r = document.createElement('div');
            r.className = `kalv-card-seal-row tier-${meta.tier.id} ${mode}`;
            r.dataset.kalvKey = sigKey;
            const p = document.createElement('div');
            p.className = `kalv-badge kalv-card-badge tier-${meta.tier.id} ${mode}`;
            const ico = createTierIconEl(meta.tier.id, 'kalv-card-badge-icon');
            if (mode === 'style-compact') {
              const inlineEl = document.createElement('span');
              inlineEl.className = 'kalv-card-badge-inline';
              inlineEl.textContent = combinedText;
              p.append(ico, inlineEl);
              bindCardTip(p, meta);
              const multOut = document.createElement('span');
              multOut.className = `kalv-card-mult tier-${meta.tier.id}`;
              multOut.textContent = `×${meta.tier.priceMult}`;
              r.append(p, multOut);
            } else {
              const midEl = document.createElement('div');
              midEl.className = 'kalv-card-badge-mid';
              const tierSpan = document.createElement('span');
              tierSpan.className = 'kalv-card-badge-tier';
              tierSpan.textContent = tierText;
              midEl.append(tierSpan);
              if (hasDistinctAffix) {
                const affixSpan = document.createElement('span');
                affixSpan.className = 'kalv-card-badge-affix';
                affixSpan.textContent = affixText;
                midEl.append(affixSpan);
              }
              const multEl = document.createElement('span');
              multEl.className = 'kalv-card-badge-mult';
              multEl.textContent = `×${meta.tier.priceMult}`;
              p.append(ico, midEl, multEl);
              bindCardTip(p, meta);
              r.append(p);
            }
            return r;
          };

          let row = buildBadgeRow(initialMode);
          titleEl.insertAdjacentElement('afterend', row);

          // Kiểm tra tràn DOM thực tế sau khi gắn vào khung: nếu bị tràn -> tự nâng cấp lên balanced/stacked để tuyệt đối không bị cắt '...'
          const promoteIfClipped = (curRow, curMode) => {
            if (!curRow || !curRow.isConnected || curMode === 'style-stacked') return;
            const clipped = curMode === 'style-compact'
              ? (() => {
                  const el = curRow.querySelector('.kalv-card-badge-inline');
                  return Boolean(el && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);
                })()
              : (() => {
                  const aEl = curRow.querySelector('.kalv-card-badge-affix');
                  const tEl = curRow.querySelector('.kalv-card-badge-tier');
                  return Boolean(
                    (aEl && aEl.clientWidth > 0 && aEl.scrollWidth > aEl.clientWidth + 1) ||
                    (tEl && tEl.clientWidth > 0 && tEl.scrollWidth > tEl.clientWidth + 1)
                  );
                })();
            if (!clipped) return;
            const nextMode = curMode === 'style-compact' && !inNarrowPanel ? 'style-balanced' : 'style-stacked';
            const nextRow = buildBadgeRow(nextMode);
            curRow.replaceWith(nextRow);
            if (nextMode === 'style-balanced') {
              promoteIfClipped(nextRow, nextMode);
            }
          };
          promoteIfClipped(row, initialMode);
        }
      }

      // 2. Khối thông tin Khắc Ấn mặc định thu gọn kèm nút "Xem thêm ▾" đồng bộ kiểu "Thêm thông tin ∨" của game gốc (vì chỉ số đã cộng trực tiếp vào mục Tác dụng phía trên)
      if (!existingNativeSec || existingNativeSec.dataset.kalvKey !== sigKey) {
        if (existingNativeSec) existingNativeSec.remove();
        const rows = parseSealSummaryRows(meta.summary);
        if (rows.length > 0 || meta.lore) {
          const inHoverTip = Boolean(card.closest?.('.ui-hover-tip'));
          const expandedSet = (window.__kalvExpandedSealCards ??= new Set());
          let isOpen = !inHoverTip && expandedSet.has(sigKey);

          const sec = document.createElement('div');
          sec.className = `kalv-native-section tier-${meta.tier.id}${isCompact ? ' is-compact' : ''}${isOpen ? ' is-open' : ''}`;
          sec.dataset.kalvKey = sigKey;

          const head = document.createElement('div');
          head.className = 'kalv-native-head';

          const headLeft = document.createElement('div');
          headLeft.className = 'kalv-native-head-left';
          const hTitle = document.createElement('span');
          hTitle.className = 'kalv-native-title';
          hTitle.textContent = meta.affixName && meta.affixName !== meta.tier.label
            ? `Khắc Ấn · ${meta.affixName}`
            : `Khắc Ấn · ${meta.tier.label}`;
          const hTag = document.createElement('span');
          hTag.className = 'kalv-native-included';
          hTag.textContent = 'đã cộng';
          headLeft.append(hTitle, hTag);
          head.append(headLeft);

          const body = document.createElement('div');
          body.className = 'kalv-native-body';
          body.hidden = !isOpen;

          const noteEl = document.createElement('div');
          noteEl.className = 'kalv-native-note';
          noteEl.textContent = 'Đã cộng trực tiếp vào Tác dụng phía trên';
          body.append(noteEl);

          if (rows.length > 0) {
            const dl = document.createElement('dl');
            dl.className = 'bnv-tt-bang kalv-native-dl';
            for (const r of rows) {
              const rowDiv = document.createElement('div');
              const dt = document.createElement('dt');
              dt.textContent = r.label;
              const dd = document.createElement('dd');
              dd.className = 'kalv-native-val';
              dd.textContent = r.value;
              rowDiv.append(dt, dd);
              dl.append(rowDiv);
            }
            body.append(dl);
          }

          if (meta.lore && !isCompact) {
            const loreEl = document.createElement('div');
            loreEl.className = 'kalv-native-lore';
            loreEl.textContent = `“${meta.lore}”`;
            body.append(loreEl);
          }

          if (inHoverTip) {
            const hSub = document.createElement('span');
            hSub.className = 'kalv-native-sub';
            hSub.textContent = `${meta.tier.label} · ×${meta.tier.priceMult}`;
            head.append(hSub);
          } else {
            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'kalv-native-toggle';
            const countLabel = rows.length > 0 ? ` (${rows.length})` : '';
            const syncToggleText = () => {
              toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
              toggleBtn.textContent = isOpen ? 'Thu gọn ▴' : `Xem thêm${countLabel} ▾`;
            };
            syncToggleText();
            toggleBtn.addEventListener('click', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              isOpen = !isOpen;
              if (isOpen) expandedSet.add(sigKey);
              else expandedSet.delete(sigKey);
              body.hidden = !isOpen;
              sec.classList.toggle('is-open', isOpen);
              syncToggleText();
            });
            head.append(toggleBtn);
          }

          sec.append(head, body);

          const descWrap = card.querySelector('.bnv-tt-mo-ta-khung, .bnv-tt-mo-ta');
          if (descWrap && descWrap.parentNode) {
            descWrap.parentNode.insertBefore(sec, descWrap);
          } else {
            card.append(sec);
          }
        }
      }

      // 3. Làm sạch dòng chữ thô "[Đạo Vận · Pháp Nguyên] ..." bị lặp trong đoạn mô tả gốc ở dưới
      const descEl = card.querySelector('.bnv-tt-mo-ta');
      if (descEl) {
        const curText = descEl.textContent || '';
        if (SEAL_NOTE_RE.test(curText)) {
          descEl.dataset.kalvRawText = curText;
          const cleaned = curText.replace(SEAL_STRIP_RE, '').replace(/\n{2,}/g, '\n').trim();
          if (cleaned !== curText) {
            descEl.textContent = cleaned;
          }
        }
      }
    }
  };

  const enhanceCombatEnemySeals = () => {
    const map = typeof window !== 'undefined' ? window.__kalvActiveCombatSeals : null;
    const inCombat = Boolean(tt?.state?.()?.run?.tran);
    if (!inCombat || !map || map.size === 0) {
      if (!inCombat && map && map.size > 0) map.clear();
      document.querySelectorAll('.kalv-combat-seal-badge').forEach((el) => el.remove());
      return;
    }
    const playerName = String(tt?.state?.()?.run?.nhanVat?.ten || '').trim();
    const nameNodes = document.querySelectorAll('span.ten');
    for (const node of nameNodes) {
      const name = (node.textContent || '').trim();
      if (!name || name === playerName) continue;
      const info = map.get(name);
      const nextSib = node.nextElementSibling;
      const existing = nextSib && nextSib.classList?.contains('kalv-combat-seal-badge') ? nextSib : null;
      if (!info) {
        if (existing) existing.remove();
        continue;
      }
      const sig = `${info.tier.id}|${info.affix.id}`;
      if (existing && existing.dataset.kalvSig === sig) continue;
      if (existing) existing.remove();

      const badge = document.createElement('span');
      badge.className = `kalv-badge kalv-combat-seal-badge tier-${info.tier.id}`;
      badge.dataset.kalvSig = sig;
      badge.append(createTierIconEl(info.tier.id), document.createTextNode(info.tier.label));

      const dropPct = Math.round((info.dropChance || 0) * 100);
      bindCardTip(badge, {
        tier: info.tier,
        affixName: info.affix.name,
        ownerNote: `Kẻ địch sở hữu Khắc Ấn ${info.tier.label} · ${info.affix.name}`,
        lore: info.affix.lore || info.tier.lore || '',
        enemyScale: info.scale,
        dropPct,
      });
      node.insertAdjacentElement('afterend', badge);
    }
  };

  let rafId = 0;
  const schedule = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      try { enhanceAllCards(); } catch {}
      try { enhanceFilterPopover(tt); } catch {}
      try { enhanceCombatEnemySeals(); } catch {}
    });
  };

  const mo = new MutationObserver((muts) => {
    let shouldRun = false;
    for (const m of muts) {
      const t = m.target;
      if (t instanceof Element) {
        if (t.closest('.kalv-card-seal-row, .kalv-hover-seal-row, .kalv-combat-seal-badge, .kalv-native-section, .kalv-lore-tip, .kalv-filter-section, .ui-hover-tip, .sth-own-tag')) continue;
        if (t.closest('.ui-trade-list') && !t.closest('.ui-the-vat, .bnv-tt')) continue;
      }
      shouldRun = true;
      break;
    }
    if (!shouldRun) return;
    if (document.querySelector('.ui-the-vat, .bnv-tt, .ui-filter-pop .ui-filter-body') || (typeof window !== 'undefined' && window.__kalvActiveCombatSeals?.size > 0)) {
      schedule();
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  schedule();
}

// =========================================================================
// BỘ LỌC KHẮC ẤN TRONG HỘP THOẠI "BỘ LỌC" TÚI ĐỒ / TIỆM (.ui-filter-pop)
// =========================================================================
const activeSealFilters = new Set();
const sealFilterListeners = new Set();

function notifySealFilterChange() {
  for (const fn of sealFilterListeners) {
    try { fn(); } catch {}
  }
  try {
    const hasFilter = activeSealFilters.size > 0;
    document.querySelectorAll('.ui-filter-toggle').forEach((btn) => {
      const inShop = Boolean(btn.closest('.ui-trade'));
      btn.classList.toggle('kalv-filter-active', hasFilter && !inShop);
    });
  } catch {}
}

export function onSealFilterChange(fn) {
  if (typeof fn !== 'function') return () => {};
  sealFilterListeners.add(fn);
  return () => sealFilterListeners.delete(fn);
}

export function getSealFilterKey() {
  if (!activeSealFilters.size) return '';
  return [...activeSealFilters].sort().join(',');
}

export function matchesSealFilter(sealTier) {
  if (!activeSealFilters.size) return true;
  if (activeSealFilters.has('any') && Boolean(sealTier)) return true;
  if (activeSealFilters.has('none') && !sealTier) return true;
  if (sealTier && activeSealFilters.has(sealTier)) return true;
  return false;
}

function enhanceFilterPopover(tt) {
  const bodies = document.querySelectorAll('.ui-filter-pop .ui-filter-body');
  if (!bodies.length) return;
  const counts = countOwnedByTier(tt);

  const expandedInShop = Boolean(document.querySelector('.ui-trade .ui-filter-toggle[aria-expanded="true"]'));
  const hasVisibleBag = Boolean(document.querySelector('.bnv-tui'));
  for (const body of bodies) {
    // Chỉ gắn vào Bộ lọc Túi đồ nhân vật — bỏ qua Bộ lọc trong Cửa hàng (.ui-trade, kể cả portal vào document.body)
    if (body.closest('.ui-trade') || expandedInShop || !hasVisibleBag) {
      body.querySelector(':scope > section.kalv-filter-section')?.remove();
      continue;
    }
    // Chỉ gắn vào Bộ lọc vật phẩm (có mục Bậc / Cảnh giới / Hệ)
    const headings = [...body.querySelectorAll(':scope > section:not(.kalv-filter-section) > h4')].map((h) => (h.textContent || '').trim());
    if (!headings.some((t) => /Bậc|Cảnh giới|Hệ/i.test(t))) continue;

    // Gắn nghe nút "Bỏ lọc" ở chân popover (1 lần duy nhất)
    const pop = body.closest('.ui-filter-pop');
    const clearBtn = pop ? [...pop.querySelectorAll('.ui-filter-foot button')].find((b) => /Bỏ lọc/i.test(b.textContent || '')) : null;
    if (clearBtn && clearBtn.dataset.kalvClearBound !== '1') {
      clearBtn.dataset.kalvClearBound = '1';
      clearBtn.addEventListener('click', () => {
        if (activeSealFilters.size) {
          activeSealFilters.clear();
          notifySealFilterChange();
          enhanceFilterPopover(tt);
        }
      });
    }

    const tierList = Object.values(TIERS).filter((t) => (counts[t.id] || 0) > 0 || activeSealFilters.has(t.id));
    const renderSig = `${getSealFilterKey()}|${tierList.map((t) => `${t.id}:${counts[t.id] || 0}`).join(',')}`;
    let sec = body.querySelector(':scope > section.kalv-filter-section');
    if (sec && sec.dataset.kalvSig === renderSig) continue;
    if (!sec) {
      sec = document.createElement('section');
      sec.className = 'kalv-filter-section';
      body.append(sec);
    }
    sec.dataset.kalvSig = renderSig;
    sec.replaceChildren();

    const h4 = document.createElement('h4');
    h4.className = 'kalv-filter-h4';
    h4.append(document.createTextNode('Khắc Ấn'));
    if (activeSealFilters.size > 0) {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'kalv-filter-clear';
      clr.textContent = 'Bỏ lọc ấn';
      clr.addEventListener('click', (ev) => {
        ev.stopPropagation();
        activeSealFilters.clear();
        notifySealFilterChange();
        enhanceFilterPopover(tt);
      });
      h4.append(clr);
    }
    sec.append(h4);

    const chips = document.createElement('div');
    chips.className = 'ui-filter-chips';

    const makeChip = ({ value, label, tierId = '', count = null }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ui-filter-chip kalv-filter-chip${tierId ? ` tier-${tierId}` : ''}`;
      const pressed = activeSealFilters.has(value);
      btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      if (tierId) {
        btn.append(createTierIconEl(tierId, 'kalv-filter-chip-ico'));
      }
      const txt = count !== null ? `${label} (${count})` : label;
      btn.append(document.createTextNode(txt));
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (activeSealFilters.has(value)) activeSealFilters.delete(value);
        else {
          if (value === 'none') activeSealFilters.clear();
          else activeSealFilters.delete('none');
          activeSealFilters.add(value);
        }
        notifySealFilterChange();
        enhanceFilterPopover(tt);
      });
      return btn;
    };

    chips.append(
      makeChip({ value: 'any', label: 'Có Khắc Ấn', count: counts.total || 0 }),
      makeChip({ value: 'none', label: 'Chưa khắc' }),
    );
    for (const tier of tierList) {
      chips.append(makeChip({ value: tier.id, label: tier.label, tierId: tier.id, count: counts[tier.id] || 0 }));
    }

    sec.append(chips);
  }
}

// Lấy ID bậc Khắc Ấn (linh..dao_bao) của vật phẩm theo itemId (O(1), không đụng DOM)
export function getSealTierId(ttApi, itemId) {
  if (!itemId) return '';
  try {
    const item = ttApi?.content?.items?.get?.(itemId) || ttApi?.state?.()?.run?.itemVariants?.[itemId]?.patch;
    const meta = detectVariantMeta(item);
    return meta?.tier?.id || '';
  } catch {
    return '';
  }
}

// Tạo huy hiệu Khắc Ấn gọn chuẩn React-safe để gắn trực tiếp vào slot itemTooltip chính thức của game
export function createHoverSealRow(ttApi, itemId) {
  if (!itemId) return null;
  try {
    const item = ttApi?.content?.items?.get?.(itemId) || ttApi?.state?.()?.run?.itemVariants?.[itemId]?.patch;
    const meta = detectVariantMeta(item);
    if (!meta?.tier) return null;
    const row = document.createElement('div');
    row.className = `kalv-hover-seal-row tier-${meta.tier.id}`;
    row.dataset.kalvTier = meta.tier.id;
    const pill = document.createElement('span');
    pill.className = `kalv-badge kalv-hover-badge tier-${meta.tier.id}`;
    pill.append(createTierIconEl(meta.tier.id), document.createTextNode(meta.tier.label));
    row.append(pill);
    return row;
  } catch {
    return null;
  }
}

const ICON_DAO_AN_ORB =
  '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true">' +
  '<defs>' +
  '<linearGradient id="kalvOrbRing" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#fef08a"/>' +
  '</linearGradient>' +
  '<linearGradient id="kalvOrbStar" x1="10" y1="6" x2="30" y2="34" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fde047"/><stop offset="100%" stop-color="#38bdf8"/>' +
  '</linearGradient>' +
  '</defs>' +
  '<circle cx="20" cy="20" r="16.5" stroke="url(#kalvOrbRing)" stroke-width="1.25" stroke-dasharray="3 2.2" opacity="0.85"/>' +
  '<polygon points="20,5 32.5,12.5 32.5,27.5 20,35 7.5,27.5 7.5,12.5" stroke="url(#kalvOrbRing)" stroke-width="1.15" fill="rgba(124,58,237,0.18)"/>' +
  '<path d="M20 7.5L22.6 16.4L31.5 20L22.6 23.6L20 32.5L17.4 23.6L8.5 20L17.4 16.4Z" fill="url(#kalvOrbStar)" stroke="#ffffff" stroke-width="0.7" stroke-linejoin="round"/>' +
  '<circle cx="20" cy="20" r="2.9" fill="#0f0724" stroke="#fef08a" stroke-width="1.1"/>' +
  '<circle cx="20" cy="20" r="1.2" fill="#38bdf8"/>' +
  '<circle cx="11" cy="11" r="1" fill="#fef08a" opacity="0.9"/>' +
  '<circle cx="29.5" cy="10.5" r="0.9" fill="#38bdf8" opacity="0.9"/>' +
  '<circle cx="29" cy="29.5" r="1" fill="#f0abfc" opacity="0.9"/>' +
  '</svg>';

const DAO_AN_FAB_POS_KEY = 'tddt:dao_an_fab_pos:v1';

function mountDaoAnFloatingOrb({ tt, isOpen, onClick }) {
  const ID = 'kalv-dao-an-fab';
  let btn = null;
  let badge = null;

  const loadPos = () => {
    try {
      const raw = localStorage.getItem(DAO_AN_FAB_POS_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (typeof p?.top === 'number' && typeof p?.right === 'number') return p;
    } catch {}
    return null;
  };

  const applyClampedPos = (el, topPx, rightPx) => {
    const maxTop = Math.max(56, window.innerHeight - 62);
    const maxRight = Math.max(12, window.innerWidth - 62);
    const t = Math.min(maxTop, Math.max(54, Math.round(topPx)));
    const r = Math.min(maxRight, Math.max(10, Math.round(rightPx)));
    el.style.top = `${t}px`;
    el.style.right = `${r}px`;
    return { top: t, right: r };
  };

  const countTotalRelicRolls = () => {
    try {
      const st = tt.state?.();
      if (!st?.meta || !tt.content?.items) return 0;
      const store = getRelicSealStore(st.meta);
      const unlocked = getUnlockedRelicIds(st.meta, st.run, tt.content);
      let total = 0;
      for (const id of unlocked) {
        total += Number(store.rollsByRelic[id]) || 0;
      }
      return total;
    } catch {
      return 0;
    }
  };

  const refresh = () => {
    const hasHud = Boolean(document.getElementById('hud'));
    if (!hasHud) {
      if (btn) btn.style.display = 'none';
      return;
    }
    if (!btn || !document.body.contains(btn)) {
      document.getElementById(ID)?.remove();
      btn = document.createElement('button');
      btn.id = ID;
      btn.type = 'button';
      btn.className = 'kalv-dao-an-fab';
      btn.title = 'Đạo Ấn — Linh Vận & Khai Ấn Dị Bảo (kéo để di chuyển)';
      btn.setAttribute('aria-label', 'Đạo Ấn');
      btn.innerHTML = ICON_DAO_AN_ORB;

      badge = document.createElement('span');
      badge.className = 'kalv-dao-an-fab-badge';
      badge.hidden = true;
      btn.append(badge);

      const saved = loadPos();
      if (saved) applyClampedPos(btn, saved.top, saved.right);

      let dragStart = null;
      let dragged = false;
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const rect = btn.getBoundingClientRect();
        dragStart = {
          x: e.clientX,
          y: e.clientY,
          top: rect.top,
          right: window.innerWidth - rect.right,
          pointerId: e.pointerId,
        };
        dragged = false;
        try { btn.setPointerCapture(e.pointerId); } catch {}
      });
      btn.addEventListener('pointermove', (e) => {
        if (!dragStart) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (!dragged && Math.hypot(dx, dy) > 5) dragged = true;
        if (dragged) {
          applyClampedPos(btn, dragStart.top + dy, dragStart.right - dx);
        }
      });
      btn.addEventListener('pointerup', (e) => {
        if (!dragStart) return;
        try { btn.releasePointerCapture(dragStart.pointerId); } catch {}
        if (dragged) {
          const rect = btn.getBoundingClientRect();
          const savedPos = applyClampedPos(btn, rect.top, window.innerWidth - rect.right);
          try { localStorage.setItem(DAO_AN_FAB_POS_KEY, JSON.stringify(savedPos)); } catch {}
        }
        dragStart = null;
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dragged) {
          dragged = false;
          return;
        }
        btn.blur();
        onClick?.();
      });

      document.body.append(btn);
    }

    btn.style.display = 'flex';
    btn.classList.toggle('is-open', Boolean(isOpen?.()));
    if (badge) {
      const rolls = countTotalRelicRolls();
      if (rolls > 0) {
        badge.textContent = rolls > 99 ? '99+' : String(rolls);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
  };

  refresh();
  let timer = null;
  const obs = new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      refresh();
    }, 300);
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });

  const onResize = () => {
    if (!btn) return;
    const saved = loadPos();
    if (saved) applyClampedPos(btn, saved.top, saved.right);
  };
  window.addEventListener('resize', onResize);

  return {
    refresh,
    destroy() {
      try { obs.disconnect(); } catch {}
      if (timer) clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      btn?.remove();
    },
  };
}

const RELIC_KIND_LABEL = {
  cong_phap: 'Công pháp',
  phap_khi: 'Pháp khí',
  bi_bao: 'Bí bảo',
  phuong_tien: 'Phương tiện',
  toa_ky: 'Tọa kỵ',
  tru_vat: 'Trữ vật',
  dan_duoc: 'Đan dược',
  di_hoa: 'Dị hỏa',
  dung_cu: 'Dụng cụ',
};

const RELIC_STAT_LABELS = {
  khi_huyet: 'Khí huyết',
  phap_luc: 'Pháp lực',
  toc_do: 'Tốc độ',
  ho_the: 'Hộ thể',
  dot_pha: 'Đột phá',
  khang_tam_ma: 'Kháng tâm ma',
  an_tuc: 'An tức',
  cong: 'Công kích',
  thu: 'Phòng thủ',
  hp: 'Khí huyết',
  linh_luc: 'Linh lực',
  toc: 'Tốc độ',
  bao_kich: 'Bạo kích',
  ne_tranh: 'Né tránh',
  hoi_hp: 'Hồi huyết',
  hoi_linh: 'Hồi linh',
  tu_luyen: 'Tu luyện',
  linh_cam: 'Linh cảm',
  tam_ma: 'Kháng tâm ma',
  sat_thuong: 'Sát thương',
  xuyen_giap: 'Xuyên giáp',
  hut_huyet: 'Hút huyết',
  phan_don: 'Phản đòn',
  chong_chiu: 'Chống chịu',
  khang_nguyen: 'Kháng nguyên',
  khai_quang: 'Khai quang',
  can_cot: 'Căn cốt',
  ngo_tinh: 'Ngộ tính',
  than_thuc: 'Thần thức',
  dao_tam: 'Đạo tâm',
  khi_van: 'Khí vận',
  thien_phu: 'Thiên phú',
};

const WEAPON_LABELS = {
  kiem: 'Kiếm',
  dao: 'Đao',
  thuong: 'Thương',
  chuong: 'Chưởng',
  quyen: 'Quyền',
  trung: 'Trùng',
  tran: 'Trận',
  phu: 'Phù',
  am_khi: 'Ám khí',
  am: 'Âm luật',
  co: 'Cổ',
  hoa: 'Hỏa',
};

function formatRelicBaseStats(baseSnap, content) {
  const pills = [];
  if (!baseSnap || typeof baseSnap !== 'object') return pills;
  if (typeof baseSnap.tru_vat === 'number' && baseSnap.tru_vat > 0) {
    pills.push(`+${baseSnap.tru_vat} ô trữ vật`);
  }
  if (typeof baseSnap.di_lai === 'number' && baseSnap.di_lai > 0) {
    pills.push(`Tốc đi ×${baseSnap.di_lai}`);
  }
  if (typeof baseSnap.tui === 'number' && baseSnap.tui > 0) {
    pills.push(`+${baseSnap.tui} ô túi`);
  }
  if (typeof baseSnap.duoi_theo === 'number' && baseSnap.duoi_theo > 0) {
    pills.push(`Đuổi theo +${Math.round(baseSnap.duoi_theo * 100)}%`);
  }
  if (typeof baseSnap.than_phap === 'number' && baseSnap.than_phap > 0) {
    pills.push(`Thân pháp +${Math.round(baseSnap.than_phap * 100)}%`);
  }
  if (typeof baseSnap.bo_chay === 'number' && baseSnap.bo_chay > 0) {
    pills.push(`Bỏ chạy +${Math.round(baseSnap.bo_chay * 100)}%`);
  }
  const bd = baseSnap.bi_dong;
  if (bd && typeof bd === 'object') {
    for (const [k, v] of Object.entries(bd)) {
      if (k === 'chi_so' && v && typeof v === 'object') {
        for (const [ck, cv] of Object.entries(v)) {
          if (typeof cv !== 'number' || cv === 0) continue;
          const lbl = RELIC_STAT_LABELS[ck] || ck.replace(/_/g, ' ');
          pills.push(`${lbl} ${cv > 0 ? '+' : ''}${cv}`);
        }
        continue;
      }
      if (k === 'vu_khi_uy' && v && typeof v === 'object') {
        for (const [wk, wv] of Object.entries(v)) {
          if (typeof wv !== 'number' || wv === 0) continue;
          const wLbl = WEAPON_LABELS[wk] || wk;
          pills.push(`Uy lực ${wLbl} ${wv > 0 ? '+' : ''}${Math.round(wv * 100)}%`);
        }
        continue;
      }
      if (typeof v !== 'number' || v === 0) continue;
      const lbl = RELIC_STAT_LABELS[k] || k.replace(/_/g, ' ');
      const sign = v > 0 ? '+' : '';
      const isPct = Math.abs(v) <= 2 && !Number.isInteger(v);
      pills.push(`${lbl} ${sign}${isPct ? `${Math.round(v * 100)}%` : v}`);
    }
  }
  if (Array.isArray(baseSnap.chieu) && baseSnap.chieu.length) {
    const skillNames = baseSnap.chieu
      .map((cid) => content?.skills?.get?.(cid)?.ten || content?.chieu?.get?.(cid)?.ten || cid)
      .filter(Boolean)
      .slice(0, 2);
    if (skillNames.length) pills.push(`Chiêu: ${skillNames.join(', ')}`);
  } else if (typeof baseSnap.chieu === 'string' && baseSnap.chieu) {
    const sk = content?.skills?.get?.(baseSnap.chieu)?.ten || content?.chieu?.get?.(baseSnap.chieu)?.ten || baseSnap.chieu;
    pills.push(`Chiêu: ${sk}`);
  }
  return pills;
}

function mountRelicSealPanel(el, tt) {
  const root = document.createElement('div');
  root.className = 'kalv-modal-wrap';
  el.append(root);

  const pendingSwaps = new Map(); // relicId -> { affix, tier }
  const feedbackByRelic = new Map(); // relicId -> { text, isMiss }

  const refreshAll = () => {
    try { tt.events?.emit?.('state:changed'); } catch {}
    try { tt.refresh?.(); } catch {}
  };

  const render = () => {
    root.innerHTML = '';
    const st = tt.state?.() || {};
    const meta = st.meta;
    const run = st.run;
    const content = tt.content;
    if (!meta || !content?.items) {
      const empty = document.createElement('div');
      empty.className = 'kalv-relic-rule';
      empty.textContent = 'Chưa tải được dữ liệu Tiên Lộ. Vào game hoặc tải bản lưu rồi mở lại Đạo Ấn.';
      root.append(empty);
      return;
    }

    syncRelicSealsOnStateChange(meta, run, content);
    const store = getRelicSealStore(meta);
    const allRelics = getAllRelicItems(content);
    const unlockedIds = getUnlockedRelicIds(meta, run, content);
    const carryIds = getCarryRelicIds(meta);

    let sealedCount = 0;
    let totalRolls = 0;
    for (const r of allRelics) {
      const rec = store.seals[r.id];
      if (rec?.unlocked && rec.affixId) sealedCount += 1;
      if (unlockedIds.has(r.id)) totalRolls += Number(store.rollsByRelic[r.id]) || 0;
    }

    const summary = document.createElement('div');
    summary.className = 'kalv-relic-summary';
    const curRealm = Math.max(0, Number(run?.nhanVat?.canhGioi) || 0);
    const nextReward = getRelicRollRewardForRealm(curRealm);
    summary.innerHTML = `
      <div class="kalv-relic-stat"><strong>${unlockedIds.size}/${allRelics.length}</strong><span>Dị Bảo Tiên Lộ đã mở</span></div>
      <div class="kalv-relic-stat"><strong>${sealedCount}</strong><span>Dị Bảo đã Khai Ấn</span></div>
      <div class="kalv-relic-stat"><strong>${totalRolls}</strong><span>Tổng lượt Roll tích trữ (kiếp sau +${nextReward}/món)</span></div>
    `;
    root.append(summary);

    const rule = document.createElement('div');
    rule.className = 'kalv-relic-rule';
    rule.textContent =
      'Luật Dị Bảo: Luân hồi từ Nguyên Anh (+1), Hóa Thần (+3), Luyện Hư/Đại Thừa (+5), Chân Tiên (+8), Tiên Vương (+12), Tiên Đế (+18) cộng lượt cho từng Dị Bảo đã mở (cộng dồn qua mọi kiếp). ' +
      'Chưa có ấn phải Khai Ấn trước (35%, hụt +15%, lần 4 chắc chắn 100%); đã Khai Ấn sẽ Tẩy Luyện theo bảng Nghịch Thiên và được chọn Giữ ấn cũ hoặc Đổi ấn mới áp chỉ số ngay lập tức.';
    root.append(rule);

    const list = document.createElement('div');
    list.className = 'kalv-relic-list';

    const sorted = [...allRelics].sort((a, b) => {
      const ua = unlockedIds.has(a.id) ? 0 : 1;
      const ub = unlockedIds.has(b.id) ? 0 : 1;
      if (ua !== ub) return ua - ub;
      const sa = store.seals[a.id]?.unlocked ? 0 : 1;
      const sb = store.seals[b.id]?.unlocked ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return String(a.ten || a.id).localeCompare(String(b.ten || b.id), 'vi');
    });

    for (const item of sorted) {
      const isUnlocked = unlockedIds.has(item.id);
      const isCarry = carryIds.has(item.id);
      const baseSnap = getBaseRelicSnapshot(content, item.id) || item;
      const affixKind = resolveAffixKind(baseSnap);
      const sealRec = store.seals[item.id];
      const rolls = Number(store.rollsByRelic[item.id]) || 0;
      const curAffix = sealRec?.unlocked && sealRec.affixId
        ? AFFIXES.find((a) => a.id === sealRec.affixId)
        : null;
      const curTier = curAffix ? TIERS[curAffix.tier] : null;

      const card = document.createElement('div');
      card.className = `kalv-relic-card${isUnlocked ? '' : ' is-locked'}`;

      const topRow = document.createElement('div');
      topRow.className = 'kalv-relic-top';

      // Icon gốc từ game (tt.ui.kit.itemIcon)
      const iconBox = document.createElement('div');
      iconBox.className = 'kalv-relic-icon';
      let iconMounted = false;
      try {
        if (typeof tt?.ui?.kit?.itemIcon === 'function') {
          const ico = tt.ui.kit.itemIcon({ id: String(item.id), size: 44 });
          if (ico) {
            iconBox.append(ico);
            iconMounted = true;
          }
        }
      } catch {}
      if (!iconMounted) {
        iconBox.textContent = '宝';
      }

      const mainCol = document.createElement('div');
      mainCol.className = 'kalv-relic-main';

      const head = document.createElement('div');
      head.className = 'kalv-relic-head';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'kalv-relic-title-wrap';
      const nameEl = document.createElement('span');
      nameEl.className = 'kalv-relic-name';
      nameEl.textContent = item.ten || item.id;
      titleWrap.append(nameEl);

      const kindText = RELIC_KIND_LABEL[baseSnap.loai] || baseSnap.loai || 'Dị Bảo';
      const kindTag = document.createElement('span');
      kindTag.className = 'kalv-relic-tag is-kind';
      kindTag.textContent = kindText;
      titleWrap.append(kindTag);

      if (isCarry) {
        const carryTag = document.createElement('span');
        carryTag.className = 'kalv-relic-tag is-carry';
        carryTag.textContent = 'Đang mang theo';
        titleWrap.append(carryTag);
      } else if (isUnlocked) {
        const openTag = document.createElement('span');
        openTag.className = 'kalv-relic-tag';
        openTag.textContent = 'Đã mở Tiên Lộ';
        titleWrap.append(openTag);
      } else {
        const lockTag = document.createElement('span');
        lockTag.className = 'kalv-relic-tag';
        lockTag.textContent = 'Chưa mở khóa';
        titleWrap.append(lockTag);
      }

      head.append(titleWrap);
      if (isUnlocked && affixKind) {
        const rollsBadge = document.createElement('span');
        rollsBadge.className = 'kalv-relic-rolls';
        rollsBadge.textContent = `Lượt Roll: ${rolls}`;
        head.append(rollsBadge);
      }
      mainCol.append(head);

      // Mô tả gốc & chỉ số cơ bản của Dị Bảo
      const descText = String(baseSnap.mo_ta || '').trim();
      if (descText) {
        const descEl = document.createElement('div');
        descEl.className = 'kalv-relic-desc';
        descEl.textContent = descText;
        mainCol.append(descEl);
      }
      const statPills = formatRelicBaseStats(baseSnap, content);
      if (statPills.length) {
        const statsWrap = document.createElement('div');
        statsWrap.className = 'kalv-relic-stats';
        for (const s of statPills) {
          const sp = document.createElement('span');
          sp.className = 'kalv-relic-stat-pill';
          sp.textContent = s;
          statsWrap.append(sp);
        }
        mainCol.append(statsWrap);
      }

      topRow.append(iconBox, mainCol);
      card.append(topRow);

      const body = document.createElement('div');
      body.className = 'kalv-relic-body';

      if (!affixKind) {
        const note = document.createElement('div');
        note.textContent = 'Dị Bảo đặc thù (đan dược / dị hỏa / dụng cụ) — giữ nguyên hiệu ứng gốc, không khắc Linh Ấn.';
        body.append(note);
      } else if (curAffix && curTier) {
        const line = document.createElement('div');
        line.style.display = 'flex';
        line.style.alignItems = 'center';
        line.style.gap = '6px';
        line.style.flexWrap = 'wrap';
        const pill = document.createElement('span');
        pill.className = `kalv-badge tier-${curTier.id}`;
        pill.append(createTierIconEl(curTier.id), document.createTextNode(`${curTier.label} · ${curAffix.name}`));
        const sumEl = document.createElement('span');
        sumEl.textContent = formatAffixSummary(curAffix);
        line.append(pill, sumEl);
        body.append(line);
      } else if (isUnlocked) {
        const chancePct = Math.round(getKhaiAnChance(meta, item.id) * 100);
        const fails = Number(store.pityByRelic[item.id]) || 0;
        const line = document.createElement('div');
        line.textContent = `Chưa Khai Ấn · Tỉ lệ Khai Ấn hiện tại: ${chancePct}%${fails > 0 ? ` (đã hụt ${fails}/3, lần 4 chắc chắn 100%)` : ''}`;
        body.append(line);
      } else {
        const line = document.createElement('div');
        line.textContent = 'Mở khóa Dị Bảo này trong kho Tiên Lộ để tích lũy lượt Khai Ấn khi luân hồi.';
        body.append(line);
      }

      const pending = pendingSwaps.get(item.id);
      if (pending?.affix && pending?.tier) {
        const swapBox = document.createElement('div');
        swapBox.className = 'kalv-relic-swap';
        const swapHead = document.createElement('div');
        swapHead.className = 'kalv-relic-swap-row';
        const newPill = document.createElement('span');
        newPill.className = `kalv-badge tier-${pending.tier.id}`;
        newPill.append(createTierIconEl(pending.tier.id), document.createTextNode(`Ấn mới: ${pending.tier.label} · ${pending.affix.name}`));
        const newSum = document.createElement('span');
        newSum.textContent = formatAffixSummary(pending.affix);
        swapHead.append(newPill, newSum);

        const swapBtns = document.createElement('div');
        swapBtns.className = 'kalv-relic-actions';
        const keepBtn = document.createElement('button');
        keepBtn.type = 'button';
        keepBtn.className = 'kalv-relic-btn is-secondary';
        keepBtn.textContent = 'Giữ ấn cũ';
        keepBtn.onclick = () => {
          pendingSwaps.delete(item.id);
          feedbackByRelic.set(item.id, { text: 'Đã giữ nguyên Linh Ấn hiện tại.', isMiss: false });
          render();
        };

        const applyBtn = document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.className = 'kalv-relic-btn';
        applyBtn.textContent = 'Đổi ấn mới (áp ngay)';
        applyBtn.onclick = () => {
          const res = applyRelicAffixSwap(meta, content, item.id, pending.affix.id);
          pendingSwaps.delete(item.id);
          if (res.ok) {
            feedbackByRelic.set(item.id, {
              text: `Đã đổi sang ${pending.tier.label} · ${pending.affix.name} và áp chỉ số ngay!`,
              isMiss: false,
            });
            refreshAll();
          }
          render();
        };

        swapBtns.append(applyBtn, keepBtn);
        swapBox.append(swapHead, swapBtns);
        body.append(swapBox);
      }

      if (isUnlocked && !pending) {
        const actions = document.createElement('div');
        actions.className = 'kalv-relic-actions';

        if (affixKind) {
          const actBtn = document.createElement('button');
          actBtn.type = 'button';
          actBtn.className = 'kalv-relic-btn';
          actBtn.disabled = rolls <= 0;

          if (!sealRec?.unlocked) {
            const pct = Math.round(getKhaiAnChance(meta, item.id) * 100);
            actBtn.textContent = `Khai Ấn (${pct}% · -1 lượt)`;
            actBtn.onclick = () => {
              const res = attemptKhaiAn(meta, content, item.id);
              if (!res.ok) {
                feedbackByRelic.set(item.id, { text: res.reason, isMiss: true });
              } else if (res.success) {
                feedbackByRelic.set(item.id, {
                  text: `Khai Ấn thành công! Nhận ${res.tier.label} · ${res.affix.name} (${formatAffixSummary(res.affix)}) — đã áp ngay.`,
                  isMiss: false,
                });
                refreshAll();
              } else {
                feedbackByRelic.set(item.id, {
                  text: `Khai Ấn chưa thành công — bảo hiểm tăng lên ${Math.round(res.nextChance * 100)}%.`,
                  isMiss: true,
                });
              }
              render();
            };
          } else {
            actBtn.textContent = 'Tẩy Luyện (-1 lượt)';
            actBtn.onclick = () => {
              const res = rollRelicAffixCandidate(meta, content, item.id);
              if (!res.ok) {
                feedbackByRelic.set(item.id, { text: res.reason, isMiss: true });
              } else {
                pendingSwaps.set(item.id, { affix: res.affix, tier: res.tier });
                feedbackByRelic.delete(item.id);
              }
              render();
            };
          }
          actions.append(actBtn);
        }

        const carryBtn = document.createElement('button');
        carryBtn.type = 'button';
        carryBtn.className = 'kalv-relic-btn is-secondary';
        carryBtn.textContent = isCarry ? 'Bỏ mang theo kiếp sau' : 'Mang theo kiếp sau';
        carryBtn.onclick = () => {
          const curList = Array.isArray(meta.vatTheoKiep) ? [...meta.vatTheoKiep] : [];
          const idx = curList.indexOf(item.id);
          if (idx >= 0) {
            curList.splice(idx, 1);
            meta.vatTheoKiep = curList;
            feedbackByRelic.set(item.id, {
              text: `Đã bỏ chọn mang theo ${item.ten || item.id} ở kiếp sau.`,
              isMiss: false,
            });
          } else {
            curList.push(item.id);
            meta.vatTheoKiep = curList;
            feedbackByRelic.set(item.id, {
              text: `Đã chọn mang theo ${item.ten || item.id} sang kiếp sau (đồng bộ trực tiếp kho Tiên Lộ).`,
              isMiss: false,
            });
          }
          render();
        };
        actions.append(carryBtn);
        body.append(actions);
      }

      const fb = feedbackByRelic.get(item.id);
      if (fb?.text) {
        const msg = document.createElement('div');
        msg.className = `kalv-relic-msg${fb.isMiss ? ' is-miss' : ''}`;
        msg.textContent = fb.text;
        body.append(msg);
      }

      card.append(body);
      list.append(card);
    }

    root.append(list);
  };

  render();
  const unsub = tt.subscribe?.(() => render());
  return () => {
    try { unsub?.(); } catch {}
  };
}

export const subMod = __subModQueue[0] || null;
