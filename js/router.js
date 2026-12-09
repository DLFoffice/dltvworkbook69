/* เส้นทางหน้าเว็บ */
(function () {
  const { ic } = window.U;
  document.querySelector('[data-nav="home"]').innerHTML = ic('search') + '<span>ตรวจรับใบงาน</span>';
  document.querySelector('[data-nav="admin"]').innerHTML = ic('shield') + '<span>ผู้ดูแลระบบ</span>';

  async function route() {
    document.getElementById('demo-banner').hidden = !Api.isDemo;
    const h = location.hash;
    const m = h.match(/^#\/area\/(.+)$/);
    const page = m ? 'area' : h.startsWith('#/admin') ? 'admin' : 'home';
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === page || (page === 'area' && a.dataset.nav === 'home')));
    try {
      if (page === 'area') await Views.area(decodeURIComponent(m[1]));
      else if (page === 'admin') await Views.admin();
      else {
        document.getElementById('app').innerHTML = '<div class="loading">กำลังโหลดข้อมูล…</div>';
        await Views.home();
      }
    } catch (err) { App.fail(err); }
  }
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  route();
})();
