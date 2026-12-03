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
  const makeSession = () => ({ id: Date.now(), score: 0, played: 0, won: 0, streak: 0, bestStreak: 0 });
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
    // Chỉ nhận kết quả có tiêu đề khớp tên, tránh lấy nhầm người khác
    const notPlace = (t) => !/\((phuong|xa|huyen|quan|thi tran|tinh|thanh pho)\b/.test(norm(t));
    const hit = pages.find((p) => p.thumbnail && notPlace(p.title) && (norm(p.title).includes(n) || n.includes(norm(p.title))));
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
  function showCard(won) {
    closeCard();
    const o = document.createElement("div");
    o.id = "card-overlay";
    o.className = "overlay";
    o.addEventListener("click", (e) => { if (e.target === o) closeCard(); });

    const card = document.createElement("div");
    card.className = "card";

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = won ? `🎉 Chính xác! Đoán trong ${guesses.length} lượt` : "Đáp án là";
    const score = document.createElement("div");
    score.className = "cscore";
    score.textContent = won
      ? `+${lastPts} điểm · Tổng: ${session.score}` + (session.streak > 1 ? ` · 🔥 Chuỗi ${session.streak}` : "")
      : `+0 điểm · Tổng: ${session.score}`;

    const photo = document.createElement("div");
    photo.className = "photo";
    const ini = document.createElement("span");
    ini.textContent = initials(answer.name);
    photo.appendChild(ini);
    const shown = answer;
    imgPromise.then((url) => {
      if (!url || shown !== answer || !photo.isConnected) return;
      const im = new Image();
      im.alt = shown.name;
      im.onload = () => { photo.innerHTML = ""; photo.appendChild(im); };
      im.src = url;
    });

    const h = document.createElement("h2");
    h.textContent = answer.name;
    const meta = document.createElement("div");
    meta.className = "cmeta";
    meta.textContent = `${answer.era} · ${fmtYear(answer.b)} – ${fmtYear(answer.d)}`;
    const bio = document.createElement("p");
    bio.textContent = answer.ts;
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

    card.append(badge, score, photo, h, meta, bio, credit, btns);
    o.appendChild(card);
    document.body.appendChild(o);
    next.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCard(); });

  // Chọn ngẫu nhiên, tránh lặp lại nhân vật vừa rồi
  function newGame() {
    let c;
    do { c = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]; }
    while (answer && c === answer && CHARACTERS.length > 1);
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
    let pts = 0;
    if (won) {
      pts = Math.max(20, 100 - (guesses.length - 1) * 8);
      if (hintUsed) pts = Math.max(10, pts - 15);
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
    showCard(won);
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
    if (!over && guesses.length > 0 && !confirm("Bỏ ván hiện tại và bắt đầu ván mới?")) return;
    newGame();
  };
  $("btn-giveup").onclick = () => { if (!over) finish(false); };
  $("btn-hint").onclick = () => {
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

  renderStats();
  newGame();
  const showHelpOnce = () => {
    if (!localStorage.getItem("svdn-seen")) { localStorage.setItem("svdn-seen", "1"); $("dlg-help").showModal(); }
  };
  if (!playerName) askName(showHelpOnce); else showHelpOnce();
})();
