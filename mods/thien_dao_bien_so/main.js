// Thiên Đạo Biến Số — Chu Kỳ Linh Khí Đại Lục & Chế Độ Nhất Kiếp Thành Tiên (100% Stable Layer)

const MOD_ID = 'thien_dao_bien_so';
const KEY_CFG = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

const ERAS = {
  phuc_to: {
    id: 'phuc_to',
    cls: 'is-boom',
    ten: 'Linh Khí Phục Tô',
    moTa: 'Địa mạch dâng tràn linh khí. Tu luyện và đột phá thuận lợi hơn, vật hiếm dễ xuất hiện hơn, nhưng yêu thú khắp nơi cũng cường thịnh thêm.',
    qiMult: 1.35,
    dpAdd: 0.06,
    dropMult: 1.25,
    enemyMult: 1.12,
    priceMult: 0.95,
  },
  binh_hoa: {
    id: 'binh_hoa',
    cls: 'is-normal',
    ten: 'Thiên Đạo Bình Hòa',
    moTa: 'Âm dương điều hòa, linh khí và quy luật vận hành đúng như thường lệ.',
    qiMult: 1,
    dpAdd: 0,
    dropMult: 1,
    enemyMult: 1,
    priceMult: 1,
  },
  mat_phap: {
    id: 'mat_phap',
    cls: 'is-drought',
    ten: 'Mạt Pháp Thời Đại',
    moTa: 'Linh khí suy kiệt, đột phá khó hơn và vật hiếm khan hơn khiến giá thị trường tăng nhẹ; đổi lại yêu thú phần nào suy yếu.',
    qiMult: 0.7,
    dpAdd: -0.05,
    dropMult: 0.85,
    enemyMult: 0.9,
    priceMult: 1.15,
  },
};

function loadLiveCfg(opts) {
  const def = {
    batChuKy: opts?.bat_chu_ky !== false,
    chuKyNam: Math.max(20, Number(opts?.chu_ky_nam) || 100),
    nhatKiep: !!opts?.nhat_kiep_thanh_tien,
  };
  const snap = JSON.stringify(def);
  try {
    const prevSnap = localStorage.getItem(KEY_OPTS_SNAP);
    if (prevSnap !== snap) {
      localStorage.setItem(KEY_OPTS_SNAP, snap);
      localStorage.setItem(KEY_CFG, snap);
      return def;
    }
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    if (raw && typeof raw === 'object') return { ...def, ...raw };
  } catch {}
  return def;
}

function saveLiveCfg(cfg) {
  try { localStorage.setItem(KEY_CFG, JSON.stringify(cfg)); } catch {}
}

let cfg = loadLiveCfg({});

export function getEraInfo(run) {
  if (!cfg.batChuKy) {
    return { era: ERAS.binh_hoa, yearsLeft: 0, cycleLen: cfg.chuKyNam, active: false };
  }
  const start = run?.namBatDau || 1000;
  const now = run?.nam || start;
  const cycle = Math.max(20, cfg.chuKyNam || 100);
  const pos = (((now - start) % cycle) + cycle) % cycle;
  const t1 = Math.round(cycle * 0.4); // 0..40%: Phục Tô
  const t2 = Math.round(cycle * 0.75); // 40..75%: Bình Hòa · 75..100%: Mạt Pháp

  if (pos < t1) return { era: ERAS.phuc_to, yearsLeft: t1 - pos, cycleLen: cycle, active: true };
  if (pos < t2) return { era: ERAS.binh_hoa, yearsLeft: t2 - pos, cycleLen: cycle, active: true };
  return { era: ERAS.mat_phap, yearsLeft: cycle - pos, cycleLen: cycle, active: true };
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  boot(tt, mod) {
    cfg = loadLiveCfg(mod.options);

    const curEra = () => {
      if (tt.phase !== 'ready') return ERAS.binh_hoa;
      try {
        return getEraInfo(tt.state?.()?.run).era;
      } catch {
        return ERAS.binh_hoa;
      }
    };

    // 1. Linh khí đại lục
    mod.modify('spiritQi', ({ value }) => {
      try {
        let v = value * curEra().qiMult;
        if (cfg.nhatKiep) v *= 1.25;
        return Number.isFinite(v) && v >= 0 ? v : value;
      } catch { return value; }
    });

    // 2. Tỉ lệ đột phá
    mod.modify('breakthroughChance', ({ value }) => {
      try {
        let v = value + curEra().dpAdd;
        if (cfg.nhatKiep) v += 0.12;
        return Number.isFinite(v) ? Math.max(0.01, Math.min(1, v)) : value;
      } catch { return value; }
    });

    // 3. Tỉ lệ rơi đồ hiếm
    mod.modify('dropChance', ({ value }) => {
      try {
        let v = value * curEra().dropMult;
        if (cfg.nhatKiep) v *= 1.5;
        return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : value;
      } catch { return value; }
    });

    // 4. Giá mua bán khi Mạt Pháp / Phục Tô
    mod.modify('price', ({ value }) => {
      try {
        const v = Math.max(1, value * curEra().priceMult);
        return Number.isFinite(v) ? v : value;
      } catch { return value; }
    });

    // 5. Sức mạnh kẻ địch theo Chu kỳ Linh khí
    mod.modify('enemySheet', ({ ally, value }) => {
      try {
        if (ally) return value;
        const m = curEra().enemyMult;
        if (m === 1) return value;
        return {
          ...value,
          maxHp: Math.max(1, Math.round((value.maxHp || 1) * m)),
          spellPower: Math.max(0, Math.round((value.spellPower || 0) * m)),
        };
      } catch { return value; }
    });

    // 6. Chế độ Nhất Kiếp Thành Tiên: cước lực ×2 & thêm +1 ô kinh mạch mỗi tiểu cảnh
    mod.modify('travelDistance', ({ value }) => (cfg.nhatKiep ? value * 0.5 : value));
    mod.modify('extraMeridianSlots', ({ value }) => (cfg.nhatKiep ? value + 1 : value));
  },

  ready(tt, mod) {
    let lastEraId = null;

    // Dock hiện Thiên Thời ngay trên nút Mod
    const dock = mod.ui.addDock({
      id: 'thien_thoi',
      title: 'Thiên thời',
      mount(el) {
        const draw = () => {
          const run = tt.state?.()?.run;
          const info = getEraInfo(run);
          if (!info.active && !cfg.nhatKiep) {
            el.textContent = 'Thiên đạo tĩnh lặng (đang tắt)';
          } else if (info.active) {
            el.textContent = `${info.era.ten} · còn ~${info.yearsLeft} năm${cfg.nhatKiep ? ' · Nhất Kiếp' : ''}`;
          } else {
            el.textContent = 'Chế độ Nhất Kiếp Thành Tiên đang bật';
          }
        };
        draw();
        return tt.subscribe(draw);
      },
    });

    tt.subscribe((st) => {
      const run = st?.run;
      if (!run) return;
      const info = getEraInfo(run);
      dock.setValue(info.active ? info.era.ten : (cfg.nhatKiep ? 'Nhất Kiếp' : 'Tắt'));
      if (info.active && lastEraId && lastEraId !== info.era.id) {
        tt.ui.toast(`Thiên thời chuyển sang «${info.era.ten}»!`);
      }
      lastEraId = info.era.id;
    });

    // Bảng điều khiển trong nút Mod
    mod.ui.addPanel({
      id: 'bien_so_panel',
      title: 'Thiên Đạo Biến Số',
      mount(el) {
        const kit = tt.ui.kit;
        const root = document.createElement('div');
        root.className = 'tdbs-root';
        el.append(root);

        const draw = () => {
          root.replaceChildren();
          const run = tt.state?.()?.run;
          const info = getEraInfo(run);

          // Khối trạng thái hiện tại
          const eraBox = document.createElement('div');
          eraBox.className = `tdbs-era ${info.era.cls}`;
          const t = document.createElement('div');
          t.className = 'tdbs-era-title';
          t.textContent = info.active
            ? `${info.era.ten} (còn ~${info.yearsLeft} năm nữa chuyển kỳ)`
            : 'Chu kỳ Linh khí đang tạm tắt';
          const d = document.createElement('div');
          d.textContent = info.active ? info.era.moTa : 'Bật Chu Kỳ Linh Khí bên dưới để kích hoạt vòng xoay Phục Tô / Bình Hòa / Mạt Pháp.';
          eraBox.append(t, d);
          root.append(eraBox);

          // Khối tùy chỉnh
          const c = document.createElement('div');
          c.className = 'tdbs-card';
          c.append(
            kit.text({ text: 'Bật / Tắt Biến Số (Áp dụng ngay lập tức)', variant: 'heading' }),
            kit.toggle({
              label: 'Chu Kỳ Linh Khí Đại Lục (Phục Tô · Bình Hòa · Mạt Pháp)',
              checked: !!cfg.batChuKy,
              onChange: (on) => {
                cfg.batChuKy = on;
                saveLiveCfg(cfg);
                draw();
              },
            }),
            kit.select({
              prefix: 'Độ dài 1 chu kỳ',
              value: String(cfg.chuKyNam),
              options: [
                { value: '50', label: '50 năm (biến đổi nhanh)' },
                { value: '100', label: '100 năm (cân bằng)' },
                { value: '150', label: '150 năm (trường kỳ)' },
              ],
              onChange: (v) => {
                cfg.chuKyNam = Number(v) || 100;
                saveLiveCfg(cfg);
                draw();
              },
            }),
            kit.toggle({
              label: 'Chế Độ Nhất Kiếp Thành Tiên (Đi đường ×2 · Đột phá +12% · Rơi hiếm ×1,5 · +1 ô kinh mạch)',
              checked: !!cfg.nhatKiep,
              onChange: (on) => {
                cfg.nhatKiep = on;
                saveLiveCfg(cfg);
                tt.ui.toast(on ? 'Đã bật Chế Độ Nhất Kiếp Thành Tiên' : 'Đã tắt Nhất Kiếp Thành Tiên');
                draw();
              },
            }),
          );
          root.append(c);
        };

        draw();
        return tt.subscribe(draw);
      },
    });
  },
});
