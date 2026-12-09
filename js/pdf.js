/* สร้างเอกสาร PDF (A4) ด้วย html2pdf: ประกอบหน้าทีละหน้า แล้วแปลงเป็น PDF */
(function () {
  const { esc, n, sum, thDate, thDateTime, GRADES, STATUS, statusOf, daysBetween } = window.U;
  const SUBTITLE = 'สมุดใบงาน ระดับประถมศึกษาปีที่ 1–6 ภาคเรียนที่ 2 ปีการศึกษา 2569';
  const COLORS = {
    ontime: 'background:#e4f5ea;color:#157f3b', late: 'background:#fdf0dc;color:#b45309',
    pending: 'background:#eef1f5;color:#475569', overdue: 'background:#fde8e6;color:#b42318'
  };
  const SHORT = { ontime: 'รับแล้ว ตามกำหนด', late: 'รับแล้ว ล่าช้า', pending: 'ยังไม่รับ', overdue: 'ยังไม่รับ เกินกำหนด' };
  const pill = (st, short) => `<span class="pdf-status" style="${COLORS[st]}">${short ? SHORT[st] : STATUS[st].label}</span>`;

  function bigHead(title, sub) {
    return `<div class="pdf-head">
      <img class="l1" src="assets/logo-dlf.png" alt=""><img class="l2" src="assets/logo-dltv.png" alt="">
      <div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div></div>`;
  }
  const miniHead = (l, r) => `<div class="pdf-mini"><span>${esc(l)}</span><span>${esc(r)}</span></div>`;

  /** จัดหน้า: เติมแถวตารางลงหน้าจนเต็ม แล้วขึ้นหน้าใหม่ (หัวตารางซ้ำทุกหน้า) */
  function paginate(spec) {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    const pages = [];
    const newPage = (head, withTable) => {
      const p = document.createElement('div');
      p.className = 'pdf-page' + (spec.landscape ? ' landscape' : '');
      p.innerHTML = `<div class="pdf-content">${head}${withTable ? `<table class="pdf-t pdf-main" style="table-layout:fixed">${spec.colgroup || ''}<thead>${spec.thead}</thead><tbody></tbody></table>` : ''}</div>
        <div class="pdf-foot"><span>${esc(spec.footLeft || '')}</span><span class="pg"></span></div>`;
      stage.appendChild(p);
      pages.push(p);
      return p;
    };
    const over = p => { const c = p.querySelector('.pdf-content'); return c.scrollHeight > c.clientHeight + 1; };

    let p = newPage(spec.first, true);
    spec.rows.forEach(row => {
      let tb = p.querySelector('.pdf-main tbody');
      tb.insertAdjacentHTML('beforeend', row);
      if (over(p) && tb.rows.length > 1) {
        tb.lastElementChild.remove();
        p = newPage(spec.next, true);
        p.querySelector('.pdf-main tbody').insertAdjacentHTML('beforeend', row);
      }
    });
    if (spec.tail) {
      const box = document.createElement('div');
      box.innerHTML = spec.tail;
      p.querySelector('.pdf-content').appendChild(box);
      if (over(p)) {
        box.remove();
        p = newPage(spec.next, false);
        p.querySelector('.pdf-content').appendChild(box);
      }
    }
    pages.forEach((pg, i) => { pg.querySelector('.pg').textContent = `หน้า ${i + 1} / ${pages.length}`; });
    return pages;
  }

  async function waitAssets() {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const imgs = [...document.querySelectorAll('#pdf-stage img')];
    await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  }

  async function render(spec, filename) {
    if (!window.html2pdf) throw new Error('ไลบรารีสร้าง PDF ยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง');
    const pages = paginate(spec);
    await waitAssets();
    const opt = {
      margin: 0,
      filename,
      image: { type: 'jpeg', quality: 0.94 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: spec.landscape ? 'landscape' : 'portrait' }
    };
    let w = window.html2pdf().set(opt).from(pages[0]).toPdf();
    for (let i = 1; i < pages.length; i++) {
      w = w.get('pdf').then(pdf => { pdf.addPage(); }).from(pages[i]).toContainer().toCanvas().toPdf();
    }
    await w.save();
    document.getElementById('pdf-stage').innerHTML = '';
  }

  const printedAt = () => 'พิมพ์จากระบบเมื่อ ' + thDateTime(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19));
  const safeName = s => String(s).replace(/[^฀-๿a-zA-Z0-9 ._-]+/g, '').replace(/\s+/g, '_');

  /* ---------------- ใบตรวจรับรายหน่วย ---------------- */
  async function receiptDoc(d) {
    const { area, schools, receipt, today } = d;
    const st = statusOf(Object.assign({}, area, { receipt }), today);
    const missing = new Set(receipt ? receipt.missing_codes : []);
    const totS = GRADES.map((_, i) => sum(schools.map(s => s.s[i])));
    const totB = GRADES.map((_, i) => sum(schools.map(s => s.b[i])));

    const first = bigHead('ใบตรวจรับสมุดใบงาน DLTV', SUBTITLE) + `
      <div class="pdf-info">
        <div><span>หน่วยรับ:</span> <b>${esc(area.name)}</b></div>
        <div><span>ประเภท:</span> ${esc(area.type)}</div>
        <div class="full"><span>ที่อยู่:</span> ${esc(area.address || '–')}${area.phone ? ` &nbsp; <span>โทร.</span> ${esc(area.phone)}` : ''}</div>
        <div><span>จำนวนโรงเรียน:</span> <b>${n(schools.length)}</b> โรงเรียน</div>
        <div><span>กำหนดส่งมอบภายใน:</span> <b>${thDate(area.due_date)}</b></div>
        <div class="full"><span>สถานะ:</span> ${pill(st)}</div>
      </div>
      <table class="pdf-t pdf-grade"><thead><tr><th style="width:34mm">รายการ</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th></tr></thead>
        <tbody>
          <tr><td>นักเรียน (คน)</td>${totS.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n"><b>${n(sum(totS))}</b></td></tr>
          <tr><td>สมุดใบงาน (เล่ม)</td>${totB.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n"><b>${n(sum(totB))}</b></td></tr>
        </tbody></table>
      <div style="font-weight:700;margin:1mm 0 1.5mm">รายชื่อโรงเรียนและจำนวนสมุดใบงาน (เล่ม)</div>`;

    const colgroup = `<colgroup><col style="width:7.5mm"><col style="width:20.5mm"><col><col style="width:29mm">${GRADES.map(() => '<col style="width:10mm">').join('')}<col style="width:13mm"><col style="width:12.5mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ / จังหวัด</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th><th>ตรวจรับ</th></tr>`;
    const rows = schools.map((s, i) => {
      const miss = missing.has(s.code);
      const chk = receipt ? (miss ? 'ไม่ครบ' : 'ครบ') : '';
      return `<tr class="${miss ? 'miss' : ''}"><td class="c">${i + 1}</td><td class="c">${esc(s.code)}</td><td>${esc(s.name)}</td>
        <td>${esc(s.amphoe)} / ${esc(s.province)}</td>${s.b.map(v => `<td class="n">${n(v)}</td>`).join('')}
        <td class="n"><b>${n(sum(s.b))}</b></td><td class="c">${chk}</td></tr>`;
    });
    rows.push(`<tr class="tot"><td colspan="4" class="c">รวม ${n(schools.length)} โรงเรียน</td>${totB.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n">${n(sum(totB))}</td><td></td></tr>`);

    const dots = '.......................................................';
    let tail;
    if (receipt) {
      const lateDays = receipt.timing === 'ล่าช้า' ? ` (ช้ากว่ากำหนด ${daysBetween(receipt.due_date || area.due_date, receipt.receive_date)} วัน)` : '';
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4>
          <div><span style="color:#555">วันที่รับ:</span> <b>${thDate(receipt.receive_date)}</b></div>
          <div><span style="color:#555">การส่งมอบ:</span> <b>${esc(receipt.timing)}</b>${lateDays}</div>
          <div><span style="color:#555">ผลการตรวจนับ:</span> <b>${esc(receipt.complete)}</b>${receipt.missing_codes.length ? ` (${receipt.missing_codes.length} โรงเรียนไม่ครบ)` : ''}</div>
          <div><span style="color:#555">หมายเหตุ:</span> ${esc(receipt.note || '–')}</div>
          <div style="margin-top:2mm;font-size:9pt;color:#555">เลขอ้างอิง ${esc(receipt.receipt_id)} · บันทึกในระบบ ${thDateTime(receipt.submitted_at)}</div>
        </div>
        <div class="box"><h4>ผู้ตรวจรับ</h4>
          <div class="sig">ลงชื่อ ${dots}<br>( ${esc(receipt.receiver_name)} )<br>ตำแหน่ง ${esc(receipt.position)}<br>โทร. ${esc(receipt.phone)}</div>
        </div></div>`;
    } else {
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4>
          <div style="line-height:2.1">วันที่รับ ${dots}<br>ผลการตรวจนับ &nbsp;☐ ครบ &nbsp; ☐ ไม่ครบ<br>หมายเหตุ ${dots}</div></div>
        <div class="box"><h4>ผู้ตรวจรับ</h4>
          <div class="sig">ลงชื่อ ${dots}<br>( ${dots} )<br>ตำแหน่ง ${dots}<br>โทร. ${dots}</div></div></div>`;
    }

    await render({
      first, colgroup, thead, rows, tail,
      next: miniHead('ใบตรวจรับสมุดใบงาน DLTV · ' + area.name, '(ต่อ)'),
      footLeft: printedAt()
    }, `ใบตรวจรับ_${safeName(area.name)}.pdf`);
  }

  /* ---------------- รายงานสรุปทุกหน่วย ---------------- */
  async function summaryDoc(d) {
    const { areas, today, filterLabel } = d;
    const c = { ontime: 0, late: 0, pending: 0, overdue: 0 };
    areas.forEach(a => c[statusOf(a, today)]++);
    const books = sum(areas.map(a => sum(a.b)));
    const first = bigHead('รายงานสรุปสถานะการส่งมอบสมุดใบงาน DLTV', SUBTITLE + (filterLabel ? ' · ' + filterLabel : '')) + `
      <div class="pdf-kpis">
        <div><span>หน่วยรับทั้งหมด</span><b>${n(areas.length)}</b> <span style="display:inline">· ${n(books)} เล่ม</span></div>
        <div><span>รับแล้ว ตามกำหนด</span><b style="color:#157f3b">${n(c.ontime)}</b></div>
        <div><span>รับแล้ว ล่าช้า</span><b style="color:#b45309">${n(c.late)}</b></div>
        <div><span>ยังไม่รับ (ยังไม่ถึงกำหนด)</span><b>${n(c.pending)}</b></div>
        <div><span>ยังไม่รับ (เกินกำหนด)</span><b style="color:#b42318">${n(c.overdue)}</b></div>
      </div>
      <div style="font-size:9.5pt;margin-bottom:2mm;color:#333">ข้อมูล ณ วันที่ ${thDate(today)}</div>`;
    const colgroup = `<colgroup><col style="width:9mm"><col style="width:46mm"><col style="width:17mm"><col style="width:11mm"><col style="width:17mm"><col style="width:20mm"><col style="width:20mm"><col><col style="width:24mm"><col style="width:15mm"><col style="width:33mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>หน่วยรับ</th><th>ประเภท</th><th>รร.</th><th>เล่ม</th><th>กำหนดส่ง</th><th>วันที่รับ</th><th>ผู้ตรวจรับ / ตำแหน่ง</th><th>โทรศัพท์</th><th>ตรวจนับ</th><th>สถานะ</th></tr>`;
    const rows = areas.map((a, i) => {
      const st = statusOf(a, today), r = a.receipt;
      return `<tr><td class="c">${i + 1}</td><td>${esc(a.name)}</td><td class="c">${esc(a.type)}</td><td class="n">${n(a.school_count)}</td>
        <td class="n">${n(sum(a.b))}</td><td class="c">${thDate(a.due_date, { day: 'numeric', month: 'short', year: '2-digit' })}</td>
        <td class="c">${r ? thDate(r.receive_date, { day: 'numeric', month: 'short', year: '2-digit' }) : '–'}</td>
        <td>${r ? esc(r.receiver_name) + ' / ' + esc(r.position) : ''}</td><td class="c">${r ? esc(r.phone) : ''}</td>
        <td class="c">${r ? esc(r.complete) : ''}</td><td class="c">${pill(st, true)}</td></tr>`;
    });
    await render({
      landscape: true, first, colgroup, thead, rows,
      next: miniHead('รายงานสรุปสถานะการส่งมอบสมุดใบงาน DLTV', '(ต่อ)'),
      footLeft: printedAt()
    }, `รายงานสรุปการส่งมอบใบงาน_${today}.pdf`);
  }

  window.Pdf = { receiptDoc, summaryDoc };
})();
