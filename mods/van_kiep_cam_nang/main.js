// Vạn Kiếp Cẩm Nang — Sổ tay ngoại tuyến cá nhân hóa + Nhắc hớ theo ngữ cảnh (100% không khóa Tỉ thí)
import { WIKI_CATS } from './lib/wiki_data.js';
import {
  MOD_ID,
  loadAlertCfg,
  saveAlertCfg,
  collectAlerts,
  buildPersonalBrief,
  QUICK_SHEETS,
} from './lib/advisor.js';

let alertCfg = loadAlertCfg();
let pendingArticleId = null;

function stripVi(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt, mod) {
    // 1. Bảng Cẩm Nang chính (hỗ trợ mở cả trong panel lẫn modal rộng nếu ngoài .hud-phai)
    let activeModal = null;
    const openHandbook = () => {
      if (typeof document !== 'undefined' && document.querySelector('.hud-phai')) {
        mod.ui.openPanel('cam_nang');
        return;
      }
      try { activeModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Vạn Kiếp Cẩm Nang',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) { return mountHandbookPanel(el, tt); },
      });
      activeModal = h;
      h?.closed?.then?.(() => { if (activeModal === h) activeModal = null; });
    };

    mod.ui.addPanel({
      id: 'cam_nang',
      title: 'Vạn Kiếp Cẩm Nang',
      mount(el) {
        return mountHandbookPanel(el, tt);
      },
    });
    mod.ui.addSlot('characterTab', {
      id: 'cam_nang_tab',
      title: 'Cẩm Nang',
      mount(el, ttApi) {
        return mountHandbookPanel(el, ttApi);
      },
    });

    // 2. Gắn dòng nhắc hớ siêu gọn vào cuối khối Chỉ số nhân vật (slot chuẩn characterStats)
    mod.ui.addSlot('characterStats', {
      id: 'nhac_ho_nv',
      mount(el) {
        const draw = () => {
          el.replaceChildren();
          const list = collectAlerts(tt, alertCfg).filter((a) => ['dot_pha', 'kinh_mach', 'di_hoa', 'tam_ma_tong'].includes(a.cat));
          if (!list.length) return;
          const top = list[0];
          const bar = document.createElement('div');
          bar.className = 'vkcn-inline-banner';
          const txt = document.createElement('span');
          txt.textContent = `Cẩm nang nhắc: ${top.title}${list.length > 1 ? ` (+${list.length - 1} lưu ý)` : ''}`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'vkcn-inline-link';
          btn.textContent = 'Xem ngay';
          btn.onclick = () => {
            pendingArticleId = top.article || null;
            openHandbook();
          };
          bar.append(txt, btn);
          el.append(bar);
        };
        draw();
        return tt.subscribe(draw);
      },
    });

    // 3. Nhắc hớ gọn trên màn Đột phá, Dị hỏa và Ngự linh (DOM nhẹ, không mod.patch)
    attachContextualAlertObserver(tt, openHandbook);
  },
});

function attachContextualAlertObserver(tt, openHandbook) {
  if (typeof document === 'undefined' || !document.body) return;
  const MARK = 'vkcn-ctx-tip';

  const makeBanner = (alert) => {
    const bar = document.createElement('div');
    bar.className = `vkcn-inline-banner ${MARK}`;
    bar.dataset.key = `${alert.cat}:${alert.title}`;
    const txt = document.createElement('span');
    txt.textContent = `Lưu ý trước khi làm: ${alert.title} — ${alert.text}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vkcn-inline-link';
    btn.textContent = 'Mở Cẩm Nang';
    btn.onclick = (ev) => {
      ev.stopPropagation();
      pendingArticleId = alert.article || null;
      openHandbook();
    };
    bar.append(txt, btn);
    return bar;
  };

  const scan = () => {
    const alerts = collectAlerts(tt, alertCfg);
    // Màn Ngự linh (.ui-familiar)
    const famPane = document.querySelector('.ui-familiar .fam-views, .ui-familiar');
    if (famPane && !famPane.querySelector(`.${MARK}`)) {
      const a = alerts.find((x) => x.cat === 'ngu_linh');
      if (a) famPane.prepend(makeBanner(a));
    }
    // Màn Dị hỏa (.bm-ds)
    const firePane = document.querySelector('.bm-ds');
    if (firePane && !firePane.querySelector(`.${MARK}`)) {
      const a = alerts.find((x) => x.cat === 'di_hoa');
      if (a) firePane.prepend(makeBanner(a));
    }
  };

  let queued = false;
  const obs = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

function mountHandbookPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'vkcn-root';
  el.append(root);

  let activeTab = pendingArticleId ? 'tra_nhanh' : 'kiep_nay';

  const render = () => {
    root.replaceChildren();
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'kiep_nay', title: 'Kiếp Này', mount: (b) => renderKiepNay(b, tt, (aid) => { pendingArticleId = aid; activeTab = 'tra_nhanh'; render(); }) },
          { id: 'tra_nhanh', title: 'Tra Nhanh (24)', mount: (b) => renderTraNhanh(b, tt) },
          { id: 'bang_meo', title: 'Bảng Mẹo', mount: (b) => renderBangMeo(b, tt) },
        ],
      }),
    );
  };

  render();
  return () => {};
}

// =========================================================================
// TAB 1: CẨM NANG CÁ NHÂN HÓA THEO KIẾP & CÔNG TẮC NHẮC HỚ
// =========================================================================
function renderKiepNay(box, tt, openArticle) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  const brief = buildPersonalBrief(tt);
  if (!brief) {
    wrap.append(kit.empty({ text: 'Đang ngoài màn hình chính. Vào một kiếp để xem Cẩm nang cá nhân hóa và cảnh báo hớ theo đúng nhân vật của bạn.' }));
  } else {
    // Thẻ nhân vật & hướng đi
    const card = document.createElement('div');
    card.className = 'vkcn-card';
    card.append(
      kit.text({ text: `Đạo Lộ Kiếp Này — ${brief.ten} (${brief.canhGioi})`, variant: 'heading' }),
      kit.row({ label: 'Linh căn', value: `${brief.linhCan} · ${brief.heText}` }),
      kit.row({ label: 'Thể chất', value: brief.theChat }),
      kit.text({ text: `Hướng chơi hợp hệ: ${brief.buildHint}`, size: 'sm', block: true }),
      kit.text({ text: `Trọng tâm ${brief.canhGioi}: ${brief.roadmap.mucTieu}`, bold: true, size: 'sm', block: true }),
    );
    for (const line of brief.roadmap.viecNenLam) {
      const p = document.createElement('div');
      p.className = 'vkcn-p';
      p.textContent = `• ${line}`;
      card.append(p);
    }
    wrap.append(card);

    // Các cảnh báo hớ đang phát hiện
    const alerts = collectAlerts(tt, alertCfg);
    const alertCard = document.createElement('div');
    alertCard.className = 'vkcn-card';
    alertCard.append(kit.text({ text: `Lưu Ý Đừng Hớ Ngay Lúc Này (${alerts.length})`, variant: 'heading' }));
    if (!alerts.length) {
      const ok = document.createElement('div');
      ok.className = 'vkcn-alert is-good';
      ok.textContent = 'Hiện chưa phát hiện điểm dễ hớ nào ở kiếp này. Cứ yên tâm tu luyện!';
      alertCard.append(ok);
    } else {
      for (const a of alerts) {
        const div = document.createElement('div');
        div.className = `vkcn-alert ${a.tone === 'gold' ? 'is-gold' : ''}`;
        const hd = document.createElement('div');
        hd.className = 'vkcn-alert-head';
        const t = document.createElement('span');
        t.textContent = a.title;
        hd.append(t);
        if (a.article) {
          const lnk = document.createElement('button');
          lnk.type = 'button';
          lnk.className = 'vkcn-inline-link';
          lnk.textContent = 'Đọc bài gốc';
          lnk.onclick = () => openArticle(a.article);
          hd.append(lnk);
        }
        const body = document.createElement('div');
        body.textContent = a.text;
        div.append(hd, body);
        alertCard.append(div);
      }
    }
    wrap.append(alertCard);
  }

  // Công tắc tắt/bật từng nhóm nhắc hớ
  const cfgCard = document.createElement('div');
  cfgCard.className = 'vkcn-card';
  cfgCard.append(kit.text({ text: 'Bật / Tắt Nhắc Hớ Theo Từng Mảng', variant: 'heading' }));
  const items = [
    ['dot_pha', 'Nhắc trước Đột phá (Ý cảnh Dị Anh, Đan Thượng phẩm, Tâm ma, Đạo chướng)'],
    ['kinh_mach', 'Nhắc Kinh mạch (Điểm nghịch, Đứt mạch, Vượt ngưỡng nén Đan điền)'],
    ['di_hoa', 'Nhắc Dị hỏa (Chưa luyện hóa, Hỏa độc cao)'],
    ['ngu_linh', 'Nhắc Ngự linh (Mốc Hóa Hình Nguyên Anh, Cổ trùng tụt đàn)'],
    ['tam_ma_tong', 'Nhắc Tâm ma cao & Bảo vật mượn tông môn'],
  ];
  for (const [key, label] of items) {
    cfgCard.append(
      kit.toggle({
        label,
        checked: !!alertCfg[key],
        onChange: (on) => {
          alertCfg = { ...alertCfg, [key]: on };
          saveAlertCfg(alertCfg);
        },
      }),
    );
  }
  wrap.append(cfgCard);
}

// =========================================================================
// TAB 2: SỔ TAY TRA NHANH 24 BÀI HƯỚNG DẪN NGOẠI TUYẾN
// =========================================================================
function renderTraNhanh(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  let activeCat = 'all';
  let query = '';

  const searchInp = kit.input({
    placeholder: 'Tìm nhanh không dấu (vd: di anh, dot pha, di hoa, nen dan dien, hoa hinh)…',
    prefix: 'search',
    onChange: (v) => {
      query = v || '';
      pendingArticleId = null;
      drawList();
    },
  });
  wrap.append(searchInp);

  const catBar = document.createElement('div');
  catBar.className = 'vkcn-cat-bar';
  const listEl = document.createElement('div');
  listEl.className = 'vkcn-article-list';

  const drawCats = () => {
    catBar.replaceChildren();
    const cats = [{ id: 'all', name: 'Tất cả' }, ...WIKI_CATS];
    for (const c of cats) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vkcn-chip' + (activeCat === c.id ? ' is-on' : '');
      b.textContent = c.name;
      b.onclick = () => {
        activeCat = c.id;
        pendingArticleId = null;
        drawCats();
        drawList();
      };
      catBar.append(b);
    }
  };

  const drawList = () => {
    listEl.replaceChildren();
    const q = stripVi(query.trim());
    const pool = WIKI_CATS.filter((c) => activeCat === 'all' || c.id === activeCat).flatMap((c) => c.articles);

    let shown = 0;
    for (const art of pool) {
      const hay = stripVi(art.title + ' ' + (art.intro || []).join(' ') + ' ' + (art.subs || []).map((s) => s.t + ' ' + s.p.join(' ')).join(' '));
      if (q && !hay.includes(q)) continue;
      shown++;
      const isOpen = pendingArticleId === art.id || (q.length >= 2 && shown <= 2);
      listEl.append(
        kit.collapse({
          title: art.title,
          summary: `${art.subs?.length || 0} mục`,
          variant: 'card',
          open: isOpen,
          mount: (body) => {
            for (const line of art.intro || []) {
              const p = document.createElement('div');
              p.className = 'vkcn-p';
              p.textContent = line;
              body.append(p);
            }
            for (const sub of art.subs || []) {
              if (q && !stripVi(sub.t + ' ' + sub.p.join(' ')).includes(q) && !stripVi(art.title).includes(q)) continue;
              const h = document.createElement('div');
              h.className = 'vkcn-sub-h';
              h.textContent = sub.t;
              body.append(h);
              for (const line of sub.p || []) {
                const p = document.createElement('div');
                p.className = 'vkcn-p';
                p.textContent = line;
                body.append(p);
              }
            }
          },
        }),
      );
    }
    if (!shown) {
      listEl.append(kit.empty({ text: 'Không tìm thấy mục nào khớp từ khóa này.' }));
    }
  };

  drawCats();
  drawList();
  wrap.append(catBar, listEl);
}

// =========================================================================
// TAB 3: BẢNG TRA CỨU NHANH (DỊ HỎA, BÍ CẢNH, LUÂN HỒI)
// =========================================================================
function renderBangMeo(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  for (const sheet of QUICK_SHEETS) {
    const card = document.createElement('div');
    card.className = 'vkcn-card';
    card.append(kit.text({ text: sheet.title, variant: 'heading' }));
    const tbl = document.createElement('table');
    tbl.className = 'vkcn-table';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const h of sheet.headers) {
      const th = document.createElement('th');
      th.textContent = h;
      hr.append(th);
    }
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const r of sheet.rows) {
      const tr = document.createElement('tr');
      for (const cell of r) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.append(td);
      }
      tbody.append(tr);
    }
    tbl.append(thead, tbody);
    card.append(tbl);
    wrap.append(card);
  }
}
