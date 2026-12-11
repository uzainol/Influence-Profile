/* Influence Self-Audit · Cohort report engine (Growth Impact Group)
   Builds a printable group report (EN or BM) from the results of one session, with training
   recommendations worked out from the group's scores.
   - Group results only: no names, and no report for fewer than MIN_GROUP people.
   - The situations page needs the full-report content file (passed in as C). Without it,
     that page and the situation signals are left out.
   Version 1.1 · December 2026: research ratings from Yukl and Gardner (2020), as in the full report v1.8 */
(function () {
  var MIN_GROUP = 5;

  /* Cut-offs for the training recommendations. GIG's working guidelines: tune them after a few cohorts.
     avg      = group average on the programme's levers (balance point 2)
     share    = share of the group who scored lowest on one of those levers (or, for "high"
                programmes, whose own average on them is 2.5 or more)
     scen     = share of the group who don't yet naturally match the linked situations
     A signal at the "high" level scores 2 points, at the "med" level 1 point.
     Priority: 4+ points = high, 2–3 = medium, 0–1 = low. */
  var CUT = {
    low:  { avg: [1.5, 1.8], share: [0.40, 0.25], scen: [0.50, 0.35] },
    hard: { avg: [1.0, 1.3], share: [0.60, 0.45], scen: [0.50, 0.35] },   // low Hard scores are common, so stricter
    high: { avg: [2.2, 1.9], share: [0.40, 0.25], scen: [0.50, 0.35] },
    range: 0.40                                                           // share using 6 or fewer levers
  };

  var ORDER = ["rational", "consultation", "collaboration", "inspirational", "apprising", "ingratiation", "personal", "exchange", "pressure", "legitimating", "coalition"];
  var FAM = { rational: "CORE", consultation: "CORE", collaboration: "CORE", inspirational: "CORE", apprising: "CORE", ingratiation: "SOFT", personal: "SOFT", exchange: "SOFT", pressure: "HARD", legitimating: "HARD", coalition: "HARD" };
  var NAMES = {
    en: { rational: "Rational Persuasion", consultation: "Consultation", collaboration: "Collaboration", inspirational: "Inspirational Appeals", apprising: "Apprising", ingratiation: "Ingratiation", personal: "Personal Appeals", exchange: "Exchange", pressure: "Pressure", legitimating: "Legitimating", coalition: "Coalition" },
    ms: { rational: "Pujukan Rasional", consultation: "Rundingan", collaboration: "Kerjasama", inspirational: "Membangkitkan Semangat", apprising: "Menjelaskan Manfaat", ingratiation: "Membina Hubungan Baik", personal: "Permintaan Peribadi", exchange: "Timbal Balas", pressure: "Desakan", legitimating: "Merujuk Autoriti", coalition: "Membina Sokongan" }
  };
  var STYLE_NAMES = {
    en: { builder: "The Builder", connector: "The Connector", driver: "The Driver", engager: "The Engager", strategist: "The Strategist", dealmaker: "The Dealmaker", adapter: "The Adapter" },
    ms: { builder: "Pembina Komitmen", connector: "Pembina Hubungan", driver: "Penggerak", engager: "Pengaruh Berasaskan Hubungan", strategist: "Ahli Strategi", dealmaker: "Perunding", adapter: "Fleksibel" }
  };
  var STYLE_ORDER = ["builder", "engager", "connector", "strategist", "adapter", "dealmaker", "driver"];
  /* Research rating (general effectiveness): Yukl and Gardner (2020), Table 6-7, the same as the full report v1.8.
     If the content file carries the knowledge bank, its ratings are used instead, so the two reports always match. */
  var RATING = { rational: "High", consultation: "High", collaboration: "High", inspirational: "High", apprising: "High", ingratiation: "Moderate", exchange: "Moderate", personal: "Low to moderate", coalition: "Low to moderate", legitimating: "Low to moderate", pressure: "Low" };
  var RANK = { "High": 0, "Moderate": 1, "Low to moderate": 2, "Low": 3 };
  var BANKID = { rational_persuasion: "rational", inspirational_appeals: "inspirational", personal_appeals: "personal" };
  function rating(id) {
    var t = CC && CC.bank && CC.bank.tactics;
    if (t) for (var i = 0; i < t.length; i++) {
      var k = BANKID[t[i].id] || t[i].id, e = t[i].research && t[i].research.effectiveness;
      if (k === id && RANK[e] !== undefined) return e;
    }
    return RATING[id];
  }
  var RATING_MS = { "High": "Tinggi", "Moderate": "Sederhana", "Low to moderate": "Rendah–sederhana", "Low": "Rendah" };
  var COL = { CORE: "#1E7A38", SOFT: "#C98A1E", HARD: "#4169C8" };   // checked for colour-blind separation

  /* The six programmes. levers + dir decide the score signal; scen lists the linked situations. */
  var PROGRAMMES = [
    { id: "case", levers: ["rational", "apprising", "inspirational"], dir: "low", cut: "low", scen: ["boss", "stranger"],
      en: { t: "Making the Case", s: "Persuasive communication", who: "Analysts, technical specialists and project leads",
        covers: ["Building a clear, evidence-backed case", "Telling the story behind the data", "Showing people honestly what’s in it for them", "Linking requests to purpose and values"] },
      ms: { t: "Berhujah dengan Meyakinkan", s: "Komunikasi persuasif", who: "Penganalisis, pakar teknikal dan ketua projek",
        covers: ["Menyusun hujah yang jelas dan disokong bukti", "Menyampaikan cerita di sebalik data", "Menunjukkan manfaat kepada orang lain dengan jujur", "Mengaitkan permintaan dengan tujuan dan nilai"] } },
    { id: "involve", levers: ["consultation", "collaboration"], dir: "low", cut: "low", scen: ["team", "pushback", "commit"],
      en: { t: "Leading Through Involvement", s: "Collaborative leadership", who: "New managers and team leaders",
        covers: ["Asking for input before deciding", "Running meetings that build buy-in", "Removing obstacles so saying yes is easy", "Handling pushback by hearing the concern first"] },
      ms: { t: "Memimpin Melalui Penglibatan", s: "Kepimpinan kolaboratif", who: "Pengurus baharu dan ketua pasukan",
        covers: ["Mendapatkan pandangan sebelum membuat keputusan", "Mengendalikan mesyuarat yang membina sokongan", "Membuang halangan supaya mudah untuk bersetuju", "Menangani bantahan dengan mendengar kebimbangan dahulu"] } },
    { id: "relate", levers: ["ingratiation", "personal", "exchange"], dir: "low", cut: "low", scen: ["peer"],
      en: { t: "Relationship Capital", s: "Building trust and networks", who: "Specialists moving into cross-functional roles",
        covers: ["Building rapport across levels and teams", "Giving sincere, specific appreciation", "Fair give-and-take without keeping score", "Earning goodwill before you need it"] },
      ms: { t: "Modal Hubungan", s: "Membina kepercayaan dan rangkaian", who: "Pakar yang beralih ke peranan merentas fungsi",
        covers: ["Membina hubungan merentas peringkat dan pasukan", "Memberi penghargaan yang ikhlas dan khusus", "Saling membantu secara adil tanpa berkira", "Membina muhibah sebelum anda memerlukannya"] } },
    { id: "assert", levers: ["pressure", "legitimating"], dir: "low", cut: "hard", scen: ["deadline"],
      en: { t: "Assertive and Respectful", s: "Holding the line", who: "Team leaders and supervisors who avoid difficult conversations",
        covers: ["Making clear requests with a date", "Following up firmly, in private", "Using policy and agreements properly", "Saying no while protecting <i>air muka</i>"],
        note: "Low scores on these levers are common and often healthy. The aim isn’t to teach pressure, but to make sure people can be firm when goodwill isn’t enough." },
      ms: { t: "Tegas dan Sopan", s: "Mempertahankan pendirian", who: "Ketua pasukan dan penyelia yang mengelak perbualan sukar",
        covers: ["Membuat permintaan yang jelas berserta tarikh", "Membuat susulan dengan tegas secara peribadi", "Merujuk polisi dan persetujuan dengan wajar", "Berkata tidak sambil menjaga <i>air muka</i>"],
        note: "Skor rendah bagi pendekatan ini adalah biasa dan selalunya sihat. Tujuannya bukan mengajar cara mendesak, tetapi memastikan peserta boleh bertegas apabila hubungan baik tidak mencukupi." } },
    { id: "commit", levers: ["pressure", "legitimating", "coalition"], dir: "high", cut: "high", scen: ["commit", "pushback"],
      en: { t: "From Compliance to Commitment", s: "Influence without force", who: "Managers in fast-paced or compliance-heavy roles",
        covers: ["Moving from telling to engaging", "Handling resistance without pushing harder", "Coaching-style conversations", "When firmness helps, and when it costs goodwill"],
        note: "Yukl and Gardner (2020) rate pressure low and legitimating only low to moderate. Used heavily, they tend to get compliance rather than real commitment." },
      ms: { t: "Daripada Pematuhan kepada Komitmen", s: "Mempengaruhi tanpa paksaan", who: "Pengurus dalam peranan yang pantas atau berat dengan pematuhan",
        covers: ["Beralih daripada mengarah kepada melibatkan", "Menangani penentangan tanpa mendesak lebih kuat", "Perbualan gaya bimbingan (coaching)", "Bila ketegasan membantu, dan bila ia menghakis muhibah"],
        note: "Yukl dan Gardner (2020) menilai desakan rendah dan merujuk autoriti hanya rendah hingga sederhana. Jika terlalu kerap digunakan, ia lebih cenderung menghasilkan pematuhan berbanding komitmen sebenar." } },
    { id: "upward", levers: ["coalition"], dir: "low", cut: "hard", scen: ["boss", "change"], range: true,
      en: { t: "Influencing Upward and Across", s: "Stakeholder management", who: "Middle managers and people leading change",
        covers: ["Mapping stakeholders and what matters to them", "Preparing a case for senior decision-makers", "Building support for change, openly", "Choosing the right lever for each person"] },
      ms: { t: "Mempengaruhi Pihak Atasan dan Rakan Setugas", s: "Pengurusan pihak berkepentingan", who: "Pengurus pertengahan dan peneraju perubahan",
        covers: ["Memetakan pihak berkepentingan dan perkara yang penting bagi mereka", "Menyediakan hujah untuk pembuat keputusan kanan", "Membina sokongan untuk perubahan secara terbuka", "Memilih pendekatan yang sesuai untuk setiap orang"] } }
  ];

  var LG = "en";
  function x(en, ms) { return LG === "ms" ? ms : en; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function pc(v) { return Math.round(v * 100) + "%"; }
  function joinAnd(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + x(" and ", " dan ") + a[a.length - 1]; }
  function joinOr(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + x(" or ", " atau ") + a[a.length - 1]; }
  function famName(f) { return (LG === "ms" ? { CORE: "Teras", SOFT: "Lembut", HARD: "Keras" } : { CORE: "Core", SOFT: "Soft", HARD: "Hard" })[f]; }

  var CC = null, CM = null;   // content library (EN) and its BM part, if loaded
  function lname(id) {
    var src = LG === "ms" ? (CM && CM.levers) : (CC && CC.levers);
    return (src && src[id] && src[id].name) || NAMES[LG][id];
  }
  function sname(k) {
    var src = LG === "ms" ? (CM && CM.styles) : (CC && CC.styles);
    return (src && src[k] && src[k].name) || STYLE_NAMES[LG][k];
  }
  function scenList() {
    var en = CC && CC.scenarios;
    if (!en || !en.length) return null;
    var ms = CM && CM.scenarios;
    return en.map(function (s) {
      var m = ms && ms.filter(function (z) { return z.id === s.id; })[0];
      return { id: s.id, works: s.works, name: LG === "ms" && m ? m.name : s.name };
    });
  }

  /* ---------- Per-person calculations (same rules as the free and full reports) ---------- */
  function pickStyle(sc) {
    var vals = ORDER.map(function (id) { return sc[id]; });
    var max = Math.max.apply(null, vals);
    var top = ORDER.filter(function (id) { return sc[id] === max; });
    if (top.length === 1) {
      var rest = vals.filter(function (v) { return v < max; });
      if (rest.length) { var second = Math.max.apply(null, rest); top = top.concat(ORDER.filter(function (id) { return sc[id] === second; })); }
    }
    var f = {}; top.forEach(function (id) { f[FAM[id]] = true; });
    return f.CORE && f.SOFT && f.HARD ? "adapter" : f.CORE && f.SOFT ? "engager" : f.CORE && f.HARD ? "strategist" : f.SOFT && f.HARD ? "dealmaker" : f.CORE ? "builder" : f.SOFT ? "connector" : "driver";
  }
  /* Development focus shown in the full report: lowest-scoring Core/Soft levers (up to 2);
     if all the lowest are Hard, the lowest Core lever. */
  function mainFocus(sc) {
    var min = Math.min.apply(null, ORDER.map(function (id) { return sc[id]; }));
    var main = ORDER.filter(function (id) { return sc[id] === min && FAM[id] !== "HARD"; });
    if (!main.length) {
      var cores = ORDER.filter(function (id) { return FAM[id] === "CORE"; });
      var cmin = Math.min.apply(null, cores.map(function (id) { return sc[id]; }));
      main = [cores.filter(function (id) { return sc[id] === cmin; })[0]];
    }
    return main.slice(0, 2);
  }
  function pairs(ans) {
    var out = [];
    Object.keys(ans || {}).forEach(function (k) {
      var p = k.split("__"); if (p.length !== 2 || FAM[p[0]] === undefined || FAM[p[1]] === undefined) return;
      out.push([p[0], p[1], ans[k]]);
    });
    return out;
  }
  function loopsOf(ans) {
    var w = {}, ids = {};
    pairs(ans).forEach(function (p) { w[p[0] + ">" + p[1]] = p[2] === p[0]; w[p[1] + ">" + p[0]] = p[2] === p[1]; ids[p[0]] = ids[p[1]] = 1; });
    var L = Object.keys(ids), out = [];
    function has(a, b) { return (a + ">" + b) in w; }
    function beats(a, b) { return w[a + ">" + b]; }
    for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) for (var k = j + 1; k < L.length; k++) {
      var A = L[i], B = L[j], C = L[k];
      if (!(has(A, B) && has(B, C) && has(A, C))) continue;
      if (beats(A, B) && beats(B, C) && beats(C, A)) out.push([A, B, C]);
      else if (beats(B, A) && beats(A, C) && beats(C, B)) out.push([B, A, C]);
    }
    return out;
  }

  /* ---------- Cohort analysis ---------- */
  function prepare(rowsIn) {
    var excluded = { deleted: 0, old: 0, dup: 0 };
    var list = (rowsIn || []).filter(function (r) {
      if (r.deleted) { excluded.deleted++; return false; }
      if (!r.scores || Object.keys(r.answers || {}).length > 22) { excluded.old++; return false; }
      return true;
    }).slice().sort(function (a, b) { return (b.date ? +b.date : 0) - (a.date ? +a.date : 0); });
    var seen = {};
    list = list.filter(function (r) {   // the same email twice: keep the latest
      var e = String(r.email || "").trim().toLowerCase();
      if (!e) return true;
      if (seen[e]) { excluded.dup++; return false; }
      seen[e] = 1; return true;
    });
    return { rows: list, excluded: excluded };
  }

  function analyse(rowsIn, C) {
    CC = C || null; CM = C && C.ms ? C.ms : null;
    var P = prepare(rowsIn), R = P.rows, n = R.length;
    var A = { n: n, excluded: P.excluded, lever: {}, fam: {}, style: {}, focus: {}, lowest: {}, cons: [0, 0, 0, 0, 0], loops: {}, withLoops: 0, pair: {}, scen: null, rangeNarrow: 0, orgs: {}, from: null, to: null };
    if (!n) return A;
    ORDER.forEach(function (id) { A.lever[id] = { sum: 0, dist: [0, 0, 0, 0, 0] }; A.focus[id] = 0; A.lowest[id] = 0; });
    STYLE_ORDER.forEach(function (k) { A.style[k] = 0; });
    var SC = scenList();
    if (SC) { A.scen = {}; SC.forEach(function (s) { A.scen[s.id] = { full: 0, half: 0, empty: 0 }; }); }
    var consSum = 0, reliable = 0;
    A.people = R.map(function (r) {
      var sc = {}; ORDER.forEach(function (id) { var v = Math.max(0, Math.min(4, Math.round(Number(r.scores[id]) || 0))); sc[id] = v; A.lever[id].sum += v; A.lever[id].dist[v]++; });
      var min = Math.min.apply(null, ORDER.map(function (id) { return sc[id]; }));
      var max = Math.max.apply(null, ORDER.map(function (id) { return sc[id]; }));
      if (max > min) ORDER.forEach(function (id) { if (sc[id] === min) A.lowest[id]++; });
      mainFocus(sc).forEach(function (id) { A.focus[id]++; });
      A.style[pickStyle(sc)]++;
      var inUse = ORDER.filter(function (id) { return sc[id] >= 2; }).length;
      if (inUse <= 6) A.rangeNarrow++;
      var c = Number(r.consistencyPct) || 0; consSum += c; if (c >= 80) reliable++;
      A.cons[c >= 100 ? 0 : c >= 90 ? 1 : c >= 80 ? 2 : c >= 70 ? 3 : 4]++;
      var L = loopsOf(r.answers); if (L.length) A.withLoops++;
      L.forEach(function (t) { var k = t.slice().sort().join("|"); A.loops[k] = (A.loops[k] || 0) + 1; });
      pairs(r.answers).forEach(function (p) {
        var a = p[0] < p[1] ? p[0] : p[1], b = a === p[0] ? p[1] : p[0], k = a + "|" + b;
        if (!A.pair[k]) A.pair[k] = { a: a, b: b, aw: 0, n: 0 };
        A.pair[k].n++; if (p[2] === a) A.pair[k].aw++;
      });
      if (SC) SC.forEach(function (s) {
        var pts = s.works.reduce(function (t, id) { return t + (sc[id] >= 3 ? 1 : sc[id] === 2 ? 0.5 : 0); }, 0) / s.works.length;
        A.scen[s.id][pts >= 0.6 ? "full" : pts >= 0.3 ? "half" : "empty"]++;
      });
      var o = String(r.organisation || "").trim(); if (o) A.orgs[o] = (A.orgs[o] || 0) + 1;
      if (r.date) { if (!A.from || r.date < A.from) A.from = r.date; if (!A.to || r.date > A.to) A.to = r.date; }
      return { sc: sc, inUse: inUse };
    });
    ORDER.forEach(function (id) { var l = A.lever[id]; l.avg = l.sum / n; l.often = (l.dist[3] + l.dist[4]) / n; l.rarely = (l.dist[0] + l.dist[1]) / n; l.some = l.dist[2] / n; });
    ["CORE", "SOFT", "HARD"].forEach(function (f) {
      var ids = ORDER.filter(function (id) { return FAM[id] === f; });
      var tot = ids.reduce(function (t, id) { return t + A.lever[id].sum; }, 0);
      A.fam[f] = { avg: tot / (ids.length * n), share: tot / (22 * n) };
    });
    A.avgCons = consSum / n; A.reliable = reliable / n;
    A.recs = recommend(A);
    return A;
  }

  /* ---------- Training recommendations ---------- */
  function recommend(A) {
    var n = A.n, SC = scenList();
    return PROGRAMMES.map(function (p) {
      var cut = CUT[p.cut], ev = [], pts = 0, raw = 0;
      var avg = p.levers.reduce(function (t, id) { return t + A.lever[id].avg; }, 0) / p.levers.length;
      var a = p.dir === "high" ? (avg >= cut.avg[0] ? 2 : avg >= cut.avg[1] ? 1 : 0) : (avg <= cut.avg[0] ? 2 : avg <= cut.avg[1] ? 1 : 0);
      pts += a; raw += p.dir === "high" ? Math.max(0, avg - 1.5) : Math.max(0, 2 - avg);
      ev.push({ k: "avg", hit: a, v: avg });
      var cnt = A.people.filter(function (q) {
        if (p.dir === "high") return p.levers.reduce(function (t, id) { return t + q.sc[id]; }, 0) / p.levers.length >= 2.5;
        var vals = ORDER.map(function (id) { return q.sc[id]; }), min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
        return max > min && p.levers.some(function (id) { return q.sc[id] === min; });
      }).length / n;
      var s = cnt >= cut.share[0] ? 2 : cnt >= cut.share[1] ? 1 : 0;
      pts += s; raw += cnt;
      ev.push({ k: "share", hit: s, v: cnt });
      if (A.scen && SC) {
        var ids = p.scen.filter(function (id) { return A.scen[id]; });
        if (ids.length) {
          var e = ids.reduce(function (t, id) { return t + A.scen[id].empty / n; }, 0) / ids.length;
          var sp = e >= cut.scen[0] ? 2 : e >= cut.scen[1] ? 1 : 0;
          pts += sp; raw += e;
          ev.push({ k: "scen", hit: sp, v: e, ids: ids });
        }
      }
      if (p.range) {
        var rn = A.rangeNarrow / n, rp = rn >= CUT.range ? 1 : 0;
        pts += rp; raw += rn / 2;
        ev.push({ k: "range", hit: rp, v: rn });
      }
      return { p: p, pts: pts, raw: raw, avg: avg, ev: ev, pri: pts >= 4 ? "high" : pts >= 2 ? "med" : "low" };
    }).sort(function (a, b) { return b.pts - a.pts || b.raw - a.raw; });
  }

  function evText(e, p) {
    var nm = p.levers.map(lname), one = p.levers.length > 1;
    if (e.k === "avg") return x("Group average on " + joinAnd(nm) + ": <b>" + f1(e.v) + "</b> (balance point 2).", "Purata kumpulan bagi " + joinAnd(nm) + ": <b>" + f1(e.v) + "</b> (titik seimbang 2).");
    if (e.k === "share") return p.dir === "high"
      ? x("<b>" + pc(e.v) + "</b> of the group lean heavily on " + (one ? "these levers" : "this lever") + " (personal average 2.5 or more).", "<b>" + pc(e.v) + "</b> kumpulan sangat bergantung pada " + (one ? "pendekatan ini" : "pendekatan ini") + " (purata peribadi 2.5 atau lebih).")
      : x("<b>" + pc(e.v) + "</b> of the group scored lowest on " + (one ? "one of these levers" : "this lever") + ".", "<b>" + pc(e.v) + "</b> kumpulan mendapat skor terendah bagi " + (one ? "salah satu pendekatan ini" : "pendekatan ini") + ".");
    if (e.k === "scen") {
      var SC = scenList(), names = e.ids.map(function (id) { return "“" + esc(SC.filter(function (s) { return s.id === id; })[0].name) + "”"; });
      return x("<b>" + pc(e.v) + "</b> of the group don’t yet naturally match what tends to work in " + joinAnd(names) + (e.ids.length > 1 ? " (average)." : "."), "<b>" + pc(e.v) + "</b> kumpulan belum sepadan secara semula jadi dengan apa yang biasanya berkesan dalam situasi " + joinAnd(names) + (e.ids.length > 1 ? " (purata)." : "."));
    }
    if (e.k === "range") return x("<b>" + pc(e.v) + "</b> of the group rely on 6 or fewer of the 11 levers.", "<b>" + pc(e.v) + "</b> kumpulan bergantung pada 6 atau kurang daripada 11 pendekatan.");
    return "";
  }
  function priLabel(pri) { return { high: x("High priority", "Keutamaan tinggi"), med: x("Medium priority", "Keutamaan sederhana"), low: x("Low priority", "Keutamaan rendah") }[pri]; }

  /* ---------- Drawing helpers (plain HTML, prints cleanly) ---------- */
  function hbar(label, value, max, valText, color, sub) {
    var w = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
    return '<div class="hb"><div class="hbl">' + label + (sub ? '<span class="hbs">' + sub + "</span>" : "") + '</div><div class="hbt"><div class="hbf" style="width:' + w.toFixed(1) + "%;background:" + (color || "#1A1A1A") + '"></div></div><div class="hbv">' + valText + "</div></div>";
  }
  function stack(parts, title) {   // parts: [share, color, label, textColor]
    var s = parts.filter(function (q) { return q[0] > 0; }).map(function (q) {
      return '<span style="flex:' + q[0].toFixed(4) + ";background:" + q[1] + ";color:" + (q[3] || "#1A1A1A") + '" title="' + esc(q[2] + ": " + pc(q[0])) + '">' + (q[0] >= 0.12 ? pc(q[0]) : "") + "</span>";
    }).join("");
    return '<div class="stk"' + (title ? ' title="' + esc(title) + '"' : "") + ">" + s + "</div>";
  }
  function avgBar(v, color) {
    return '<div class="ab"><div class="abf" style="width:' + (v / 4 * 100).toFixed(1) + "%;background:" + color + '"></div><div class="abm"></div></div>';
  }
  function legend(items) { return '<div class="lg">' + items.map(function (i) { return '<span><i style="background:' + i[0] + '"></i>' + i[1] + "</span>"; }).join("") + "</div>"; }

  var DIST = ["#DDE0E3", "#9AA3AD", "#1A1A1A"];          // rarely · sometimes · often (one hue, light to dark)
  var FIT = ["#1E7A38", "#9FD3AE", "#E6E9EC"];           // fits · partly · not yet

  var CSS = ":root{--green:#36AA54;--dg:#1E7A38;--ink:#1A1A1A;--muted:#5F656C;--grey:#8A9099;--hair:#DDE0E3;--frame:#CBD0D4;--tint:#F2F8F4}"
    + "@page{size:A4;margin:16mm 16mm 18mm}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}"
    + "body{margin:0;font-family:Arial,Helvetica,sans-serif;color:var(--ink);font-size:10pt;line-height:1.45}"
    + "h1,h2,h3,.k,.lab,th{font-family:'Arial Narrow',Arial,sans-serif}.page{page-break-after:always}.page:last-child{page-break-after:auto}"
    + ".k{font-weight:700;font-size:8.5pt;letter-spacing:.2em;color:var(--green);text-transform:uppercase;display:flex;align-items:center;gap:8px}.k:before{content:'';width:9px;height:9px;background:var(--green);display:inline-block}"
    + "h2{font-size:23pt;line-height:1.02;text-transform:uppercase;margin:8px 0 8px}h3{font-size:13pt;text-transform:uppercase;margin:0}p{margin:0 0 8px}"
    + ".lead{font-size:10.8pt;color:var(--muted);margin-bottom:12px}.small{font-size:8.2pt;color:var(--grey);line-height:1.35}.muted{color:var(--muted)}"
    + ".lab{font-weight:700;font-size:8pt;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin:0 0 5px}"
    + ".cover{display:flex;flex-direction:column}.cover img{width:120px}.cover .t{margin-top:58mm}.cover h1{font-size:42pt;line-height:.95;text-transform:uppercase;margin:12px 0 0}.cover h1 span{color:var(--green)}"
    + ".cover .who{margin-top:22px;font-size:15pt;font-weight:700}.cover .meta{color:var(--muted);margin-top:4px}.cover .foot{margin-top:auto;border-top:1px solid var(--hair);padding-top:10px;font-size:8.5pt;color:var(--grey)}"
    + ".tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 12px}.tile{border:1px solid var(--hair);padding:10px 12px}.tile b{display:block;font-family:'Arial Narrow',Arial;font-size:21pt;line-height:1.05}.tile b.sm{font-size:13pt;line-height:1.15;padding-top:4px}.tile span{font-size:7.6pt;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:700;font-family:'Arial Narrow',Arial}"
    + ".two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.box{border:1px solid var(--hair);padding:10px 12px}.box.g{background:var(--tint);border-color:var(--tint);border-top:3px solid var(--green)}"
    + ".hb{display:grid;grid-template-columns:42% 1fr 54px;gap:8px;align-items:center;margin:0 0 5px;font-size:9pt}.hbl{font-weight:700;font-family:'Arial Narrow',Arial;text-transform:uppercase;font-size:9pt;line-height:1.15}.hbs{display:block;font-family:Arial;font-weight:400;text-transform:none;color:var(--grey);font-size:7.6pt}"
    + ".hbt{height:12px;background:#F2F3F4;border-radius:0 4px 4px 0}.hbf{height:12px;border-radius:0 4px 4px 0}.hbv{text-align:right;font-weight:700;font-size:9pt}"
    + ".stk{display:flex;height:18px;font-family:'Arial Narrow',Arial;font-weight:700;font-size:8pt}.stk span{display:flex;align-items:center;justify-content:center;border-right:2px solid #fff;min-width:0;overflow:hidden}.stk span:last-child{border-right:0}"
    + ".split{height:26px;font-size:9pt}"
    + ".lg{display:flex;gap:3px 14px;flex-wrap:wrap;font-size:8pt;color:var(--muted);margin:2px 0 6px}.lg span{display:flex;align-items:center;gap:5px}.lg i{width:11px;height:11px;display:inline-block;border:1px solid var(--frame)}"
    + "table.pt{table-layout:fixed}table.t{width:100%;border-collapse:collapse;font-size:9pt}table.t th{text-align:left;font-size:7.6pt;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);border-bottom:2px solid var(--ink);padding:4px 5px;font-weight:700}"
    + "table.t td{border-bottom:1px solid var(--hair);padding:5px 5px;vertical-align:middle}table.t tr.fam td{font-family:'Arial Narrow',Arial;font-weight:700;letter-spacing:.14em;font-size:8pt;padding-top:9px;border-bottom:1px solid var(--frame)}"
    + "td.n{font-family:'Arial Narrow',Arial;font-weight:700;text-transform:uppercase;font-size:9.2pt}td.r{text-align:right;font-weight:700;white-space:nowrap}.sw{display:inline-block;width:10px;height:10px;margin-right:6px;vertical-align:-1px}"
    + ".ab{position:relative;height:10px;background:#F2F3F4;width:100%}.abf{position:absolute;left:0;top:0;bottom:0;border-radius:0 4px 4px 0}.abm{position:absolute;left:50%;top:-3px;bottom:-3px;width:2px;background:var(--ink);opacity:.55}"
    + ".chip{display:inline-block;font-size:7.4pt;letter-spacing:.06em;padding:1px 6px;border:1px solid var(--frame);color:var(--muted);white-space:nowrap}"
    + "ul.kf{margin:0;padding-left:18px}ul.kf li{margin-bottom:5px}"
    + ".prog{border:1px solid var(--hair);padding:12px 14px;margin-bottom:10px;page-break-inside:avoid}.prog.top{border:2px solid var(--dg)}.ph{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:6px}"
    + ".ph h3{font-size:15pt}.ph .sub{color:var(--muted);font-size:9.5pt;margin-top:2px}.pri{font-family:'Arial Narrow',Arial;font-weight:700;font-size:8pt;letter-spacing:.12em;text-transform:uppercase;padding:4px 8px;white-space:nowrap}"
    + ".pri.high{background:var(--dg);color:#fff}.pri.med{background:var(--tint);color:var(--dg);border:1px solid var(--dg)}.pri.low{border:1px solid var(--frame);color:var(--muted)}"
    + "ul.ev{list-style:none;margin:0;padding:0}ul.ev li{padding-left:18px;position:relative;margin-bottom:3px;font-size:9.2pt}ul.ev li:before{position:absolute;left:0;top:0;font-weight:700}ul.ev li.y:before{content:'✓';color:var(--dg)}ul.ev li.n{color:var(--grey)}ul.ev li.n:before{content:'–';color:var(--grey)}"
    + "ul.cv{margin:0;padding-left:16px;font-size:9.2pt}ul.cv li{margin-bottom:2px}.note{border-left:3px solid var(--green);padding:5px 0 5px 10px;margin:8px 0 0;font-size:8.8pt;color:var(--muted)}"
    + ".path{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px}.step{background:var(--tint);padding:9px 10px;font-size:8.8pt;line-height:1.35}.step b{display:block;font-family:'Arial Narrow',Arial;text-transform:uppercase;font-size:10pt;margin-bottom:3px}.step i{font-style:normal;color:var(--green);font-weight:700;font-size:7.6pt;letter-spacing:.1em}"
    + ".rules{border:1px solid var(--hair);padding:10px 12px;margin-top:12px;font-size:9pt}.rules ul{margin:4px 0 0;padding-left:16px}.rules li{margin-bottom:3px}"
    + ".toolbar{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:#1A1A1A;color:#fff;padding:10px 16px;font-family:Arial;font-size:13px}"
    + ".toolbar button{font-family:'Arial Narrow',Arial;font-weight:700;letter-spacing:.12em;font-size:13px;padding:9px 16px;background:#36AA54;color:#fff;border:0;cursor:pointer}.toolbar .tbr{display:flex;gap:10px;align-items:center}"
    + ".toolbar .langs{display:inline-flex;border:1px solid #5F656C}.toolbar button.lang{background:transparent;color:#CBD0D4;padding:8px 12px}.toolbar button.lang.on{background:#fff;color:#1A1A1A;cursor:default}"
    + ".toolbar .nm{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#CBD0D4}.toolbar .nm input{font:13px Arial;padding:7px 8px;border:1px solid #5F656C;background:#fff;color:#1A1A1A;width:170px}.toolbar .nm button{padding:8px 10px;background:transparent;border:1px solid #5F656C}"
    + "@media screen{body{background:#E9ECEE}.page{background:#fff;width:210mm;min-height:297mm;margin:16px auto;padding:16mm;box-shadow:0 1px 6px rgba(0,0,0,.12)}.cover{min-height:297mm}}@media print{.toolbar{display:none}.cover{height:255mm}}"
    + "body.ms{font-size:9.6pt}body.ms h2{font-size:21pt}body.ms .lead{font-size:10.2pt}body.ms ul.ev li,body.ms ul.cv{font-size:8.8pt}body.ms .hbl{font-size:8.6pt}body.ms .step{font-size:8.4pt}";

  /* ---------- Report ---------- */
  function build(rowsIn, C, lang, opts) {
    opts = opts || {};
    LG = lang === "ms" ? "ms" : "en";
    var A = analyse(rowsIn, C);
    if (A.n < MIN_GROUP) return null;
    var n = A.n, SC = scenList(), recs = A.recs;
    var top = recs.filter(function (r) { return r.pts >= 2; }).slice(0, 2);
    var balanced = !top.length;
    if (balanced) top = recs.slice(0, 1);
    var famRank = ["CORE", "SOFT", "HARD"].slice().sort(function (a, b) { return A.fam[b].share - A.fam[a].share; });
    var byAvg = ORDER.slice().sort(function (a, b) { return A.lever[b].avg - A.lever[a].avg || ORDER.indexOf(a) - ORDER.indexOf(b); });
    var styleRank = STYLE_ORDER.slice().sort(function (a, b) { return A.style[b] - A.style[a]; });
    var session = String(opts.session || "").trim(), client = opts.client == null ? "" : String(opts.client).trim();
    var orgTop = Object.keys(A.orgs).sort(function (a, b) { return A.orgs[b] - A.orgs[a]; })[0];
    if (opts.client == null && orgTop && A.orgs[orgTop] / n >= 0.5) client = orgTop;   // until the admin types a name, use the main organisation
    var dfmt = function (d) { return d ? d.toLocaleDateString(LG === "ms" ? "ms-MY" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""; };
    var dates = A.from ? (dfmt(A.from) === dfmt(A.to) ? dfmt(A.from) : dfmt(A.from) + " – " + dfmt(A.to)) : "";
    var logo = (C && C.logo) || opts.logo || "";
    var exN = A.excluded.dup + A.excluded.old;

    var h = [];
    h.push('<!doctype html><html lang="' + LG + '"><head><meta charset="utf-8"><title>' + esc(x("Cohort Influence Report", "Laporan Pengaruh Kohort") + (session ? " · " + session : "")) + "</title><style>" + CSS + '</style></head><body class="' + LG + '">');
    var sw = function (code, label) {
      return '<button class="lang' + (LG === code ? " on" : "") + '"' + (LG === code ? " disabled" : ' onclick="if(window.opener&&window.opener.GIGRenderCohort){window.opener.GIGRenderCohort(\'' + code + '\',window,document.getElementById(\'gigcl\').value)}"') + ">" + label + "</button>";
    };
    h.push('<div class="toolbar"><span>' + x("Cohort report · ", "Laporan kohort · ") + esc(session || x("All sessions", "Semua sesi")) + " · " + n + x(" participants", " peserta") + '</span><span class="tbr"><span class="nm">' + x("Prepared for", "Disediakan untuk") + ' <input id="gigcl" value="' + esc(client) + '"><button onclick="if(window.opener&&window.opener.GIGRenderCohort){window.opener.GIGRenderCohort(\'' + LG + '\',window,document.getElementById(\'gigcl\').value)}">' + x("UPDATE", "KEMAS KINI") + '</button></span><span class="langs">' + sw("ms", "BM") + sw("en", "EN") + '</span><button onclick="window.print()">' + x("⤓ SAVE AS PDF", "⤓ SIMPAN SEBAGAI PDF") + "</button></span></div>");

    // 1 Cover
    h.push('<section class="page cover">' + (logo ? '<img src="' + logo + '" alt="Growth Impact Group">' : "") + '<div class="t"><div class="k">' + x("Influence Self-Audit · Cohort report", "Audit Kendiri Pengaruh · Laporan kohort") + "</div><h1>" + x("How your group<br><span>influences</span>", "Cara kumpulan anda<br><span>mempengaruhi</span>") + "</h1>"
      + (client ? '<div class="who">' + esc(client) + "</div>" : "") + '<div class="meta" style="color:var(--ink)">' + (session ? x("Session ", "Sesi ") + esc(session) + " · " : "") + n + x(" participants", " peserta") + "</div>" + (dates ? '<div class="meta">' + x("Audits completed ", "Audit dijawab ") + esc(dates) + "</div>" : "")
      + '</div><div class="foot">Growth Impact Group Malaysia Sdn. Bhd. · ' + x("This report shows group results only. It contains no individual results, and GIG never reports on groups of fewer than " + MIN_GROUP + " people. It is for development only, not for hiring, promotion or appraisal decisions.", "Laporan ini hanya menunjukkan keputusan kumpulan. Ia tidak mengandungi keputusan individu, dan GIG tidak melaporkan kumpulan kurang daripada " + MIN_GROUP + " orang. Ia untuk tujuan pembangunan sahaja, bukan untuk keputusan pengambilan, kenaikan pangkat atau penilaian prestasi.") + "</div></section>");

    // 2 At a glance
    var worstScen = null;
    if (A.scen && SC) SC.forEach(function (s) { var e = A.scen[s.id].empty / n; if (!worstScen || e > worstScen.e) worstScen = { s: s, e: e }; });
    var bestScen = null;
    if (A.scen && SC) SC.forEach(function (s) { var f = A.scen[s.id].full / n; if (!bestScen || f > bestScen.f) bestScen = { s: s, f: f }; });
    var kf = [];
    kf.push(x("The group leans most on <b>", "Kumpulan ini paling banyak bergantung pada <b>") + joinAnd(byAvg.slice(0, 3).map(function (id) { return esc(lname(id)) + " (" + f1(A.lever[id].avg) + ")"; })) + "</b>.");
    kf.push(x("It uses <b>", "Pendekatan yang paling jarang digunakan ialah <b>") + joinAnd(byAvg.slice(-3).reverse().map(function (id) { return esc(lname(id)) + " (" + f1(A.lever[id].avg) + ")"; })) + x("</b> least.", "</b>."));
    kf.push(x(famName(famRank[0]) + " levers take <b>" + pc(A.fam[famRank[0]].share) + "</b> of all choices; " + famName(famRank[2]) + " levers take <b>" + pc(A.fam[famRank[2]].share) + "</b>.", "Pendekatan " + famName(famRank[0]) + " merangkumi <b>" + pc(A.fam[famRank[0]].share) + "</b> daripada semua pilihan; pendekatan " + famName(famRank[2]) + " hanya <b>" + pc(A.fam[famRank[2]].share) + "</b>."));
    if (bestScen && worstScen) kf.push(x("Strongest situation: <b>" + esc(bestScen.s.name) + "</b> (" + pc(bestScen.f) + " fit naturally). Biggest gap: <b>" + esc(worstScen.s.name) + "</b> (" + pc(worstScen.e) + " don’t yet).", "Situasi paling kukuh: <b>" + esc(bestScen.s.name) + "</b> (" + pc(bestScen.f) + " sepadan). Jurang terbesar: <b>" + esc(worstScen.s.name) + "</b> (" + pc(worstScen.e) + " belum sepadan)."));
    var recLine = balanced
      ? x("The group’s profile is fairly balanced, so no programme stands out strongly. The closest fit is <b>" + esc(top[0].p.en.t) + "</b>; choose based on business need.", "Profil kumpulan agak seimbang, jadi tiada program yang benar-benar menonjol. Yang paling hampir ialah <b>" + esc(top[0].p.ms.t) + "</b>; pilih berdasarkan keperluan organisasi.")
      : x("Recommended training: <b>", "Latihan yang disyorkan: <b>") + joinAnd(top.map(function (r) { return esc(r.p[LG].t); })) + "</b>" + x(" (see page 6).", " (lihat halaman 6).");
    h.push('<section class="page"><div class="k">' + x("Your group at a glance", "Kumpulan anda sekilas pandang") + "</div><h2>" + x("Key findings", "Dapatan utama") + '</h2><p class="lead">' + x("A summary of how " + n + " people chose to influence across 22 forced choices each. Every point is explained on the pages that follow.", "Ringkasan cara " + n + " orang memilih untuk mempengaruhi, berdasarkan 22 pilihan paksa setiap seorang. Setiap perkara diterangkan di halaman seterusnya.") + "</p>"
      + '<div class="tiles"><div class="tile"><b>' + n + "</b><span>" + x("Participants", "Peserta") + '</span></div><div class="tile"><b>' + Math.round(A.avgCons) + "%</b><span>" + x("Average consistency", "Purata ketekalan") + '</span></div><div class="tile"><b>' + pc(A.reliable) + "</b><span>" + x("Reliable profiles (80%+)", "Profil boleh dipercayai (80%+)") + '</span></div><div class="tile"><b class="sm">' + esc(sname(styleRank[0])) + "</b><span>" + x("Most common style", "Gaya paling biasa") + " (" + A.style[styleRank[0]] + ")</span></div></div>"
      + '<div class="box g"><div class="lab" style="color:var(--dg)">' + x("What stands out", "Perkara yang menonjol") + '</div><ul class="kf">' + kf.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "<li>" + recLine + "</li></ul></div>"
      + '<div class="two" style="margin-top:14px"><div><div class="lab">' + x("Influence styles in the group", "Gaya mempengaruhi dalam kumpulan") + "</div>"
      + STYLE_ORDER.map(function (k) { return hbar(esc(sname(k)), A.style[k], n, A.style[k] + " · " + pc(A.style[k] / n), "#1A1A1A"); }).join("")
      + '<p class="small" style="margin-top:6px">' + x("Each person’s style comes from the families of their top-scoring levers.", "Gaya setiap orang ditentukan oleh kumpulan pendekatan yang mendapat skor tertinggi.") + "</p></div>"
      + '<div><div class="lab">' + x("Where the group’s choices went", "Pembahagian pilihan kumpulan") + "</div>"
      + stack(["CORE", "SOFT", "HARD"].map(function (f) { return [A.fam[f].share, COL[f], famName(f), "#fff"]; })).replace('class="stk"', 'class="stk split"')
      + legend(["CORE", "SOFT", "HARD"].map(function (f) { return [COL[f], famName(f) + " " + pc(A.fam[f].share) + " · " + x("avg ", "purata ") + f1(A.fam[f].avg)]; }))
      + '<p class="small">' + x("Core levers are the five tactics Yukl and Gardner (2020) rate most effective. Soft levers draw on relationships. Hard levers rely on authority, deadlines or allies.", "Pendekatan Teras ialah lima taktik yang dinilai paling berkesan oleh Yukl dan Gardner (2020). Pendekatan Lembut bergantung pada hubungan. Pendekatan Keras bergantung pada autoriti, tarikh akhir atau sokongan pihak lain.") + "</p>"
      + '<div class="lab" style="margin-top:10px">' + x("How reliable are the profiles?", "Sejauh mana profil boleh dipercayai?") + "</div>"
      + [["100%", 0], ["90–99%", 1], ["80–89%", 2], ["70–79%", 3], [x("Under 70%", "Bawah 70%"), 4]].map(function (b) { return hbar(b[0], A.cons[b[1]], n, String(A.cons[b[1]]), b[1] <= 2 ? "#1E7A38" : "#9AA3AD"); }).join("")
      + '<p class="small" style="margin-top:6px">' + x("80% or above means a person’s choices agree with each other. Below 80% isn’t wrong: it is worth exploring in the debrief.", "80% atau lebih bermaksud pilihan seseorang selaras antara satu sama lain. Di bawah 80% tidak salah: ia wajar diteroka semasa sesi taklimat.") + "</p></div></div></section>");

    // 3 Lever profile
    var lt = '<table class="t"><tr><th style="width:27%">' + x("Lever", "Pendekatan") + '</th><th style="width:14%">' + x("Research rating", "Penilaian kajian") + '</th><th style="width:21%">' + x("Group average (0–4)", "Purata kumpulan (0–4)") + '</th><th style="width:7%"></th><th>' + x("How often the group reaches for it", "Kekerapan kumpulan menggunakannya") + "</th></tr>";
    ["CORE", "SOFT", "HARD"].forEach(function (f) {
      lt += '<tr class="fam"><td colspan="5"><span class="sw" style="background:' + COL[f] + '"></span>' + famName(f).toUpperCase() + ' <span class="muted" style="font-family:Arial;font-weight:400;letter-spacing:0">' + x("average ", "purata ") + f1(A.fam[f].avg) + "</span></td></tr>";
      ORDER.filter(function (id) { return FAM[id] === f; }).sort(function (a, b) { return RANK[rating(a)] - RANK[rating(b)] || ORDER.indexOf(a) - ORDER.indexOf(b); }).forEach(function (id) {
        var l = A.lever[id], rt = rating(id);
        lt += '<tr><td class="n">' + esc(lname(id)) + '</td><td><span class="chip">' + esc(LG === "ms" ? RATING_MS[rt] : rt) + "</span></td><td>" + avgBar(l.avg, COL[f]) + '</td><td class="r">' + f1(l.avg) + "</td><td>"
          + stack([[l.rarely, DIST[0], x("Rarely (0–1)", "Jarang (0–1)")], [l.some, DIST[1], x("Sometimes (2)", "Kadang-kadang (2)")], [l.often, DIST[2], x("Often (3–4)", "Kerap (3–4)"), "#fff"]]) + "</td></tr>";
      });
    });
    lt += "</table>";
    h.push('<section class="page"><div class="k">' + x("The 11 levers", "11 pendekatan") + "</div><h2>" + x("What the group reaches for", "Apa yang kumpulan ini gunakan") + '</h2><p class="lead">' + x("The group average shows the overall lean. The bar on the right shows the spread: an average of 2 can mean everyone sits in the middle, or that the group is split.", "Purata kumpulan menunjukkan kecenderungan keseluruhan. Bar di sebelah kanan menunjukkan taburannya: purata 2 boleh bermaksud semua orang di tengah, atau kumpulan itu berpecah.") + "</p>"
      + legend([[DIST[0], x("Rarely (score 0–1)", "Jarang (skor 0–1)")], [DIST[1], x("Sometimes (2)", "Kadang-kadang (2)")], [DIST[2], x("Often (3–4)", "Kerap (3–4)")]]) + lt
      + '<p class="small" style="margin-top:8px">' + x("The line on each average bar marks 2, the balance point. Because every person’s 22 choices are shared out across the 11 levers, the scores always add up to 22: a high average on one lever means lower averages elsewhere. Scores show what people tend to reach for, not how skilled they are. Research rating: how Yukl and Gardner (2020, Table 6-7) rate each tactic’s general effectiveness.", "Garisan pada setiap bar purata menandakan 2, titik seimbang. Oleh sebab 22 pilihan setiap orang dibahagikan antara 11 pendekatan, jumlah skor sentiasa 22: purata tinggi bagi satu pendekatan bermakna purata lebih rendah di tempat lain. Skor menunjukkan kecenderungan, bukan kemahiran. Penilaian kajian: penilaian Yukl dan Gardner (2020, Jadual 6-7) terhadap keberkesanan umum setiap taktik.") + "</p></section>");

    // 4 Situations and development focus
    var sit = "";
    if (A.scen && SC) {
      sit = '<div class="lab">' + x("How the group’s styles fit 8 common situations", "Kesesuaian gaya kumpulan dengan 8 situasi biasa") + "</div>"
        + legend([[FIT[0], x("Fits naturally", "Sepadan secara semula jadi")], [FIT[1], x("Partly fits", "Sebahagiannya sepadan")], [FIT[2], x("Not a natural fit yet", "Belum sepadan")]])
        + '<table class="t"><tr><th style="width:36%">' + x("Situation", "Situasi") + '</th><th style="width:22%">' + x("What tends to work", "Biasanya berkesan") + "</th><th>" + x("Share of the group", "Peratusan kumpulan") + "</th></tr>"
        + SC.map(function (s) { var z = A.scen[s.id]; return '<tr><td style="font-weight:700">' + esc(s.name) + '</td><td class="small" style="color:var(--muted)">' + s.works.map(function (id) { return esc(lname(id)); }).join(", ") + "</td><td>" + stack([[z.full / n, FIT[0], x("Fits naturally", "Sepadan"), "#fff"], [z.half / n, FIT[1], x("Partly fits", "Sebahagiannya")], [z.empty / n, FIT[2], x("Not yet", "Belum")]]) + "</td></tr>"; }).join("")
        + '</table><p class="small" style="margin-top:6px">' + x("A person “fits naturally” when they already lean on most of the levers that tend to work in that situation (the same rule as the full report).", "Seseorang “sepadan secara semula jadi” apabila mereka sudah cenderung menggunakan kebanyakan pendekatan yang biasanya berkesan dalam situasi itu (peraturan yang sama seperti laporan penuh).") + "</p>";
    } else {
      sit = '<div class="box"><p class="small" style="margin:0">' + x("The situations section needs the full-report content file. Upload it on the admin page to include it.", "Bahagian situasi memerlukan fail kandungan laporan penuh. Muat naik fail itu di halaman admin untuk memasukkannya.") + "</p></div>";
    }
    var focusIds = ORDER.filter(function (id) { return FAM[id] !== "HARD"; }).sort(function (a, b) { return A.focus[b] - A.focus[a] || ORDER.indexOf(a) - ORDER.indexOf(b); });
    var focusMax = Math.max.apply(null, focusIds.map(function (id) { return A.focus[id]; })) || 1;
    h.push('<section class="page"><div class="k">' + x("Situations and growth areas", "Situasi dan ruang perkembangan") + "</div><h2>" + x("Where the group is ready, and where to grow", "Di mana kumpulan bersedia, dan di mana perlu berkembang") + "</h2>" + sit
      + '<div class="lab" style="margin-top:14px">' + x("Development focus in each person’s full report", "Fokus perkembangan dalam laporan penuh setiap orang") + "</div>"
      + focusIds.filter(function (id) { return A.focus[id] > 0; }).slice(0, 6).map(function (id) { return hbar(esc(lname(id)), A.focus[id], focusMax, A.focus[id] + " · " + pc(A.focus[id] / n), COL[FAM[id]]); }).join("")
      + '<p class="small" style="margin-top:6px">' + x("Each person’s focus is their least-used Core or Soft lever (up to two when tied). Hard levers are treated as “keep in reserve”, not as a growth area.", "Fokus setiap orang ialah pendekatan Teras atau Lembut yang paling jarang digunakan (sehingga dua jika seri). Pendekatan Keras dianggap “guna bila perlu”, bukan ruang perkembangan.") + "</p></section>");

    // 5 Debrief material: closest calls and circles
    var pairList = Object.keys(A.pair).map(function (k) { var q = A.pair[k]; q.share = q.aw / q.n; return q; }).filter(function (q) { return q.n >= Math.ceil(n * 0.6); });
    var close = pairList.slice().sort(function (a, b) { return Math.abs(a.share - 0.5) - Math.abs(b.share - 0.5); }).slice(0, 4);
    var clear = pairList.slice().sort(function (a, b) { return Math.abs(b.share - 0.5) - Math.abs(a.share - 0.5); }).slice(0, 4);
    function pairRow(q) {
      var win = q.share >= 0.5 ? q.a : q.b, lose = win === q.a ? q.b : q.a, s = Math.max(q.share, 1 - q.share);
      return '<tr><td class="n">' + esc(lname(win)) + '</td><td class="r">' + pc(s) + "</td><td>" + stack([[s, "#1A1A1A", lname(win), "#fff"], [1 - s, "#DDE0E3", lname(lose)]]) + '</td><td class="r">' + pc(1 - s) + '</td><td class="n" style="text-align:right">' + esc(lname(lose)) + "</td></tr>";
    }
    var PCOLS = '<colgroup><col style="width:27%"><col style="width:7%"><col style="width:32%"><col style="width:7%"><col style="width:27%"></colgroup>';
    var loopKeys = Object.keys(A.loops).sort(function (a, b) { return A.loops[b] - A.loops[a]; }).slice(0, 4);
    h.push('<section class="page"><div class="k">' + x("For the debrief", "Untuk sesi taklimat") + "</div><h2>" + x("Where the group found choices hard", "Di mana kumpulan sukar memilih") + '</h2><p class="lead">' + x("Each choice set two levers against each other. These pairs show where the group was split and where it was clear, which makes good material for discussion.", "Setiap pilihan meletakkan dua pendekatan bertentangan. Pasangan ini menunjukkan di mana kumpulan berpecah dan di mana ia jelas, yang sesuai untuk perbincangan.") + "</p>"
      + '<div class="lab">' + x("Closest calls: the group was split", "Pilihan paling sukar: kumpulan berpecah") + '</div><table class="t pt">' + PCOLS + close.map(pairRow).join("") + "</table>"
      + '<p class="small" style="margin:6px 0 14px">' + x("Ask: “When would you choose one, and when the other?” A split usually means the answer depends on the person and the situation.", "Tanya: “Bila anda memilih yang ini, dan bila yang satu lagi?” Kumpulan yang berpecah biasanya bermaksud jawapannya bergantung pada orang dan situasi.") + "</p>"
      + '<div class="lab">' + x("Clearest preferences", "Pilihan paling jelas") + '</div><table class="t pt">' + PCOLS + clear.map(pairRow).join("") + "</table>"
      + '<p class="small" style="margin:6px 0 14px">' + x("Ask: “What makes the first choice feel more natural here? When might the second one work better?”", "Tanya: “Apa yang membuatkan pilihan pertama lebih selesa? Bila pilihan kedua mungkin lebih berkesan?”") + "</p>"
      + '<div class="lab">' + x("Choices that went in a circle", "Pilihan yang berpusing dalam bulatan") + "</div>"
      + (loopKeys.length ? '<p style="font-size:9.2pt">' + x("<b>" + A.withLoops + " of " + n + "</b> people made at least one circular choice (A over B, B over C, but C over A). The most common circles:", "<b>" + A.withLoops + " daripada " + n + "</b> orang membuat sekurang-kurangnya satu pilihan berpusing (A melebihi B, B melebihi C, tetapi C melebihi A). Bulatan yang paling biasa:") + "</p>"
        + '<table class="t">' + loopKeys.map(function (k) { return '<tr><td class="n">' + k.split("|").map(function (id) { return esc(lname(id)); }).join(" · ") + '</td><td class="r">' + A.loops[k] + x(" people", " orang") + "</td></tr>"; }).join("") + "</table>"
        + '<p class="small" style="margin-top:6px">' + x("These levers feel close to many people in the group, or depend on the situation. Worth exploring before drawing conclusions.", "Pendekatan ini terasa hampir sama bagi ramai dalam kumpulan, atau bergantung pada situasi. Wajar diteroka sebelum membuat kesimpulan.") + "</p>"
        : '<p style="font-size:9.2pt">' + x("No one in the group made a circular choice.", "Tiada sesiapa dalam kumpulan membuat pilihan berpusing.") + "</p>")
      + "</section>");

    // 6 Recommended training
    function card(r, isTop) {
      var t = r.p[LG];
      return '<div class="prog' + (isTop ? " top" : "") + '"><div class="ph"><div><h3>' + esc(t.t) + '</h3><div class="sub">' + esc(t.s) + '</div></div><span class="pri ' + r.pri + '">' + priLabel(r.pri) + "</span></div>"
        + '<div class="two" style="gap:16px"><div><div class="lab">' + x("Why this group", "Kenapa kumpulan ini") + '</div><ul class="ev">' + r.ev.map(function (e) { return '<li class="' + (e.hit ? "y" : "n") + '">' + evText(e, r.p) + "</li>"; }).join("") + "</ul></div>"
        + '<div><div class="lab">' + x("What it covers", "Kandungan") + '</div><ul class="cv">' + t.covers.map(function (c) { return "<li>" + c + "</li>"; }).join("") + '</ul><p class="small" style="margin:6px 0 0"><b style="color:var(--ink)">' + x("Suits: ", "Sesuai untuk: ") + "</b>" + esc(t.who) + x(". 1–2 days, tailored to the group.", ". 1–2 hari, disesuaikan dengan kumpulan.") + "</p></div></div>"
        + (t.note ? '<div class="note">' + t.note + "</div>" : "") + "</div>";
    }
    h.push('<section class="page"><div class="k">' + x("Recommended training", "Latihan yang disyorkan") + "</div><h2>" + x("Where training will make the most difference", "Di mana latihan memberi kesan paling besar") + '</h2><p class="lead">'
      + (balanced ? x("No programme shows a strong signal for this group, which usually means a balanced profile. The closest fit is below; the final choice should follow the organisation’s priorities.", "Tiada program yang menunjukkan isyarat kuat bagi kumpulan ini, yang biasanya bermaksud profil yang seimbang. Yang paling hampir ditunjukkan di bawah; pilihan akhir wajar mengikut keutamaan organisasi.")
        : x("Based on the group’s scores, " + (top.length > 1 ? "these two programmes are" : "this programme is") + " the best fit. ✓ marks the signals that point to " + (top.length > 1 ? "each" : "it") + ".", "Berdasarkan skor kumpulan, " + (top.length > 1 ? "dua program ini" : "program ini") + " paling sesuai. ✓ menandakan isyarat yang menyokongnya."))
      + "</p>" + top.map(function (r) { return card(r, true); }).join("") + "</section>");

    // 7 All programmes, pathway and ground rules
    var others = recs.filter(function (r) { return top.indexOf(r) < 0; });
    h.push('<section class="page"><div class="k">' + x("All six programmes", "Kesemua enam program") + "</div><h2>" + x("The full picture, and next steps", "Gambaran penuh dan langkah seterusnya") + "</h2>"
      + '<table class="t"><tr><th style="width:36%">' + x("Programme", "Program") + '</th><th style="width:19%">' + x("Priority", "Keutamaan") + "</th><th>" + x("Key figure", "Angka utama") + "</th></tr>"
      + top.concat(others).map(function (r) {
        var best = r.ev.slice().sort(function (a, b) { return b.hit - a.hit; })[0];
        return '<tr><td><b>' + esc(r.p[LG].t) + '</b><div class="small">' + esc(r.p[LG].s) + '</div></td><td><span class="pri ' + r.pri + '">' + priLabel(r.pri) + '</span></td><td style="font-size:8.8pt">' + evText(best, r.p) + "</td></tr>";
      }).join("") + "</table>"
      + '<div class="lab" style="margin-top:16px">' + x("Suggested pathway", "Laluan yang dicadangkan") + '</div><div class="path">'
      + '<div class="step"><i>1</i><b>' + x("Debrief workshop", "Bengkel taklimat") + "</b>" + x("Half a day. Explore the 11 levers, debrief each person’s report and agree the group’s focus.", "Setengah hari. Meneroka 11 pendekatan, membincangkan laporan setiap orang dan bersetuju dengan fokus kumpulan.") + "</div>"
      + '<div class="step"><i>2</i><b>' + x("Tailored training", "Latihan khusus") + "</b>" + x("1–2 days on the recommended programme, built around the group’s real situations.", "1–2 hari bagi program yang disyorkan, dibina berdasarkan situasi sebenar kumpulan.") + "</div>"
      + '<div class="step"><i>3</i><b>' + x("Coaching", "Bimbingan") + "</b>" + x("Over 2–3 months, to turn the training into habits on the job.", "Dalam tempoh 2–3 bulan, untuk menjadikan latihan sebagai kebiasaan di tempat kerja.") + "</div>"
      + '<div class="step"><i>4</i><b>' + x("Impact review", "Semakan impak") + "</b>" + x("3–6 months later: a manager or peer check on what has changed.", "3–6 bulan kemudian: semakan oleh pengurus atau rakan setugas tentang perubahan yang berlaku.") + "</div></div>"
      + '<div class="rules"><b>' + x("How to read this report", "Cara membaca laporan ini") + "</b><ul>"
      + "<li>" + x("Based on GIG’s Influence Self-Audit, a development tool built on Gary Yukl’s 11 influence tactics (Yukl and Gardner, 2020). It is not Yukl’s own research questionnaire.", "Berdasarkan Audit Kendiri Pengaruh GIG, alat pembangunan yang dibina atas 11 taktik pengaruh Gary Yukl (Yukl dan Gardner, 2020). Ia bukan soal selidik kajian Yukl sendiri.") + "</li>"
      + "<li>" + x("Scores show what people tend to reach for, not how skilled they are. Training recommendations follow GIG’s working guidelines and are best confirmed with a quick manager or peer check.", "Skor menunjukkan kecenderungan, bukan kemahiran. Cadangan latihan mengikut garis panduan kerja GIG dan sebaiknya disahkan dengan semakan ringkas oleh pengurus atau rakan setugas.") + "</li>"
      + "<li>" + x("Group results only. Individual reports belong to each participant, who decides whether to share theirs.", "Keputusan kumpulan sahaja. Laporan individu milik setiap peserta, yang memutuskan sama ada mahu berkongsi.") + "</li>"
      + "<li>" + x("Based on " + n + " participants", "Berdasarkan " + n + " peserta") + (exN ? x(" (" + exN + " repeat or older-version entries left out)", " (" + exN + " penyertaan berulang atau versi lama tidak diambil kira)") : "") + x(". Questions: enquiries@growthimpact.org.", ". Pertanyaan: enquiries@growthimpact.org.") + "</li>"
      + "</ul></div></section>");

    h.push("</body></html>");
    return h.join("");
  }

  window.GIGCohortReport = { build: build, analyse: analyse, prepare: prepare, MIN_GROUP: MIN_GROUP, version: "1.1" };
})();
