(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const HINT_AFTER = 5;

  // Bỏ dấu tiếng Việt để tìm kiếm
  const norm = (s) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

  let answer = null;
  let guesses = [];
  let over = false;
  let selIdx = -1;
  let matches = [];

  // ===== Tên người chơi, phiên chơi và điểm số (lưu trong trình duyệt) =====
  // Điểm mỗi ván thắng: 100 trừ 8 điểm cho mỗi lượt đoán sau lượt đầu (tối thiểu 20),
  // dùng Gợi ý trừ 15 (tối thiểu 10), thắng liên tiếp cộng thêm 10/ván từ ván thứ 2 (tối đa +50). Bỏ cuộc = 0 điểm.
  const LB_KEY = "svdn-lb";
  const NAME_KEY = "svdn-name";
  let playerName = localStorage.getItem(NAME_KEY) || "";
  let hintUsed = false;
  let lastPts = 0;
  const makeSession = () => ({ id: Date.now(), score: 0, played: 0, won: 0, streak: 0, bestStreak: 0, hist: [],
    stats: { classic: { n: 0, pts: 0 }, q20: { n: 0, pts: 0 }, quote: { n: 0, pts: 0 } } });

  // ===== Rank: tính riêng cho từng chế độ theo điểm trung bình mỗi ván (không tính thưởng chuỗi thắng) =====
  const RANK_NAMES = [["📖", "Học trò"], ["✍️", "Tú tài"], ["🎓", "Cử nhân"], ["📜", "Tiến sĩ"], ["🌸", "Thám hoa"], ["🥈", "Bảng nhãn"], ["👑", "Trạng nguyên"]];
  const RANK_MIN = {
    classic: [0, 20, 40, 55, 70, 80, 90],
    quote: [0, 20, 40, 55, 70, 80, 90],
    q20: [0, 25, 38, 50, 60, 68, 75],
  };
  const RANK_GAMES = 5; // phải chơi tối thiểu 5 ván trong chế độ đó mới có rank
  const MODE_NAME = { classic: "Cổ điển", q20: "20 câu hỏi", quote: "Câu nói" };
  function rankInfo(m) {
    const st = session.stats[m];
    if (st.n < RANK_GAMES) return { idx: null, need: RANK_GAMES - st.n };
    const avg = st.pts / st.n;
    let idx = 0;
    RANK_MIN[m].forEach((t, i) => { if (avg >= t) idx = i; });
    return { idx, avg, next: RANK_MIN[m][idx + 1] };
  }
  function toast(text) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }
  // Chọn ngẫu nhiên một phần tử chưa xuất hiện trong phiên này (hết thì cho lặp lại), tránh cả ván vừa rồi
  function pickFresh(pool, nameOf, prevName) {
    const used = new Set(session.hist.map((h) => h.name));
    let c = pool.filter((x) => !used.has(nameOf(x)));
    if (!c.length) c = pool;
    if (c.length > 1) c = c.filter((x) => nameOf(x) !== prevName);
    return c[Math.floor(Math.random() * c.length)];
  }
  let session = makeSession();
  let shownScore = 0;
  const loadLB = () => { try { return JSON.parse(localStorage.getItem(LB_KEY) || "[]"); } catch (e) { return []; } };

  function saveSession() {
    if (!session.played) return;
    const lb = loadLB().filter((e) => e.id !== session.id);
    lb.push({ id: session.id, name: playerName || "Ẩn danh", score: session.score, played: session.played, won: session.won, best: session.bestStreak, date: Date.now() });
    lb.sort((a, b) => b.score - a.score);
    localStorage.setItem(LB_KEY, JSON.stringify(lb.slice(0, 20)));
  }
  function renderStats() {
    const box = $("stats"); // khung ngoài (có hiệu ứng lửa + 2 nút)
    const info = $("stats-info");
    info.innerHTML = "";
    // Chuỗi thắng từ 2 trở lên: khung cháy mạnh hơn; điểm tăng thì nảy lên
    box.className = "stats" + (session.streak >= 2 ? " hot" : "") + (session.streak >= 5 ? " inferno" : "");
    if (session.score > shownScore) {
      box.classList.add("bump");
      setTimeout(() => box.classList.remove("bump"), 700);
    }
    shownScore = session.score;
    const add = (cls, text) => {
      const d = document.createElement("div");
      d.className = cls;
      d.textContent = text;
      info.appendChild(d);
    };
    add("sname", `👤 ${playerName || "Ẩn danh"}`);
    add("sscore", `${session.score} điểm`);
    add("sline", `🔥 Chuỗi thắng: ${session.streak}`);
    add("sline", `✅ Thắng ${session.won}/${session.played} ván`);
    const ri = rankInfo(mode);
    if (ri.idx === null) add("srank", `🏅 ${MODE_NAME[mode]}: chưa xếp hạng (còn ${ri.need} ván)`);
    else {
      const [ic, nm] = RANK_NAMES[ri.idx];
      add("srank", `${ic} ${nm} · ${ri.avg.toFixed(1)} đ/ván`);
      info.lastChild.title = ri.next ? `${MODE_NAME[mode]}: cần trung bình ${ri.next} điểm/ván để lên ${RANK_NAMES[ri.idx + 1][1]}` : "Hạng cao nhất";
    }
    renderHist();
  }
  // Danh sách nhân vật đã chơi trong phiên (hiện bên phải, dưới khung điểm)
  function renderHist() {
    const box = $("hist");
    box.hidden = !session.hist.length;
    $("hist-title").textContent = `📜 Đã chơi (${session.hist.length})`;
    const list = $("hist-list");
    list.innerHTML = "";
    session.hist.slice().reverse().forEach((h) => {
      const d = document.createElement("div");
      d.className = h.won ? "ok" : "bad";
      d.textContent = (h.won ? "✓ " : "✗ ") + h.name;
      list.appendChild(d);
    });
  }
  function askName(done) {
    const dlg = $("dlg-name");
    const inp = $("nameinput");
    inp.value = playerName;
    const form = dlg.querySelector("form");
    let finished = false;
    // Lưu tên khi bấm nút (submit) hoặc khi hộp thoại bị đóng bằng Esc (close)
    const finish = (save) => {
      if (finished) return;
      finished = true;
      form.removeEventListener("submit", onSubmit);
      dlg.removeEventListener("close", onClose);
      $("btn-nameclear").onclick = null;
      if (save) {
        const v = inp.value.trim().slice(0, 20);
        // Để trống rồi bấm xác nhận = xóa tên (quay về "Ẩn danh")
        playerName = v;
        if (v) localStorage.setItem(NAME_KEY, v); else localStorage.removeItem(NAME_KEY);
        saveSession(); // cập nhật tên trong bảng điểm cho phiên đang chơi
      }
      renderStats();
      if (done) setTimeout(done, 0);
    };
    const onSubmit = () => finish(true);
    const onClose = () => finish(false); // đóng bằng Esc: giữ nguyên tên cũ
    form.addEventListener("submit", onSubmit);
    dlg.addEventListener("close", onClose);
    $("btn-nameclear").onclick = () => { inp.value = ""; inp.focus(); };
    dlg.showModal();
    inp.focus();
    inp.select();
  }
  function renderLB() {
    const body = $("lbbody");
    body.innerHTML = "";
    const lb = loadLB().slice(0, 10);
    if (!lb.length) { body.textContent = "Chưa có điểm nào. Hãy chơi thử một ván!"; return; }
    lb.forEach((e, i) => {
      const row = document.createElement("div");
      row.className = "lbrow" + (e.id === session.id ? " me" : "");
      const rank = document.createElement("span");
      rank.textContent = ["🥇", "🥈", "🥉"][i] || `#${i + 1}`;
      const nm = document.createElement("b");
      nm.textContent = e.name;
      const sc = document.createElement("span");
      sc.className = "lbscore";
      sc.textContent = `${e.score} điểm`;
      const sub = document.createElement("small");
      sub.textContent = `Thắng ${e.won}/${e.played} · chuỗi tốt nhất ${e.best} · ${new Date(e.date).toLocaleDateString("vi-VN")}`;
      row.append(rank, nm, sc, sub);
      body.appendChild(row);
    });
  }

  // ===== Ảnh nhân vật: lấy từ Wikipedia tiếng Việt khi chạy (cần mạng) =====
  // Muốn tự chọn ảnh cho một nhân vật: thêm  img: "duong-dan-anh"  vào dòng của người đó trong data.js
  const IMG_KEY = "svdn-img-v1";
  const imgCache = JSON.parse(localStorage.getItem(IMG_KEY) || "{}");
  const WIKI_TITLE = { "Lý Bí": "Lý Nam Đế", "Nguyễn Ánh": "Gia Long", "Lê Lợi": "Lê Thái Tổ", "Nguyễn Huệ": "Quang Trung" };
  const WIKI = "https://vi.wikipedia.org";

  async function imgFromSummary(title) {
    const r = await fetch(`${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
    if (!r.ok) return { exists: false, url: null };
    const j = await r.json();
    if (j.type !== "standard") return { exists: false, url: null }; // trang định hướng
    return { exists: true, url: j.thumbnail ? j.thumbnail.source : null };
  }
  async function imgFromSearch(name) {
    const u = `${WIKI}/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(name)}` +
      `&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=400`;
    const j = await (await fetch(u)).json();
    const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
    const n = norm(name);
    // Chỉ nhận kết quả có tiêu đề TRÙNG tên (hoặc "Tên (chú thích)"), tránh lấy nhầm người khác tên gần giống
    const notPlace = (t) => !/\((phuong|xa|huyen|quan|thi tran|tinh|thanh pho)\b/.test(norm(t));
    const sameName = (t) => norm(t) === n || norm(t).startsWith(n + " (");
    const hit = pages.find((p) => p.thumbnail && notPlace(p.title) && sameName(p.title));
    return hit ? hit.thumbnail.source : null;
  }
  function fetchImage(c) {
    if (c.img) return Promise.resolve(c.img);
    if (imgCache[c.name]) return Promise.resolve(imgCache[c.name]);
    return (async () => {
      try {
        const t = WIKI_TITLE[c.name] || c.name;
        const s = await imgFromSummary(t);
        // Trang có thật nhưng không có ảnh thì thôi, không tìm lung tung để tránh lấy nhầm người khác
        const url = s.exists ? s.url : await imgFromSearch(t);
        if (url) { imgCache[c.name] = url; localStorage.setItem(IMG_KEY, JSON.stringify(imgCache)); }
        return url;
      } catch (e) { return null; }
    })();
  }
  let imgPromise = Promise.resolve(null);

  // ===== Thẻ nhân vật hiện giữa màn hình khi kết thúc ván =====
  function initials(name) {
    const w = name.split(" ");
    return (w.length > 1 ? w[w.length - 2][0] + w[w.length - 1][0] : w[0][0]).toUpperCase();
  }
  function closeCard() { const o = $("card-overlay"); if (o) o.remove(); }
  // ch: nhân vật đáp án; winText: dòng huy hiệu khi thắng; quote: {q, src} (chế độ Câu nói)
  function showCard(won, ch, winText, quote) {
    closeCard();
    const o = document.createElement("div");
    o.id = "card-overlay";
    o.className = "overlay";
    o.addEventListener("click", (e) => { if (e.target === o) closeCard(); });

    const card = document.createElement("div");
    card.className = "card";

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = won ? winText : "Đáp án là";
    const score = document.createElement("div");
    score.className = "cscore";
    score.textContent = won
      ? `+${lastPts} điểm · Tổng: ${session.score}` + (session.streak > 1 ? ` · 🔥 Chuỗi ${session.streak}` : "")
      : `+0 điểm · Tổng: ${session.score}`;

    const photo = document.createElement("div");
    photo.className = "photo";
    const ini = document.createElement("span");
    ini.textContent = initials(ch.name);
    photo.appendChild(ini);
    const shown = ch;
    fetchImage(ch).then((url) => {
      if (!url || !photo.isConnected) return;
      const im = new Image();
      im.alt = shown.name;
      im.onload = () => { photo.innerHTML = ""; photo.appendChild(im); };
      im.src = url;
    });

    const h = document.createElement("h2");
    h.textContent = ch.name;
    const meta = document.createElement("div");
    meta.className = "cmeta";
    meta.textContent = `${ch.era} · ${fmtYear(ch.b)} – ${fmtYear(ch.d)}`;
    const bio = document.createElement("p");
    bio.textContent = ch.ts;
    let qEl = null;
    if (quote) {
      qEl = document.createElement("div");
      qEl.className = "cquote";
      qEl.textContent = quote.q;
      const s = document.createElement("small");
      s.textContent = "— " + quote.src;
      qEl.appendChild(s);
    }
    const credit = document.createElement("div");
    credit.className = "credit";
    credit.textContent = "Ảnh: Wikipedia";

    const btns = document.createElement("div");
    btns.className = "cbtns";
    const next = document.createElement("button");
    next.textContent = "Ván tiếp theo ▶";
    next.onclick = () => { closeCard(); newGame(); };
    const close = document.createElement("button");
    close.className = "ghost";
    close.textContent = "Đóng";
    close.onclick = closeCard;
    btns.append(next, close);

    card.append(badge, score, photo, h, meta);
    if (qEl) card.appendChild(qEl);
    card.append(bio, credit, btns);
    o.appendChild(card);
    document.body.appendChild(o);
    next.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCard(); });

  // Chọn ngẫu nhiên, tránh lặp lại nhân vật vừa rồi
  let mode = "classic";
  function newGame() { ({ classic: newClassic, q20: newQ20, quote: newQuote })[mode](); }
  function newClassic() {
    const c = pickFresh(CHARACTERS, (x) => x.name, answer && answer.name);
    answer = c;
    imgPromise = fetchImage(c); // tải ảnh sẵn để thẻ hiện ra nhanh
    closeCard();
    hintUsed = false;
    guesses = [];
    over = false;
    $("rows").innerHTML = "";
    $("result").hidden = true;
    $("hintbox").hidden = true;
    $("btn-hint").disabled = true;
    $("guess").disabled = false;
    $("guess").value = "";
    hideSuggest();
    $("guess").focus();
  }

  // So sánh
  function cmpNum(guess, ans) {
    if (guess === null || ans === null) return { cls: guess === ans ? "g" : "r", txt: guess === null ? "?" : String(guess) };
    if (guess === ans) return { cls: "g", txt: String(guess) };
    // ↑: đáp án muộn hơn (số lớn hơn)
    return { cls: "r", txt: String(guess), arrow: ans > guess ? "↑" : "↓" };
  }
  function cmpRoles(g, a) {
    const inter = g.filter((x) => a.includes(x)).length;
    const same = inter === g.length && inter === a.length;
    return { cls: same ? "g" : inter > 0 ? "y" : "r", txt: g.join(", ") };
  }

  function makeCell(o, delay) {
    const d = document.createElement("div");
    d.className = "cell " + (o.cls || "");
    d.style.animationDelay = delay + "ms";
    d.textContent = o.txt;
    if (o.arrow) {
      const s = document.createElement("span");
      s.className = "arrow";
      s.textContent = o.arrow;
      d.appendChild(s);
    }
    return d;
  }

  function addRow(c) {
    const row = document.createElement("div");
    row.className = "grid";
    const cells = [
      { cls: "name", txt: c.name },
      { cls: c.g === answer.g ? "g" : "r", txt: c.g },
      { cls: c.era === answer.era ? "g" : "r", txt: c.era },
      cmpRoles(c.roles, answer.roles),
      cmpNum(c.b, answer.b),
      cmpNum(c.d, answer.d),
      { cls: c.reg === answer.reg ? "g" : "r", txt: c.reg },
    ];
    cells.forEach((o, i) => row.appendChild(makeCell(o, i * 250)));

    // Tóm tắt cuộc đời nhân vật vừa đoán (hiện sau khi các ô lật xong)
    const note = document.createElement("div");
    note.className = "note";
    note.hidden = true; // mặc định ẩn, bấm nút nhỏ ở ô tên để xem
    const title = document.createElement("b");
    title.textContent = `📖 ${c.name} (${fmtYear(c.b)} – ${fmtYear(c.d)})`;
    const body = document.createElement("span");
    body.textContent = ` ${c.ts}`;
    note.append(title, body);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "infobtn";
    btn.textContent = "📖";
    btn.title = "Xem tiểu sử";
    btn.setAttribute("aria-label", `Xem tiểu sử ${c.name}`);
    btn.setAttribute("aria-expanded", "false");
    btn.onclick = () => {
      note.hidden = !note.hidden;
      btn.setAttribute("aria-expanded", String(!note.hidden));
      btn.classList.toggle("on", !note.hidden);
    };
    row.firstChild.appendChild(btn); // nút nằm ngay trong khung tên nhân vật

    const entry = document.createElement("div");
    entry.className = "entry";
    entry.append(row, note);
    $("rows").prepend(entry);
    return cells.length * 250 + 400;
  }

  function submit(c) {
    if (over || !c || guesses.includes(c)) return;
    guesses.push(c);
    $("guess").value = "";
    hideSuggest();
    const wait = addRow(c);
    if (guesses.length >= HINT_AFTER) $("btn-hint").disabled = false;
    if (c === answer) setTimeout(() => finish(true), wait);
  }

  function fmtYear(y) { return y === null ? "?" : y; }

  function finish(won) {
    if (over) return;
    over = true;
    $("guess").disabled = true;
    $("btn-hint").disabled = true;
    let base = Math.max(20, 100 - (guesses.length - 1) * 8);
    if (hintUsed) base = Math.max(10, base - 15);
    award(won, base, answer);
    const r = $("result");
    r.hidden = false;
    r.innerHTML = "";
    const h = document.createElement("h2");
    h.textContent = (won ? "🎉 Chính xác! " : "Đáp án là: ") + answer.name;
    const p1 = document.createElement("p");
    p1.textContent = answer.ts;
    const p2 = document.createElement("p");
    p2.className = "meta";
    p2.textContent = `${answer.era} · ${fmtYear(answer.b)} – ${fmtYear(answer.d)} · ${answer.roles.join(", ")} · Quê: ${answer.reg}` +
      (won ? ` · Đoán trong ${guesses.length} lượt` : "");
    const b = document.createElement("button");
    b.textContent = "Ván tiếp theo ▶";
    b.onclick = newGame;
    // Khi đoán đúng, tiểu sử đã hiện ngay dưới hàng kết quả nên không lặp lại
    if (won) r.append(h, p2, b); else r.append(h, p1, p2, b);
    r.scrollIntoView({ behavior: "smooth", block: "nearest" });
    showCard(won, answer, `🎉 Chính xác! Đoán trong ${guesses.length} lượt`);
  }

  // Cộng điểm chung cho cả 3 chế độ: base = điểm gốc nếu thắng; thắng liên tiếp được cộng thêm
  function award(won, base, ch) {
    session.hist.push({ name: ch.name, won });
    const before = rankInfo(mode).idx;
    session.stats[mode].n++;
    session.stats[mode].pts += won ? base : 0;
    let pts = 0;
    if (won) {
      pts = base;
      session.streak++;
      session.won++;
      session.bestStreak = Math.max(session.bestStreak, session.streak);
      if (session.streak > 1) pts += Math.min(50, (session.streak - 1) * 10);
    } else {
      session.streak = 0;
    }
    session.played++;
    session.score += pts;
    lastPts = pts;
    saveSession();
    renderStats();
    const after = rankInfo(mode).idx;
    if (after !== null && (before === null || after > before)) {
      const [ic, nm] = RANK_NAMES[after];
      toast(before === null ? `${ic} Bạn được xếp hạng ${nm} ở chế độ ${MODE_NAME[mode]}!` : `${ic} Lên hạng ${nm} ở chế độ ${MODE_NAME[mode]}!`);
    }
    return pts;
  }

  // Gợi ý tên
  function updateSuggest() {
    const q = norm($("guess").value);
    const ul = $("suggest");
    if (!q || over) return hideSuggest();
    matches = CHARACTERS.filter((c) => !guesses.includes(c) && norm(c.name).includes(q))
      .sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q))
      .slice(0, 8);
    selIdx = matches.length ? 0 : -1;
    ul.innerHTML = "";
    matches.forEach((c, i) => {
      const li = document.createElement("li");
      li.innerHTML = "<span></span><small></small>";
      li.firstChild.textContent = c.name;
      li.lastChild.textContent = c.era;
      if (i === selIdx) li.className = "sel";
      li.onmousedown = (e) => { e.preventDefault(); submit(c); };
      ul.appendChild(li);
    });
    ul.hidden = !matches.length;
  }
  function hideSuggest() { $("suggest").hidden = true; matches = []; selIdx = -1; }
  function moveSel(d) {
    if (!matches.length) return;
    selIdx = (selIdx + d + matches.length) % matches.length;
    [...$("suggest").children].forEach((li, i) => (li.className = i === selIdx ? "sel" : ""));
  }

  $("guess").addEventListener("input", updateSuggest);
  $("guess").addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { if (selIdx >= 0) submit(matches[selIdx]); }
    else if (e.key === "Escape") hideSuggest();
  });
  $("guess").addEventListener("blur", () => setTimeout(hideSuggest, 100));

  // Nút
  $("btn-new").onclick = () => {
    const busy = mode === "classic" ? !over && guesses.length > 0
      : mode === "q20" ? !qOver && (qa.length > 0 || qWrong > 0)
      : !qtOver && qtWrong.length > 0;
    if (busy && !confirm("Bỏ ván hiện tại và bắt đầu ván mới?")) return;
    newGame();
  };
  $("btn-giveup").onclick = () => {
    if (mode === "classic") { if (!over) finish(false); }
    else if (mode === "q20") { if (!qOver) q20Finish(false); }
    else if (!qtOver) qtFinish(false);
  };
  $("btn-hint").onclick = () => {
    if (mode === "quote") { qtHint(); return; }
    if (mode !== "classic") return;
    const h = $("hintbox");
    h.hidden = false;
    hintUsed = true;
    h.textContent = "💡 Gợi ý (trừ 15 điểm nếu thắng): " + answer.tt;
  };
  $("btn-help").onclick = () => $("dlg-help").showModal();

  // Danh sách ôn tập
  function renderList() {
    const q = norm($("listfilter").value);
    const box = $("listbody");
    box.innerHTML = "";
    CHARACTERS.filter((c) => !q || norm(c.name + " " + c.era + " " + c.roles.join(" ")).includes(q))
      .sort((a, b) => (a.b ?? a.d) - (b.b ?? b.d))
      .forEach((c) => {
        const d = document.createElement("div");
        const t = document.createElement("b");
        t.textContent = `${c.name} (${fmtYear(c.b)} – ${fmtYear(c.d)})`;
        const s = document.createElement("small");
        s.textContent = `${c.era} · ${c.roles.join(", ")} · ${c.tt}`;
        d.append(t, s);
        box.appendChild(d);
      });
  }
  $("btn-list").onclick = () => { $("count").textContent = CHARACTERS.length; $("listfilter").value = ""; renderList(); $("dlg-list").showModal(); };
  $("listfilter").addEventListener("input", renderList);

  $("btn-name").onclick = () => askName();
  $("btn-lb").onclick = () => { renderLB(); $("dlg-lb").showModal(); };
  $("btn-session").onclick = () => {
    if (session.played > 0 && !confirm(`Kết thúc phiên (${session.score} điểm) và bắt đầu phiên mới?`)) return;
    saveSession();
    session = makeSession();
    renderStats();
    newGame();
  };
  $("btn-lbclear").onclick = () => {
    if (confirm("Xóa toàn bộ bảng điểm trên máy này?")) { localStorage.removeItem(LB_KEY); renderLB(); }
  };

  // ===== Ô gợi ý tên dùng chung cho 2 chế độ mới =====
  function attachSuggest(inp, ul, isOpen, exclude, pick) {
    let ms = [], sel = -1;
    const hide = () => { ul.hidden = true; ms = []; sel = -1; };
    const paint = () => [...ul.children].forEach((li, i) => (li.className = i === sel ? "sel" : ""));
    const choose = (c) => { inp.value = ""; hide(); pick(c); };
    inp.addEventListener("input", () => {
      const q = norm(inp.value);
      if (!q || !isOpen()) return hide();
      const ex = exclude();
      ms = CHARACTERS.filter((c) => !ex.includes(c) && norm(c.name).includes(q))
        .sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q)).slice(0, 8);
      sel = ms.length ? 0 : -1;
      ul.innerHTML = "";
      ms.forEach((c, i) => {
        const li = document.createElement("li");
        li.innerHTML = "<span></span><small></small>";
        li.firstChild.textContent = c.name;
        li.lastChild.textContent = c.era;
        if (i === sel) li.className = "sel";
        li.onmousedown = (e) => { e.preventDefault(); choose(c); };
        ul.appendChild(li);
      });
      ul.hidden = !ms.length;
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && ms.length) { e.preventDefault(); sel = (sel + 1) % ms.length; paint(); }
      else if (e.key === "ArrowUp" && ms.length) { e.preventDefault(); sel = (sel - 1 + ms.length) % ms.length; paint(); }
      else if (e.key === "Enter") { if (sel >= 0) choose(ms[sel]); }
      else if (e.key === "Escape") hide();
    });
    inp.addEventListener("blur", () => setTimeout(hide, 100));
    return hide;
  }
  function showResult(el, won, ch, line, showBio) {
    el.hidden = false;
    el.innerHTML = "";
    const h = document.createElement("h2");
    h.textContent = (won ? "🎉 Chính xác! " : "Đáp án là: ") + ch.name;
    const p2 = document.createElement("p");
    p2.className = "meta";
    p2.textContent = `${ch.era} · ${fmtYear(ch.b)} – ${fmtYear(ch.d)} · ${ch.roles.join(", ")} · Quê: ${ch.reg}` + (line ? " · " + line : "");
    const b = document.createElement("button");
    b.textContent = "Ván tiếp theo ▶";
    b.onclick = newGame;
    el.append(h);
    if (showBio) { const p1 = document.createElement("p"); p1.textContent = ch.ts; el.append(p1); }
    el.append(p2, b);
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ===== Chế độ 20 câu hỏi =====
  // Hỏi các câu có/không về nhân vật bí mật (tối đa 20), được đoán sai tối đa 3 lần.
  // Điểm thắng: 100 − 3/câu hỏi − 15/lần đoán sai (tối thiểu 20).
  const Q_MAX = 20, Q_WRONG_MAX = 3;
  let qList = null, qAnswer = null, qa = [], qWrong = 0, qGuessed = [], qCands = [], qOver = false, qHide = null;
  function buildQuestions() {
    const out = [];
    const add = (group, label, test) => out.push({ group, label, test });
    const uniq = (f) => [...new Set(CHARACTERS.map(f))];
    uniq((c) => c.g).forEach((v) => add("Giới tính", `Là ${v.toLowerCase()}?`, (c) => c.g === v));
    uniq((c) => c.era).forEach((v) => add("Thời kỳ", `Thuộc thời kỳ ${v}?`, (c) => c.era === v));
    [...new Set(CHARACTERS.flatMap((c) => c.roles))].forEach((v) => add("Vai trò", `Có vai trò "${v}"?`, (c) => c.roles.includes(v)));
    uniq((c) => c.reg).forEach((v) => add("Quê quán", `Quê ở ${v}?`, (c) => c.reg === v));

    // Tuổi thọ (chỉ tính được khi biết cả năm sinh và năm mất)
    const age = (c) => (c.b === null || c.d === null ? null : c.d - c.b);
    add("Tuổi thọ", "Thọ trên 60 tuổi?", (c) => (age(c) === null ? null : age(c) > 60));
    add("Tuổi thọ", "Thọ trên 80 tuổi?", (c) => (age(c) === null ? null : age(c) > 80));
    add("Tuổi thọ", "Mất khi chưa đến 40 tuổi?", (c) => (age(c) === null ? null : age(c) < 40));

    // Họ và tên
    ["Nguyễn", "Trần", "Lê", "Lý", "Phạm", "Phan", "Ngô", "Hoàng", "Võ", "Trịnh"]
      .forEach((h) => add("Họ tên", `Họ ${h}?`, (c) => c.name.startsWith(h + " ")));
    const words = (c) => c.name.split(" ").length;
    add("Họ tên", "Tên có 3 chữ?", (c) => words(c) === 3);
    add("Họ tên", "Có từ 2 vai trò trở lên?", (c) => c.roles.length >= 2);

    // Có sống vào một giai đoạn hay không (suy ra từ năm sinh và năm mất; thiếu dữ liệu thì "không rõ")
    const lived = (c, lo, hi) => {
      const bmin = c.b === null ? -Infinity : c.b, bmax = c.b === null ? c.d : c.b;
      const dmin = c.d === null ? c.b : c.d, dmax = c.d === null ? Infinity : c.d;
      if (bmax <= hi && dmin >= lo) return true;
      if (bmin <= hi && dmax >= lo) return null;
      return false;
    };
    add("Mốc lịch sử", "Từng sống thời Tây Sơn (1771–1802)?", (c) => lived(c, 1771, 1802));
    add("Mốc lịch sử", "Từng sống thời Pháp thuộc (1858–1945)?", (c) => lived(c, 1858, 1945));
    add("Mốc lịch sử", "Còn sống năm 1945?", (c) => lived(c, 1945, 1945));
    add("Mốc lịch sử", "Sống đến thế kỷ XX (sau năm 1900)?", (c) => lived(c, 1901, Infinity));

    // Nhãn nhập tay trong tags.js (không có trong danh sách = "Không")
    if (typeof TAGS !== "undefined") {
      const inTag = (k) => (c) => TAGS[k].includes(c.name);
      add("Cuộc đời", "Từng chiến đấu chống ngoại xâm bằng vũ trang?", inTag("chong"));
      add("Cuộc đời", "Mất vì bị xử tử, tử trận hoặc hy sinh?", inTag("tuxu"));
      add("Cuộc đời", "Từng bị tù, đày hoặc quản thúc?", inTag("tu"));
      add("Cuộc đời", "Thuộc hoàng tộc hoặc dòng dõi vua chúa?", (c) => c.roles.includes(R.V) || TAGS.hoang.includes(c.name));
      add("Cuộc đời", "Có tác phẩm thường học trong sách giáo khoa?", inTag("sgk"));
    }
    return out;
  }
  // Câu hỏi về năm: người chơi tự nhập mốc năm (làm tròn đến 5 năm)
  function yearQuestion(kind, t) {
    return kind === "b"
      ? { group: "Năm sinh", label: `Sinh trước năm ${t}?`, test: (c) => (c.b === null ? null : c.b < t) }
      : { group: "Năm mất", label: `Mất trước năm ${t}?`, test: (c) => (c.d === null ? null : c.d < t) };
  }
  function addYearRow(box, kind) {
    const g = document.createElement("div");
    g.className = "qgroup qyear";
    const h = document.createElement("h4");
    h.textContent = kind === "b" ? "Năm sinh" : "Năm mất";
    const row = document.createElement("div");
    row.className = "qrow";
    const lab = document.createElement("span");
    lab.textContent = kind === "b" ? "Sinh trước năm" : "Mất trước năm";
    const inp = document.createElement("input");
    inp.type = "number";
    inp.step = 5; inp.min = 100; inp.max = 2100;
    inp.value = 1500;
    inp.className = "yearin";
    const btn = document.createElement("button");
    btn.className = "qbtn qask";
    btn.textContent = "Hỏi";
    const ask = () => {
      const v = parseInt(inp.value, 10);
      if (!(v >= 100 && v <= 2100)) { inp.focus(); return; }
      const t = Math.round(v / 5) * 5;
      inp.value = t;
      q20Ask(yearQuestion(kind, t));
    };
    btn.onclick = ask;
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") ask(); });
    row.append(lab, inp, btn, Object.assign(document.createElement("small"), { textContent: "(làm tròn đến 5 năm)" }));
    g.append(h, row);
    box.appendChild(g);
  }
  // Câu hỏi "Tên có chữ ...?": người chơi gõ một chữ (không cần dấu), dùng để tách những người còn lại cuối cùng
  function addNameRow(box) {
    const g = document.createElement("div");
    g.className = "qgroup qyear";
    const h = document.createElement("h4");
    h.textContent = "Tên gọi";
    const row = document.createElement("div");
    row.className = "qrow";
    const lab = document.createElement("span");
    lab.textContent = "Tên có chữ";
    const inp = document.createElement("input");
    inp.type = "text";
    inp.maxLength = 12;
    inp.placeholder = "VD: Thánh";
    inp.className = "yearin namein";
    const btn = document.createElement("button");
    btn.className = "qbtn qask";
    btn.textContent = "Hỏi";
    const ask = () => {
      const w = inp.value.trim().replace(/\s+/g, " ");
      if (!w) { inp.focus(); return; }
      const nw = norm(w);
      inp.value = "";
      if (qa.some((x) => x.q.key === "name:" + nw)) return; // đã hỏi chữ này rồi
      q20Ask({
        key: "name:" + nw,
        group: "Tên gọi",
        label: `Tên có chữ "${w}"?`,
        test: (c) => norm(c.name).split(" ").includes(nw) || (nw.includes(" ") && norm(c.name).includes(nw)),
      });
    };
    btn.onclick = ask;
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") ask(); });
    row.append(lab, inp, btn, Object.assign(document.createElement("small"), { textContent: "(gõ không dấu cũng được)" }));
    g.append(h, row);
    box.appendChild(g);
  }
  function newQ20() {
    if (!qList) qList = buildQuestions();
    const c = pickFresh(CHARACTERS, (x) => x.name, qAnswer && qAnswer.name);
    qAnswer = c; qa = []; qWrong = 0; qGuessed = []; qCands = CHARACTERS.slice(); qOver = false;
    closeCard();
    $("q20-result").hidden = true;
    $("q20-guess").disabled = false;
    $("q20-guess").value = "";
    if (qHide) qHide();
    // dựng nút câu hỏi theo nhóm
    const box = $("q20-questions");
    box.innerHTML = "";
    const groups = {};
    qList.forEach((q, i) => {
      if (!groups[q.group]) {
        const g = document.createElement("div");
        g.className = "qgroup";
        const h = document.createElement("h4");
        h.textContent = q.group;
        const row = document.createElement("div");
        row.className = "qrow";
        g.append(h, row);
        box.appendChild(g);
        groups[q.group] = row;
      }
      const b = document.createElement("button");
      b.className = "qbtn";
      b.textContent = q.label;
      b._q = q;
      b.onclick = () => q20Ask(q);
      groups[q.group].appendChild(b);
    });
    addYearRow(box, "b");
    addYearRow(box, "d");
    addNameRow(box);
    q20Render();
    syncBar();
  }
  function q20Ask(q) {
    if (qOver || qa.length >= Q_MAX || qa.some((x) => x.q.label === q.label)) return;
    const r = q.test(qAnswer);
    qa.push({ q, r });
    qCands = qCands.filter((c) => q.test(c) === r);
    q20Render();
  }
  function q20Render() {
    $("q20-status").textContent = qOver ? "" :
      `Còn ${Q_MAX - qa.length} câu hỏi · Đoán sai ${qWrong}/${Q_WRONG_MAX} · Còn ${qCands.length} nhân vật phù hợp`;
    [...$("q20-questions").querySelectorAll(".qbtn")].forEach((b) => {
      if (!b._q) { b.disabled = qOver || qa.length >= Q_MAX; return; } // nút "Hỏi" của câu hỏi về năm
      const a = qa.find((x) => x.q === b._q);
      b.className = "qbtn" + (a ? (a.r === true ? " yes" : a.r === false ? " no" : " unk") : "");
      b.disabled = qOver || !!a || qa.length >= Q_MAX;
    });
    [...$("q20-questions").querySelectorAll(".yearin")].forEach((i) => { i.disabled = qOver || qa.length >= Q_MAX; });
    const log = $("q20-log");
    log.innerHTML = "";
    qa.slice().reverse().forEach((x) => {
      const d = document.createElement("div");
      d.className = x.r === true ? "yes" : x.r === false ? "no" : "unk";
      const s = document.createElement("span");
      s.textContent = x.q.label;
      const b = document.createElement("b");
      b.textContent = x.r === true ? "CÓ" : x.r === false ? "KHÔNG" : "KHÔNG RÕ";
      d.append(s, b);
      log.appendChild(d);
    });
    $("q20-csum").textContent = `Danh sách còn phù hợp: ${qCands.length}/${CHARACTERS.length} (bấm tên để đoán)`;
    const chips = $("q20-chips");
    chips.innerHTML = "";
    CHARACTERS.slice().sort((a, b) => (a.b ?? a.d) - (b.b ?? b.d)).forEach((c) => {
      const live = qCands.includes(c);
      const s = document.createElement(live && !qOver ? "button" : "span");
      s.className = "chipc" + (live ? "" : " off");
      s.textContent = c.name;
      if (live && !qOver) {
        s.type = "button";
        s.classList.add("pick");
        s.title = "Bấm để đoán nhân vật này";
        s.onclick = () => q20Guess(c);
      }
      chips.appendChild(s);
    });
  }
  function q20Guess(c) {
    if (qOver || qGuessed.includes(c)) return;
    qGuessed.push(c);
    if (c === qAnswer) { q20Finish(true); return; }
    qWrong++;
    qCands = qCands.filter((x) => x !== c);
    if (qWrong >= Q_WRONG_MAX) q20Finish(false); else q20Render();
  }
  function q20Finish(won) {
    if (qOver) return;
    qOver = true;
    $("q20-guess").disabled = true;
    award(won, Math.max(20, 100 - qa.length * 3 - qWrong * 15), qAnswer);
    q20Render();
    showResult($("q20-result"), won, qAnswer, won ? `Hỏi ${qa.length} câu, đoán sai ${qWrong} lần` : "", !won);
    showCard(won, qAnswer, `🎉 Chính xác! Hỏi ${qa.length} câu, đoán sai ${qWrong} lần`);
  }
  qHide = attachSuggest($("q20-guess"), $("q20-suggest"), () => !qOver, () => qGuessed, q20Guess);

  // ===== Chế độ Đoán câu nói =====
  // Điểm thắng: lượt 1 = 100, lượt 2 = 60, lượt 3 = 30; mở gợi ý thủ công trừ 10/lần (tối thiểu 10).
  const byName = (n) => CHARACTERS.find((c) => c.name === n);
  const QT = (typeof QUOTES !== "undefined" ? QUOTES : []).filter((q) => byName(q.name));
  let qtCur = null, qtWrong = [], qtShown = 0, qtManual = 0, qtOver = false, qtHide = null;
  const qtHintList = (ch) => [`🕰️ Thời kỳ: ${ch.era}`, `👤 ${ch.g} · Vai trò: ${ch.roles.join(", ")}`, `💡 ${ch.tt}`];
  function newQuote() {
    if (!QT.length) { $("qt-text").textContent = "Chưa có dữ liệu câu nói."; return; }
    const q = pickFresh(QT, (x) => x.name, qtCur && qtCur.name);
    qtCur = q; qtWrong = []; qtShown = 0; qtManual = 0; qtOver = false;
    closeCard();
    $("qt-result").hidden = true;
    $("qt-guess").disabled = false;
    $("qt-guess").value = "";
    if (qtHide) qtHide();
    qtRender();
    syncBar();
  }
  function qtRender() {
    $("qt-text").textContent = "“" + qtCur.q + "”";
    $("qt-status").textContent = qtOver ? "" :
      `Lượt đoán ${Math.min(qtWrong.length + 1, 3)}/3` + (qtWrong.length ? " · Đã đoán sai: " + qtWrong.map((c) => c.name).join(", ") : "");
    const box = $("qt-hints");
    box.hidden = qtShown === 0;
    box.innerHTML = "";
    qtHintList(byName(qtCur.name)).slice(0, qtShown).forEach((t) => {
      const d = document.createElement("div");
      d.textContent = t;
      box.appendChild(d);
    });
  }
  function qtHint() {
    if (qtOver || qtShown >= 3) return;
    qtShown++; qtManual++;
    qtRender(); syncBar();
  }
  function qtGuess(c) {
    if (qtOver || qtWrong.includes(c)) return;
    if (c.name === qtCur.name) { qtFinish(true); return; }
    qtWrong.push(c);
    qtShown = Math.max(qtShown, Math.min(2, qtWrong.length)); // sai thì tự mở gợi ý tiếp theo (không trừ điểm)
    if (qtWrong.length >= 3) qtFinish(false); else { qtRender(); syncBar(); }
  }
  function qtFinish(won) {
    if (qtOver) return;
    qtOver = true;
    $("qt-guess").disabled = true;
    const ch = byName(qtCur.name);
    award(won, Math.max(10, [100, 60, 30][qtWrong.length] - qtManual * 10), ch);
    qtRender();
    showResult($("qt-result"), won, ch, "Nguồn: " + qtCur.src, !won);
    showCard(won, ch, `🎉 Chính xác! Lượt đoán thứ ${qtWrong.length + 1}`, qtCur);
    syncBar();
  }
  qtHide = attachSuggest($("qt-guess"), $("qt-suggest"), () => !qtOver, () => qtWrong, qtGuess);

  // ===== Chuyển chế độ =====
  function syncBar() {
    const h = $("btn-hint");
    if (mode === "classic") h.disabled = over || guesses.length < HINT_AFTER;
    else if (mode === "q20") h.disabled = true;
    else h.disabled = qtOver || qtShown >= 3;
  }
  const inited = { classic: true };
  document.querySelectorAll(".tab").forEach((t) => {
    t.onclick = () => {
      mode = t.dataset.mode;
      document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === t));
      ["classic", "q20", "quote"].forEach((m) => { $("view-" + m).hidden = m !== mode; });
      closeCard();
      if (!inited[mode]) { inited[mode] = true; newGame(); }
      syncBar();
      renderStats();
    };
  });

  renderStats();
  newGame();
  const showHelpOnce = () => {
    if (!localStorage.getItem("svdn-seen")) { localStorage.setItem("svdn-seen", "1"); $("dlg-help").showModal(); }
  };
  if (!playerName) askName(showHelpOnce); else showHelpOnce();
})();
