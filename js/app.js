/* หน้าสาธารณะ: ค้นหาหน่วยรับ (#/) และหน้าตรวจรับรายหน่วย (#/area/<id>) */
(function () {
  const U = window.U;
  const { esc, n, sum, pct, fmtPhone, thDate, thShort, thDateTime, GRADES, GRADE_FULL, STATUS, statusOf, statusDetail, badge, daysBetween, allocSets, shortage, provinceOf, ic } = U;
  const $app = document.getElementById('app');

  const App = window.App = {
    state: { init: null, q: '', type: '', status: '' },
    toast(msg, ok) {
      const t = document.getElementById('toast');
      t.innerHTML = (ok ? ic('check') : '') + esc(msg);
      t.hidden = false;
      clearTimeout(App._t);
      App._t = setTimeout(() => { t.hidden = true; }, 3800);
    },
    fail(err) {
      $app.innerHTML = `<div class="wrap"><div class="card" style="margin-top:28px">
        <div class="card-h">${ic('alert')}<h2>โหลดข้อมูลไม่สำเร็จ</h2></div>
        <div class="error" style="margin-top:0">${esc(err.message || err)}</div>
        <p class="muted">ตรวจสอบ API_URL ใน js/config.js และการ Deploy ของ Apps Script</p>
        <button class="btn ghost" onclick="location.reload()">${ic('refresh')} ลองใหม่</button></div></div>`;
    },
    async loadInit(force) {
      if (!App.state.init || force) App.state.init = await Api.init();
      return App.state.init;
    },
    /** กล่องข้อความกลางจอ: tone = ok | late | err | ask | wait */
    modal({ tone = 'ask', icon, title, lead, body = '', actions = [], dismiss = true }) {
      App.closeModal();
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="modal ${tone}" role="dialog" aria-modal="true" aria-labelledby="m-title">
        <div class="modal-top">${tone === 'wait' ? '<div class="spinner"></div>' : `<div class="modal-icon">${ic(icon || 'check')}</div>`}
          <h3 id="m-title">${title}</h3>${lead ? `<p class="lead">${lead}</p>` : ''}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        ${actions.length ? `<div class="modal-actions">${actions.map((a, i) => `<button class="btn ${a.cls || ''}" data-i="${i}">${a.label}</button>`).join('')}</div>` : '<div style="height:18px"></div>'}
      </div>`;
      document.body.appendChild(back);
      document.body.style.overflow = 'hidden';
      back.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const a = actions[b.dataset.i];
        if (a.keepOpen) a.onClick && a.onClick(b); else { App.closeModal(); a.onClick && a.onClick(b); }
      });
      if (dismiss) {
        back.onclick = e => { if (e.target === back) App.closeModal(); };
        App._esc = e => { if (e.key === 'Escape') App.closeModal(); };
        document.addEventListener('keydown', App._esc);
      }
      const f = back.querySelector('.modal-actions .btn:last-child');
      if (f) f.focus();
      return back;
    },
    closeModal() {
      document.querySelectorAll('.modal-back').forEach(m => m.remove());
      document.body.style.overflow = '';
      if (App._esc) { document.removeEventListener('keydown', App._esc); App._esc = null; }
    },
    async busy(btn, label, fn) {
      const html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = label;
      try { await fn(); } catch (e) { App.toast(e.message); }
      btn.disabled = false;
      btn.innerHTML = html;
    }
  };

  /* ============================ HOME ============================ */
  function filtered() {
    const { areas, today } = App.state.init;
    const q = App.state.q.trim().toLowerCase();
    return areas.filter(a =>
      (!App.state.type || a.type === App.state.type) &&
      (!App.state.status || statusOf(a, today) === App.state.status) &&
      (!q || (a.name + ' ' + a.address + ' ' + a.area_id + ' ' + provinceOf(a)).toLowerCase().includes(q)));
  }

  async function home() {
    const init = await App.loadInit(false);
    const { areas, today, settings } = init;
    const c = { ontime: 0, late: 0, pending: 0, overdue: 0 };
    areas.forEach(a => c[statusOf(a, today)]++);
    const done = c.ontime + c.late;
    const types = [...new Set(areas.map(a => a.type))];
    const stat = (key, icon, label, val, sub) => `<button class="stat ${key} ${App.state.status === key ? 'active' : ''}" data-st="${key}">
      <div class="k"><span class="dot">${ic(icon)}</span>${label}</div><div class="v">${n(val)}</div><div class="s">${sub}</div></button>`;

    $app.innerHTML = `
      <section class="hero"><div class="wrap hero-in">
        <span class="eyebrow">${ic('calendar')} ${esc(settings.term || 'ภาคเรียนที่ 2 ปีการศึกษา 2569')} · กำหนดส่งมอบภายใน ${thDate(settings.dueDate)}</span>
        <h1>ตรวจรับสมุดใบงาน DLTV</h1>
        <p>สำหรับสำนักงานเขตพื้นที่การศึกษาและหน่วยรับ: ค้นหาหน่วยงานของท่าน ตรวจนับจำนวนชุดรายชั้น แล้วลงนามรับในระบบ</p>
        <div class="hero-search">${ic('search')}
          <input type="search" id="q" placeholder="พิมพ์ชื่อเขตพื้นที่ / จังหวัด เช่น เชียงราย เขต 4" value="${esc(App.state.q)}" aria-label="ค้นหาหน่วยรับ" autocomplete="off"></div>
      </div></section>
      <div class="wrap lift">
        <div class="stats">
          ${stat('', 'box', 'หน่วยรับทั้งหมด', areas.length, `รับแล้ว ${n(done)} หน่วย (${pct(done, areas.length).toFixed(0)}%)`)}
          ${stat('ontime', 'check', 'รับแล้ว · ตามกำหนด', c.ontime, 'หน่วยรับ')}
          ${stat('late', 'clock', 'รับแล้ว · ล่าช้า', c.late, 'หน่วยรับ')}
          ${stat('pending', 'calendar', 'ยังไม่ถึงกำหนด', c.pending, 'ยังไม่บันทึกรับ')}
          ${stat('overdue', 'alert', 'เกินกำหนด', c.overdue, 'ยังไม่บันทึกรับ')}
        </div>
        <div class="toolbar">
          <div class="seg" role="tablist">
            <button class="${!App.state.type ? 'on' : ''}" data-type="">ทั้งหมด</button>
            ${types.map(t => `<button class="${App.state.type === t ? 'on' : ''}" data-type="${esc(t)}">${esc(t)}</button>`).join('')}
          </div>
          <span class="spacer"></span>
          ${App.state.status ? `<span class="chip">สถานะ: ${STATUS[App.state.status].label} <a href="#" id="clear-st" aria-label="ล้างตัวกรอง">✕</a></span>` : ''}
        </div>
        <div id="list"></div>
      </div>`;

    $app.querySelectorAll('.stat').forEach(b => b.onclick = () => { App.state.status = b.dataset.st; home(); });
    $app.querySelectorAll('.seg button').forEach(b => b.onclick = () => { App.state.type = b.dataset.type; home(); });
    const cs = $app.querySelector('#clear-st');
    if (cs) cs.onclick = e => { e.preventDefault(); App.state.status = ''; home(); };
    const q = $app.querySelector('#q');
    q.oninput = () => { App.state.q = q.value; renderCards(); };
    if (App.state.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    renderCards();
  }

  function renderCards() {
    const { today } = App.state.init;
    const rows = filtered();
    const el = document.getElementById('list');
    el.innerHTML = rows.length ? `<div class="area-grid">${rows.map(a => {
      const st = statusOf(a, today);
      return `<a class="area-card" href="#/area/${encodeURIComponent(a.area_id)}">
        <div class="t"><b>${esc(a.name)}</b>${ic('chevron')}</div>
        <div class="m"><span>${ic('pin')}${esc(provinceOf(a) || a.type)}</span><span>${ic('school')}${n(a.school_count)} โรงเรียน</span><span>${ic('box')}${n(sum(a.s))} ชุด</span></div>
        <div class="f">${badge(st)}<span>${statusDetail(a, today)}</span></div></a>`;
    }).join('')}</div><div class="count-note">แสดง ${n(rows.length)} หน่วยรับ</div>`
      : `<div class="card empty">${ic('search')} ไม่พบหน่วยรับที่ค้นหา</div>`;
  }

  /* ============================ AREA ============================ */
  async function area(id) {
    $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูลหน่วยรับ…</div>';
    const d = await Api.area(id);
    drawArea({ d, editing: !d.receipt });
  }

  function setsTable(alloc, recv, books) {
    const sh = shortage(alloc, recv);
    const cell = v => v == null ? '<td class="zero">–</td>' : v > 0 ? `<td class="short">${n(v)}</td>` : v < 0 ? `<td class="over">เกิน ${n(-v)}</td>` : '<td class="zero">–</td>';
    return `<div class="table-wrap"><table class="data grade-tbl">
      <thead><tr><th>ลำดับ</th><th>ระดับชั้น</th><th class="num">ได้รับจัดสรร / ชุด</th><th class="num">จำนวนเล่ม</th><th class="num">ได้รับจริง / ชุด</th><th class="num">ขาด / ชุด</th></tr></thead>
      <tbody>${GRADES.map((g, i) => `<tr><td>${i + 1}</td><td>${GRADE_FULL[i]}</td><td class="num">${n(alloc[i])}</td><td class="num muted">${n(books[i])}</td>
        <td class="num"><b>${recv ? n(recv[i]) : '–'}</b></td>${cell(sh ? sh[i] : null)}</tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>รวม</td><td class="num">${n(sum(alloc))}</td><td class="num">${n(sum(books))}</td><td class="num">${recv ? n(sum(recv)) : '–'}</td>
        <td class="num">${sh ? (sum(sh.map(v => Math.max(v, 0))) ? `<span style="color:var(--over)">${n(sum(sh.map(v => Math.max(v, 0))))}</span>` : '–') : '–'}</td></tr></tfoot>
    </table></div>`;
  }

  function schoolsTable(schools, missing, editing) {
    return `<div class="table-wrap scroll-y"><table class="data" id="schools">
      <thead><tr>${editing ? '<th><input type="checkbox" class="chk" id="chk-all" checked aria-label="เลือกทั้งหมด"></th>' : ''}
        <th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ</th>${GRADES.map(g => `<th class="num">${g}</th>`).join('')}<th class="num">รวม</th>${!editing && missing ? '<th>ตรวจรับ</th>' : ''}</tr></thead>
      <tbody>${schools.map((s, i) => `
        <tr data-q="${esc((s.name + ' ' + s.amphoe + ' ' + s.province + ' ' + s.code).toLowerCase())}" class="${!editing && missing && missing.has(s.code) ? 'missing' : ''}">
          ${editing ? `<td><input type="checkbox" class="chk sc" value="${esc(s.code)}" ${missing && missing.has(s.code) ? '' : 'checked'} aria-label="ได้รับครบ ${esc(s.name)}"></td>` : ''}
          <td>${i + 1}</td><td class="muted">${esc(s.code)}</td><td><b style="font-weight:600">${esc(s.name)}</b><span class="sub">${esc(s.group || '')}</span></td>
          <td>${esc(s.amphoe)}<span class="sub">${esc(s.province)}</span></td>
          ${s.s.map((v, k) => `<td class="num">${n(v)}<span class="sub">${n(s.b[k])} เล่ม</span></td>`).join('')}
          <td class="num"><b>${n(sum(s.s))}</b><span class="sub">${n(sum(s.b))} เล่ม</span></td>
          ${!editing && missing ? `<td>${missing.has(s.code) ? '<span class="badge st-overdue">ไม่ครบ</span>' : '<span class="badge st-ontime">ครบ</span>'}</td>` : ''}
        </tr>`).join('')}</tbody></table></div>`;
  }

  function drawArea(view) {
    const { d } = view;
    const { area: a, schools, receipt, today, history } = d;
    const st = statusOf(Object.assign({}, a, { receipt }), today);
    const alloc = allocSets(a);
    const missing = new Set(receipt ? receipt.missing_codes : []);

    $app.innerHTML = `
      <section class="hero area-hero"><div class="wrap hero-in">
        <a href="#/" class="back">${ic('arrow')} กลับไปหน้าค้นหา</a>
        <h1>${esc(a.name)}</h1>
        <div class="meta"><span>${ic('shield')}${esc(a.type)}</span><span>${ic('pin')}${esc(a.address || '–')}</span>${a.phone ? `<span>${ic('phone')}${esc(fmtPhone(a.phone))}</span>` : ''}</div>
        <div class="status-line">${U.badge(st)}<span class="muted">${statusDetail(Object.assign({}, a, { receipt }), today)}</span><span class="spacer"></span>
          <button class="btn gold" id="pdf">${ic('download')} ${receipt ? 'ดาวน์โหลดใบตรวจรับ (PDF)' : 'ดาวน์โหลดใบรายการ (PDF)'}</button></div>
      </div></section>
      <div class="wrap lift">
        <div class="stats four">
          <div class="stat"><div class="k"><span class="dot">${ic('calendar')}</span>กำหนดส่งมอบภายใน</div><div class="v" style="font-size:22px">${thDate(a.due_date)}</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('school')}</span>โรงเรียนในสังกัด</div><div class="v">${n(schools.length)}</div><div class="s">โรงเรียน</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('box')}</span>ได้รับจัดสรร</div><div class="v">${n(sum(alloc))}</div><div class="s">ชุด (1 ชุด / นักเรียน 1 คน)</div></div>
          <div class="stat"><div class="k"><span class="dot">${ic('file')}</span>จำนวนเล่ม</div><div class="v">${n(sum(a.b))}</div><div class="s">ป.1–3 ชุดละ 5 เล่ม · ป.4–6 ชุดละ 6 เล่ม</div></div>
        </div>
        ${receipt && !view.editing ? resultHtml(d) : ''}
        ${view.editing ? formHtml(d) : ''}
        ${!view.editing ? `<details class="fold card" style="padding:0">
          <summary>${ic('chevron', 'chev')} รายชื่อโรงเรียนในสังกัดที่ได้รับสมุดใบงาน (${n(schools.length)} โรงเรียน)</summary>
          <div class="fold-body">${schoolsTable(schools, receipt ? missing : null, false)}</div></details>` : ''}
        ${history.length ? `<div class="card"><div class="card-h"><h2>ประวัติการบันทึก</h2><span class="sub">ข้อมูลล่าสุดใช้แทนครั้งก่อนหน้า</span></div><ul class="timeline">
          ${history.map(h => `<li><span class="dot ${h.active ? 'on' : ''}"></span><div>
            <b>${esc(h.action || 'บันทึก')}</b> · ${esc(h.receiver_name)} <span class="muted">(${esc(h.position)})</span> · รับวันที่ ${thDate(h.receive_date)} · ${esc(h.timing)} · ${esc(h.complete)}
            <div class="muted small">เมื่อ ${thDateTime(h.logged_at || h.submitted_at)} ${h.active ? '· <b style="color:var(--ok)">ข้อมูลที่ใช้อยู่</b>' : ''}</div></div></li>`).join('')}
        </ul></div>` : ''}
      </div>`;

    $app.querySelector('#pdf').onclick = e => App.busy(e.currentTarget, 'กำลังสร้าง PDF…', () => Pdf.receiptDoc(d));
    const edit = $app.querySelector('#edit');
    if (edit) edit.onclick = () => { view.editing = true; drawArea(view); document.getElementById('receive-form').scrollIntoView(); };
    if (view.editing) bindForm(view);
  }

  function resultHtml(d) {
    const { area: a, receipt: r } = d;
    const late = r.timing === 'ล่าช้า';
    const shortTotal = r.received ? sum(shortage(allocSets(a), r.received).map(v => Math.max(v, 0))) : null;
    return `<div class="result ${late ? 'late' : ''}">
      <div class="result-h"><div class="big">${ic(late ? 'clock' : 'check')}</div>
        <div><h2>ตรวจรับแล้ว ${late ? '(ล่าช้า)' : '(ตามกำหนด)'}</h2>
          <div class="muted">รับเมื่อ ${thDate(r.receive_date)}${late ? ` · ช้ากว่ากำหนด ${daysBetween(r.due_date || a.due_date, r.receive_date)} วัน` : ''} · เลขอ้างอิง ${esc(r.receipt_id)}${r.edit_count ? ` · แก้ไขแล้ว ${r.edit_count} ครั้ง` : ''}</div></div>
        <span class="spacer"></span><button class="btn ghost" id="edit">${ic('edit')} แก้ไข / บันทึกใหม่</button></div>
      <div class="kv">
        <div><span>ผู้ตรวจรับ</span><b>${esc(r.receiver_name)}</b></div>
        <div><span>ตำแหน่ง</span><b>${esc(r.position)}</b></div>
        <div><span>โทรศัพท์</span><b>${esc(fmtPhone(r.phone))}</b></div>
        <div><span>ผลการตรวจนับ</span><b style="color:${r.complete === 'ครบ' ? 'var(--ok)' : 'var(--over)'}">${esc(r.complete)}${shortTotal ? ` · ขาด ${n(shortTotal)} ชุด` : ''}${r.missing_codes.length ? ` · ${r.missing_codes.length} โรงเรียนไม่ครบ` : ''}</b></div>
        <div><span>หมายเหตุ</span><b>${esc(r.note || '–')}</b></div>
        <div><span>${r.edit_count ? 'แก้ไขล่าสุด' : 'บันทึกในระบบ'}</span><b style="font-weight:400">${thDateTime(r.submitted_at)}</b></div>
      </div>
      ${setsTable(allocSets(a), r.received, a.b)}
    </div>`;
  }

  function formHtml(d) {
    const { receipt, today, settings, area: a, schools } = d;
    const r = receipt || {};
    const alloc = allocSets(a);
    const recv = r.received || alloc;
    const miss = new Set(r.missing_codes || []);
    return `<form class="card" id="receive-form" novalidate>
      <div class="card-h"><h2>บันทึกการตรวจรับสมุดใบงาน</h2><span class="spacer"></span>
        ${receipt ? `<button class="btn ghost sm" type="button" id="cancel-edit">ยกเลิกการแก้ไข</button>` : ''}</div>
      <div class="steps">
        <div class="step"><h3>ตรวจนับจำนวนชุดที่ได้รับจริงรายชั้น</h3>
          <p class="hint">ระบบใส่จำนวนตามที่จัดสรรไว้ให้แล้ว หากชั้นใดได้รับไม่ครบให้แก้เป็นจำนวนที่นับได้จริง ระบบจะคำนวณจำนวนที่ขาดให้</p>
          <div class="table-wrap"><table class="data grade-tbl" id="sets">
            <thead><tr><th>ลำดับ</th><th>ระดับชั้น</th><th class="num">ได้รับจัดสรร / ชุด</th><th class="num">จำนวนเล่ม</th><th class="num">ได้รับจริง / ชุด</th><th class="num">ขาด / ชุด</th></tr></thead>
            <tbody>${GRADES.map((g, i) => `<tr><td>${i + 1}</td><td>${GRADE_FULL[i]}</td><td class="num">${n(alloc[i])}</td><td class="num muted">${n(a.b[i])}</td>
              <td class="num"><input type="number" min="0" step="1" inputmode="numeric" class="recv" data-i="${i}" value="${recv[i]}" aria-label="ได้รับจริง ${GRADE_FULL[i]}"></td>
              <td class="num zero" data-short="${i}">–</td></tr>`).join('')}</tbody>
            <tfoot><tr><td></td><td>รวม</td><td class="num">${n(sum(alloc))}</td><td class="num">${n(sum(a.b))}</td><td class="num" id="recv-total">–</td><td class="num" id="short-total">–</td></tr></tfoot>
          </table></div>
          <div class="row" style="margin-top:10px"><button type="button" class="btn ghost sm" id="fill-all">${ic('check')} ได้รับครบตามจัดสรรทุกชั้น</button></div>
        </div>
        <div class="step"><h3>ระบุโรงเรียนที่ได้รับไม่ครบ <span class="muted" style="font-weight:400">(ถ้ามี)</span></h3>
          <p class="hint">ถ้าทุกโรงเรียนได้รับครบให้ข้ามขั้นนี้ ถ้ามีโรงเรียนที่ไม่ครบ ให้เอาเครื่องหมาย ✓ ออก</p>
          <details class="fold" ${miss.size ? 'open' : ''}><summary>${ic('chevron', 'chev')} รายชื่อโรงเรียน ${n(schools.length)} แห่ง <span class="muted" id="miss-label" style="font-weight:400"></span>
            <span class="spacer"></span></summary>
            <div class="fold-body"><div class="search-box" style="margin-bottom:10px">${ic('search')}<input type="search" class="input" id="sq" placeholder="ค้นหาโรงเรียน / อำเภอ / รหัส"></div>
            ${schoolsTable(schools, miss, true)}</div></details>
        </div>
        <div class="step"><h3>ข้อมูลผู้ตรวจรับ</h3>
          <p class="hint">เจ้าหน้าที่ของสำนักงานเขตพื้นที่การศึกษาหรือหน่วยรับที่เป็นผู้ตรวจนับ</p>
          <div class="form-grid">
            <div class="field"><label for="f-name">ชื่อ–นามสกุล <span class="req">*</span></label>
              <input class="input" type="text" id="f-name" autocomplete="name" value="${esc(r.receiver_name || '')}"></div>
            <div class="field"><label for="f-pos">ตำแหน่ง <span class="req">*</span></label>
              <input class="input" type="text" id="f-pos" placeholder="เช่น ศึกษานิเทศก์ / นักวิชาการพัสดุ" value="${esc(r.position || '')}"></div>
            <div class="field"><label for="f-phone">เบอร์โทรศัพท์ <span class="req">*</span></label>
              <input class="input" type="tel" id="f-phone" inputmode="tel" placeholder="08x-xxx-xxxx" value="${esc(r.phone || '')}"></div>
            <div class="field"><label for="f-date">วันที่รับ <span class="req">*</span></label>
              <input class="input" type="date" id="f-date" max="${today}" value="${esc(r.receive_date || today)}"></div>
            ${settings.requirePin ? `<div class="field"><label for="f-pin">รหัสยืนยันของหน่วยงาน <span class="req">*</span></label>
              <input class="input" type="password" id="f-pin" inputmode="numeric" autocomplete="off">
              <span class="hint">${ic('lock')} รหัส 6 หลักที่มูลนิธิฯ แจ้งให้แต่ละหน่วยรับ</span></div>` : ''}
            <div class="field ${settings.requirePin ? '' : 'full'}"><label for="f-note">หมายเหตุ</label>
              <input class="input" type="text" id="f-note" maxlength="500" placeholder="เช่น กล่องชำรุด 2 กล่อง" value="${esc(r.note || '')}"></div>
          </div>
        </div>
      </div>
      <div class="error" id="form-err" hidden></div>
      <div class="submit-bar"><div class="sum" id="preview"></div>
        <button class="btn gold lg" type="submit" id="submit">${ic('check')} ยืนยันการตรวจรับ</button></div>
    </form>`;
  }

  function bindForm(view) {
    const { d } = view;
    const a = d.area;
    const alloc = allocSets(a);
    const f = document.getElementById('receive-form');
    const inputs = [...f.querySelectorAll('input.recv')];
    const boxes = () => [...f.querySelectorAll('input.sc')];
    const all = f.querySelector('#chk-all');
    const recvVals = () => inputs.map(i => i.value === '' ? '' : Math.floor(Number(i.value)));

    const update = () => {
      const rv = recvVals();
      let shortT = 0;
      rv.forEach((v, i) => {
        const td = f.querySelector(`[data-short="${i}"]`);
        const bad = v === '' || isNaN(v) || v < 0;
        inputs[i].classList.toggle('bad', bad);
        const s = bad ? null : alloc[i] - v;
        td.className = 'num ' + (s == null || s === 0 ? 'zero' : s > 0 ? 'short' : 'over');
        td.textContent = s == null ? '?' : s > 0 ? n(s) : s < 0 ? 'เกิน ' + n(-s) : '–';
        if (s > 0) shortT += s;
      });
      f.querySelector('#recv-total').textContent = rv.some(v => v === '' || isNaN(v)) ? '–' : n(sum(rv));
      f.querySelector('#short-total').innerHTML = shortT ? `<span style="color:var(--over)">${n(shortT)}</span>` : '–';
      const miss = boxes().filter(b => !b.checked).length;
      all.checked = miss === 0;
      all.indeterminate = miss > 0 && miss < boxes().length;
      boxes().forEach(b => b.closest('tr').classList.toggle('missing', !b.checked));
      f.querySelector('#miss-label').textContent = miss ? `· ไม่ครบ ${miss} แห่ง` : '· ครบทุกแห่ง';
      const date = f.querySelector('#f-date').value;
      const timing = !date ? '–' : date <= a.due_date ? '<b class="t-ok">ตามกำหนด</b>' : `<b class="t-late">ล่าช้า ${daysBetween(a.due_date, date)} วัน</b>`;
      f.querySelector('#preview').innerHTML = `<span>การส่งมอบ: ${timing}</span>
        <span>ได้รับจริง: <b>${n(sum(rv.map(v => Number(v) || 0)))}</b> / ${n(sum(alloc))} ชุด</span>
        <span>ผลตรวจนับ: ${shortT || miss ? `<b class="t-short">ไม่ครบ${shortT ? ' · ขาด ' + n(shortT) + ' ชุด' : ''}${miss ? ' · ' + miss + ' โรงเรียน' : ''}</b>` : '<b class="t-ok">ครบ</b>'}</span>`;
    };
    inputs.forEach(i => { i.oninput = update; i.onfocus = () => i.select(); });
    f.querySelector('#fill-all').onclick = () => { inputs.forEach((i, k) => { i.value = alloc[k]; }); update(); };
    all.onchange = () => { boxes().forEach(b => { b.checked = all.checked; }); update(); };
    boxes().forEach(b => { b.onchange = update; });
    f.querySelector('#f-date').oninput = update;
    const sq = f.querySelector('#sq');
    sq.oninput = () => { const q = sq.value.trim().toLowerCase(); f.querySelectorAll('#schools tbody tr').forEach(tr => { tr.hidden = q && !tr.dataset.q.includes(q); }); };
    const ce = f.querySelector('#cancel-edit');
    if (ce) ce.onclick = () => { view.editing = false; drawArea(view); };
    update();

    f.onsubmit = async e => {
      e.preventDefault();
      const err = f.querySelector('#form-err');
      const v = id => (f.querySelector(id) || {}).value || '';
      const payload = {
        areaId: a.area_id, receiveDate: v('#f-date'), receiverName: v('#f-name').trim(), position: v('#f-pos').trim(),
        phone: v('#f-phone').trim(), pin: v('#f-pin').trim(), note: v('#f-note').trim(),
        received: recvVals(), missingCodes: boxes().filter(b => !b.checked).map(b => b.value)
      };
      const p = [];
      if (payload.received.some(x => x === '' || isNaN(x) || x < 0)) p.push('จำนวนชุดที่ได้รับจริงให้ครบทุกชั้น');
      if (!payload.receiverName) p.push('ชื่อ–นามสกุล');
      if (!payload.position) p.push('ตำแหน่ง');
      if (!/^0\d{8,9}$/.test(payload.phone.replace(/[\s-]/g, ''))) p.push('เบอร์โทรศัพท์ (ขึ้นต้นด้วย 0 จำนวน 9–10 หลัก)');
      if (!payload.receiveDate) p.push('วันที่รับ');
      else if (payload.receiveDate > d.today) p.push('วันที่รับต้องไม่เกินวันนี้');
      if (d.settings.requirePin && !payload.pin) p.push('รหัสยืนยันของหน่วยงาน');
      if (p.length) {
        err.hidden = false; err.textContent = 'กรุณาตรวจสอบ: ' + p.join(', ');
        App.modal({ tone: 'err', icon: 'alert', title: 'ข้อมูลยังไม่ครบถ้วน', lead: 'กรุณาตรวจสอบรายการต่อไปนี้ก่อนบันทึก',
          body: `<ul class="errs">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`,
          actions: [{ label: 'กลับไปแก้ไข', cls: '' }] });
        return;
      }
      err.hidden = true;

      // ---- สรุปก่อนยืนยัน
      const shortT = sum(alloc.map((v, i) => Math.max(v - payload.received[i], 0)));
      const lateDays = payload.receiveDate > a.due_date ? daysBetween(a.due_date, payload.receiveDate) : 0;
      const nMiss = payload.missingCodes.length;
      const complete = !shortT && !nMiss;
      const rows = [
        ['หน่วยรับ', esc(a.name)],
        ['วันที่รับ', thDate(payload.receiveDate)],
        ['กำหนดส่งมอบ', thDate(a.due_date)],
        ['การส่งมอบ', lateDays ? `<b class="t-late">ล่าช้า ${lateDays} วัน</b>` : '<b class="t-ok">ตามกำหนด</b>'],
        ['ได้รับจริง', `${n(sum(payload.received))} / ${n(sum(alloc))} ชุด`],
        ['ผลการตรวจนับ', complete ? '<b class="t-ok">ครบ</b>' : `<b class="t-bad">ไม่ครบ${shortT ? ' · ขาด ' + n(shortT) + ' ชุด' : ''}${nMiss ? ' · ' + nMiss + ' โรงเรียน' : ''}</b>`],
        ['ผู้ตรวจรับ', `${esc(payload.receiverName)}<br><span style="font-weight:400">${esc(payload.position)} · ${esc(fmtPhone(payload.phone))}</span>`]
      ];
      const sumHtml = `<div class="sum-list">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`;
      App.modal({
        tone: 'ask', icon: 'file', title: d.receipt ? 'ยืนยันการแก้ไขการตรวจรับ' : 'ยืนยันการตรวจรับ',
        lead: d.receipt ? 'ข้อมูลนี้จะบันทึกทับข้อมูลเดิมของหน่วยรับ (ประวัติเดิมยังเก็บไว้)' : 'กรุณาตรวจสอบข้อมูลให้ถูกต้องก่อนบันทึก',
        body: sumHtml,
        actions: [{ label: 'กลับไปแก้ไข', cls: 'ghost' }, { label: ic('check') + ' ยืนยันบันทึก', cls: 'gold', onClick: () => save() }]
      });

      async function save() {
        const btn = f.querySelector('#submit');
        btn.disabled = true;
        App.modal({ tone: 'wait', title: 'กำลังบันทึกข้อมูล…', lead: 'กรุณารอสักครู่ และอย่าปิดหน้านี้', dismiss: false });
        try {
          const res = await Api.receive(payload);
          const r = res.receipt;
          App.state.init = null;
          await area(a.area_id);
          window.scrollTo({ top: 0 });
          const late = r.timing === 'ล่าช้า';
          const st = late ? 'late' : 'ontime';
          App.modal({
            tone: late ? 'late' : 'ok', icon: late ? 'clock' : 'check',
            title: res.edited ? 'แก้ไขข้อมูลเรียบร้อยแล้ว' : 'บันทึกการตรวจรับเรียบร้อยแล้ว',
            lead: `${esc(a.name)} · เลขอ้างอิง <b>${esc(r.receipt_id)}</b>`,
            body: `<div class="big-status">${U.badge(st)}</div>
              <p class="muted" style="text-align:center;margin:6px 0 0">${late ? `รับช้ากว่ากำหนด ${daysBetween(r.due_date || a.due_date, r.receive_date)} วัน (กำหนด ${thDate(r.due_date || a.due_date)})` : `รับภายในกำหนด ${thDate(r.due_date || a.due_date)}`}</p>
              <div class="sum-list">
                <div><span>วันที่รับ</span><b>${thDate(r.receive_date)}</b></div>
                <div><span>ผลการตรวจนับ</span><b class="${r.complete === 'ครบ' ? 't-ok' : 't-bad'}">${esc(r.complete)}${r.short_total ? ' · ขาด ' + n(r.short_total) + ' ชุด' : ''}</b></div>
                <div><span>ผู้ตรวจรับ</span><b>${esc(r.receiver_name)}</b></div>
                <div><span>บันทึกเมื่อ</span><b style="font-weight:400">${thDateTime(r.submitted_at)}</b></div>
              </div>`,
            actions: [
              { label: 'ปิด', cls: 'ghost' },
              { label: ic('download') + ' ดาวน์โหลดใบตรวจรับ', cls: 'gold', keepOpen: true,
                onClick: bt => App.busy(bt, 'กำลังสร้าง PDF…', async () => { await Pdf.receiptDoc(await Api.area(a.area_id)); App.closeModal(); }) }
            ]
          });
        } catch (ex) {
          btn.disabled = false;
          App.modal({ tone: 'err', icon: 'alert', title: 'บันทึกไม่สำเร็จ', lead: esc(ex.message),
            body: '<p class="muted small" style="text-align:center;margin:0">ข้อมูลที่กรอกไว้ยังอยู่ในฟอร์ม แก้ไขแล้วกดยืนยันอีกครั้งได้</p>',
            actions: [{ label: 'กลับไปแก้ไข' }] });
        }
      }
    };
  }

  window.Views = { home, area };
})();
