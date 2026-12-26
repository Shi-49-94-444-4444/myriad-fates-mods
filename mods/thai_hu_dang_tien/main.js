// Thái Hư Đăng Tiên Lục — Đại mở rộng Luyện Hư · Hợp Thể · Đại Thừa + Mật cảnh Thái Hư + Bộ ảnh & hiệu ứng
import {
  INTENT_VIEN_MAN_TIER,
  REALM_PROFILES,
  getRealmTierProfile,
  computeRealmSheetBonus,
  computeRealmDamageMult,
  computeRealmSupportMult,
  checkVoidBreakthroughGate,
} from './lib/realm_laws.js';

const MOD_ID = 'thai_hu_dang_tien';
const KEY_LIVE = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

export const UPGRADED_ZONES = [
  { id: 'hoang:4', ten: 'Thất Xà Nguyên', tier: 6, realmName: 'Luyện Hư', bossHint: 'Hư Không Kim Điêu · Thái Hư Huyền Giao' },
  { id: 'hoang:9', ten: 'Thần Sương Dã', tier: 6, realmName: 'Luyện Hư', bossHint: 'Hư Không Kim Điêu · Thái Hư Huyền Giao' },
  { id: 'yeu:4:sao:351', ten: 'Lang Sào', tier: 6, realmName: 'Luyện Hư', bossHint: 'Yêu thú Luyện Hư · Lục Giai Yêu Đan' },
  { id: 'hoang:34', ten: 'Băng Lang Uyên', tier: 7, realmName: 'Hợp Thể', bossHint: 'Hợp Đạo Thạch Tượng · Hỗn Nguyên Cự Viên' },
  { id: 'hoang:46', ten: 'Đao Bình Nguyên', tier: 7, realmName: 'Hợp Thể', bossHint: 'Hợp Đạo Thạch Tượng · Hỗn Nguyên Cự Viên' },
  { id: 'yeu:28:sao:20604', ten: 'U Lang Huyệt', tier: 7, realmName: 'Hợp Thể', bossHint: 'Yêu thú Hợp Thể · Thất Giai Yêu Đan' },
  { id: 'hoang:51', ten: 'Hàn Lang Nguyên', tier: 8, realmName: 'Đại Thừa', bossHint: 'Thừa Thiên Cổ Loan · Thái Sơ Lôi Long' },
  { id: 'yeu:1:sao:122', ten: 'Đoạn Tinh Động', tier: 8, realmName: 'Đại Thừa', bossHint: 'Yêu thú Đại Thừa · Bát Giai Yêu Đan' },
  { id: 'yeu:34:sao:20470', ten: 'Mê Xà Sào', tier: 8, realmName: 'Đại Thừa', bossHint: 'Yêu thú Đại Thừa · Bát Giai Yêu Đan' },
];

const ZONE_BY_ID = new Map(UPGRADED_ZONES.map((z) => [z.id, z]));

const ITEM_ART_MAP = [
  'yeu_dan_6', 'yeu_dan_7', 'yeu_dan_8',
  'pha_hu_dan', 'hop_dao_dan', 'dai_thua_tien_dan',
  'tu_linh_dan', 'cuu_chuyen_dan', 'hu_khong_linh_chi', 'hop_dao_tien_lien',
  'dan_lo_hu', 'dan_lo_hop', 'dp_pha_hu', 'dp_hop_dao', 'dp_dai_thua',
  'thai_hu_gioi_chi', 'thai_hu_chu',
  'thai_hu_tam_kinh', 'pha_khong_kiem_quyet', 'hu_khong_kiem', 'van_hu_ngoc_boi',
  'hon_nguyen_dao_quyet', 'thien_loi_chan_phap', 'hop_thien_dao', 'tu_phu_tran_an',
  'dai_thua_chan_kinh', 'thai_so_diet_than_quyet', 'thua_thien_chien_kich', 'van_dao_lien_dai',
];

const ENEMY_ART_MAP = [
  'hu_khong_kim_dieu', 'thai_hu_huyen_giao',
  'hop_dao_thach_tuong', 'hon_nguyen_cu_vien',
  'thua_thien_co_loan', 'thai_so_loi_long',
  'thien_kiep_loi_tuong', 'thai_hu_co_ma',
];

function readOpts(opts) {
  return {
    requireIntent: opts?.yeu_cau_y_canh !== false,
    upgradeZones: opts?.nang_cap_vung_hiem !== false,
    enableRealmPerks: opts?.bat_dac_quyen_canh_gioi !== false,
  };
}

function loadLiveCfg(opts) {
  const fromOpts = readOpts(opts);
  const snap = JSON.stringify(fromOpts);
  try {
    const prev = localStorage.getItem(KEY_OPTS_SNAP);
    if (prev !== snap) {
      localStorage.setItem(KEY_OPTS_SNAP, snap);
      localStorage.setItem(KEY_LIVE, snap);
      return fromOpts;
    }
    const saved = JSON.parse(localStorage.getItem(KEY_LIVE) || 'null');
    if (saved && typeof saved === 'object') return { ...fromOpts, ...saved };
  } catch {}
  return fromOpts;
}

function saveLiveCfg(next) {
  try { localStorage.setItem(KEY_LIVE, JSON.stringify(next)); } catch {}
}

function findSlotForPlace(world, placeId) {
  if (!world) return '';
  if (typeof world.hasSlot === 'function' && world.hasSlot(placeId)) return placeId;
  const slots = Array.isArray(world.slots) ? world.slots : [];
  for (const s of slots) {
    if (!s || typeof s !== 'object') continue;
    if (s.id === placeId || s.dia_danh === placeId || s.diaDanh === placeId) return s.id;
  }
  return '';
}

function getPlayerIntent(tt, nv) {
  try {
    return nv ? tt.core?.['progress/intent']?.activeIntent?.(nv) : null;
  } catch {
    return null;
  }
}

function doesSkillMatchIntent(intentKey, skill) {
  if (!intentKey || !skill) return false;
  if (Array.isArray(skill.elements) && skill.elements.includes(intentKey)) return true;
  if (intentKey === 'the' && skill.body) return true;
  return false;
}

function registerSecretRealmPainter(tt) {
  if (!tt.mapgen?.setPainter) return;
  try {
    tt.mapgen.setPainter('thai_hu_painter', {
      ground(g, map) {
        // Vẽ các vết nứt hư không màu lam tím ẩn dưới nền cổ chiến trường
        g.save();
        g.strokeStyle = 'rgba(78, 127, 168, 0.24)';
        g.lineWidth = 1.4;
        for (const p of map.points(140)) {
          if (p.r < 0.45) continue;
          g.beginPath();
          g.moveTo(p.x - 18 * p.r, p.y - 6);
          g.lineTo(p.x, p.y + 4 * p.r);
          g.lineTo(p.x + 22 * p.r, p.y - 8);
          g.stroke();
        }
        g.restore();
      },
      air(g, map) {
        // Bụi linh quang vàng - lam trôi chậm trong không gian Thái Hư
        g.save();
        const flies = map.fly(48, { speed: 14, angle: 28, sway: 12 });
        for (const f of flies) {
          const alpha = 0.25 + 0.35 * Math.abs(Math.sin(map.time * 1.4 + f.r * 9));
          g.fillStyle = f.r > 0.5
            ? `rgba(194, 138, 30, ${alpha.toFixed(2)})`
            : `rgba(104, 156, 204, ${alpha.toFixed(2)})`;
          g.beginPath();
          g.arc(f.x, f.y, 1.5 + f.r * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      },
    });
  } catch {}
}

let cfg = readOpts({});

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  boot(tt, mod) {
    cfg = loadLiveCfg(mod.options);

    // 1. Đăng ký toàn bộ bộ ảnh công bút vật phẩm & ảnh thủy mặc yêu thú của mod
    if (tt.assets?.set && typeof mod.assetUrl === 'function') {
      for (const slug of ITEM_ART_MAP) {
        tt.assets.set('item', `item.${MOD_ID}_${slug}`, mod.assetUrl(`img/items/${slug}.svg`));
      }
      for (const slug of ENEMY_ART_MAP) {
        tt.assets.set('enemy', `enemy.${MOD_ID}_${slug}`, mod.assetUrl(`img/enemies/${slug}.svg`));
      }
    }

    // 2. Đăng ký họa sĩ bản đồ cho Mật cảnh «Thái Hư Cổ Chiến Trường»
    registerSecretRealmPainter(tt);

    // 3. Cân bằng các bảng theo cảnh giới cho tầng 6–8
    mod.setBalance({
      'combat.ENEMY_BASE_STAT.6': 36,
      'combat.ENEMY_BASE_STAT.7': 42,
      'combat.ENEMY_BASE_STAT.8': 50,
      'combat.ENEMY_PHYSIQUE.thuong.6': 72,
      'combat.ENEMY_PHYSIQUE.thuong.7': 95,
      'combat.ENEMY_PHYSIQUE.thuong.8': 125,
      'combat.ENEMY_PHYSIQUE.tinh_anh.6': 86,
      'combat.ENEMY_PHYSIQUE.tinh_anh.7': 112,
      'combat.ENEMY_PHYSIQUE.tinh_anh.8': 148,
      'combat.ENEMY_PHYSIQUE.boss.6': 105,
      'combat.ENEMY_PHYSIQUE.boss.7': 138,
      'combat.ENEMY_PHYSIQUE.boss.8': 180,
      'cultivation.DAN_DIEN.6': 24,
      'cultivation.DAN_DIEN.7': 34,
      'cultivation.DAN_DIEN.8': 48,
      'cultivation.QI_SENSE_BY_REALM.6': 1.8,
      'cultivation.QI_SENSE_BY_REALM.7': 2.1,
      'cultivation.QI_SENSE_BY_REALM.8': 2.5,
      'breakthrough.REALM_BREAKTHROUGH_BASE.6': 0.06,
      'breakthrough.REALM_BREAKTHROUGH_BASE.7': 0.04,
      'breakthrough.REALM_BREAKTHROUGH_BASE.8': 0.025,
      'familiar.NPC_SENSE_BY_REALM.6': 36,
      'familiar.NPC_SENSE_BY_REALM.7': 42,
      'familiar.NPC_SENSE_BY_REALM.8': 50,
    });

    // 4. Đẩy 9 hiểm địa hoang dã / yêu sào lên tầng 6–8
    if (cfg.upgradeZones) {
      for (const z of UPGRADED_ZONES) {
        try { mod.setTier(z.id, z.tier); } catch {}
      }
    }

    // 5. Đặc quyền cơ chế riêng cho từng cảnh giới 6 / 7 / 8
    const curNv = () => tt.state?.()?.run?.nhanVat;

    mod.modify('playerSheet', ({ value }) => {
      if (!cfg.enableRealmPerks) return value;
      const nv = curNv();
      if (!nv || (nv.canhGioi || 0) < 6) return value;
      const intent = getPlayerIntent(tt, nv);
      return computeRealmSheetBonus(nv.canhGioi, intent?.tier || 0, value);
    });

    mod.modify('damage', ({ attacker, target, skill, value }) => {
      if (!cfg.enableRealmPerks) return value;
      const nv = curNv();
      if (!nv || (nv.canhGioi || 0) < 6) return value;
      const attackerIsPlayer = attacker?.ma === 'ta';
      const targetIsPlayer = target?.ma === 'ta';
      if (!attackerIsPlayer && !targetIsPlayer) return value;
      const intent = getPlayerIntent(tt, nv);
      // Ước lượng cảnh giới địch từ trận hiện tại (nếu có)
      const tran = tt.state?.()?.run?.tran;
      const otherCode = attackerIsPlayer ? target?.ma : attacker?.ma;
      const foe = (tran?.dich || []).find((u) => u.ma === otherCode);
      const enemyRealm = foe?.canhGioi ?? 0;
      const mult = computeRealmDamageMult({
        playerRealm: nv.canhGioi,
        attackerIsPlayer,
        enemyRealm,
        intentMatchesSkill: doesSkillMatchIntent(intent?.key, skill),
      });
      return Math.max(0, value * mult);
    });

    mod.modify('shieldAmount', ({ target, value }) => {
      if (!cfg.enableRealmPerks || target?.ma !== 'ta') return value;
      const cg = curNv()?.canhGioi || 0;
      return cg >= 6 ? value * computeRealmSupportMult(cg, 'shield') : value;
    });

    mod.modify('healAmount', ({ target, value }) => {
      if (!cfg.enableRealmPerks || target?.ma !== 'ta') return value;
      const cg = curNv()?.canhGioi || 0;
      return cg >= 6 ? value * computeRealmSupportMult(cg, 'heal') : value;
    });

    mod.modify('effectChance', ({ attacker, value }) => {
      if (!cfg.enableRealmPerks || attacker?.ma !== 'ta') return value;
      const cg = curNv()?.canhGioi || 0;
      if (cg < 6) return value;
      return Math.max(0, Math.min(1, value + computeRealmSupportMult(cg, 'effect')));
    });

    mod.modify('spiritQi', ({ value }) => {
      if (!cfg.enableRealmPerks) return value;
      const cg = curNv()?.canhGioi || 0;
      return cg >= 6 ? value * computeRealmSupportMult(cg, 'spiritQi') : value;
    });

    mod.modify('fogRadius', ({ value }) => {
      if (!cfg.enableRealmPerks) return value;
      const cg = curNv()?.canhGioi || 0;
      return cg >= 6 ? value * computeRealmSupportMult(cg, 'fog') : value;
    });

    // 6. Cửa ải Ý cảnh Viên mãn khi bước từ Hóa Thần (5) lên Luyện Hư (6)
    mod.modify('breakthroughBlock', ({ realmFrom, npc, value }) => {
      if (value) return value;
      const nv = curNv();
      const intent = getPlayerIntent(tt, nv);
      return checkVoidBreakthroughGate({
        realmFrom,
        isNpc: !!npc,
        requireIntent: cfg.requireIntent,
        intentTier: intent?.tier || 0,
      });
    });

    // 7. Sắc thái hiển thị: dòng đặc quyền ở bảng Nhân vật, văn đột phá & nhật ký chiến đấu
    mod.modify('characterStats', ({ value }) => {
      if (!cfg.enableRealmPerks || !Array.isArray(value)) return value;
      const profile = getRealmTierProfile(curNv()?.canhGioi);
      if (!profile) return value;
      return [...value, { key: 'thdt_law', label: 'Pháp tắc cảnh giới', value: profile.badge }];
    });

    mod.modify('breakthroughSummary', ({ realmTo, value }) => {
      const lines = Array.isArray(value) ? [...value] : [];
      if (realmTo === 6) {
        lines.push('Nguyên Thần hóa hư hòa vào thiên địa nguyên khí — chính thức mở khóa «Phản Hư Nguyên Khí».');
      } else if (realmTo === 7) {
        lines.push('Nhục thân và Nguyên Thần quy nhất, sau lưng ngưng tụ hư ảnh — mở khóa «Pháp Tướng Thiên Địa».');
      } else if (realmTo === 8) {
        lines.push('Tiểu Thiên Địa trong đan điền tự thành, một niệm điều động pháp tắc — mở khóa «Uy Áp Nhất Giới».');
      }
      return lines;
    });

    mod.modify('mapTooltip', ({ slot, diaDanh, value }) => {
      if (!cfg.upgradeZones) return value;
      const world = tt.game?.env?.world;
      const resolvedDd = diaDanh || (slot && world?.hasSlot?.(slot) ? world.slot(slot)?.dia_danh : '');
      const hit = ZONE_BY_ID.get(resolvedDd) || ZONE_BY_ID.get(slot);
      if (!hit) return value;
      const lines = Array.isArray(value) ? value : [];
      return [...lines, `Thái Hư Đăng Tiên · Hiểm địa tầng ${hit.tier} (${hit.realmName})`];
    });
  },

  ready(tt, mod) {
    mod.ui.addPanel({
      id: 'thai_hu_panel',
      title: 'Thái Hư Đăng Tiên Lục',
      mount(el) {
        return mountPanel(el, tt);
      },
    });

    // Gắn ngay trong màn Nhân vật -> Mod -> Đăng Tiên
    mod.ui.addSlot('characterTab', {
      id: 'thai_hu_tab',
      title: 'Đăng Tiên',
      mount(el, ttApi) {
        return mountPanel(el, ttApi);
      },
    });

    // Gắn nhắc hiểm địa tầng 6-8 hoặc lối vào Mật cảnh Thái Hư ngay trong khung Vào Nơi Chốn (placeInfo)
    mod.ui.addSlot('placeInfo', {
      id: 'thai_hu_place',
      title: 'Thái Hư Đăng Tiên',
      mount(el, ttApi) {
        const run = ttApi.state?.()?.run;
        const curSlot = run?.viTri || '';
        const world = ttApi.game?.env?.world;
        const info = (curSlot && world?.hasSlot?.(curSlot)) ? world.info?.(curSlot) : null;
        const dd = (curSlot && world?.hasSlot?.(curSlot)) ? world.slot(curSlot)?.dia_danh : '';
        const zone = cfg.upgradeZones ? (ZONE_BY_ID.get(dd) || ZONE_BY_ID.get(curSlot)) : null;
        const isCave = info?.diaDanh?.loai === 'dong_phu' || info?.loai === 'dong_phu';
        const det = el.closest('details');
        if (!zone && !isCave) {
          if (det) det.hidden = true;
          return;
        }
        if (det) det.hidden = false;
        const box = document.createElement('div');
        box.className = 'thdt-meta';
        if (zone) {
          box.textContent = `Hiểm địa tầng ${zone.tier} (${zone.realmName}): xuất hiện ${zone.bossHint}.`;
        } else {
          const cg = run?.nhanVat?.canhGioi || 0;
          box.textContent = cg >= 5
            ? 'Mật cảnh «Thái Hư Cổ Chiến Trường» có thể mở ngay từ Động phủ này (hồi 10 năm) để săn Linh Dược Thái Cổ và boss Thái Hư Cổ Ma.'
            : 'Từ cảnh giới Hóa Thần trở lên có thể mở lối vào Mật cảnh «Thái Hư Cổ Chiến Trường» ngay tại Động phủ này.';
        }
        el.append(box);
      },
    });

    // Hiện phù hiệu Pháp tắc cảnh giới 6-8 ở đầu màn chiến đấu (combatTop)
    mod.ui.addSlot('combatTop', {
      id: 'thai_hu_combat_law',
      mount(el, ttApi) {
        if (!cfg.enableRealmPerks) return;
        const nv = ttApi.state?.()?.run?.nhanVat;
        const prof = getRealmTierProfile(nv?.canhGioi);
        if (!prof) return;
        const pill = document.createElement('div');
        pill.className = `thdt-combat-pill is-r${nv.canhGioi}`;
        pill.textContent = `${prof.ten} · ${prof.badge}`;
        el.append(pill);
      },
    });
  },
});

function mountPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'thdt-root';
  el.append(root);

  const draw = () => {
    root.replaceChildren();
    const run = tt.state?.()?.run;
    const nv = run?.nhanVat;
    const world = tt.game?.env?.world;

    // 1. Bảng trạng thái hiện tại
    const banner = document.createElement('div');
    const cg = nv?.canhGioi || 0;
    banner.className = `thdt-banner${cg === 7 ? ' is-r7' : cg >= 8 ? ' is-r8' : ''}`;
    if (!nv) {
      banner.textContent = 'Đang ở ngoài kiếp. 3 cảnh giới (Luyện Hư · Hợp Thể · Đại Thừa), 3 Bộ trang bị cao phẩm và Mật cảnh Thái Hư Cổ Chiến Trường đã sẵn sàng.';
    } else {
      const intentMod = tt.core?.['progress/intent'];
      const active = getPlayerIntent(tt, nv);
      const intentText = active
        ? `${intentMod?.intentName?.(active.key) || active.key} · ${intentMod?.intentTierName?.(active.tier) || `tầng ${active.tier}`}`
        : 'Chưa khai mở Ý cảnh';
      const prof = getRealmTierProfile(cg);
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.textContent = prof
        ? `Đang kích hoạt đặc quyền: ${prof.ten} — ${prof.title}`
        : `Cảnh giới tầng ${cg} · Ý cảnh: ${intentText}`;
      const subEl = document.createElement('div');
      subEl.className = 'thdt-meta';
      subEl.textContent = prof
        ? `Ý cảnh hiện tại: ${intentText} · Mật cảnh «Thái Hư Cổ Chiến Trường» có thể mở từ Động phủ (từ Hóa Thần trở lên).`
        : (!cfg.requireIntent || (active && active.tier >= INTENT_VIEN_MAN_TIER))
          ? 'Điều kiện Ý cảnh lên Luyện Hư: Đã đạt (hoặc đang tắt yêu cầu). Có thể vào Mật cảnh Thái Hư ở Động phủ từ Hóa Thần.'
          : 'Điều kiện lên Luyện Hư: Cần rèn Ý cảnh lên Viên mãn (tầng 4).';
      banner.append(titleEl, subEl);
    }
    root.append(banner);

    // 2. Công tắc nhanh
    const optCard = document.createElement('div');
    optCard.className = 'thdt-card';
    optCard.append(
      kit.text({ text: 'Tùy chỉnh cơ chế Đăng Tiên', variant: 'heading' }),
      kit.toggle({
        label: 'Bật đặc quyền riêng của Luyện Hư / Hợp Thể / Đại Thừa',
        checked: cfg.enableRealmPerks,
        onChange: (on) => {
          cfg = { ...cfg, enableRealmPerks: on };
          saveLiveCfg(cfg);
          tt.ui.toast(on ? 'Đã bật đặc quyền cảnh giới 6–8' : 'Đã tạm tắt đặc quyền cảnh giới 6–8');
          draw();
        },
      }),
      kit.toggle({
        label: 'Yêu cầu Ý cảnh Viên mãn (tầng 4) để bước từ Hóa Thần lên Luyện Hư',
        checked: cfg.requireIntent,
        onChange: (on) => {
          cfg = { ...cfg, requireIntent: on };
          saveLiveCfg(cfg);
          draw();
        },
      }),
    );
    root.append(optCard);

    // 3. Chi tiết đặc quyền 3 cảnh giới & 3 Bộ trang bị
    const roadCard = document.createElement('div');
    roadCard.className = 'thdt-card';
    roadCard.append(kit.text({ text: 'Đặc Quyền 3 Cảnh Giới & Bộ Trang Bị Cao Phẩm', variant: 'heading' }));
    for (const idx of [6, 7, 8]) {
      const p = REALM_PROFILES[idx];
      const box = document.createElement('div');
      box.className = `thdt-realm-box is-r${idx}${cg === idx ? ' is-current' : ''}`;
      const top = document.createElement('div');
      top.className = 'thdt-row';
      const title = document.createElement('strong');
      title.textContent = `Cảnh giới ${idx}: ${p.ten} — ${p.title}`;
      const badge = document.createElement('span');
      badge.className = `thdt-tag t${idx}`;
      badge.textContent = `${p.pham} · Thọ ${p.tho}`;
      top.append(title, badge);

      const meta = document.createElement('div');
      meta.className = 'thdt-meta';
      meta.textContent = `Đan đột phá: ${p.dan} · Yêu đan: ${p.yeuDan}`;

      const ul = document.createElement('ul');
      ul.className = 'thdt-perk-list';
      for (const line of p.perks) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.append(li);
      }
      box.append(top, meta, ul);
      roadCard.append(box);
    }
    root.append(roadCard);

    // 4. 9 Hiểm địa săn yêu thú tầng 6–8 & lối vào Mật cảnh
    if (cfg.upgradeZones) {
      const zoneCard = document.createElement('div');
      zoneCard.className = 'thdt-card';
      zoneCard.append(
        kit.text({ text: '9 Hiểm Địa Tầng 6–8 & Mật Cảnh Thái Hư Cổ Chiến Trường', variant: 'heading' }),
        kit.text({
          text: 'Mật cảnh «Thái Hư Cổ Chiến Trường» mở ngay trong Động phủ từ Hóa Thần (hồi 10 năm), chứa Linh Dược Thái Cổ, Kiếm Trủng và boss Thái Hư Cổ Ma.',
          variant: 'muted',
          size: 'sm',
        }),
      );
      for (const z of UPGRADED_ZONES) {
        const zRow = document.createElement('div');
        zRow.className = 'thdt-zone-row';
        const left = document.createElement('div');
        left.className = 'thdt-zone-info';
        const head = document.createElement('div');
        const tag = document.createElement('span');
        tag.className = `thdt-tag t${z.tier}`;
        tag.textContent = `Tầng ${z.tier}`;
        const nm = document.createElement('strong');
        nm.style.marginLeft = '6px';
        nm.textContent = `${z.ten} (${z.realmName})`;
        head.append(tag, nm);
        const sub = document.createElement('div');
        sub.className = 'thdt-meta';
        sub.textContent = z.bossHint;
        left.append(head, sub);

        const slotId = findSlotForPlace(world, z.id);
        zRow.append(left);
        if (nv && slotId) {
          zRow.append(
            kit.button({
              text: 'Khởi hành',
              kind: 'flat',
              size: 'xs',
              onClick: () => {
                try {
                  tt.game.travelTo(slotId);
                  tt.ui.toast(`Đang khởi hành tới ${z.ten} (tầng ${z.tier})`);
                } catch (e) {
                  tt.ui.toast(`Chưa thể đi ngay: ${e?.message || e}`);
                }
              },
            }),
          );
        }
        zoneCard.append(zRow);
      }
      root.append(zoneCard);
    }
  };

  draw();
  return tt.subscribe(draw);
}
