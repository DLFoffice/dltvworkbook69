/* ฟังก์ชันช่วยที่ใช้ร่วมกัน */
(function () {
  const GRADES = ['ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
  const STATUS = {
    ontime: { label: 'รับแล้ว · ตามกำหนด', short: 'ตามกำหนด' },
    late: { label: 'รับแล้ว · ล่าช้า', short: 'ล่าช้า' },
    pending: { label: 'ยังไม่รับ · ยังไม่ถึงกำหนด', short: 'รอรับ' },
    overdue: { label: 'ยังไม่รับ · เกินกำหนด', short: 'เกินกำหนด' }
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Number(v || 0).toLocaleString('th-TH');
  const sum = arr => (arr || []).reduce((a, b) => a + (Number(b) || 0), 0);

  function thDate(ymd, opt) {
    if (!ymd) return '–';
    const d = new Date(ymd.slice(0, 10) + 'T00:00:00');
    if (isNaN(d)) return ymd;
    return d.toLocaleDateString('th-TH', opt || { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const thShort = ymd => thDate(ymd, { day: 'numeric', month: 'short', year: '2-digit' });
  function thDateTime(iso) {
    if (!iso) return '–';
    const d = new Date(iso.length <= 19 ? iso + '+07:00' : iso);
    return d.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.';
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }

  /** สถานะของหน่วยรับ: ontime | late | pending | overdue */
  function statusOf(area, today) {
    const r = area.receipt;
    if (r) return r.timing === 'ล่าช้า' ? 'late' : 'ontime';
    return today > area.due_date ? 'overdue' : 'pending';
  }
  function statusDetail(area, today) {
    const st = statusOf(area, today);
    const r = area.receipt;
    if (st === 'late') return 'ช้ากว่ากำหนด ' + daysBetween(r.due_date || area.due_date, r.receive_date) + ' วัน';
    if (st === 'overdue') return 'เลยกำหนดมาแล้ว ' + daysBetween(area.due_date, today) + ' วัน';
    if (st === 'pending') return 'เหลือเวลาอีก ' + daysBetween(today, area.due_date) + ' วัน';
    return '';
  }
  const badge = st => `<span class="badge st-${st}">${STATUS[st].label}</span>`;

  window.U = { GRADES, STATUS, esc, n, sum, thDate, thShort, thDateTime, daysBetween, statusOf, statusDetail, badge };
})();
