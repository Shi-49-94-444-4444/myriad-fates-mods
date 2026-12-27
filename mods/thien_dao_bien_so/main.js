// Thiên Đạo Biến Số — Chu Kỳ Linh Khí Đại Lục & Chế Độ Nhất Kiếp Thành Tiên (100% Stable Layer)

const MOD_ID = 'thien_dao_bien_so';
const KEY_CFG = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

const ICON_CYCLE_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 11a8 8 0 0 0-14.3-4.8"/><path d="M4 4v5h5"/>' +
  '<path d="M4 13a8 8 0 0 0 14.3 4.8"/><path d="M20 20v-5h-5"/>' +
  '<circle cx="12" cy="12" r="2"/>' +
  '</svg>';

function mountTopHudNavButton({ id, order, label, tip, iconSvg, isPrimary = false, onClick }) {
  if (typeof document === 'undefined' || !document.body) return;

  const findMainTopBar = () => {
    const hudPhai = document.querySelector('#hud .hud-phai');
    if (!hudPhai) return null;
    const bar = [...hudPhai.children].find(
      (el) => el.classList?.contains('hud-cong-cu') && !el.classList.contains('hud-status-nut'),
    );
    if (!bar) return null;
    const hasNv = [...bar.querySelectorAll('button')].some((b) =>
      (b.textContent || '').includes('Nhân vật'),
    );
    if (!hasNv) return null;
    return { hudPhai, bar };
  };

  const syncLayout = (hudPhai, bar, group) => {
    if (!hudPhai || !bar || !group) return;
    if (getComputedStyle(bar).position === 'fixed') {
      group.classList.remove('is-inline');
      group.classList.add('is-mobile-hidden');
      return;
    }
    group.classList.remove('is-mobile-hidden');

    const br = bar.getBoundingClientRect();
    const leftCol = document.querySelector('#hud .hud-trai');
    const lr = leftCol ? leftCol.getBoundingClientRect() : { right: 0, width: 0 };
    const prevInline = group.classList.contains('is-inline');
    group.classList.remove('is-inline');
    const gw = group.getBoundingClientRect().width || group.scrollWidth;
    const canInline = br.width > 0 && br.left - gw - 10 >= (lr.width > 0 ? lr.right : 0) + 14;
    if (canInline) {
      group.style.setProperty('--hud-native-w', `${Math.ceil(br.width)}px`);
      group.classList.add('is-inline');
    } else if (prevInline) {
      group.style.removeProperty('--hud-native-w');
    }
  };

  const inject = () => {
    const found = findMainTopBar();
    if (!found) {
      document.querySelectorAll('.hud-mod-nav-group').forEach((g) => g.remove());
      return;
    }
    const { hudPhai, bar } = found;

    let group = hudPhai.querySelector(':scope > .hud-mod-nav-group');
    if (!group) {
      group = document.createElement('div');
      group.className = 'hud-mod-nav-group';
      bar.insertAdjacentElement('afterend', group);
    }

    let btn = group.querySelector(`button[data-nav-id="${id}"]`);
    let added = false;
    if (!btn) {
      added = true;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-mod-nav-btn' + (isPrimary ? ' is-primary-nav' : '');
      btn.dataset.navId = id;
      btn.dataset.navOrder = String(order);
      btn.title = tip || label;
      btn.setAttribute('aria-label', label);

      const icon = document.createElement('span');
      icon.className = 'icon';
      icon.innerHTML = iconSvg;
      const txt = document.createElement('span');
      txt.className = 'hud-mod-nav-lbl';
      txt.textContent = label;
      btn.append(icon, txt);
      btn.onclick = (ev) => {
        ev.stopPropagation();
        onClick(btn);
      };

      const siblings = [...group.querySelectorAll('button[data-nav-order]')];
      const before = siblings.find((s) => Number(s.dataset.navOrder) > order);
      if (before) group.insertBefore(btn, before);
      else group.append(btn);
    }
    if (typeof ResizeObserver === 'function' && !bar.dataset.modNavRo) {
      bar.dataset.modNavRo = '1';
      const onResize = () => syncLayout(hudPhai, bar, group);
      const ro = new ResizeObserver(onResize);
      ro.observe(bar);
      const leftCol = document.querySelector('#hud .hud-trai');
      if (leftCol) ro.observe(leftCol);
      window.addEventListener('resize', onResize);
    }
    if (added) syncLayout(hudPhai, bar, group);
  };

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      inject();
    });
  };

  const obs = new MutationObserver(schedule);
  obs.observe(document.body, { childList: true, subtree: true });
  inject();
}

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

    const mountControls = (el, ttApi) => {
      const kit = ttApi.ui.kit;
      const root = document.createElement('div');
      root.className = 'tdbs-root';
      el.append(root);

      const draw = () => {
        root.replaceChildren();
        const run = ttApi.state?.()?.run;
        const info = getEraInfo(run);

        const eraBox = document.createElement('div');
        eraBox.className = `tdbs-era ${info.era.cls}`;
        const t = document.createElement('div');
        t.className = 'tdbs-era-title';
        t.textContent = info.active
          ? `${info.era.ten} (còn ~${info.yearsLeft} năm nữa chuyển kỳ)`
          : 'Chu kỳ Linh khí đang tạm tắt';
        const d = document.createElement('div');
        d.textContent = info.active ? info.era.moTa : 'Bật Chu kỳ linh khí bên dưới để xoay vòng Phục Tô / Bình Hòa / Mạt Pháp.';
        eraBox.append(t, d);
        root.append(eraBox);

        const c = document.createElement('div');
        c.className = 'tdbs-card';
        c.append(
          kit.text({ text: 'Tùy chỉnh biến số', variant: 'heading' }),
          kit.toggle({
            label: 'Chu kỳ linh khí (Phục Tô · Bình Hòa · Mạt Pháp)',
            checked: !!cfg.batChuKy,
            onChange: (on) => {
              cfg.batChuKy = on;
              saveLiveCfg(cfg);
              draw();
            },
          }),
          kit.select({
            prefix: 'Chu kỳ',
            value: String(cfg.chuKyNam),
            options: [
              { value: '50', label: '50 năm (nhanh)' },
              { value: '100', label: '100 năm (vừa)' },
              { value: '150', label: '150 năm (dài)' },
            ],
            onChange: (v) => {
              cfg.chuKyNam = Number(v) || 100;
              saveLiveCfg(cfg);
              draw();
            },
          }),
          kit.toggle({
            label: 'Chế độ Nhất Kiếp Thành Tiên',
            checked: !!cfg.nhatKiep,
            onChange: (on) => {
              cfg.nhatKiep = on;
              saveLiveCfg(cfg);
              ttApi.ui.toast(on ? 'Đã bật Nhất Kiếp Thành Tiên' : 'Đã tắt Nhất Kiếp Thành Tiên');
              draw();
            },
          }),
          kit.text({
            text: 'Đi đường ×2, đột phá +12%, rơi đồ hiếm ×1,5 và thêm 1 ô kinh mạch mỗi cảnh giới.',
            variant: 'muted',
            size: 'sm',
          }),
        );
        root.append(c);
      };

      draw();
      return ttApi.subscribe(draw);
    };

    let bienSoModal = null;
    const setNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="thien_dao_bien_so"]').forEach((b) => {
        b.classList.toggle('dang-mo', !!on);
      });
    };
    const openBienSoModal = () => {
      if (bienSoModal) {
        try { bienSoModal.close(); } catch {}
        bienSoModal = null;
        setNavActive(false);
        return;
      }
      const h = mod.ui.kit.modal({
        title: 'Thiên Đạo Biến Số',
        size: 'md',
        closeOnBackdrop: true,
        mount(el) {
          return mountControls(el, tt);
        },
      });
      bienSoModal = h;
      setNavActive(true);
      h?.closed?.then?.(() => {
        if (bienSoModal === h) {
          bienSoModal = null;
          setNavActive(false);
        }
      });
    };

    mountTopHudNavButton({
      id: 'thien_dao_bien_so',
      order: 10,
      label: 'Biến số',
      tip: 'Thiên Đạo Biến Số: xem Chu kỳ Linh khí và bật/tắt Nhất Kiếp Thành Tiên',
      iconSvg: ICON_CYCLE_SVG,
      onClick: openBienSoModal,
    });

    mod.ui.addPanel({
      id: 'bien_so_panel',
      title: 'Thiên Đạo Biến Số',
      mount(el) {
        return mountControls(el, tt);
      },
    });

    mod.ui.addSlot('characterTab', {
      id: 'bien_so_tab',
      title: 'Biến số',
      mount(el, ttApi) {
        return mountControls(el, ttApi);
      },
    });
  },
});
