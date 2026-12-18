(() => {
  const $ = (id) => document.getElementById(id);
  const q = $("q"), clr = $("clr"), key = $("key"), pub = $("pub");
  const st = $("st"), em = $("empty"), e1 = $("e1"), rst = $("rst"), list = $("list");

  const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const esc = (s) => s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));

  const rows = [...list.children].map((li, i) => {
    const n = li.dataset.n, p = li.dataset.p;
    return { li, i, n, p, nf: fold(n), pf: fold(p), nm: li.querySelector(".nm"), pp: li.querySelector(".p"), nh: "", ph: "" };
  });
  const total = rows.length;

  // Tandai satu bagian teks (mulai dari idx, panjang len). idx < 0 berarti tanpa tanda.
  function html(text, idx, len) {
    if (idx < 0) return "";
    return esc(text.slice(0, idx)) + "<mark>" + esc(text.slice(idx, idx + len)) + "</mark>" + esc(text.slice(idx + len));
  }
  function paint(r, key, el, text, idx, len) {
    const h = html(text, idx, len);
    if (h === r[key]) return;
    r[key] = h;
    if (h) el.innerHTML = h; else el.textContent = text;
  }

  // Urutan: 0 nama diawali kata ketikan, 1 kata lain di nama diawali ketikan,
  // 2 ketikan ada di dalam nama, 3 ketikan ada di publisher, 4 tidak cocok.
  function apply() {
    const qv = fold(q.value.trim()), pv = pub.value;
    let shown = 0, hits = 0;
    for (const r of rows) {
      const ok = !pv || r.p === pv;
      r.li.hidden = !ok;
      if (!ok) continue;
      shown++;
      let tier = 4, ni = -1, pi = -1;
      if (qv && r.nf.length === r.n.length && r.pf.length === r.p.length) {
        if (r.nf.startsWith(qv)) { tier = 0; ni = 0; }
        else if ((ni = r.nf.indexOf(" " + qv)) > -1) { tier = 1; ni++; }
        else if ((ni = r.nf.indexOf(qv)) > -1) tier = 2;
        else if ((pi = r.pf.indexOf(qv)) > -1) tier = 3;
        if (tier < 4 && tier !== 3) pi = -1;
      }
      if (tier < 4) hits++;
      r.li.style.order = qv ? tier * 100 + r.i : r.i;
      paint(r, "nh", r.nm, r.n, ni, qv.length);
      paint(r, "ph", r.pp, r.p, pi, qv.length);
    }
    st.textContent = qv ? hits + " cocok" : pv ? shown + " dari " + total + " aplikasi" : total + " aplikasi";
    em.hidden = !(qv && !hits);
    if (qv && !hits) e1.textContent = "Tidak ada aplikasi untuk \u201C" + q.value.trim() + "\u201D.";
    clr.hidden = !q.value;
    key.hidden = !!q.value;
  }

  function reset() {
    q.value = ""; pub.value = "";
    apply();
    q.focus();
  }

  q.addEventListener("input", apply);
  q.addEventListener("keydown", (e) => { if (e.key === "Escape" && q.value) { q.value = ""; apply(); } });
  pub.addEventListener("change", apply);
  clr.addEventListener("click", () => { q.value = ""; apply(); q.focus(); });
  rst.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement;
    if (a.tagName === "TEXTAREA" || a.tagName === "SELECT" || (a.tagName === "INPUT" && a.type !== "checkbox")) return;
    e.preventDefault();
    q.focus();
  });
  window.addEventListener("pageshow", () => { if (q.value || pub.value) apply(); });
  if (q.value || pub.value) apply();
})();
