/* ฟังก์ชันช่วยที่ใช้ร่วมกัน */
(function () {
  const GRADES = ['ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
  const GRADE_FULL = GRADES.map((_, i) => 'ประถมศึกษาปีที่ ' + (i + 1));
  const STATUS = {
    ontime: { label: 'รับแล้ว · ตามกำหนด', short: 'ตามกำหนด' },
    late: { label: 'รับแล้ว · ล่าช้า', short: 'ล่าช้า' },
    pending: { label: 'ยังไม่รับ · ยังไม่ถึงกำหนด', short: 'รอรับ' },
    overdue: { label: 'ยังไม่รับ · เกินกำหนด', short: 'เกินกำหนด' }
  };

  const REGIONS = {
    'ภาคเหนือ': 'เชียงราย เชียงใหม่ น่าน พะเยา แพร่ แม่ฮ่องสอน ลำปาง ลำพูน อุตรดิตถ์ กำแพงเพชร นครสวรรค์ พิจิตร พิษณุโลก เพชรบูรณ์ สุโขทัย อุทัยธานี',
    'ภาคตะวันออกเฉียงเหนือ': 'กาฬสินธุ์ ขอนแก่น ชัยภูมิ นครพนม นครราชสีมา บึงกาฬ บุรีรัมย์ มหาสารคาม มุกดาหาร ยโสธร ร้อยเอ็ด เลย ศรีสะเกษ สกลนคร สุรินทร์ หนองคาย หนองบัวลำภู อำนาจเจริญ อุดรธานี อุบลราชธานี',
    'ภาคกลาง': 'กรุงเทพมหานคร ชัยนาท นครนายก นครปฐม นนทบุรี ปทุมธานี พระนครศรีอยุธยา ลพบุรี สมุทรปราการ สมุทรสงคราม สมุทรสาคร สระบุรี สิงห์บุรี สุพรรณบุรี อ่างทอง',
    'ภาคตะวันออก': 'จันทบุรี ฉะเชิงเทรา ชลบุรี ตราด ปราจีนบุรี ระยอง สระแก้ว',
    'ภาคตะวันตก': 'กาญจนบุรี ตาก ประจวบคีรีขันธ์ เพชรบุรี ราชบุรี',
    'ภาคใต้': 'กระบี่ ชุมพร ตรัง นครศรีธรรมราช นราธิวาส ปัตตานี พังงา พัทลุง ภูเก็ต ยะลา ระนอง สงขลา สตูล สุราษฎร์ธานี'
  };
  const P2R = {};
  Object.keys(REGIONS).forEach(r => REGIONS[r].split(' ').forEach(p => { P2R[p] = r; }));

  function provinceOf(a) {
    if (a.province) return a.province;
    if (/^สพป\./.test(a.name)) return a.name.slice(4).replace(/\s*เขต\s*\d+\s*$/, '').trim();
    const m = String(a.address || '').match(/(?:จังหวัด|จ\.)\s*([^\s\d]+)/);
    return m ? m[1] : '';
  }
  const regionOf = a => P2R[provinceOf(a)] || 'อื่น ๆ';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Number(v || 0).toLocaleString('th-TH');
  const sum = arr => (arr || []).reduce((a, b) => a + (Number(b) || 0), 0);
  const pct = (a, b) => (b ? (a / b) * 100 : 0);

  function thDate(ymd, opt) {
    if (!ymd) return '–';
    const d = new Date(String(ymd).slice(0, 10) + 'T00:00:00');
    if (isNaN(d)) return ymd;
    return d.toLocaleDateString('th-TH', opt || { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const thShort = ymd => thDate(ymd, { day: 'numeric', month: 'short', year: '2-digit' });
  function thDateTime(iso) {
    if (!iso) return '–';
    iso = String(iso).trim().replace(' ', 'T');
    const d = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(iso) ? iso + '+07:00' : iso);
    if (isNaN(d)) return iso;
    return d.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.';
  }
  /** แสดงเบอร์โทรแบบอ่านง่าย และเติม 0 ถ้าหายไป: 0998024847 → 099-802-4847 */
  function fmtPhone(v) {
    let p = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    if (/^[1-9]\d{7,8}$/.test(p)) p = '0' + p;
    if (/^0[689]\d{8}$/.test(p)) return p.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');
    if (/^02\d{7}$/.test(p)) return p.replace(/^(\d{2})(\d{3})(\d{4})$/, '$1-$2-$3');
    if (/^0\d{8}$/.test(p)) return p.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1-$2-$3');
    return String(v == null ? '' : v);
  }
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  const nowIso = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19);
  const todayYmd = () => nowIso().slice(0, 10);

  /** ชุด = จำนวนนักเรียน (1 ชุดต่อนักเรียน 1 คน) */
  const allocSets = a => (a.s || []).map(Number);
  /** จำนวนที่ขาดรายชั้น (ติดลบ = เกิน) ; ถ้าไม่มีข้อมูลรับจริง คืน null */
  function shortage(alloc, recv) {
    if (!recv || recv.length !== 6 || recv.some(v => v === '' || v == null)) return null;
    return alloc.map((v, i) => v - Number(recv[i]));
  }

  function statusOf(area, today) {
    const r = area.receipt;
    if (r) return r.timing === 'ล่าช้า' ? 'late' : 'ontime';
    return today > area.due_date ? 'overdue' : 'pending';
  }
  function statusDetail(area, today) {
    const st = statusOf(area, today), r = area.receipt;
    if (st === 'late') return 'ช้ากว่ากำหนด ' + daysBetween(r.due_date || area.due_date, r.receive_date) + ' วัน';
    if (st === 'overdue') return 'เลยกำหนด ' + daysBetween(area.due_date, today) + ' วัน';
    if (st === 'pending') return 'เหลืออีก ' + daysBetween(today, area.due_date) + ' วัน';
    return 'รับวันที่ ' + thShort(r.receive_date);
  }
  const badge = (st, short) => `<span class="badge st-${st}"><i></i>${short ? STATUS[st].short : STATUS[st].label}</span>`;

  /* ไอคอน SVG (stroke) */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
    school: '<path d="M3 10 12 5l9 5-9 5z"/><path d="M7 12v5c3 2 7 2 10 0v-5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.3v.2"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16m0 4v-4h-4"/>',
    arrow: '<path d="M15 5 8 12l7 7"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/>',
    sheet: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 9h16M4 14.5h16M10 9v11.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  const ic = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

  window.U = {
    GRADES, GRADE_FULL, STATUS, REGIONS, esc, n, sum, pct, fmtPhone, thDate, thShort, thDateTime, daysBetween, nowIso, todayYmd,
    allocSets, shortage, statusOf, statusDetail, badge, provinceOf, regionOf, ic
  };
})();
