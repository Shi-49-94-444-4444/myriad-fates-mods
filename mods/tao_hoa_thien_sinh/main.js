// Tạo Hóa Thiên Sinh — Điểm vào chính & Giao diện 5 thẻ chuẩn ui.kit
import {
  MOD_ID,
  loadConfig,
  saveConfig,
  loadUserPresets,
  saveUserPresets,
  installBootPatches,
  syncRunMultiTheChat,
} from './lib/engine.js';
import {
  HE_NGU_HANH,
  HE_BIEN_DI,
  TEN_HE,
  CHI_SO_LIST,
  CANH_GIOI_TEN,
  getRealmNames,
  NGHE_LIST,
  DUONG_TU_LIST,
  KINH_MACH_CHE_DO,
  GIA_PHA_CHE_DO,
  CAM_NANG_LINH_CAN,
  CAM_NANG_THE_CHAT,
  BUILTIN_PRESETS,
  createDefaultConfig,
  describeTheChatStats,
  describeLinhCanStats,
} from './lib/presets.js';

let liveCfg = loadConfig();
const listeners = new Set();
function notifyCfg() {
  saveConfig(liveCfg);
  for (const fn of listeners) {
    try { fn(liveCfg); } catch {}
  }
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  boot(tt, mod) {
    installBootPatches(tt, mod);
  },
  ready(tt, mod) {
    // Đồng bộ Đa Thể Chất mỗi khi nạp save hoặc vào kiếp mới
    const syncNow = () => {
      try {
        const run = tt.state()?.run;
        if (run) syncRunMultiTheChat(run);
      } catch {}
    };
    syncNow();
    tt.subscribe((st) => {
      if (st?.run) syncRunMultiTheChat(st.run);
    });
    tt.on('runStart', syncNow);

    // Đăng ký bảng chính trong nút Mod
    let activeModal = null;
    const openWideModal = () => {
      try { activeModal?.close?.(); } catch {}
      const handle = mod.ui.kit.modal({
        title: 'Tạo Hóa Thiên Sinh',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountMainPanel(el, tt, { inModal: true, openWideModal });
        },
      });
      activeModal = handle;
      handle?.closed?.then?.(() => {
        if (activeModal === handle) activeModal = null;
      });
    };

    mod.ui.addPanel({
      id: 'thien_sinh',
      title: 'Tạo Hóa Thiên Sinh',
      mount(el) {
        return mountMainPanel(el, tt, { inModal: false, openWideModal });
      },
    });

    // Gắn nút "✦ Định Thiên Sinh" nhẹ nhàng lên màn Mở Đầu (.mo-dau-ben) & Bến Vong Xuyên (.ben)
    attachScreenButtonObserver(openWideModal);
  },
});

// =========================================================================
// GẮN NÚT MỞ NHANH TRÊN MÀN MỞ ĐẦU & BẾN VONG XUYÊN (KHÔNG CHE NÚT KHỞI ĐẦU)
// =========================================================================
function attachScreenButtonObserver(openWideModal) {
  if (typeof document === 'undefined' || !document.body) return;
  const BTN_CLASS = 'thts-inject-wrap';

  const makeBtn = () => {
    const wrap = document.createElement('div');
    wrap.className = BTN_CLASS;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'thts-inject-btn' + (liveCfg.enabled ? ' is-active' : '');
    btn.textContent = '✦ Định Thiên Sinh';
    btn.title = 'Mở bảng Tạo Hóa Thiên Sinh để tùy chỉnh Linh căn, Thể chất, Huyết mạch, Gia phả trước khi vào kiếp mới';
    btn.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openWideModal();
    };
    wrap.append(btn);
    return wrap;
  };

  const refreshActiveBadge = () => {
    document.querySelectorAll('.thts-inject-btn').forEach((b) => {
      b.classList.toggle('is-active', !!liveCfg.enabled);
    });
  };
  listeners.add(refreshActiveBadge);

  const tryInject = () => {
    // 1. Màn Mở Đầu: gắn vào .mo-dau-ben (dưới nút Bến Vong Xuyên), TUYỆT ĐỐI KHÔNG gắn vào .mo-dau-nut-khung (cố định 56px)
    const moDauBen = document.querySelector('.mo-dau-ben');
    if (moDauBen && !moDauBen.querySelector(`.${BTN_CLASS}`)) {
      moDauBen.append(makeBtn());
    }
    // 2. Màn Bến Vong Xuyên: gắn gọn ngay dưới tiêu đề .ben > h1 hoặc trước .ben-nhom đầu tiên
    const benBox = document.querySelector('.hud-khung.hud-popup.ben');
    if (benBox && !benBox.querySelector(`.${BTN_CLASS}`)) {
      const benNhom = benBox.querySelector('.ben-nhom');
      if (benNhom && benNhom.parentElement) {
        const el = makeBtn();
        el.classList.add('in-ben');
        benNhom.parentElement.insertBefore(el, benNhom);
      }
    }
  };

  let scheduled = false;
  const obs = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      tryInject();
    });
  });
  obs.observe(document.body, { childList: true, subtree: true });
  tryInject();
}

// =========================================================================
// GIAO DIỆN CHÍNH 5 THẺ (DÙNG CHUẨN tuTien.ui.kit)
// =========================================================================
function mountMainPanel(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const content = tt.content;
  const root = document.createElement('div');
  root.className = 'thts-root';
  el.append(root);

  let activeTab = 'can_co';
  const renderAll = () => {
    root.replaceChildren();

    // Thanh đầu: Công tắc chính + Phóng rộng / Reset nhanh
    const banner = document.createElement('div');
    banner.className = 'thts-banner';
    const left = document.createElement('div');
    left.className = 'thts-row';
    left.append(
      kit.toggle({
        label: 'Áp dụng khi tạo kiếp mới',
        checked: !!liveCfg.enabled,
        onChange: (on) => {
          liveCfg.enabled = on;
          notifyCfg();
          tt.ui.toast(on ? 'Đã bật Tạo Hóa Thiên Sinh cho kiếp kế tiếp' : 'Đã tắt Tạo Hóa Thiên Sinh');
          renderSummary();
        },
      }),
    );
    const right = document.createElement('div');
    right.className = 'thts-row';
    if (!opts.inModal && typeof opts.openWideModal === 'function') {
      right.append(
        kit.button({
          text: 'Mở khung rộng',
          kind: 'flat',
          size: 'xs',
          onClick: () => opts.openWideModal(),
        }),
      );
    }
    right.append(
      kit.button({
        text: 'Về mặc định',
        kind: 'flat',
        size: 'xs',
        onClick: () => {
          liveCfg = createDefaultConfig();
          notifyCfg();
          tt.ui.toast('Đã đặt lại toàn bộ Tạo Hóa Thiên Sinh về mặc định');
          renderAll();
        },
      }),
    );
    banner.append(left, right);
    root.append(banner);

    // Thanh tóm tắt cấu hình hiện tại
    const summaryEl = document.createElement('div');
    summaryEl.className = 'thts-summary';
    const renderSummary = () => {
      summaryEl.replaceChildren();
      if (!liveCfg.enabled) {
        summaryEl.append(kit.text({ text: 'Đang tạm tắt — kiếp mới sẽ sinh hoàn toàn theo luật gốc. Bật công tắc trên để dùng cấu hình dưới đây.', variant: 'muted', size: 'sm' }));
        return;
      }
      const tags = [];
      if (liveCfg.linhCanPham) {
        const lcName = content.linhCan?.get?.(`linh_can.${liveCfg.linhCanPham}`)?.ten || liveCfg.linhCanPham;
        const heTxt = liveCfg.linhCanHe.length ? ` (${liveCfg.linhCanHe.map((h) => TEN_HE[h] || h).join('·')})` : '';
        tags.push(`Linh căn: ${lcName}${heTxt}`);
      }
      if (liveCfg.theChat) {
        tags.push(`Thể chất: ${content.theChat?.get?.(liveCfg.theChat)?.ten || liveCfg.theChat}`);
      }
      if (liveCfg.daTheChat && liveCfg.extraTheChat.length) {
        tags.push(`+${liveCfg.extraTheChat.length} Thể chất/Huyết mạch phụ`);
      }
      if (liveCfg.xuatThan) {
        tags.push(`Xuất thân: ${content.origins?.get?.(`origin.${liveCfg.xuatThan}`)?.ten || liveCfg.xuatThan}`);
      }
      if (liveCfg.canhGioiKhoiDau > 0) tags.push(`Khởi đầu: ${getRealmNames(tt)[liveCfg.canhGioiKhoiDau] || `Cảnh giới ${liveCfg.canhGioiKhoiDau}`}`);
      if (liveCfg.giaPhaMode !== 'mac_dinh') tags.push('Gia phả nâng cấp');
      if (liveCfg.ngheKhoiDau.length) tags.push(`${liveCfg.ngheKhoiDau.length} Nghề`);
      if (liveCfg.hanhTrang.length) tags.push(`${liveCfg.hanhTrang.length} Món hành trang`);
      if (!tags.length) tags.push('Đã bật · Đang giữ mọi mục ở mức tự nhiên + phá giới hạn Bến Vong Xuyên');
      for (const t of tags) {
        summaryEl.append(kit.badge({ text: t, variant: 'soft', tone: 'gold' }));
      }
    };
    renderSummary();
    root.append(summaryEl);

    // 5 Tab chính (nhãn gọn để không bị cắt xén ở mọi độ rộng)
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'can_co', title: 'Căn Cơ', mount: (box) => renderCanCoTab(box, tt, renderSummary) },
          { id: 'the_chat', title: 'Thể Chất', mount: (box) => renderTheChatTab(box, tt, renderSummary) },
          { id: 'than_the', title: 'Gia Phả', mount: (box) => renderThanTheTab(box, tt, renderSummary) },
          { id: 'hanh_trang', title: 'Vong Xuyên', mount: (box) => renderHanhTrangTab(box, tt, renderSummary) },
          { id: 'bo_mau', title: 'Mẫu Lưu', mount: (box) => renderPresetTab(box, tt, renderAll) },
        ],
      }),
    );
  };

  renderAll();
  return () => {};
}

// Tạo hộp hiển thị chi tiết khi rê chuột (hover) vào bất kỳ lựa chọn nào
function createHoverInspector(defaultTitle, defaultDesc) {
  const box = document.createElement('div');
  box.className = 'thts-hover-box';
  const show = ({ title, desc, meta, tip }) => {
    box.replaceChildren();
    const h = document.createElement('div');
    h.className = 'thts-hover-title';
    h.textContent = title || defaultTitle;
    box.append(h);
    if (desc) {
      const d = document.createElement('div');
      d.textContent = desc;
      box.append(d);
    }
    if (meta) {
      const m = document.createElement('div');
      m.className = 'thts-hover-meta';
      m.textContent = meta;
      box.append(m);
    }
    if (tip) {
      const t = document.createElement('div');
      t.className = 'thts-hover-tip';
      t.textContent = `Cẩm nang: ${tip}`;
      box.append(t);
    }
  };
  show({ title: defaultTitle, desc: defaultDesc });
  return { box, show };
}

// =========================================================================
// TAB 1: CĂN CƠ, LINH CĂN, 6 CHỈ SỐ & KINH MẠCH KHỞI ĐẦU
// =========================================================================
function renderCanCoTab(box, tt, renderSummary) {
  const kit = tt.ui.kit;
  const content = tt.content;
  const wrap = document.createElement('div');
  wrap.className = 'thts-root';
  box.append(wrap);

  const insp = createHoverInspector('Rê chuột vào từng phẩm Linh căn hoặc Hệ để xem chi tiết', 'Chọn "Trời định" nếu muốn giữ ngẫu nhiên theo luật gốc của game.');
  wrap.append(insp.box);

  // 1. Phẩm Linh căn
  const lcCard = document.createElement('div');
  lcCard.className = 'thts-card';
  lcCard.append(kit.text({ text: 'Phẩm Linh Căn', variant: 'heading' }));
  const lcGrid = document.createElement('div');
  lcGrid.className = 'thts-grid';

  const heWrap = document.createElement('div');
  const renderHePicker = () => {
    heWrap.replaceChildren();
    const pham = liveCfg.linhCanPham;
    if (!pham || pham === 'vo' || pham === 'phe' || pham === 'ngu_hanh') return;

    const isMutant = pham === 'bien_di';
    const maxPick = pham === 'thien' || isMutant ? 1 : pham === 'song' ? 2 : 4;
    const pool = isMutant ? HE_BIEN_DI : HE_NGU_HANH;

    heWrap.append(
      kit.text({
        text: isMutant
          ? 'Chọn Hệ Biến Dị (1 hệ — hệ gốc đi kèm tự tính theo luật game):'
          : `Chọn Hệ Ngũ Hành (tối đa ${maxPick} hệ):`,
        variant: 'muted',
        size: 'sm',
        block: true,
      }),
    );

    const g = document.createElement('div');
    g.className = 'thts-grid';
    g.style.marginTop = '4px';
    for (const h of pool) {
      const chip = document.createElement('button');
      chip.type = 'button';
      const active = liveCfg.linhCanHe.includes(h.id);
      chip.className = 'thts-chip' + (active ? ' is-on' : '');
      chip.textContent = h.ten;
      chip.onmouseenter = () => insp.show({ title: `Hệ ${h.ten}`, desc: h.goiY });
      chip.onclick = () => {
        if (maxPick === 1) {
          liveCfg.linhCanHe = [h.id];
        } else {
          const cur = liveCfg.linhCanHe.filter((x) => pool.some((p) => p.id === x));
          if (cur.includes(h.id)) {
            liveCfg.linhCanHe = cur.filter((x) => x !== h.id);
          } else {
            liveCfg.linhCanHe = [...cur, h.id].slice(-maxPick);
          }
        }
        liveCfg.enabled = true;
        notifyCfg();
        renderHePicker();
        renderSummary();
      };
      g.append(chip);
    }
    heWrap.append(g);
  };

  const renderLcChips = () => {
    lcGrid.replaceChildren();
    const allLc = [{ id: '', pham: '', ten: 'Trời định (Ngẫu nhiên)', mo_ta: 'Để game tự bốc theo nấc Linh căn ở Bến Vong Xuyên.' }];
    for (const def of content.linhCan?.values?.() || []) {
      allLc.push({ ...def, pham: def.id.replace(/^linh_can\./, '') });
    }
    for (const lc of allLc) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'thts-chip' + (liveCfg.linhCanPham === lc.pham ? ' is-on' : '');
      chip.textContent = lc.ten;
      chip.onmouseenter = () =>
        insp.show({
          title: lc.ten,
          desc: lc.mo_ta || '',
          meta: lc.id ? describeLinhCanStats(lc) : '',
          tip: CAM_NANG_LINH_CAN[lc.id] || '',
        });
      chip.onclick = () => {
        liveCfg.linhCanPham = lc.pham;
        if (lc.pham === 'ngu_hanh') liveCfg.linhCanHe = HE_NGU_HANH.map((x) => x.id);
        else if (lc.pham === 'bien_di') liveCfg.linhCanHe = ['loi'];
        else if (lc.pham === 'thien') liveCfg.linhCanHe = ['kim'];
        else if (lc.pham === 'song') liveCfg.linhCanHe = ['moc', 'hoa'];
        else if (lc.pham === 'tap') liveCfg.linhCanHe = ['kim', 'moc', 'thuy'];
        else liveCfg.linhCanHe = [];
        if (lc.pham) liveCfg.enabled = true;
        notifyCfg();
        renderLcChips();
        renderHePicker();
        renderSummary();
      };
      lcGrid.append(chip);
    }
  };
  renderLcChips();
  renderHePicker();
  lcCard.append(lcGrid, heWrap);
  wrap.append(lcCard);

  // 2. 6 Chỉ số Thiên sinh
  const statCard = document.createElement('div');
  statCard.className = 'thts-card';
  const statHead = document.createElement('div');
  statHead.className = 'thts-row-between';
  statHead.append(kit.text({ text: 'Lục Đại Chỉ Số Thiên Sinh', variant: 'heading' }));
  statHead.append(
    kit.segmented({
      size: 'xs',
      value: liveCfg.statMode,
      options: [
        { value: 'mac_dinh', label: 'Trời định (5–15)' },
        { value: 'tu_dat', label: 'Tự định (phá trần)' },
      ],
      onChange: (v) => {
        liveCfg.statMode = v;
        if (v === 'tu_dat') liveCfg.enabled = true;
        notifyCfg();
        renderStatInputs();
        renderSummary();
      },
    }),
  );
  statCard.append(statHead);

  const statBody = document.createElement('div');
  const renderStatInputs = () => {
    statBody.replaceChildren();
    if (liveCfg.statMode !== 'tu_dat') {
      statBody.append(kit.text({ text: 'Đang để game tự gieo 6 chỉ số theo nấc Thiên tư ở Bến Vong Xuyên.', variant: 'muted', size: 'sm' }));
      return;
    }
    const quickRow = document.createElement('div');
    quickRow.className = 'thts-row';
    quickRow.style.marginBottom = '6px';
    for (const presetVal of [12, 15, 20, 30, 50]) {
      quickRow.append(
        kit.button({
          text: `Tất cả = ${presetVal}`,
          kind: 'flat',
          size: 'xs',
          onClick: () => {
            for (const s of CHI_SO_LIST) liveCfg.chiSo[s.key] = presetVal;
            notifyCfg();
            renderStatInputs();
          },
        }),
      );
    }
    statBody.append(quickRow);

    const grid = document.createElement('div');
    grid.className = 'thts-stat-grid';
    for (const s of CHI_SO_LIST) {
      const cell = document.createElement('div');
      cell.className = 'thts-stat-cell';
      cell.onmouseenter = () => insp.show({ title: s.ten, desc: s.goiY });
      const lbl = document.createElement('span');
      lbl.textContent = s.ten;
      const stp = kit.input({
        type: 'number',
        size: 'xs',
        min: 1,
        max: 999,
        value: liveCfg.chiSo[s.key] ?? 12,
        onChange: (v) => {
          const n = Math.max(1, Math.min(999, Math.round(Number(v) || 1)));
          liveCfg.chiSo[s.key] = n;
          notifyCfg();
        },
      });
      stp.style.width = '76px';
      cell.append(lbl, stp);
      grid.append(cell);
    }
    statBody.append(grid);
  };
  renderStatInputs();
  statCard.append(statBody);
  wrap.append(statCard);

  // 3. Kinh mạch & Căn cơ bổ sung
  const kmCard = document.createElement('div');
  kmCard.className = 'thts-card';
  kmCard.append(kit.text({ text: 'Kinh Mạch & Căn Cơ Khởi Đầu', variant: 'heading' }));
  kmCard.append(
    kit.select({
      prefix: 'Kinh mạch',
      value: liveCfg.kinhMachMode,
      options: KINH_MACH_CHE_DO,
      onChange: (v) => {
        liveCfg.kinhMachMode = v;
        if (v !== 'mac_dinh') liveCfg.enabled = true;
        notifyCfg();
        renderSummary();
      },
    }),
  );

  const extraGrid = document.createElement('div');
  extraGrid.className = 'thts-extra-grid';

  const makeNumField = (label, key, min, max) => {
    const c = document.createElement('div');
    c.className = 'thts-extra-cell';
    const l = document.createElement('label');
    l.className = 'thts-extra-label';
    l.textContent = label;
    const inp = kit.input({
      type: 'number',
      size: 'xs',
      min,
      max,
      value: liveCfg[key] || 0,
      onChange: (v) => {
        liveCfg[key] = Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
        if (liveCfg[key] > 0) liveCfg.enabled = true;
        notifyCfg();
        renderSummary();
      },
    });
    inp.style.width = '100%';
    c.append(l, inp);
    return c;
  };

  extraGrid.append(
    makeNumField('Túc tuệ thêm (%)', 'tucTueBonus', 0, 500),
    makeNumField('Thọ cộng thêm (năm)', 'thoThem', 0, 5000),
    makeNumField('Đột phá thêm (%)', 'dotPhaBonus', 0, 100),
    makeNumField('Tuổi bắt đầu (tuổi)', 'tuoiKhoiDau', 0, 500),
  );
  kmCard.append(extraGrid);

  kmCard.append(
    kit.select({
      prefix: 'Cảnh giới khởi đầu',
      value: String(liveCfg.canhGioiKhoiDau || 0),
      options: getRealmNames(tt).map((ten, idx) => ({ value: String(idx), label: idx === 0 ? 'Phàm Nhân (Mặc định)' : `${ten} Sơ kỳ` })),
      onChange: (v) => {
        liveCfg.canhGioiKhoiDau = Number(v) || 0;
        if (liveCfg.canhGioiKhoiDau > 0) liveCfg.enabled = true;
        notifyCfg();
        renderSummary();
      },
    }),
  );
  wrap.append(kmCard);
}

// =========================================================================
// TAB 2: THỂ CHẤT, HUYẾT MẠCH YÊU TỘC & CHẾ ĐỘ ĐA THỂ CHẤT
// =========================================================================
function renderTheChatTab(box, tt, renderSummary) {
  const kit = tt.ui.kit;
  const content = tt.content;
  const wrap = document.createElement('div');
  wrap.className = 'thts-root';
  box.append(wrap);

  const allTc = [...(content.theChat?.values?.() || [])];
  const normalTc = allTc.filter((x) => !x.id.startsWith('the_chat.huyet_'));
  const bloodTc = allTc.filter((x) => x.id.startsWith('the_chat.huyet_'));

  const insp = createHoverInspector('Rê chuột vào từng Thể chất hoặc Huyết mạch để xem chi tiết', 'Bao gồm đủ 20 Thể chất Nhân tộc và 16 Huyết mạch Yêu tộc (game gốc không cho chọn lúc khởi đầu).');
  wrap.append(insp.box);

  const showDef = (def, isBlood) => {
    if (!def) {
      insp.show({ title: 'Trời định (Ngẫu nhiên)', desc: 'Để game tự gieo thể chất theo xuất thân và hệ linh căn.' });
      return;
    }
    insp.show({
      title: `${def.ten}${isBlood ? ' · Huyết mạch Yêu tộc' : ''}`,
      desc: def.mo_ta || '',
      meta: describeTheChatStats(def),
      tip: CAM_NANG_THE_CHAT[def.id] || (isBlood ? 'Huyết mạch Yêu tộc gốc chỉ xuất hiện ở đời con cháu; chọn ở đây giúp bạn khởi đầu mang sẵn huyết mạch này.' : ''),
    });
  };

  // 1. Thể chất chính
  const mainCard = document.createElement('div');
  mainCard.className = 'thts-card';
  mainCard.append(kit.text({ text: 'Thể Chất Chính (quyết định danh xưng & tên Kim đan)', variant: 'heading' }));

  const mainGrid1 = document.createElement('div');
  mainGrid1.className = 'thts-grid';
  const mainGrid2 = document.createElement('div');
  mainGrid2.className = 'thts-grid';

  const multiCard = document.createElement('div');
  multiCard.className = 'thts-card thts-card-accent';

  const renderPrimary = () => {
    mainGrid1.replaceChildren();
    mainGrid2.replaceChildren();
    const mkChip = (id, label, def, isBlood) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'thts-chip' + (isBlood ? ' is-blood' : '') + (liveCfg.theChat === id ? ' is-on' : '');
      b.textContent = label;
      b.onmouseenter = () => showDef(def, isBlood);
      b.onclick = () => {
        liveCfg.theChat = id;
        liveCfg.extraTheChat = liveCfg.extraTheChat.filter((x) => x !== id);
        if (id) liveCfg.enabled = true;
        notifyCfg();
        renderPrimary();
        renderMultiSection();
        renderSummary();
      };
      return b;
    };

    mainGrid1.append(mkChip('', 'Trời định', null, false));
    for (const def of normalTc) mainGrid1.append(mkChip(def.id, def.ten, def, false));
    for (const def of bloodTc) mainGrid2.append(mkChip(def.id, def.ten, def, true));
  };

  mainCard.append(
    kit.text({ text: 'Thể chất Nhân tộc (20 loại):', variant: 'muted', size: 'sm' }),
    mainGrid1,
    kit.text({ text: 'Huyết mạch Yêu tộc (16 loại — mở khóa từ tạo kiếp):', variant: 'muted', size: 'sm' }),
    mainGrid2,
  );
  wrap.append(mainCard);

  // 2. Phá Giới Hạn — Đa Thể Chất / Đa Mệnh + Chọn Khuôn Kinh Mạch riêng
  const renderMultiSection = () => {
    multiCard.replaceChildren();
    const head = document.createElement('div');
    head.className = 'thts-row-between';
    head.append(
      kit.toggle({
        label: 'Phá Giới Hạn — Đa Thể Chất / Đa Mệnh',
        checked: !!liveCfg.daTheChat,
        onChange: (on) => {
          liveCfg.daTheChat = on;
          if (on) liveCfg.enabled = true;
          notifyCfg();
          renderMultiSection();
          renderSummary();
        },
      }),
    );
    if (liveCfg.daTheChat && liveCfg.extraTheChat.length) {
      head.append(
        kit.button({
          text: `Bỏ hết (${liveCfg.extraTheChat.length})`,
          kind: 'ghost',
          size: 'xs',
          onClick: () => {
            liveCfg.extraTheChat = [];
            notifyCfg();
            renderMultiSection();
            renderSummary();
          },
        }),
      );
    }
    multiCard.append(head);

    if (!liveCfg.daTheChat) {
      multiCard.append(kit.text({ text: 'Bật lên để kiêm mang thêm nhiều Thể chất phụ & Huyết mạch Yêu tộc (cộng dồn toàn bộ đặc tính và nét chiến đấu thật trong trận) và chọn riêng Khuôn Kinh Mạch.', variant: 'muted', size: 'sm' }));
      return;
    }

    // Chọn riêng Khuôn Kinh Mạch
    multiCard.append(
      kit.select({
        prefix: 'Khuôn Kinh Mạch',
        value: liveCfg.customKhuon || '',
        options: [
          { value: '', label: 'Dùng theo Thể chất chính' },
          ...allTc.map((x) => ({ value: x.id, label: `Khuôn của ${x.ten}` })),
        ],
        onChange: (v) => {
          liveCfg.customKhuon = v || '';
          notifyCfg();
        },
      }),
    );

    multiCard.append(kit.text({ text: `Tích chọn Thể chất phụ & Huyết mạch cộng dồn (đang chọn ${liveCfg.extraTheChat.length}):`, variant: 'muted', size: 'sm' }));

    const exGrid = document.createElement('div');
    exGrid.className = 'thts-grid';
    for (const def of allTc) {
      if (def.id === liveCfg.theChat) continue;
      const isBlood = def.id.startsWith('the_chat.huyet_');
      const on = liveCfg.extraTheChat.includes(def.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'thts-chip' + (isBlood ? ' is-blood' : '') + (on ? ' is-on' : '');
      chip.textContent = (on ? '✓ ' : '+ ') + def.ten;
      chip.onmouseenter = () => showDef(def, isBlood);
      chip.onclick = () => {
        if (on) liveCfg.extraTheChat = liveCfg.extraTheChat.filter((x) => x !== def.id);
        else liveCfg.extraTheChat = [...liveCfg.extraTheChat, def.id];
        liveCfg.enabled = true;
        notifyCfg();
        renderMultiSection();
        renderSummary();
      };
      exGrid.append(chip);
    }
    multiCard.append(exGrid);
  };

  renderPrimary();
  renderMultiSection();
  wrap.append(multiCard);
}

// =========================================================================
// TAB 3: THÂN THẾ, XUẤT THÂN, NƠI SINH & GIA PHẢ KHỞI ĐẦU
// =========================================================================
function renderThanTheTab(box, tt, renderSummary) {
  const kit = tt.ui.kit;
  const content = tt.content;
  const wrap = document.createElement('div');
  wrap.className = 'thts-root';
  box.append(wrap);

  const insp = createHoverInspector('Rê chuột vào từng Xuất thân để xem mô tả & đãi ngộ khởi đầu', 'Tất cả 24 xuất thân đều chọn được ngay không cần mở khóa trước.');
  wrap.append(insp.box);

  // 1. Xuất thân
  const xtCard = document.createElement('div');
  xtCard.className = 'thts-card';
  xtCard.append(kit.text({ text: 'Xuất Thân (24 loại)', variant: 'heading' }));
  const xtGrid = document.createElement('div');
  xtGrid.className = 'thts-grid';

  const renderOrigins = () => {
    xtGrid.replaceChildren();
    const list = [{ key: '', ten: 'Trời định (Ngẫu nhiên)', mo_ta: 'Để game tự bốc ngẫu nhiên.' }];
    for (const o of content.origins?.values?.() || []) {
      list.push({ ...o, key: o.id.replace(/^origin\./, '') });
    }
    for (const o of list) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'thts-chip' + (liveCfg.xuatThan === o.key ? ' is-on' : '');
      chip.textContent = o.ten;
      chip.onmouseenter = () => {
        const meta = [];
        if (o.tuoi) meta.push(`Tuổi khởi đầu +${o.tuoi}`);
        if (o.linh_can_he?.length) meta.push(`Thiên về hệ: ${o.linh_can_he.map((h) => TEN_HE[h] || h).join(', ')}`);
        insp.show({ title: o.ten, desc: o.mo_ta || '', meta: meta.join(' · ') });
      };
      chip.onclick = () => {
        liveCfg.xuatThan = o.key;
        if (o.key) liveCfg.enabled = true;
        notifyCfg();
        renderOrigins();
        renderSummary();
      };
      xtGrid.append(chip);
    }
  };
  renderOrigins();
  xtCard.append(xtGrid);
  wrap.append(xtCard);

  // 2. Danh tính, Đường tu & Nơi sinh
  const idCard = document.createElement('div');
  idCard.className = 'thts-card';
  idCard.append(kit.text({ text: 'Danh Tính, Đường Tu & Quê Quán', variant: 'heading' }));

  const row1 = document.createElement('div');
  row1.className = 'thts-row';
  const nameInp = kit.input({
    placeholder: 'Để trống = tự đặt họ tên',
    addonBefore: 'Họ tên',
    value: liveCfg.ten || '',
    onChange: (v) => {
      liveCfg.ten = v;
      if (v.trim()) liveCfg.enabled = true;
      notifyCfg();
    },
  });
  nameInp.style.flex = '1';
  row1.append(
    nameInp,
    kit.segmented({
      size: 'sm',
      value: liveCfg.gioiTinh || '',
      options: [
        { value: '', label: 'Mặc định' },
        { value: 'nam', label: 'Nam' },
        { value: 'nu', label: 'Nữ' },
      ],
      onChange: (v) => {
        liveCfg.gioiTinh = v;
        if (v) liveCfg.enabled = true;
        notifyCfg();
      },
    }),
  );
  idCard.append(row1);

  const row2 = document.createElement('div');
  row2.className = 'thts-row';
  row2.append(
    kit.select({
      prefix: 'Đường tu',
      value: liveCfg.duongTu || '',
      options: DUONG_TU_LIST,
      onChange: (v) => {
        liveCfg.duongTu = v;
        if (v) liveCfg.enabled = true;
        notifyCfg();
      },
    }),
    kit.checkbox({
      label: 'Miễn lệ phí vào thành / sơn môn cả kiếp',
      checked: !!liveCfg.noGateFees,
      onChange: (on) => {
        liveCfg.noGateFees = on;
        if (on) liveCfg.enabled = true;
        notifyCfg();
      },
    }),
  );
  idCard.append(row2);

  // Quốc gia & Địa danh từ world hiện tại
  const world = tt.game?.env?.world;
  const countries = [{ value: '', label: 'Mọi quốc gia (Ngẫu nhiên)' }];
  for (const qg of content.quocGia?.values?.() || []) {
    countries.push({ value: qg.id, label: qg.ten });
  }
  const slotOptions = [{ value: '', label: 'Chọn tự động trong nước đã chọn' }];
  if (world?.slots && world?.info) {
    const allSlots = Array.isArray(world.slots)
      ? world.slots.map((s) => (typeof s === 'string' ? s : s?.id)).filter(Boolean)
      : [];
    for (const sid of allSlots) {
      const info = world.info(sid);
      if (info?.ten && ['thon', 'tran', 'thanh', 'kinh_do', 'mon_phai', 'tong_mon', 'dai_tong_mon'].includes(info.loai)) {
        slotOptions.push({ value: sid, label: `${info.ten}${info.quocGia ? ` · ${content.quocGia?.get?.(info.quocGia)?.ten || ''}` : ''}` });
      }
    }
  }
  const row3 = document.createElement('div');
  row3.className = 'thts-row';
  row3.append(
    kit.select({
      prefix: 'Quốc gia',
      value: liveCfg.quocGia || '',
      options: countries,
      onChange: (v) => {
        liveCfg.quocGia = v;
        if (v) liveCfg.enabled = true;
        notifyCfg();
      },
    }),
    kit.combobox({
      placeholder: 'Hoặc gõ tên địa danh xuất phát…',
      value: liveCfg.slotKhoiDau || '',
      options: slotOptions,
      onChange: (v) => {
        liveCfg.slotKhoiDau = v || '';
        if (v) liveCfg.enabled = true;
        notifyCfg();
      },
    }),
  );
  idCard.append(row3);
  wrap.append(idCard);

  // 3. Gia Phả & Người Thân Khởi Đầu
  const gpCard = document.createElement('div');
  gpCard.className = 'thts-card';
  gpCard.append(kit.text({ text: 'Gia Phả & Người Thân Khởi Đầu (Cha, Mẹ, Huynh đệ, Sư phụ)', variant: 'heading' }));
  gpCard.append(
    kit.select({
      prefix: 'Gia thế',
      value: liveCfg.giaPhaMode || 'mac_dinh',
      options: GIA_PHA_CHE_DO,
      onChange: (v) => {
        liveCfg.giaPhaMode = v;
        if (v !== 'mac_dinh') liveCfg.enabled = true;
        notifyCfg();
        renderGpCustom();
        renderSummary();
      },
    }),
  );

  const gpCustomBox = document.createElement('div');
  const renderGpCustom = () => {
    gpCustomBox.replaceChildren();
    const info = GIA_PHA_CHE_DO.find((x) => x.value === liveCfg.giaPhaMode);
    if (info?.hint) {
      gpCustomBox.append(kit.text({ text: info.hint, variant: 'hint', block: true }));
    }
    if (liveCfg.giaPhaMode !== 'tu_chinh') return;
    const g = document.createElement('div');
    g.className = 'thts-row';
    g.style.marginTop = '6px';
    g.append(
      kit.select({
        prefix: 'Cảnh giới tối thiểu',
        value: String(liveCfg.giaPhaCustom.canhGioi ?? 2),
        options: getRealmNames(tt).map((t, i) => ({ value: String(i), label: t })),
        onChange: (v) => { liveCfg.giaPhaCustom.canhGioi = Number(v) || 0; notifyCfg(); },
      }),
      kit.input({
        type: 'number',
        size: 'sm',
        min: 0,
        max: 2000,
        addonBefore: 'Thọ +',
        suffix: 'năm',
        value: liveCfg.giaPhaCustom.thoThem ?? 120,
        onChange: (v) => { liveCfg.giaPhaCustom.thoThem = Math.max(0, Number(v) || 0); notifyCfg(); },
      }),
      kit.input({
        type: 'number',
        size: 'sm',
        min: 0,
        max: 100,
        addonBefore: 'Hảo cảm +',
        value: liveCfg.giaPhaCustom.haoCamThem ?? 30,
        onChange: (v) => { liveCfg.giaPhaCustom.haoCamThem = Math.max(0, Math.min(100, Number(v) || 0)); notifyCfg(); },
      }),
    );
    gpCustomBox.append(g);
  };
  renderGpCustom();
  gpCard.append(gpCustomBox);
  wrap.append(gpCard);
}

// =========================================================================
// TAB 4: PHÁ GIỚI HẠN BẾN VONG XUYÊN, TỨ ĐẠI NGHỀ & HÀNH TRANG KHỞI ĐẦU
// =========================================================================
function renderHanhTrangTab(box, tt, renderSummary) {
  const kit = tt.ui.kit;
  const content = tt.content;
  const wrap = document.createElement('div');
  wrap.className = 'thts-root';
  box.append(wrap);

  // 1. Phá giới hạn Bến Vong Xuyên
  const bvxCard = document.createElement('div');
  bvxCard.className = 'thts-card';
  bvxCard.append(kit.text({ text: 'Phá Giới Hạn Bến Vong Xuyên', variant: 'heading' }));
  bvxCard.append(
    kit.checkbox({
      label: 'Miễn phí điểm Luân Hồi khi chọn Thiên Mệnh',
      hint: 'Hoàn lại toàn bộ điểm Thiên Mệnh (linh căn, thể chất) ngay khi vào kiếp.',
      checked: !!liveCfg.freeThienMenh,
      onChange: (on) => { liveCfg.freeThienMenh = on; notifyCfg(); },
    }),
    kit.checkbox({
      label: 'Giữ nguyên thưởng Ngẫu nhiên dù đã tự chọn Thiên Sinh',
      hint: 'Kiếp mới vẫn nhận đủ phần thưởng hệ số Ngẫu nhiên của game.',
      checked: !!liveCfg.keepRandomBonus,
      onChange: (on) => { liveCfg.keepRandomBonus = on; notifyCfg(); },
    }),
    kit.checkbox({
      label: 'Phá trần Bảo vật theo hồn (mang thoải mái vượt mức 4 món gốc)',
      hint: 'Mở giới hạn ô Bảo vật bất diệt ở Bến Vong Xuyên lên 99 món.',
      checked: !!liveCfg.unlimitedRelicCarry,
      onChange: (on) => { liveCfg.unlimitedRelicCarry = on; notifyCfg(); },
    }),
  );
  wrap.append(bvxCard);

  // 2. 4 Nghề khởi đầu
  const ngheCard = document.createElement('div');
  ngheCard.className = 'thts-card';
  ngheCard.append(kit.text({ text: 'Mở Sẵn Tứ Đại Nghề Khởi Đầu (kèm công cụ & công thức nhập môn)', variant: 'heading' }));
  const nGrid = document.createElement('div');
  nGrid.className = 'thts-grid';
  const renderNghe = () => {
    nGrid.replaceChildren();
    for (const n of NGHE_LIST) {
      const on = liveCfg.ngheKhoiDau.includes(n.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'thts-chip' + (on ? ' is-on' : '');
      chip.textContent = (on ? '✓ ' : '+ ') + n.ten;
      kit.tip(chip, n.goiY);
      chip.onclick = () => {
        if (on) liveCfg.ngheKhoiDau = liveCfg.ngheKhoiDau.filter((x) => x !== n.id);
        else liveCfg.ngheKhoiDau = [...liveCfg.ngheKhoiDau, n.id];
        if (liveCfg.ngheKhoiDau.length) liveCfg.enabled = true;
        notifyCfg();
        renderNghe();
        renderSummary();
      };
      nGrid.append(chip);
    }
  };
  renderNghe();
  ngheCard.append(nGrid);
  wrap.append(ngheCard);

  // 3. Linh thạch & Hành trang khởi đầu
  const bagCard = document.createElement('div');
  bagCard.className = 'thts-card';
  bagCard.append(kit.text({ text: 'Lộ Phí & Hành Trang Mang Theo Từ Năm 1', variant: 'heading' }));

  const stoneRow = document.createElement('div');
  stoneRow.className = 'thts-row';
  const stoneInp = kit.input({
    type: 'number',
    min: 0,
    max: 9999999,
    addonBefore: 'Linh thạch thêm',
    value: liveCfg.linhThachThem || 0,
    onChange: (v) => {
      liveCfg.linhThachThem = Math.max(0, Math.round(Number(v) || 0));
      if (liveCfg.linhThachThem > 0) liveCfg.enabled = true;
      notifyCfg();
    },
  });
  stoneRow.append(stoneInp);
  for (const amt of [200, 1000, 5000]) {
    stoneRow.append(
      kit.button({
        text: `+${amt}`,
        kind: 'flat',
        size: 'xs',
        onClick: () => {
          liveCfg.linhThachThem = (liveCfg.linhThachThem || 0) + amt;
          liveCfg.enabled = true;
          stoneInp.update({ value: liveCfg.linhThachThem });
          notifyCfg();
        },
      }),
    );
  }
  bagCard.append(stoneRow);

  // Tìm & thêm vật phẩm khởi đầu
  const itemOptions = [...(content.items?.values?.() || [])]
    .filter((it) => it && it.id && it.ten)
    .map((it) => ({ value: it.id, label: `${it.ten}${it.pham_cap ? ` · Phẩm ${it.pham_cap}` : ''}` }));

  let pickedId = '';
  let pickedQty = 1;
  const pickRow = document.createElement('div');
  pickRow.className = 'thts-row';
  const combo = kit.combobox({
    placeholder: 'Gõ tên công pháp / đan dược / pháp khí để thêm…',
    options: itemOptions,
    onChange: (v) => { pickedId = v || ''; },
  });
  combo.style.flex = '1';
  const qtyInp = kit.input({
    type: 'number',
    min: 1,
    max: 999,
    value: 1,
    addonBefore: 'SL',
    onChange: (v) => { pickedQty = Math.max(1, Math.min(999, Math.round(Number(v) || 1))); },
  });
  qtyInp.style.width = '88px';

  const bagList = document.createElement('div');
  bagList.className = 'thts-bag-list';
  const renderBagList = () => {
    bagList.replaceChildren();
    if (!liveCfg.hanhTrang.length) {
      bagList.append(kit.text({ text: 'Chưa chọn vật phẩm mang theo thêm.', variant: 'muted', size: 'sm' }));
      return;
    }
    liveCfg.hanhTrang.forEach((entry, idx) => {
      const it = content.items?.get?.(entry.id);
      const row = document.createElement('div');
      row.className = 'thts-bag-item';
      const left = document.createElement('span');
      left.textContent = `${it?.ten || entry.id} ×${entry.qty}`;
      const del = kit.button({
        text: 'Bỏ',
        kind: 'ghost',
        size: 'xs',
        onClick: () => {
          liveCfg.hanhTrang.splice(idx, 1);
          notifyCfg();
          renderBagList();
          renderSummary();
        },
      });
      row.append(left, del);
      bagList.append(row);
    });
  };

  pickRow.append(
    combo,
    qtyInp,
    kit.button({
      text: 'Thêm',
      kind: 'primary',
      size: 'sm',
      onClick: () => {
        if (!pickedId) { tt.ui.toast('Hãy chọn một vật phẩm trước'); return; }
        const exist = liveCfg.hanhTrang.find((x) => x.id === pickedId);
        if (exist) exist.qty += pickedQty;
        else liveCfg.hanhTrang.push({ id: pickedId, qty: pickedQty });
        liveCfg.enabled = true;
        notifyCfg();
        renderBagList();
        renderSummary();
      },
    }),
  );
  renderBagList();
  bagCard.append(pickRow, bagList);
  wrap.append(bagCard);
}

// =========================================================================
// TAB 5: BỘ CẤU HÌNH MẪU (CÓ SẴN & TỰ LƯU)
// =========================================================================
function renderPresetTab(box, tt, renderAll) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'thts-root';
  box.append(wrap);

  wrap.append(kit.text({ text: 'Mẫu Kinh Điển (1 bấm nạp ngay)', variant: 'heading' }));
  const grid = document.createElement('div');
  grid.className = 'thts-preset-grid';
  for (const p of BUILTIN_PRESETS) {
    const card = document.createElement('div');
    card.className = 'thts-preset-card';
    card.append(
      kit.text({ text: p.ten, bold: true }),
      kit.text({ text: p.moTa, variant: 'muted', size: 'sm' }),
      kit.button({
        text: 'Nạp mẫu này',
        kind: 'flat',
        size: 'xs',
        onClick: () => {
          liveCfg = { ...createDefaultConfig(), ...p.patch, chiSo: { ...createDefaultConfig().chiSo, ...(p.patch.chiSo || {}) } };
          notifyCfg();
          tt.ui.toast(`Đã nạp mẫu «${p.ten}»`);
          renderAll();
        },
      }),
    );
    grid.append(card);
  }
  wrap.append(grid);

  // Lưu / Tải mẫu cá nhân
  const saveCard = document.createElement('div');
  saveCard.className = 'thts-card';
  saveCard.append(kit.text({ text: 'Mẫu Tự Lưu Của Bạn', variant: 'heading' }));

  let newName = '';
  const saveRow = document.createElement('div');
  saveRow.className = 'thts-row';
  const nameInp = kit.input({
    placeholder: 'Đặt tên mẫu hiện tại (vd: Băng Kiếm Yêu Huyết)…',
    onChange: (v) => { newName = v; },
  });
  nameInp.style.flex = '1';

  const userListEl = document.createElement('div');
  userListEl.className = 'thts-bag-list';
  const renderUserList = () => {
    userListEl.replaceChildren();
    const list = loadUserPresets();
    if (!list.length) {
      userListEl.append(kit.text({ text: 'Chưa có mẫu tự lưu nào.', variant: 'muted', size: 'sm' }));
      return;
    }
    list.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'thts-bag-item';
      const lbl = document.createElement('span');
      lbl.textContent = p.ten;
      const acts = document.createElement('div');
      acts.className = 'thts-row';
      acts.append(
        kit.button({
          text: 'Nạp',
          kind: 'flat',
          size: 'xs',
          onClick: () => {
            liveCfg = { ...createDefaultConfig(), ...p.cfg };
            notifyCfg();
            tt.ui.toast(`Đã nạp mẫu «${p.ten}»`);
            renderAll();
          },
        }),
        kit.button({
          text: 'Xóa',
          kind: 'danger',
          size: 'xs',
          onClick: () => {
            const cur = loadUserPresets();
            cur.splice(idx, 1);
            saveUserPresets(cur);
            renderUserList();
          },
        }),
      );
      row.append(lbl, acts);
      userListEl.append(row);
    });
  };

  saveRow.append(
    nameInp,
    kit.button({
      text: 'Lưu cấu hình hiện tại',
      kind: 'primary',
      size: 'sm',
      onClick: () => {
        const ten = (newName || '').trim() || `Mẫu #${loadUserPresets().length + 1}`;
        const list = loadUserPresets();
        list.unshift({ ten, cfg: structuredClone(liveCfg) });
        saveUserPresets(list.slice(0, 20));
        tt.ui.toast(`Đã lưu mẫu «${ten}»`);
        renderUserList();
      },
    }),
  );
  renderUserList();
  saveCard.append(saveRow, userListEl);
  wrap.append(saveCard);
}
