const __subModQueue = [];
// Khắc Ấn Linh Vận — 36 dòng 5 bậc (Linh Ấn · Huyền Văn · Đạo Vận · Thái Cổ Ấn · Hỗn Độn Ấn)
// Hỗ trợ Công pháp, Pháp khí, Phương tiện / Tọa kỵ & Túi / Nhẫn trữ vật.
import {
  MOD_ID,
  TIERS,
  AFFIXES,
  resolveAffixKind,
  rollAffix,
  buildVariantPatch,
  detectVariantMeta,
} from './lib/affixes.js';

const KEY_LIVE = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

const LOOT_SOURCES = new Set(['loot', 'encounter', 'other', 'harvest']);
const CRAFT_SOURCES = new Set(['craft']);
const SHOP_SOURCES = new Set(['shop', 'auction']);
const MAX_SAFE_VARIANTS = 1850;

function readOptionsFromMod(opts) {
  const rate = Math.max(10, Math.min(100, Number(opts?.ti_le_khac_an) || 25));
  return {
    rate,
    applyLoot: opts?.ap_dung_roi !== false,
    applyCraft: opts?.ap_dung_luyen !== false,
    applyShop: !!opts?.ap_dung_mua,
    applyMount: opts?.ap_dung_toa_ky !== false,
    applyBag: opts?.ap_dung_tru_vat !== false,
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
  if (!source || source === 'storage' || source === 'mod') return false;
  if (LOOT_SOURCES.has(source)) return cfg.applyLoot;
  if (CRAFT_SOURCES.has(source)) return cfg.applyCraft;
  if (SHOP_SOURCES.has(source)) return cfg.applyShop;
  return false;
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

    // 1. Móc nhận vật phẩm: khắc Linh Vận lên Công pháp, Pháp khí, Phương tiện & Túi trữ vật mới nhận
    mod.addItemGainHook((ctx, { id, count, source }, h) => {
      if (!shouldApplySource(source, liveCfg)) return;
      if (!id || count <= 0) return;

      // Bỏ qua biến thể mod đã khắc rồi
      if (ctx.run?.itemVariants?.[id]) return;

      const baseItem = tt.content?.items?.get?.(id);
      const kind = resolveAffixKind(baseItem);
      if (!kind || !isKindEnabled(kind, liveCfg)) return;

      // Giữ nguyên các Dị Bảo Nghịch Thiên (pham_cap 8) để không làm đổi bản sắc bảo vật độc nhất
      if (baseItem.pham_cap === 8) return;

      // Bảo vệ ngưỡng trần 2000 biến thể / kiếp của engine
      const ownedCount = Object.values(ctx.run?.itemVariants || {}).filter((v) => isOwnVariantMod(v?.mod)).length;
      if (ownedCount >= MAX_SAFE_VARIANTS) return;

      const chance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
      if (chance <= 0) return;

      const results = [];
      let created = 0;

      for (let i = 0; i < count; i++) {
        if (ownedCount + created < MAX_SAFE_VARIANTS && h.random() < chance) {
          const affix = rollAffix(h.random, kind);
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

      return created > 0 ? results : undefined;
    });

    // 2. Dọn biến thể đã bán / bỏ không còn tồn tại trong túi, kho, trang bị hay kinh mạch
    let lastCleanupYear = -Infinity;
    mod.addTickHook((ctx, _years, h) => {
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
    mod.ui.addPanel({
      id: 'linh_van_panel',
      title: 'Khắc ấn & Thống kê',
      mount(el) {
        return mountPanel(el, tt);
      },
    });

    mod.ui.addSlot('characterTab', {
      id: 'linh_van_tab',
      title: 'Linh vận',
      mount(el, ttApi) {
        return mountPanel(el, ttApi);
      },
    });
  },
});

function countOwnedByTier(tt) {
  const run = tt.state?.()?.run;
  const counts = { linh: 0, huyen: 0, dao: 0, thai_co: 0, hon_don: 0, total: 0 };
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

const KIND_LABELS = {
  all: 'Tất cả',
  gear: 'Công pháp & Pháp khí',
  mount: 'Phương tiện',
  bag: 'Trữ vật',
};

function mountPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kalv-root';
  el.append(root);

  let activeKindFilter = 'all';

  const draw = () => {
    root.replaceChildren();
    const counts = countOwnedByTier(tt);

    // Thống kê hiện có trong túi theo 5 bậc
    const stats = document.createElement('div');
    stats.className = 'kalv-stat-grid';
    for (const tier of Object.values(TIERS)) {
      const box = document.createElement('div');
      box.className = `kalv-stat-box tier-${tier.id}`;
      const num = document.createElement('div');
      num.className = `kalv-stat-num tier-${tier.id}`;
      num.textContent = String(counts[tier.id] || 0);
      const lbl = document.createElement('div');
      lbl.className = 'kalv-stat-label';
      lbl.textContent = tier.label;
      box.append(num, lbl);
      stats.append(box);
    }
    root.append(stats);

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
    );
    root.append(cfgCard);

    // Kho 36 dòng Linh Vận (5 bậc) có lọc nhóm
    const codex = document.createElement('div');
    codex.className = 'kalv-card';
    codex.append(
      kit.text({ text: `Kho ${AFFIXES.length} dòng Linh Vận · 5 bậc`, variant: 'heading' }),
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
    codex.append(filterBar);

    const list = document.createElement('div');
    list.className = 'kalv-affix-list';
    const filtered = activeKindFilter === 'all'
      ? AFFIXES
      : AFFIXES.filter((a) => a.kind === activeKindFilter);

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
      badge.textContent = `${tier.label} · ×${tier.priceMult}`;
      top.append(title, badge);

      const desc = document.createElement('div');
      desc.className = 'kalv-meta';
      desc.textContent = a.summary;

      item.append(top, desc);
      list.append(item);
    }
    codex.append(list);
    root.append(codex);
  };

  draw();
  return tt.subscribe(draw);
}

export const subMod = __subModQueue[0] || null;
