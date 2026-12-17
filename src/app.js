(() => {
  const $ = (id) => document.getElementById(id);
  const q = $("q"), clr = $("clr"), key = $("key"), pub = $("pub"), lnk = $("lnk");
  const st = $("st"), em = $("empty"), e1 = $("e1"), rst = $("rst"), list = $("list");

  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esc = (s) => s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));

  const rows = [...list.children].map((li) => {
    const n = li.dataset.n, p = li.dataset.p;
    return {
      li, n, p,
      nm: li.querySelector(".nm"), pp: li.querySelector(".p"),
      hay: fold(n + " " + p), link: li.dataset.l === "1",
      nh: null, ph: null,
    };
  });
  const total = rows.length;

  // Tandai bagian teks yang cocok dengan kata yang diketik.
  function mark(text, toks) {
    if (!toks.length) return null;
    const f = fold(text);
    if (f.length !== text.length) return null;
    const m = new Uint8Array(f.length);
    for (const t of toks) {
      let i = f.indexOf(t);
      while (i > -1) { m.fill(1, i, i + t.length); i = f.indexOf(t, i + 1); }
    }
    let out = "", on = false;
    for (let i = 0; i < text.length; i++) {
      const hit = m[i] === 1;
      if (hit !== on) { out += hit ? "<mark>" : "</mark>"; on = hit; }
      out += esc(text[i]);
    }
    return on ? out + "</mark>" : out;
  }

  function paint(el, text, toks, prev) {
    const html = mark(text, toks);
    const next = html === null ? "" : html;
    if (next === prev) return prev;
    if (html === null) el.textContent = text; else el.innerHTML = html;
    return next;
  }

  function apply() {
    const toks = fold(q.value).split(/\s+/).filter(Boolean);
    const pv = pub.value, only = lnk.checked;
    let shown = 0;
    for (const r of rows) {
      const ok = toks.every((t) => r.hay.includes(t)) && (!pv || r.p === pv) && (!only || r.link);
      r.li.hidden = !ok;
      if (ok) {
        shown++;
        r.nh = paint(r.nm, r.n, toks, r.nh);
        r.ph = paint(r.pp, r.p, toks, r.ph);
      }
    }
    const active = toks.length || pv || only;
    st.textContent = active ? shown + " dari " + total + " aplikasi" : total + " aplikasi";
    em.hidden = shown > 0;
    if (!shown) {
      const v = q.value.trim();
      e1.textContent = v ? "Tidak ada aplikasi untuk “" + v + "”." : "Tidak ada aplikasi dengan filter ini.";
    }
    clr.hidden = !q.value;
    key.hidden = !!q.value;
  }

  function reset() {
    q.value = ""; pub.value = ""; lnk.checked = false;
    apply();
    q.focus();
  }

  q.addEventListener("input", apply);
  q.addEventListener("keydown", (e) => { if (e.key === "Escape" && q.value) { q.value = ""; apply(); } });
  pub.addEventListener("change", apply);
  lnk.addEventListener("change", apply);
  clr.addEventListener("click", () => { q.value = ""; apply(); q.focus(); });
  rst.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement;
    if (a.tagName === "TEXTAREA" || a.tagName === "SELECT" || (a.tagName === "INPUT" && a.type !== "checkbox")) return;
    e.preventDefault();
    q.focus();
  });
  window.addEventListener("pageshow", () => { if (q.value || pub.value || lnk.checked) apply(); });
  if (q.value || pub.value || lnk.checked) apply();
})();
