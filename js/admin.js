/* หน้าผู้ดูแลระบบ (#/admin): ภาพรวมแบบ PM ว่าหน่วยใดรับแล้ว / ยังไม่รับ */
(function () {
  const U = window.U;
  const { esc, n, sum, pct, fmtPhone, thDate, thShort, thDateTime, GRADES, GRADE_FULL, STATUS, REGIONS, statusOf, statusDetail, badge, daysBetween, allocSets, shortage, provinceOf, regionOf, ic } = U;
  const App = window.App;
  const $app = document.getElementById('app');
  const SKEY = 'dltv-admin-key';
  const st = { data: null, q: '', type: '', region: '', status: '', sort: 'order', showPin: false };

  const getKey = () => { try { return sessionStorage.getItem(SKEY) || ''; } catch (_) { return ''; } };
  const setKey = k => { try { k ? sessionStorage.setItem(SKEY, k) : sessionStorage.removeItem(SKEY); } catch (_) {} };

  async function admin() {
    const key = getKey();
    if (!key) return login();
    if (!st.data) {
      $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูลผู้ดูแลระบบ…</div>';
      try { st.data = await Api.admin(key); } catch (e) { setKey(''); return login(e.message); }
    }
    draw();
  }

  function login(msg) {
    $app.innerHTML = `<div class="wrap"><div class="card login">
      <div class="lock">${ic('lock')}</div>
      <h2>เข้าสู่ระบบผู้ดูแล</h2>
      <p class="muted" style="margin:6px 0 0">ดูภาพรวมการส่งมอบสมุดใบงานของทุกหน่วยรับ</p>
      <form id="login-form">
        <div class="field"><label for="admin-pass">รหัสผ่าน</label>
          <input class="input" type="password" id="admin-pass" autocomplete="current-password" required autofocus></div>
        ${msg ? `<div class="error" style="margin:0">${esc(msg)}</div>` : ''}
        <button class="btn lg" type="submit">${ic('shield')} เข้าสู่ระบบ</button>
      </form></div></div>`;
    const f = $app.querySelector('#login-form');
    f.onsubmit = async e => {
      e.preventDefault();
      const k = f.querySelector('#admin-pass').value;
      const btn = f.querySelector('button');
      btn.disabled = true; btn.textContent = 'กำลังตรวจสอบ…';
      try { st.data = await Api.admin(k); setKey(k); draw(); }
      catch (ex) { login(ex.message); }
    };
  }

  /* ---------- คำนวณ ---------- */
  function enrich(a, today) {
    const r = a.receipt;
    const alloc = allocSets(a);
    const sh = r ? shortage(alloc, r.received) : null;
    return Object.assign(a, {
      _st: statusOf(a, today), _prov: provinceOf(a), _reg: regionOf(a), _alloc: sum(alloc),
      _recv: r && r.received ? sum(r.received) : null,
      _short: sh ? sum(sh.map(v => Math.max(v, 0))) : (r && r.short_total != null ? r.short_total : null)
    });
  }
  function filtered() {
    const { areas } = st.data;
    const q = st.q.trim().toLowerCase();
    const rows = areas.filter(a => (!st.type || a.type === st.type) && (!st.region || a._reg === st.region) &&
      (!st.status || a._st === st.status) &&
      (!q || [a.name, a._prov, a.address, a.area_id, a.receipt && a.receipt.receiver_name].join(' ').toLowerCase().includes(q)));
    const order = { overdue: 0, pending: 1, late: 2, ontime: 3 };
    const by = {
      order: null,
      status: (x, y) => order[x._st] - order[y._st],
      sets: (x, y) => y._alloc - x._alloc,
      short: (x, y) => (y._short || 0) - (x._short || 0),
      date: (x, y) => String((y.receipt || {}).receive_date || '').localeCompare(String((x.receipt || {}).receive_date || '')),
      name: (x, y) => x.name.localeCompare(y.name, 'th')
    }[st.sort];
    return by ? rows.slice().sort(by) : rows;
  }

  function ring(c, total) {
    const R = 70, C = 2 * Math.PI * R;
    const seg = [['ontime', 'var(--ok)'], ['late', '#ee9a2c'], ['overdue', '#f0b4aa'], ['pending', '#dfe3ee']];
    let off = 0;
    const arcs = seg.map(([k, col]) => {
      const len = total ? (c[k] / total) * C : 0;
      const s = `<circle r="${R}" cx="84" cy="84" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}"/>`;
      off += len;
      return s;
    }).join('');
    return `<div class="ring"><svg viewBox="0 0 168 168"><circle r="${R}" cx="84" cy="84" fill="none" stroke="#eef0f6" stroke-width="20"/>${arcs}</svg>
      <div class="c"><div><b>${pct(c.ontime + c.late, total).toFixed(0)}%</b><br><span>รับแล้ว ${n(c.ontime + c.late)}/${n(total)}</span></div></div></div>`;
  }

  /* ---------- วาดหน้า ---------- */
  function draw() {
    const { areas, today, settings } = st.data;
    areas.forEach(a => enrich(a, today));
    const c = { ontime: 0, late: 0, pending: 0, overdue: 0 };
    areas.forEach(a => c[a._st]++);
    const total = areas.length;
    const allocAll = sum(areas.map(a => a._alloc));
    const got = areas.filter(a => a.receipt);
    const allocGot = sum(got.map(a => a._alloc));
    const shortAll = sum(got.map(a => a._short || 0));
    const types = [...new Set(areas.map(a => a.type))];
    const regions = Object.keys(REGIONS).filter(r => areas.some(a => a._reg === r));

    // ภูมิภาค
    const regionRows = regions.map(r => {
      const xs = areas.filter(a => a._reg === r);
      const ok = xs.filter(a => a._st === 'ontime').length, lt = xs.filter(a => a._st === 'late').length, ov = xs.filter(a => a._st === 'overdue').length;
      return `<div class="rbar"><div class="lab"><b>${esc(r)}</b><span>${n(xs.length)} หน่วย · ${n(sum(xs.map(a => a._alloc)))} ชุด</span></div>
        <div class="bar"><i class="b-ok" style="width:${pct(ok, xs.length)}%"></i><i class="b-late" style="width:${pct(lt, xs.length)}%"></i><i class="b-over" style="width:${pct(ov, xs.length)}%"></i></div>
        <div class="val">${n(ok + lt)}/${n(xs.length)}</div></div>`;
    }).join('');

    // ยอดชุดรายชั้น (เฉพาะหน่วยที่บันทึกรับแล้ว)
    const gAlloc = GRADES.map((_, i) => sum(areas.map(a => a.s[i])));
    const gAllocGot = GRADES.map((_, i) => sum(got.map(a => a.s[i])));
    const gRecv = GRADES.map((_, i) => sum(got.map(a => (a.receipt.received ? a.receipt.received[i] : a.s[i]))));
    const gShort = GRADES.map((_, i) => sum(got.map(a => a.receipt.received ? Math.max(a.s[i] - a.receipt.received[i], 0) : 0)));

    // ต้องติดตาม
    const follow = areas.filter(a => a._st === 'overdue').sort((x, y) => y._alloc - x._alloc)
      .concat(got.filter(a => a.receipt.complete === 'ไม่ครบ').sort((x, y) => (y._short || 0) - (x._short || 0)));

    $app.innerHTML = `
      <section class="hero"><div class="wrap hero-in">
        <span class="eyebrow">${ic('shield')} ผู้ดูแลระบบ · ข้อมูล ณ ${thDate(today)}</span>
        <h1>ภาพรวมการส่งมอบสมุดใบงาน</h1>
        <p>${esc(settings.term || '')} · กำหนดส่งมอบภายใน ${thDate(settings.dueDate)} · ${n(total)} หน่วยรับ ${n(sum(areas.map(a => a.school_count)))} โรงเรียน</p>
        <div class="hero-actions">
          <button class="btn white" id="a-refresh">${ic('refresh')} รีเฟรชข้อมูล</button>
          <button class="btn gold" id="a-pdf">${ic('download')} ส่งออก PDF</button>
          <button class="btn glass" id="a-csv">${ic('sheet')} ส่งออก CSV</button>
          <span class="spacer"></span>
          <button class="btn glass" id="a-logout">${ic('logout')} ออกจากระบบ</button>
        </div>
      </div></section>
      <div class="wrap lift">
        <div class="stats">
          ${stat('', 'box', 'หน่วยรับทั้งหมด', total, n(allocAll) + ' ชุด')}
          ${stat('ontime', 'check', 'รับแล้ว · ตามกำหนด', c.ontime, pct(c.ontime, total).toFixed(1) + '% ของทั้งหมด')}
          ${stat('late', 'clock', 'รับแล้ว · ล่าช้า', c.late, pct(c.late, total).toFixed(1) + '% ของทั้งหมด')}
          ${stat('pending', 'calendar', 'ยังไม่รับ · ยังไม่ถึงกำหนด', c.pending, 'หน่วยรับ')}
          ${stat('overdue', 'alert', 'ยังไม่รับ · เกินกำหนด', c.overdue, 'ต้องติดตาม')}
        </div>
        <div class="grid-2">
          <div class="card"><div class="card-h"><h2>ความคืบหน้า</h2><span class="sub">นับเป็นจำนวนหน่วยรับ</span></div>
            <div class="ring-wrap">${ring(c, total)}
              <div class="ring-legend">
                <div><i style="background:var(--ok)"></i>รับแล้ว · ตามกำหนด<b>${n(c.ontime)}</b></div>
                <div><i style="background:#ee9a2c"></i>รับแล้ว · ล่าช้า<b>${n(c.late)}</b></div>
                <div><i style="background:#f0b4aa"></i>ยังไม่รับ · เกินกำหนด<b>${n(c.overdue)}</b></div>
                <div><i style="background:#dfe3ee"></i>ยังไม่รับ · ยังไม่ถึงกำหนด<b>${n(c.pending)}</b></div>
              </div></div>
            <div style="margin-top:20px"><div class="row small" style="margin-bottom:6px"><b>ยืนยันรับแล้ว ${n(allocGot)} / ${n(allocAll)} ชุด</b><span class="spacer"></span><span class="muted">${pct(allocGot, allocAll).toFixed(1)}%</span></div>
              <div class="bar"><i class="b-ok" style="width:${pct(allocGot, allocAll)}%"></i></div>
              ${shortAll ? `<div class="small" style="margin-top:8px;color:var(--over)">${ic('alert')} แจ้งขาดรวม ${n(shortAll)} ชุด</div>` : ''}</div>
          </div>
          <div class="card"><div class="card-h"><h2>แยกตามภูมิภาค</h2><span class="sub">รับแล้ว / ทั้งหมด (หน่วย)</span></div>
            ${regionRows}
            <div class="legend"><span><i style="background:var(--ok)"></i>ตามกำหนด</span><span><i style="background:#ee9a2c"></i>ล่าช้า</span><span><i style="background:#f0b4aa"></i>เกินกำหนด</span><span><i style="background:#e9ecf4"></i>ยังไม่ถึงกำหนด</span></div>
          </div>
        </div>
        <div class="grid-2" style="margin-top:20px">
          <div class="card"><div class="card-h"><h2>ยอดชุดรายชั้น</h2><span class="sub">เทียบยอดจัดสรรกับยอดที่หน่วยรับนับได้จริง</span></div>
            <div class="table-wrap"><table class="data grade-tbl">
              <thead><tr><th>ชั้น</th><th></th><th class="num">จัดสรรทั้งหมด</th><th class="num">จัดสรร (หน่วยที่รับแล้ว)</th><th class="num">ได้รับจริง</th><th class="num">ขาด</th></tr></thead>
              <tbody>${GRADES.map((g, i) => `<tr><td>${g}</td><td></td><td class="num">${n(gAlloc[i])}</td><td class="num">${n(gAllocGot[i])}</td><td class="num"><b>${n(gRecv[i])}</b></td>
                <td class="num ${gShort[i] ? 'short' : 'zero'}">${gShort[i] ? n(gShort[i]) : '–'}</td></tr>`).join('')}</tbody>
              <tfoot><tr><td>รวม</td><td></td><td class="num">${n(sum(gAlloc))}</td><td class="num">${n(sum(gAllocGot))}</td><td class="num">${n(sum(gRecv))}</td><td class="num">${sum(gShort) ? n(sum(gShort)) : '–'}</td></tr></tfoot>
            </table></div></div>
          <div class="card follow"><div class="card-h"><h2>ต้องติดตาม</h2><span class="sub">ยังไม่รับและเกินกำหนด / รับแล้วแต่ไม่ครบ</span></div>
            ${follow.length ? `<ul>${follow.slice(0, 8).map(a => `<li>
              <div class="nm"><a href="#/area/${encodeURIComponent(a.area_id)}">${esc(a.name)}</a>
                <span>${a._st === 'overdue' ? `เลยกำหนด ${daysBetween(a.due_date, today)} วัน · ${n(a._alloc)} ชุด` : `ขาด ${n(a._short || 0)} ชุด${a.receipt.missing_codes.length ? ' · ' + a.receipt.missing_codes.length + ' โรงเรียน' : ''} · ${esc(a.receipt.receiver_name)}`}</span></div>
              ${a.phone ? `<a class="btn ghost sm" href="tel:${esc(a.phone)}">${ic('phone')} ${esc(fmtPhone(a.phone))}</a>` : ''}
              ${a._st === 'overdue' ? badge('overdue', true) : '<span class="badge st-late">ไม่ครบ</span>'}</li>`).join('')}</ul>
              ${follow.length > 8 ? `<div class="count-note">และอีก ${n(follow.length - 8)} หน่วย · ดูทั้งหมดในตารางด้านล่าง</div>` : ''}`
              : `<div class="empty">${ic('check')} ไม่มีหน่วยที่ต้องติดตาม</div>`}
          </div>
        </div>

        <div class="card" style="margin-top:20px" id="tbl-card">
          <div class="card-h"><h2>รายละเอียดทุกหน่วยรับ</h2><span class="spacer"></span>
            <label class="small row" style="gap:6px;cursor:pointer"><input type="checkbox" class="chk" id="a-pin" ${st.showPin ? 'checked' : ''}> แสดงรหัสยืนยัน</label></div>
          <div class="toolbar">
            <div class="search-box">${ic('search')}<input type="search" class="input" id="a-q" placeholder="ค้นหาหน่วยรับ / จังหวัด / ชื่อผู้ตรวจรับ" value="${esc(st.q)}"></div>
            <select id="a-type" aria-label="ประเภท"><option value="">ทุกประเภท</option>${types.map(t => `<option ${st.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
            <select id="a-region" aria-label="ภูมิภาค"><option value="">ทุกภูมิภาค</option>${regions.map(t => `<option ${st.region === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
            <select id="a-status" aria-label="สถานะ"><option value="">ทุกสถานะ</option>${Object.keys(STATUS).map(k => `<option value="${k}" ${st.status === k ? 'selected' : ''}>${STATUS[k].label}</option>`).join('')}</select>
            <select id="a-sort" aria-label="เรียงตาม">
              ${[['order', 'เรียงตามลำดับเดิม'], ['status', 'เรียงตามสถานะ (ต้องติดตามก่อน)'], ['sets', 'เรียงตามจำนวนชุด'], ['short', 'เรียงตามจำนวนที่ขาด'], ['date', 'เรียงตามวันที่รับล่าสุด'], ['name', 'เรียงตามชื่อ']]
                .map(([k, l]) => `<option value="${k}" ${st.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </div>
          <div id="a-list"></div>
        </div>
      </div>`;

    $app.querySelectorAll('.stat').forEach(b => b.onclick = () => {
      st.status = b.dataset.st; draw(); document.getElementById('tbl-card').scrollIntoView();
    });
    const bind = (id, k, redraw) => { const el = $app.querySelector(id); el[el.tagName === 'INPUT' ? 'oninput' : 'onchange'] = () => { st[k] = el.value; redraw ? draw() : list(); }; };
    bind('#a-q', 'q'); bind('#a-type', 'type'); bind('#a-region', 'region'); bind('#a-status', 'status', true); bind('#a-sort', 'sort');
    $app.querySelector('#a-pin').onchange = e => { st.showPin = e.target.checked; list(); };
    $app.querySelector('#a-refresh').onclick = e => App.busy(e.currentTarget, 'กำลังโหลด…', async () => { st.data = await Api.admin(getKey()); App.state.init = null; draw(); App.toast('อัปเดตข้อมูลล่าสุดแล้ว', true); });
    $app.querySelector('#a-logout').onclick = () => { setKey(''); st.data = null; login(); };
    $app.querySelector('#a-csv').onclick = csv;
    $app.querySelector('#a-pdf').onclick = exportMenu;
    list();
  }

  function stat(key, icon, label, val, sub) {
    return `<button class="stat ${key} ${st.status === key ? 'active' : ''}" data-st="${key}">
      <div class="k"><span class="dot">${ic(icon)}</span>${label}</div><div class="v">${n(val)}</div><div class="s">${sub}</div></button>`;
  }

  function list() {
    const { today } = st.data;
    const rows = filtered();
    const el = document.getElementById('a-list');
    el.innerHTML = `<div class="table-wrap scroll-y" style="max-height:720px"><table class="data">
      <thead><tr><th>ที่</th><th>หน่วยรับ</th><th class="num">รร.</th><th class="num">จัดสรร (ชุด)</th><th>กำหนด</th><th>วันที่รับ</th><th>ผู้ตรวจรับ</th><th class="num">ได้รับจริง</th><th class="num">ขาด</th><th>สถานะ</th>${st.showPin ? '<th>รหัสยืนยัน</th>' : ''}</tr></thead>
      <tbody>${rows.map((a, i) => {
        const r = a.receipt;
        return `<tr><td class="muted">${i + 1}</td>
          <td><a href="#/area/${encodeURIComponent(a.area_id)}" style="font-weight:600;text-decoration:none;white-space:nowrap">${esc(a.name)}</a><span class="sub">${esc(a.type)} · ${esc(a._prov)}</span>
            <div class="acts">
              <a class="act" href="#/area/${encodeURIComponent(a.area_id)}">${ic('eye')} ดูรายละเอียด</a>
              <button class="act" data-pdf="${esc(a.area_id)}" title="${r ? 'ดาวน์โหลดใบตรวจรับ PDF' : 'ดาวน์โหลดใบรายการ PDF (ยังไม่รับ)'}">${ic('download')} PDF</button>
              ${r ? `<button class="act danger" data-cancel="${esc(a.area_id)}" title="ยกเลิกการบันทึกรับ">${ic('x')} ยกเลิก</button>` : ''}
            </div></td>
          <td class="num">${n(a.school_count)}</td><td class="num">${n(a._alloc)}</td>
          <td class="nw">${thShort(a.due_date)}</td>
          <td class="nw">${r ? thShort(r.receive_date) : '<span class="muted">–</span>'}</td>
          <td>${r ? `${esc(r.receiver_name)}<span class="sub">${esc(r.position)}</span><span class="sub nw">${ic('phone')} ${esc(fmtPhone(r.phone))}</span>` : (a.phone ? `<span class="sub nw">สำนักงาน ${esc(fmtPhone(a.phone))}</span>` : '<span class="muted">–</span>')}</td>
          <td class="num">${a._recv != null ? n(a._recv) : '–'}</td>
          <td class="num" style="${a._short ? 'color:var(--over);font-weight:700' : ''}">${a._short ? n(a._short) : '–'}</td>
          <td>${badge(a._st)}<span class="sub">${statusDetail(a, today)}</span></td>
          ${st.showPin ? `<td>${a.pin ? `<span class="pin">${esc(a.pin)}</span>` : '<span class="muted">–</span>'}</td>` : ''}
          </tr>`;
      }).join('') || '<tr><td colspan="12" class="empty">ไม่พบรายการ</td></tr>'}</tbody></table></div>
      <div class="count-note">แสดง ${n(rows.length)} หน่วยรับ · ${n(sum(rows.map(a => a.school_count)))} โรงเรียน · ${n(sum(rows.map(a => a._alloc)))} ชุด</div>`;
    el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () =>
      App.busy(b, '…', async () => Pdf.receiptDoc(await Api.area(b.dataset.pdf))));
    el.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
      const a = st.data.areas.find(x => x.area_id === b.dataset.cancel);
      if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยันยกเลิก'; return; }
      await App.busy(b, '…', async () => {
        await Api.cancel({ areaId: a.area_id, adminKey: getKey() });
        st.data = await Api.admin(getKey());
        App.state.init = null;
        App.toast('ยกเลิกการบันทึกรับของ ' + a.name + ' แล้ว', true);
        draw();
      });
    });
  }

  function filterLabel() {
    return [st.type, st.region, st.status && STATUS[st.status].label, st.q && `ค้นหา "${st.q}"`].filter(Boolean).join(' · ');
  }

  /** เมนูส่งออก PDF */
  function exportMenu() {
    const { today } = st.data;
    const rows = filtered();
    const got = rows.filter(a => a.receipt);
    const fl = filterLabel();
    const opt = (k, icon, title, desc, count, disabled) => `<button class="exp-opt" data-k="${k}" ${disabled ? 'disabled' : ''}>
      <span class="dot">${ic(icon)}</span><span><b>${title}</b><small>${desc}</small></span><span class="cnt">${n(count)}</span></button>`;
    const m = App.modal({
      tone: 'ask', icon: 'download', title: 'ส่งออก PDF',
      lead: fl ? `ใช้ตัวกรองปัจจุบัน: ${esc(fl)}` : 'ข้อมูลทุกหน่วยรับ',
      body: `<div class="exp-list">
        ${opt('sum', 'sheet', 'รายงานสรุปสถานะ', 'ตารางสรุปทุกหน่วยตามตัวกรอง · คลิกชื่อใน PDF เพื่อเปิดดูรายละเอียดได้', rows.length, !rows.length)}
        ${opt('sumgot', 'check', 'รายงานสรุปเฉพาะหน่วยที่รับแล้ว', 'ผู้ตรวจรับ วันที่รับ จำนวนที่ได้รับจริง และที่ขาด', got.length, !got.length)}
        ${opt('bundle', 'file', 'ใบตรวจรับของหน่วยที่รับแล้ว (รวมไฟล์เดียว)', 'ใบตรวจรับเต็มรูปแบบของแต่ละหน่วย พร้อมรายชื่อโรงเรียนและช่องลงชื่อ', got.length, !got.length)}
      </div>`,
      actions: [{ label: 'ปิด', cls: 'ghost' }]
    });
    m.querySelectorAll('.exp-opt').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      App.closeModal();
      if (k === 'sum') return runSummary(rows, 'รายงานสรุปสถานะการส่งมอบสมุดใบงาน DLTV', fl, `รายงานสรุปการส่งมอบใบงาน_${today}.pdf`);
      if (k === 'sumgot') return runSummary(got, 'รายงานสรุปหน่วยรับที่ตรวจรับแล้ว', ['เฉพาะหน่วยที่รับแล้ว', fl].filter(Boolean).join(' · '), `รายงานหน่วยที่รับแล้ว_${today}.pdf`);
      return runBundle(got);
    });
  }

  async function runSummary(areas, title, label, filename) {
    App.modal({ tone: 'wait', title: 'กำลังสร้าง PDF…', lead: `${n(areas.length)} หน่วยรับ`, dismiss: false });
    try {
      await Pdf.summaryDoc({ areas, today: st.data.today, title, filterLabel: label, filename });
      App.closeModal();
      App.toast('ดาวน์โหลด PDF เรียบร้อยแล้ว', true);
    } catch (e) {
      App.modal({ tone: 'err', icon: 'alert', title: 'สร้าง PDF ไม่สำเร็จ', lead: esc(e.message), actions: [{ label: 'ปิด' }] });
    }
  }

  /** ใบตรวจรับหลายหน่วยรวมเป็นไฟล์เดียว: โหลดรายละเอียดทีละหน่วย แล้วประกอบ PDF */
  async function runBundle(areas) {
    let cancelled = false;
    const m = App.modal({
      tone: 'wait', title: 'กำลังเตรียมใบตรวจรับ…', lead: 'กำลังโหลดข้อมูล 0 / ' + n(areas.length) + ' หน่วย',
      body: '<div class="bar" style="margin:6px 0 4px"><i class="b-ok" id="bp" style="width:0%"></i></div><p class="muted small" style="text-align:center;margin:8px 0 0">ใช้เวลาประมาณหน่วยละ 1–3 วินาที กรุณาอย่าปิดหน้านี้</p>',
      actions: [{ label: 'ยกเลิก', cls: 'ghost', onClick: () => { cancelled = true; } }], dismiss: false
    });
    const lead = m.querySelector('.lead'), bar = m.querySelector('#bp');
    const set = (txt, p) => { lead.textContent = txt; bar.style.width = p + '%'; };
    try {
      const list = new Array(areas.length);
      let done = 0, next = 0;
      const worker = async () => {
        while (next < areas.length && !cancelled) {
          const i = next++;
          list[i] = await Api.area(areas[i].area_id);
          done++;
          set(`กำลังโหลดข้อมูล ${n(done)} / ${n(areas.length)} หน่วย`, (done / areas.length) * 40);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (cancelled) return;
      m.querySelector('h3').textContent = 'กำลังสร้าง PDF…';
      const pages = await Pdf.receiptsBundle(list, `ใบตรวจรับ_หน่วยที่รับแล้ว_${st.data.today}.pdf`,
        (k, total, pg) => set(`สร้างใบตรวจรับแล้ว ${n(k)} / ${n(total)} หน่วย (${n(pg)} หน้า)`, 40 + (k / total) * 60));
      App.closeModal();
      App.toast(`ดาวน์โหลดใบตรวจรับ ${n(areas.length)} หน่วย (${n(pages)} หน้า) เรียบร้อยแล้ว`, true);
    } catch (e) {
      App.modal({ tone: 'err', icon: 'alert', title: 'สร้าง PDF ไม่สำเร็จ', lead: esc(e.message), actions: [{ label: 'ปิด' }] });
    }
  }

  function csv() {
    const rows = filtered();
    const head = ['area_id', 'หน่วยรับ', 'ประเภท', 'จังหวัด', 'ภาค', 'โรงเรียน', 'จัดสรร(ชุด)', ...GRADES.map(g => 'จัดสรร ' + g), 'กำหนดส่ง',
      'สถานะ', 'วันที่รับ', 'การส่งมอบ', 'ผู้ตรวจรับ', 'ตำแหน่ง', 'โทรศัพท์', ...GRADES.map(g => 'ได้รับจริง ' + g), 'ได้รับจริงรวม', 'ขาดรวม', 'ผลตรวจนับ', 'รร.ไม่ครบ', 'หมายเหตุ'];
    const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [head.map(q).join(',')].concat(rows.map(a => {
      const r = a.receipt || {};
      return [a.area_id, a.name, a.type, a._prov, a._reg, a.school_count, a._alloc, ...a.s, a.due_date, STATUS[a._st].label,
        r.receive_date || '', r.timing || '', r.receiver_name || '', r.position || '', r.phone ? '\'' + fmtPhone(r.phone) : '',
        ...(r.received || ['', '', '', '', '', '']), a._recv == null ? '' : a._recv, a._short == null ? '' : a._short,
        r.complete || '', (r.missing_codes || []).join(' '), r.note || ''].map(q).join(',');
    }));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `สถานะการส่งมอบใบงาน_${st.data.today}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.Views.admin = admin;
  window.AdminState = st;
})();
