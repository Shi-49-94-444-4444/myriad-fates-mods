// Sổ Thương Hội & Chênh Lệch Giá Vùng — 100% chỉ đọc, không khóa Tỉ thí
import {
  MOD_ID,
  analyzeMarkets,
  inspectSingleItemPrice,
  inspectCurrentPlaceMarket,
} from './lib/market_engine.js';

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt, mod) {
    // 1. Ô báo nhanh trên Dock
    const dock = mod.ui.addDock({
      id: 'thuong_hoi_nhanh',
      title: 'Thương hội',
      mount(el) {
        const draw = () => {
          const res = analyzeMarkets(tt);
          if (!res.cities.length) {
            el.textContent = 'Chưa vào kiếp';
            return;
          }
          const top = res.routes[0];
          el.textContent = top
            ? `Lời nhất: ${top.itemName} (+${top.profitPerUnit} LT/món)`
            : `${res.activeNews.length} tin biến động giá`;
        };
        draw();
        return tt.subscribe(draw);
      },
    });

    tt.subscribe(() => {
      try {
        const res = analyzeMarkets(tt);
        dock.setValue(res.routes[0] ? `+${res.routes[0].profitPerUnit} LT` : `${res.glutAlerts.length} bão hòa`);
      } catch {}
    });

    // 2. Bảng chính 3 thẻ (mở từ góc Mod, khung Thành/Trấn và nút «Giá bán» ngay trên đầu Túi đồ)
    let marketModal = null;
    const openMarketModal = (defaultTab = 'bag') => {
      try { marketModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Sổ Thương Hội',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountMain(el, tt, { defaultTab });
        },
      });
      marketModal = h;
      h?.closed?.then?.(() => { if (marketModal === h) marketModal = null; });
    };

    mod.ui.addPanel({
      id: 'so_thuong_hoi_panel',
      title: 'Sổ Thương Hội',
      mount(el) {
        return mountMain(el, tt);
      },
    });

    mod.ui.addSlot('characterTab', {
      id: 'so_thuong_hoi_tab',
      title: 'Thương hội',
      mount(el, ttApi) {
        return mountMain(el, ttApi);
      },
    });

    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const bagBar = document.querySelector('.bnv-tieu-de-tui-nut');
        if (!bagBar || bagBar.querySelector('.sth-bag-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-act btn-flat btn-xs bnv-don-nut sth-bag-btn';
        btn.textContent = 'Giá bán';
        btn.title = 'Xem thành nào mua đồ trong túi được giá cao nhất';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openMarketModal('bag');
        };
        bagBar.prepend(btn);
      };
      let queued = false;
      const obs = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; inject(); });
      });
      obs.observe(document.body, { childList: true, subtree: true });
      inject();
    }

    // 3. Gắn ngay trong khung Vào Thành / Trấn / Kinh Đô (placeInfo): xem nhanh món nên mua/bán tại chỗ
    mod.ui.addSlot('placeInfo', {
      id: 'thuong_hoi_place',
      title: 'Thương Hội · Giá vùng tại đây',
      mount(el, ttApi) {
        const snap = inspectCurrentPlaceMarket(ttApi);
        const det = el.closest('details');
        if (!snap) {
          if (det) det.hidden = true;
          return;
        }
        if (det) det.hidden = false;
        const kit = ttApi.ui.kit;
        const box = document.createElement('div');
        box.className = 'sth-inline-box';

        if (snap.buyHere.length) {
          for (const r of snap.buyHere) {
            const p = document.createElement('div');
            p.textContent = `Mua tại đây: ${r.itemName} (${r.buyPrice} LT) → bán ở ${r.toName} lời +${r.profitPerUnit} LT/món (+${r.marginPct}%).`;
            box.append(p);
          }
        } else if (snap.topGlobalRoute) {
          const r = snap.topGlobalRoute;
          const p = document.createElement('div');
          p.textContent = `Tuyến lời nhất hiện tại: ${r.itemName} (${r.fromName} → ${r.toName}, +${r.profitPerUnit} LT/món).`;
          box.append(p);
        }

        if (snap.sellHereBag.length) {
          const p = document.createElement('div');
          p.className = 'sth-profit';
          p.textContent = `Nên bán ngay tại đây: ${snap.sellHereBag.map((b) => `${b.itemName} (${b.bestPrice} LT)`).join(', ')}.`;
          box.append(p);
        }
        if (snap.localGluts.length) {
          const p = document.createElement('div');
          p.style.color = 'var(--ui-accent, #9b221c)';
          p.textContent = `Cảnh báo bão hòa tại đây: ${snap.localGluts.map((g) => g.groupKey).join(', ')} đang bị ép giá.`;
          box.append(p);
        }

        const btnRow = document.createElement('div');
        btnRow.style.marginTop = '4px';
        btnRow.append(
          kit.button({
            text: 'Xem sổ thương hội',
            kind: 'flat',
            size: 'xs',
            onClick: () => mod.ui.openPanel('so_thuong_hoi_panel'),
          }),
        );
        box.append(btnRow);
        el.append(box);
      },
    });

    // 4. Gắn 1 dòng gợi ý giá bán ngay trong thẻ chi tiết vật phẩm (itemTooltip)
    mod.ui.addSlot('itemTooltip', {
      id: 'thuong_hoi_item_tip',
      mount(el, ttApi, itemId) {
        const info = inspectSingleItemPrice(ttApi, itemId);
        if (!info) {
          if (el.parentElement) el.parentElement.hidden = true;
          return;
        }
        const line = document.createElement('div');
        line.className = 'sth-tip-line';
        line.textContent = info.extra > 0
          ? `Bán cao nhất ở ${info.bestCityName}: ${info.bestPrice} LT (hơn tại chỗ +${info.extra} LT)`
          : `Giá thu mua cao nhất ở ${info.bestCityName}: ${info.bestPrice} LT`;
        el.append(line);
      },
    });
  },
});

function mountMain(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'sth-root';
  el.append(root);

  let activeTab = opts.defaultTab || 'routes';
  const render = () => {
    root.replaceChildren();
    if (!tt.state?.()?.run) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để tra cứu chênh lệch giá và tuyến buôn.' }));
      return;
    }
    const data = analyzeMarkets(tt);
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'routes', title: `Tuyến buôn (${data.routes.length})`, mount: (b) => renderRoutes(b, tt, data) },
          { id: 'bag', title: `Túi đồ (${data.bagOpportunities.length})`, mount: (b) => renderBag(b, tt, data) },
          { id: 'news', title: `Biến động (${data.activeNews.length + data.glutAlerts.length})`, mount: (b) => renderNews(b, tt, data) },
        ],
      }),
    );
  };
  render();
  return () => {};
}

function makeTravelBtn(tt, slot, label) {
  return tt.ui.kit.button({
    text: label,
    kind: 'flat',
    size: 'xs',
    onClick: () => {
      try {
        tt.game.travelTo(slot);
        tt.ui.toast(`Đang khởi hành tới ${tt.game?.env?.world?.info?.(slot)?.ten || slot}`);
      } catch (e) {
        tt.ui.toast(`Chưa thể đi ngay: ${e?.message || e}`);
      }
    },
  });
}

function renderRoutes(box, tt, data) {
  const kit = tt.ui.kit;
  const card = document.createElement('div');
  card.className = 'sth-card';
  card.append(
    kit.text({ text: 'Tuyến buôn lời nhất', variant: 'heading' }),
  );
  if (!data.routes.length) {
    card.append(kit.text({ text: 'Chưa có tuyến chênh lệch giá dương nào lúc này.', variant: 'muted', size: 'sm' }));
    box.append(card);
    return;
  }
  const list = document.createElement('div');
  list.className = 'sth-list';
  for (const r of data.routes) {
    const row = document.createElement('div');
    row.className = `sth-entry ${r.crossSea ? 'is-hot' : 'is-good'}`;
    const left = document.createElement('div');
    left.className = 'sth-info';
    const title = document.createElement('div');
    title.innerHTML = '';
    const nm = document.createElement('strong');
    nm.textContent = r.itemName;
    const pr = document.createElement('span');
    pr.className = 'sth-profit';
    pr.style.marginLeft = '6px';
    pr.textContent = `+${r.profitPerUnit} LT/món (+${r.marginPct}%)`;
    title.append(nm, pr);

    const meta = document.createElement('div');
    meta.className = 'sth-meta';
    meta.textContent = `Mua tại ${r.fromName} (${r.buyPrice} LT) → Bán tại ${r.toName} (${r.sellPrice} LT) · Cách ${r.dist} dặm${r.crossSea ? ' · Vượt biển Đông–Tây' : ''}`;
    left.append(title, meta);

    const acts = document.createElement('div');
    acts.className = 'sth-acts';
    acts.append(makeTravelBtn(tt, r.fromSlot, 'Đi mua'), makeTravelBtn(tt, r.toSlot, 'Đi bán'));
    row.append(left, acts);
    list.append(row);
  }
  card.append(list);
  box.append(card);
}

function renderBag(box, tt, data) {
  const kit = tt.ui.kit;
  const card = document.createElement('div');
  card.className = 'sth-card';
  card.append(
    kit.text({ text: 'Nơi bán đồ trong túi', variant: 'heading' }),
  );
  if (!data.bagOpportunities.length) {
    card.append(kit.text({ text: 'Trong túi chưa có đặc sản hoặc vật phẩm có chênh lệch giá bán đáng kể.', variant: 'muted', size: 'sm' }));
    box.append(card);
    return;
  }
  const list = document.createElement('div');
  list.className = 'sth-list';
  for (const b of data.bagOpportunities) {
    const row = document.createElement('div');
    row.className = `sth-entry ${b.extraTotal > 0 ? 'is-good' : ''}`;
    const left = document.createElement('div');
    left.className = 'sth-info';
    const t = document.createElement('strong');
    t.textContent = `${b.itemName} ×${b.qty}`;
    const m = document.createElement('div');
    m.className = 'sth-meta';
    m.textContent = `Bán tốt nhất ở ${b.bestCityName}: ${b.bestPrice} LT/món (tại chỗ: ${b.localSell} LT${b.extraTotal > 0 ? ` · chênh thêm +${b.extraTotal} LT` : ''})`;
    left.append(t, m);
    const acts = document.createElement('div');
    acts.className = 'sth-acts';
    acts.append(makeTravelBtn(tt, b.bestCitySlot, 'Đi bán'));
    row.append(left, acts);
    list.append(row);
  }
  card.append(list);
  box.append(card);
}

function renderNews(box, tt, data) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'sth-root';

  const c1 = document.createElement('div');
  c1.className = 'sth-card';
  c1.append(kit.text({ text: 'Biến động theo thế cục', variant: 'heading' }));
  if (!data.activeNews.length) {
    c1.append(kit.text({ text: 'Chưa ghi nhận biến động giá đặc biệt nào từ thế cục.', variant: 'muted', size: 'sm' }));
  } else {
    for (const n of data.activeNews) {
      const row = document.createElement('div');
      row.className = 'sth-entry is-warn';
      const left = document.createElement('div');
      left.className = 'sth-info';
      const t = document.createElement('strong');
      t.textContent = n.nation;
      const m = document.createElement('div');
      m.className = 'sth-meta';
      m.textContent = n.text;
      left.append(t, m);
      row.append(left);
      if (n.slot) {
        const acts = document.createElement('div');
        acts.className = 'sth-acts';
        acts.append(makeTravelBtn(tt, n.slot, 'Xem vùng'));
        row.append(acts);
      }
      c1.append(row);
    }
  }
  wrap.append(c1);

  const c2 = document.createElement('div');
  c2.className = 'sth-card';
  c2.append(kit.text({ text: 'Vùng đang ép giá', variant: 'heading' }));
  if (!data.glutAlerts.length) {
    c2.append(kit.text({ text: 'Thị trường khắp nơi hiện chưa có vùng nào bị ép giá nặng do xả hàng.', variant: 'muted', size: 'sm' }));
  } else {
    for (const g of data.glutAlerts) {
      const row = document.createElement('div');
      row.className = 'sth-entry is-hot';
      const left = document.createElement('div');
      const t = document.createElement('strong');
      t.textContent = `${g.placeName} · Nhóm ${g.groupKey}`;
      const m = document.createElement('div');
      m.className = 'sth-meta';
      m.textContent = `Mức ngập hàng hiện tại: ${g.level} (nên đem nhóm hàng này sang thành khác bán).`;
      left.append(t, m);
      row.append(left);
      c2.append(row);
    }
  }
  wrap.append(c2);
  box.append(wrap);
}
