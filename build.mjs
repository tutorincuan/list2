// Jalankan: npm run build   (atau: node build.mjs)
// Membaca games.csv + site.json + folder icons/, lalu menulis semua halaman ke dist/.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const r = (...p) => path.join(ROOT, ...p);
const read = (...p) => readFileSync(r(...p));
const SITE = JSON.parse(read("site.json").toString("utf8"));
const ORIGIN = SITE.origin.replace(/\/+$/, "");
const DIST = r("dist");
const ICON_DIR = process.env.ICONS_DIR || r("icons");

// ---------- data ----------
const games = read("games.csv").toString("utf8")
  .split(/\r?\n/).slice(1)
  .map((line) => {
    const [, name = "", pub = "", ...rest] = line.split(",");
    return { name: name.trim(), pub: pub.trim(), link: rest.join(",").trim() };
  })
  .filter((g) => g.name);

const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const pubs = [...new Set(games.map((g) => g.pub))];
const pubColor = new Map(pubs.map((p, i) => [p, i % 8]));
const pubCount = new Map(pubs.map((p) => [p, games.filter((g) => g.pub === p).length]));
const pubsSorted = [...pubs].sort((a, b) => a.localeCompare(b, "id", { sensitivity: "base" }));
const N = games.length, P = pubs.length, L = games.filter((g) => g.link).length;

// ---------- ikon asli dari folder icons/ ----------
// Nama file bebas asal cocok dengan nama aplikasi: "Ocean Merge.png", "ocean-merge.webp", "ocean_merge.jpg".
const iconFiles = new Map();
if (existsSync(ICON_DIR)) {
  for (const f of readdirSync(ICON_DIR)) {
    const { name, ext } = path.parse(f);
    if (/^\.(png|jpe?g|webp)$/i.test(ext)) iconFiles.set(slug(name), path.join(ICON_DIR, f));
  }
}
const iconSlugs = new Set(games.map((g) => slug(g.name)));
const unknownIcons = [...iconFiles.keys()].filter((s) => !iconSlugs.has(s));

// ---------- ikon piksel 5x5 simetris, unik per nama ----------
const hash = (s) => { let h = 2166136261 >>> 0; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const rng = (seed) => { let x = seed || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; }; };
function pixelIcon(name) {
  const rnd = rng(hash(name));
  for (let tries = 0; tries < 200; tries++) {
    const g = [];
    for (let y = 0; y < 5; y++) {
      const row = [0, 0, 0, 0, 0];
      for (let x = 0; x < 3; x++) { const v = (rnd() >>> 9) & 1; row[x] = v; row[4 - x] = v; }
      g.push(row);
    }
    const cells = g.flat().reduce((a, b) => a + b, 0);
    const mid = g.reduce((a, row) => a + row[2], 0);
    const rowsUsed = g.filter((row) => row.some(Boolean)).length;
    if (cells < 10 || cells > 17 || mid < 2 || rowsUsed < 5) continue;
    let d = "";
    g.forEach((row, y) => {
      for (let x = 0; x < 5; x++) {
        if (!row[x]) continue;
        let len = 1; while (x + len < 5 && row[x + len]) len++;
        d += `M${x + 1} ${y + 1}h${len}v1h-${len}z`; x += len - 1;
      }
    });
    return `<svg viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
  }
  throw new Error("ikon gagal dibuat untuk " + name);
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ARROW = `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---------- logo / favicon: alien piksel 7x5 ----------
const ALIEN = "M1 0h1v1h-1zM5 0h1v1h-1zM2 1h1v1h-1zM4 1h1v1h-1zM1 2h5v1h-5zM0 3h2v1h-2zM3 3h1v1h-1zM5 3h2v1h-2zM0 4h7v1h-7z";
const logo = `<svg viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path fill="currentColor" transform="translate(0 1)" d="${ALIEN}"/></svg>`;
const favicon = "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" shape-rendering="crispEdges"><rect width="9" height="9" rx="2" fill="#3640E8"/><path fill="#fff" transform="translate(1 2)" d="${ALIEN}"/></svg>`
);

// ---------- CSS / JS ----------
const darkTokens = "--bg:#0E1126;--surface:#171B38;--ink:#ECEEFF;--muted:#A9AFD6;--edge:#4A54A8;--line2:#4A54A8;--accent:#8E99FF;--on-accent:#0E1126;--t0b:#4A2A25;--t0f:#FF9C8A;--t1b:#4A3B12;--t1f:#FFD35E;--t2b:#1F4025;--t2f:#8CE07A;--t3b:#14403F;--t3f:#66E0D3;--t4b:#1E3066;--t4f:#8FB2FF;--t5b:#35266B;--t5f:#B7A0FF;--t6b:#55204A;--t6f:#FF9AD6;--t7b:#2B3150;--t7f:#B4BCE6;";
const fonts =
  `@font-face{font-family:Figtree;font-style:normal;font-weight:400 800;font-display:block;src:url(data:font/woff2;base64,${read("src/figtree.woff2").toString("base64")}) format("woff2")}` +
  `@font-face{font-family:Unbounded;font-style:normal;font-weight:700;font-display:block;src:url(data:font/woff2;base64,${read("src/unbounded.woff2").toString("base64")}) format("woff2")}`;
const baseCss = read("src/base.css").toString().replaceAll("/*DARK*/", darkTokens);
const minCss = (...parts) => transformSync(parts.join("\n"), { loader: "css", minify: true }).code;
const homeCss = minCss(baseCss, read("src/home.css").toString());
const proseCss = minCss(baseCss, read("src/prose.css").toString());
const js = transformSync(read("src/app.js").toString(), { minify: true }).code.trim();

// ---------- kerangka halaman ----------
const NAV = [["/tentang/", "Tentang"], ["/disclaimer/", "Disclaimer"], ["/kontak/", "Kontak"]];
const FOOT = [...NAV, ["/sitemap/", "Sitemap"]];

const bar = (cur, showName) => `<header class="bar">
<a class="home" href="/"${cur === "/" ? ' aria-current="page"' : ""}><span class="logo">${logo}</span>${showName ? `<span class="bn">${SITE.name}</span>` : '<span class="sr">Beranda</span>'}</a>
<nav class="nav" aria-label="Utama">${NAV.map(([h, t]) => `<a href="${h}"${cur === h ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
</header>`;

const footer = () => `<footer class="foot">
<nav class="fnav" aria-label="Footer">${FOOT.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</nav>
<p>&copy; ${SITE.year} ${SITE.name}. Nama dan logo aplikasi adalah milik masing-masing pengembang.</p>
</footer>`;

function shell({ file, url, title, desc, body, css, script = "", index = true }) {
  const full = url === "/" ? SITE.name : `${title} - ${SITE.name}`;
  const canon = `${ORIGIN}${url}`;
  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
${index ? `<link rel="canonical" href="${canon}">
<meta property="og:type" content="website">
<meta property="og:locale" content="id_ID">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="#EDF0F9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1126" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${favicon}">
<style>${fonts}${css}</style>
</head>
<body>
<div class="wrap">
${body}
</div>${script ? `\n<script>${script}</script>` : ""}
</body>
</html>
`;
  const out = path.join(DIST, file);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, html);
  return html.length;
}

const textPage = (cur, h1, lead, inner) => `${bar(cur, true)}
<main>
<div class="ph"><h1>${h1}</h1>${lead ? `<p class="lead">${lead}</p>` : ""}</div>
<div class="prose">
${inner}
</div>
</main>
${footer()}`;

// ---------- bersihkan dist ----------
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

// ---------- ikon ke dist/icons ----------
const usedIcons = new Map();
if (iconFiles.size) {
  let sharp;
  try { sharp = (await import("sharp")).default; }
  catch { throw new Error("Ada file di icons/, tapi paket sharp belum terpasang. Jalankan: npm install"); }
  mkdirSync(path.join(DIST, "icons"), { recursive: true });
  for (const g of games) {
    const s = slug(g.name), src = iconFiles.get(s);
    if (!src) continue;
    const buf = await sharp(src).resize(112, 112, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
    // Nama file memuat hash isinya, jadi aman di-cache 1 tahun: ikon baru = nama baru.
    const file = `${s}.${createHash("sha256").update(buf).digest("hex").slice(0, 8)}.webp`;
    writeFileSync(path.join(DIST, "icons", file), buf);
    usedIcons.set(s, file);
  }
}

// ---------- beranda ----------
let eager = 0;
const tiles = games.map((g) => {
  const c = pubColor.get(g.pub), has = !!g.link, s = slug(g.name);
  const art = usedIcons.has(s)
    ? `<img src="/icons/${usedIcons.get(s)}" alt="" width="56" height="56" decoding="async" loading="${eager++ < 8 ? "eager" : "lazy"}">`
    : pixelIcon(g.name);
  const name = has
    ? `<a href="${esc(g.link)}" target="_blank" rel="noopener noreferrer nofollow sponsored"><span class="nm">${esc(g.name)}</span><span class="sr"> (buka di tab baru)</span></a>`
    : `<span class="nm">${esc(g.name)}</span>`;
  const act = has ? `<span class="act" aria-hidden="true">Buka${ARROW}</span>` : `<span class="none">Belum ada link</span>`;
  return `<li class="tile c${c}${has ? "" : " off"}" data-n="${esc(g.name)}" data-p="${esc(g.pub)}" data-l="${has ? 1 : 0}"><span class="ic">${art}</span><div><h2 class="n">${name}</h2><p class="p">${esc(g.pub)}</p></div>${act}</li>`;
}).join("");
const options = pubsSorted.map((p) => `<option value="${esc(p)}">${esc(p)} (${pubCount.get(p)})</option>`).join("");

const homeBody = `${bar("/", false)}
<main>
<div class="top">
<h1>${SITE.name}</h1>
<p class="lead">${N} aplikasi game dari ${P} publisher. Ketik nama aplikasi atau publisher, daftar langsung menyempit.</p>
<p class="warn">Penghasilan tidak dijamin dan berbeda untuk tiap orang. <a class="u" href="/disclaimer/">Baca disclaimer</a> sebelum mendaftar.</p>
</div>
<div class="sbar" role="search">
<label class="sr" for="q">Cari aplikasi atau publisher</label>
<div class="field">
<svg class="mag" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
<input id="q" type="search" placeholder="Cari aplikasi atau publisher" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
<kbd class="key" id="key" aria-hidden="true">/</kbd>
<button type="button" class="clr" id="clr" aria-label="Hapus pencarian" hidden><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
</div>
</div>
<div class="filters">
<label class="sel"><span class="sr">Publisher</span><select id="pub"><option value="">Semua publisher (${P})</option>${options}</select><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></label>
<label class="chk"><input type="checkbox" id="lnk"><span class="pill"><svg class="tick" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Ada link</span></label>
<p class="st" id="st" role="status">${N} aplikasi</p>
</div>
<ul class="grid" id="list" role="list">${tiles}</ul>
<div class="empty" id="empty" hidden>
<p class="e1" id="e1">Tidak ada aplikasi yang cocok.</p>
<p class="e2">Coba kata lain, atau tampilkan semua aplikasi lagi.</p>
<button type="button" class="btn" id="rst">Tampilkan semua</button>
</div>
<p class="hint">Tombol Buka membuka link undangan di tab baru.</p>
</main>
${footer()}`;

const sizes = {};
sizes["index.html"] = shell({
  file: "index.html", url: "/", title: SITE.name,
  desc: `Daftar ${N} aplikasi game penghasil uang dari ${P} publisher, dengan pencarian langsung. Cari aplikasi atau publisher, lalu buka link undangannya. Penghasilan tidak dijamin.`,
  body: homeBody, css: homeCss, script: js,
});

// ---------- halaman teks ----------
const ABOUT = textPage("/tentang/", "Tentang situs ini",
  `Katalog ${N} aplikasi game penghasil uang dari ${P} publisher, disusun supaya mudah dicari dan dibuka.`,
  `<h2>Isi situs</h2>
<p>Setiap kartu di beranda adalah satu aplikasi. Kamu bisa mencari berdasarkan nama aplikasi atau nama publisher, menyaring satu publisher saja, dan menampilkan hanya aplikasi yang sudah punya link undangan.</p>
<h2>Link undangan</h2>
<p>Tombol Buka mengarah ke link undangan (referral) milik pengelola situs. Aplikasi tanpa tombol belum punya link. Penjelasan lengkapnya ada di halaman <a class="u" href="/disclaimer/">Disclaimer</a>.</p>
<h2>Pengelola</h2>
<p>Daftar ini disusun dan dikelola secara manual oleh pengelola situs. Saran aplikasi, laporan link rusak, atau pertanyaan lain bisa dikirim lewat halaman <a class="u" href="/kontak/">Kontak</a>.</p>
<h2>Yang tidak dilakukan situs ini</h2>
<ul>
<li>Tidak membayar hadiah dan tidak memproses penarikan uang. Semua itu terjadi di dalam aplikasi masing-masing.</li>
<li>Tidak meminta akun, data pribadi, atau pembayaran dari pengunjung.</li>
<li>Tidak memasang cookie, pelacak, atau iklan.</li>
</ul>`);

const DISC = textPage("/disclaimer/", "Disclaimer",
  `Baca sebelum memasang atau mendaftar di aplikasi mana pun dari daftar ini. Terakhir diperbarui ${SITE.updated}.`,
  `<h2>Penghasilan tidak dijamin</h2>
<p>Situs ini tidak menjanjikan penghasilan. Besar hadiah, syarat penarikan, dan lama pembayaran ditentukan oleh tiap aplikasi, bisa berbeda untuk tiap orang, dan bisa berubah atau dihentikan kapan saja. Ada kemungkinan kamu tidak mendapat hasil sama sekali.</p>
<h2>Masuk daftar bukan rekomendasi</h2>
<p>Sebuah aplikasi ada di daftar ini bukan berarti pengelola merekomendasikannya, menjaminnya, atau memastikan aplikasi itu membayar. Daftar ini hanya memudahkan kamu menemukan dan membuka aplikasinya.</p>
<h2>Link undangan</h2>
<p>Tombol Buka mengarah ke link undangan (referral) milik pengelola. Jika kamu mendaftar lewat link itu, pengelola dapat memperoleh bonus dari aplikasi terkait. Situs ini tidak memungut biaya dari kamu, dan kamu bebas mencari aplikasinya sendiri tanpa lewat link tersebut.</p>
<h2>Tidak berafiliasi</h2>
<p>Situs ini tidak berafiliasi dengan, didukung, atau disponsori oleh pengembang aplikasi mana pun. Nama aplikasi, nama publisher, dan logo adalah milik masing-masing pemiliknya dan dipakai hanya untuk menunjukkan aplikasi yang dimaksud.</p>
<h2>Hati-hati saat memakai aplikasi</h2>
<ul>
<li>Jangan membayar deposit, biaya admin, atau biaya apa pun untuk membuka penarikan.</li>
<li>Jangan membagikan kode OTP, PIN, atau kata sandi ke siapa pun, termasuk yang mengaku dari aplikasi.</li>
<li>Baca syarat penggunaan dan kebijakan privasi aplikasi sebelum memasukkan data pribadi atau rekening.</li>
<li>Patuhi batas usia dan aturan di tiap aplikasi.</li>
<li>Jangan menjadikan aplikasi ini sumber penghasilan utama.</li>
</ul>
<h2>Informasi bisa berubah</h2>
<p>Daftar, link, dan keterangan di situs ini bisa berubah atau sudah tidak berlaku tanpa pemberitahuan. Pengelola tidak menjamin informasinya selalu lengkap, terbaru, atau bebas dari kesalahan.</p>
<h2>Tautan ke situs lain</h2>
<p>Link di daftar ini membuka situs dan aplikasi pihak ketiga yang tidak dikendalikan pengelola. Pengelola tidak bertanggung jawab atas isi, layanan, atau kebijakan mereka.</p>
<h2>Batas tanggung jawab</h2>
<p>Kamu memakai situs ini dan aplikasi di dalamnya dengan risiko sendiri. Pengelola tidak bertanggung jawab atas kerugian uang, data, atau waktu yang timbul dari penggunaan aplikasi di daftar ini. Isi situs ini bukan nasihat keuangan.</p>
<h2>Privasi</h2>
<p>Situs ini tidak memasang cookie, pelacak, atau iklan, dan tidak punya formulir yang menyimpan data kamu. Penyedia hosting dapat mencatat log akses standar. Jika kamu mengirim email, alamat dan isi emailnya hanya dipakai untuk membalas.</p>
<h2>Perubahan</h2>
<p>Halaman ini bisa diperbarui. Tanggal pembaruan terakhir ada di bagian atas. Pertanyaan soal disclaimer ini bisa dikirim lewat halaman <a class="u" href="/kontak/">Kontak</a>.</p>`);

const CONTACT = textPage("/kontak/", "Kontak",
  "Kirim email ke pengelola untuk saran, laporan, atau pertanyaan.",
  `<div class="mail">
<p class="k">Email</p>
<p class="v">${esc(SITE.email)}</p>
<a class="btn pri" href="mailto:${esc(SITE.email)}">Kirim email</a>
</div>
<h2>Yang bisa kamu kirim</h2>
<ul>
<li>Saran aplikasi untuk ditambahkan ke daftar.</li>
<li>Link yang rusak atau tidak bisa dibuka.</li>
<li>Laporan aplikasi yang bermasalah, misalnya tidak membayar atau meminta biaya.</li>
<li>Permintaan dari pemilik atau pengembang aplikasi untuk mengubah atau menghapus listing.</li>
</ul>
<h2>Supaya cepat ditangani</h2>
<p>Tulis nama aplikasi dan masalahnya dalam satu email. Sertakan tangkapan layar jika ada. Jangan kirim kata sandi, PIN, atau kode OTP.</p>`);

const PAGES = [
  ["/", "Beranda", "Daftar aplikasi dan pencarian."],
  ["/tentang/", "Tentang", "Isi situs dan pengelolanya."],
  ["/disclaimer/", "Disclaimer", "Risiko dan batas tanggung jawab."],
  ["/kontak/", "Kontak", "Email untuk saran dan laporan."],
  ["/sitemap/", "Sitemap", "Semua halaman di situs ini."],
];
const SITEMAP = textPage("/sitemap/", "Sitemap", "Semua halaman di situs ini.",
  `<ul class="sm">${PAGES.map(([h, t, d]) => `<li><a href="${h}"${h === "/sitemap/" ? ' aria-current="page"' : ""}><b>${t}</b><span>${d}</span></a></li>`).join("")}</ul>
<p class="note">Versi untuk mesin pencari ada di <a class="u" href="/sitemap.xml">sitemap.xml</a>.</p>`);

const NOTFOUND = `${bar("", true)}
<main>
<div class="ph"><h1>Halaman tidak ditemukan</h1><p class="lead">Alamat yang kamu buka tidak ada atau sudah dipindah.</p></div>
<div class="prose"><p><a class="btn pri" href="/">Ke beranda</a></p></div>
</main>
${footer()}`;

sizes["tentang"] = shell({ file: "tentang/index.html", url: "/tentang/", title: "Tentang", desc: `Tentang ${SITE.name}: katalog ${N} aplikasi game penghasil uang yang bisa dicari berdasarkan nama atau publisher.`, body: ABOUT, css: proseCss });
sizes["disclaimer"] = shell({ file: "disclaimer/index.html", url: "/disclaimer/", title: "Disclaimer", desc: `Disclaimer ${SITE.name}: penghasilan tidak dijamin, penjelasan link undangan, dan batas tanggung jawab pengelola.`, body: DISC, css: proseCss });
sizes["kontak"] = shell({ file: "kontak/index.html", url: "/kontak/", title: "Kontak", desc: `Hubungi pengelola ${SITE.name} lewat email untuk saran aplikasi, laporan link rusak, atau pertanyaan lain.`, body: CONTACT, css: proseCss });
sizes["sitemap"] = shell({ file: "sitemap/index.html", url: "/sitemap/", title: "Sitemap", desc: `Daftar semua halaman di ${SITE.name}.`, body: SITEMAP, css: proseCss });
sizes["404"] = shell({ file: "404.html", url: "/404", title: "Halaman tidak ditemukan", desc: "Halaman tidak ditemukan.", body: NOTFOUND, css: proseCss, index: false });

// ---------- berkas pendukung ----------
writeFileSync(path.join(DIST, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  PAGES.map(([h]) => `<url><loc>${ORIGIN}${h}</loc><lastmod>${SITE.updatedISO}</lastmod></url>`).join("\n") + `\n</urlset>\n`);
writeFileSync(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
writeFileSync(path.join(DIST, "_headers"),
`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/icons/*
  Cache-Control: public, max-age=31536000, immutable
`);

// ---------- daftar nama file ikon ----------
const checklist = games.map((g) => `${slug(g.name)}.webp   <- ${g.name} (${g.pub})   ${iconFiles.has(slug(g.name)) ? "[sudah ada]" : "[belum ada]"}`).join("\n");
try {
  if (!process.env.ICONS_DIR) writeFileSync(r("icons", "_DAFTAR-NAMA-FILE.txt"),
    "Taruh ikon di folder ini. Nama file boleh png, jpg, atau webp.\nNama file harus sama dengan nama aplikasi (huruf besar/kecil, spasi, dan garis bawah boleh).\n\n" + checklist + "\n");
} catch {}

console.log(`aplikasi: ${N}, publisher: ${P}, dengan link: ${L}, ikon asli: ${usedIcons.size}/${N}`);
if (unknownIcons.length) console.log("PERINGATAN: file ikon tanpa aplikasi yang cocok: " + unknownIcons.join(", "));
for (const [k, v] of Object.entries(sizes)) console.log(`  ${k}: ${(v / 1024).toFixed(1)} KB`);
