// ============================================================
//  ANA Aircraft Fleet Database - アプリ本体
//  データの保存先は Supabase Database / Storage です。
//  localStorage には一切保存しません。
//  （Supabase 未設定のときだけ、初期8機を「表示専用」で出します）
// ============================================================

const AIRCRAFT_TYPES = [
  "Airbus A320neo", "Airbus A321", "Airbus A321neo", "Airbus A380",
  "Boeing 737-800", "Boeing 737 MAX 8", "Boeing 767-300ER",
  "Boeing 777-200", "Boeing 777-200ER", "Boeing 777-300", "Boeing 777-300ER",
  "Boeing 787-8", "Boeing 787-9", "Boeing 787-10", "DHC8-400"
];
const STATUSES = ["運用中", "整備中", "退役", "保管", "その他"];
const PHOTO_BUCKET = "aircraft-photos";

// Supabase 未設定時の表示専用データ（supabase.sql の初期データと同じ8機）
const SEED_AIRCRAFT = [
  { id: null, registration: "JA715A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4090",  msn: "32646", line_number: "563",  first_flight: "", ana_registration_date: "2006/05", status: "運用中", notes: "" },
  { id: null, registration: "JA716A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4090",  msn: "33414", line_number: "574",  first_flight: "", ana_registration_date: "2006/06", status: "運用中", notes: "" },
  { id: null, registration: "JA717A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4090",  msn: "33415", line_number: "580",  first_flight: "", ana_registration_date: "2006/08", status: "運用中", notes: "" },
  { id: null, registration: "JA741A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4074D", msn: "40900", line_number: "1005", first_flight: "", ana_registration_date: "2012/04", status: "運用中", notes: "" },
  { id: null, registration: "JA742A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4074D", msn: "40901", line_number: "1016", first_flight: "", ana_registration_date: "2012/05", status: "運用中", notes: "" },
  { id: null, registration: "JA743A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4074D", msn: "40902", line_number: "1090", first_flight: "", ana_registration_date: "2013/03", status: "運用中", notes: "" },
  { id: null, registration: "JA744A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4074D", msn: "40903", line_number: "1102", first_flight: "", ana_registration_date: "2013/05", status: "運用中", notes: "" },
  { id: null, registration: "JA745A", aircraft_type: "Boeing 777-200ER", variant: "Boeing 777-281/ER", engine: "PW4074D", msn: "40904", line_number: "1112", first_flight: "", ana_registration_date: "2013/06", status: "運用中", notes: "" }
];

let aircraft = [];
let session = null;
let currentId = null; // 編集中・詳細表示中の機体 id（未設定表示時は registration を使う）
const isAdmin = () => !!session;
const db = () => supabaseClient;

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
function showBanner(kind, html) {
  const b = document.getElementById("banner");
  b.className = "banner " + kind;
  b.innerHTML = html;
  b.style.display = "block";
}
function hideBanner() { document.getElementById("banner").style.display = "none"; }

// ---------------- 初期化 ----------------
document.addEventListener("DOMContentLoaded", init);

async function init() {
  buildTypeFilter();
  buildStatusOptions();
  bindEvents();

  if (!SUPABASE_CONFIGURED) {
    showBanner("warn",
      "⚠ <b>Supabase が未設定です。</b> 現在は初期データ8機を表示専用で表示しています（追加・編集はできません）。<br>" +
      "<code>js/supabase.js</code> の <code>SUPABASE_URL</code> と <code>SUPABASE_ANON_KEY</code> を自分の値に書き換え、" +
      "Supabase の SQL Editor で <code>supabase.sql</code> を実行してください。手順は README.md を参照してください。");
    document.getElementById("loginBtn").style.display = "none";
    aircraft = SEED_AIRCRAFT.slice();
    render();
    return;
  }

  const { data } = await db().auth.getSession();
  session = data.session;
  updateAuthUI();
  db().auth.onAuthStateChange((_event, s) => {
    session = s;
    updateAuthUI();
    render();
  });
  await loadAircraft();
}

// ---------------- データ取得 ----------------
async function loadAircraft() {
  document.getElementById("fleet").innerHTML = '<tr><td colspan="7" class="loading">Supabaseから読み込み中…</td></tr>';
  const { data, error } = await db()
    .from("aircraft")
    .select("*")
    .order("registration", { ascending: true });
  if (error) {
    showBanner("error", "⛔ Supabaseから機体データを取得できませんでした：" + esc(error.message) +
      "<br>テーブル <code>aircraft</code> が作成されているか（SQL実行済みか）と、URL / anon key を確認してください。");
    aircraft = [];
  } else {
    hideBanner();
    aircraft = data || [];
  }
  render();
}

async function loadPhotos(aircraftId) {
  if (!SUPABASE_CONFIGURED || !aircraftId) return [];
  const { data, error } = await db()
    .from("aircraft_photos")
    .select("*")
    .eq("aircraft_id", aircraftId)
    .order("created_at", { ascending: true });
  if (error) { console.error(error); return []; }
  return data || [];
}

// ---------------- 一覧・ダッシュボード描画 ----------------
function render() {
  renderStats();
  const q = document.getElementById("search").value.trim().toLowerCase();
  const g = document.getElementById("typeFilter").value;
  const rows = aircraft.filter(a =>
    (g === "all" || a.aircraft_type === g) &&
    [a.registration, a.msn, a.aircraft_type, a.variant, a.status, a.line_number, a.engine]
      .some(v => String(v ?? "").toLowerCase().includes(q))
  );
  const tbody = document.getElementById("fleet");
  document.getElementById("editHead").style.display = isAdmin() ? "table-cell" : "none";
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty">該当する機体がありません。</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(a => `
    <tr>
      <td class="reg" data-action="detail" data-key="${esc(a.id ?? a.registration)}">${esc(a.registration)}</td>
      <td>${esc(a.aircraft_type)}${a.variant ? `<br><small style="color:#667789">${esc(a.variant)}</small>` : ""}</td>
      <td>${esc(a.engine || "—")}</td>
      <td>${esc(a.msn || "—")} / ${esc(a.line_number || "—")}</td>
      <td>${esc(a.ana_registration_date || "—")}</td>
      <td><span class="badge">${esc(a.status || "—")}</span></td>
      ${isAdmin() ? `<td><button class="btn" data-action="edit" data-key="${esc(a.id ?? a.registration)}">編集</button></td>` : ""}
    </tr>`).join("");
}

function renderStats() {
  const byMaker = prefix => aircraft.filter(a => String(a.aircraft_type || "").startsWith(prefix)).length;
  const byStatus = names => aircraft.filter(a => names.includes(a.status)).length;
  const set = (id, v) => { document.getElementById(id).textContent = v; };
  set("statTotal", aircraft.length);
  set("statAirbus", byMaker("Airbus"));
  set("statBoeing", byMaker("Boeing"));
  set("statDhc", byMaker("DHC8"));
  set("statActive", byStatus(["運航中", "運用中"]));
  set("statMaintenance", byStatus(["整備中"]));
  set("statRetired", byStatus(["退役"]));
  set("statTypes", new Set(aircraft.map(a => a.aircraft_type).filter(Boolean)).size);

  const counts = {};
  aircraft.forEach(a => { if (a.aircraft_type) counts[a.aircraft_type] = (counts[a.aircraft_type] || 0) + 1; });
  document.getElementById("typeChips").innerHTML =
    Object.keys(counts).sort().map(t => `<span class="chip">${esc(t)} <b>${counts[t]}機</b></span>`).join("") ||
    '<span class="chip">データなし</span>';
}

function findAircraft(key) {
  return aircraft.find(a => String(a.id ?? a.registration) === String(key)) || null;
}

// ---------------- 詳細・写真ギャラリー ----------------
async function openDetail(key) {
  const a = findAircraft(key);
  if (!a) return;
  currentId = a.id ?? a.registration;
  document.getElementById("dReg").textContent = a.registration;
  document.getElementById("dType").textContent = [a.aircraft_type, a.variant].filter(Boolean).join(" / ");
  document.getElementById("dEngine").textContent = a.engine || "—";
  document.getElementById("dMsn").textContent = a.msn || "—";
  document.getElementById("dLine").textContent = a.line_number || "—";
  document.getElementById("dFirstFlight").textContent = a.first_flight || "—";
  document.getElementById("dAnaDate").textContent = a.ana_registration_date || "—";
  document.getElementById("dStatus").textContent = a.status || "—";
  document.getElementById("dNote").textContent = a.notes || "—";
  document.getElementById("detailEditBtn").style.display = isAdmin() ? "inline-block" : "none";
  document.getElementById("photoUploadField").style.display = isAdmin() ? "block" : "none";
  document.getElementById("detailModal").classList.add("show");
  await renderGallery(a);
}

async function renderGallery(a) {
  const wrap = document.getElementById("gallery");
  wrap.innerHTML = '<div class="gallery-empty">写真を読み込み中…</div>';
  const photos = await loadPhotos(a.id);
  if (!photos.length) {
    wrap.innerHTML = '<div class="gallery-empty">写真はまだ登録されていません。</div>';
    return;
  }
  wrap.innerHTML = photos.map(p => `
    <figure>
      <img src="${esc(p.public_url)}" alt="${esc(a.registration)}" data-action="zoom" data-url="${esc(p.public_url)}">
      ${isAdmin() ? `<button class="del" data-action="delphoto" data-id="${esc(p.id)}" data-path="${esc(p.file_path)}">削除</button>` : ""}
    </figure>`).join("");
}

async function uploadPhoto(file) {
  const a = findAircraft(currentId);
  if (!a || !a.id) { alert("写真のアップロードには Supabase 接続が必要です。"); return; }
  if (!file) return;
  const safeName = file.name.replace(/[^\w.\-]/g, "_");
  const path = `${a.id}/${Date.now()}_${safeName}`;
  const { error: upErr } = await db().storage.from(PHOTO_BUCKET).upload(path, file, { upsert: false });
  if (upErr) { alert("アップロードに失敗しました：" + upErr.message); return; }
  const { data: pub } = db().storage.from(PHOTO_BUCKET).getPublicUrl(path);
  const { error: insErr } = await db().from("aircraft_photos")
    .insert({ aircraft_id: a.id, file_path: path, public_url: pub.publicUrl });
  if (insErr) {
    await db().storage.from(PHOTO_BUCKET).remove([path]);
    alert("写真情報の保存に失敗しました：" + insErr.message);
    return;
  }
  await renderGallery(a);
}

async function deletePhoto(photoId, filePath) {
  if (!confirm("この写真を削除しますか？")) return;
  const a = findAircraft(currentId);
  await db().storage.from(PHOTO_BUCKET).remove([filePath]);
  const { error } = await db().from("aircraft_photos").delete().eq("id", photoId);
  if (error) { alert("写真の削除に失敗しました：" + error.message); return; }
  if (a) await renderGallery(a);
}

function closeDetail() { document.getElementById("detailModal").classList.remove("show"); }

// ---------------- 追加・編集・削除 ----------------
function openEdit(key) {
  if (!isAdmin()) { alert("編集には管理者ログインが必要です。"); return; }
  const a = key == null ? null : findAircraft(key);
  currentId = a ? (a.id ?? a.registration) : null;
  document.getElementById("editTitle").textContent = a ? "機体を編集" : "機体を追加";
  document.getElementById("deleteBtn").style.display = a ? "inline-block" : "none";
  document.getElementById("fReg").value = a?.registration || "";
  document.getElementById("fType").value = a?.aircraft_type || "";
  document.getElementById("fVariant").value = a?.variant || "";
  document.getElementById("fEngine").value = a?.engine || "";
  document.getElementById("fMsn").value = a?.msn || "";
  document.getElementById("fLine").value = a?.line_number || "";
  document.getElementById("fFirstFlight").value = a?.first_flight || "";
  document.getElementById("fAnaDate").value = a?.ana_registration_date || "";
  document.getElementById("fStatus").value = a?.status || "運用中";
  document.getElementById("fNote").value = a?.notes || "";
  document.getElementById("editError").style.display = "none";
  document.getElementById("editModal").classList.add("show");
}
function closeEdit() { document.getElementById("editModal").classList.remove("show"); }

async function saveAircraft() {
  const payload = {
    registration: document.getElementById("fReg").value.trim().toUpperCase(),
    aircraft_type: document.getElementById("fType").value.trim(),
    variant: document.getElementById("fVariant").value.trim() || null,
    engine: document.getElementById("fEngine").value.trim() || null,
    msn: document.getElementById("fMsn").value.trim() || null,
    line_number: document.getElementById("fLine").value.trim() || null,
    first_flight: document.getElementById("fFirstFlight").value.trim() || null,
    ana_registration_date: document.getElementById("fAnaDate").value.trim() || null,
    status: document.getElementById("fStatus").value,
    notes: document.getElementById("fNote").value.trim() || null
  };
  const errBox = document.getElementById("editError");
  if (!payload.registration) { errBox.textContent = "機体番号を入力してください。"; errBox.style.display = "block"; return; }
  if (!payload.aircraft_type) { errBox.textContent = "機種を入力してください。"; errBox.style.display = "block"; return; }

  const existing = currentId ? findAircraft(currentId) : null;
  let error;
  if (existing && existing.id) {
    ({ error } = await db().from("aircraft").update(payload).eq("id", existing.id));
  } else {
    ({ error } = await db().from("aircraft").insert(payload));
  }
  if (error) { errBox.textContent = "保存に失敗しました：" + error.message; errBox.style.display = "block"; return; }
  closeEdit();
  closeDetail();
  await loadAircraft();
}

async function removeAircraft() {
  const a = currentId ? findAircraft(currentId) : null;
  if (!a || !a.id) return;
  if (!confirm(`機体 ${a.registration} を削除しますか？\n写真も一緒に削除されます。`)) return;
  const photos = await loadPhotos(a.id);
  if (photos.length) {
    await db().storage.from(PHOTO_BUCKET).remove(photos.map(p => p.file_path));
  }
  const { error } = await db().from("aircraft").delete().eq("id", a.id);
  if (error) { alert("削除に失敗しました：" + error.message); return; }
  closeEdit();
  closeDetail();
  await loadAircraft();
}

// ---------------- ログイン（Supabase Auth） ----------------
function openLogin() {
  document.getElementById("loginError").style.display = "none";
  document.getElementById("loginModal").classList.add("show");
  document.getElementById("email").focus();
}
function closeLogin() { document.getElementById("loginModal").classList.remove("show"); }

async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const errBox = document.getElementById("loginError");
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) {
    errBox.textContent = "ログインできませんでした：" + error.message;
    errBox.style.display = "block";
    return;
  }
  document.getElementById("password").value = "";
  closeLogin();
  await loadAircraft();
}

async function logout() {
  await db().auth.signOut();
  session = null;
  updateAuthUI();
  render();
}

function updateAuthUI() {
  const admin = isAdmin();
  document.getElementById("loginBtn").style.display = admin ? "none" : "inline-block";
  document.getElementById("logoutBtn").style.display = admin ? "inline-block" : "none";
  document.getElementById("adminbar").classList.toggle("show", admin);
  document.getElementById("adminEmail").textContent = admin ? (session.user.email || "") : "";
}

// ---------------- UI部品・イベント ----------------
function buildTypeFilter() {
  const sel = document.getElementById("typeFilter");
  sel.innerHTML = '<option value="all">すべて表示</option>' +
    AIRCRAFT_TYPES.map(t => `<option>${esc(t)}</option>`).join("");
  document.getElementById("aircraftTypes").innerHTML =
    AIRCRAFT_TYPES.map(t => `<option>${esc(t)}</option>`).join("");
}
function buildStatusOptions() {
  document.getElementById("fStatus").innerHTML =
    STATUSES.map(s => `<option>${esc(s)}</option>`).join("");
}

function bindEvents() {
  document.getElementById("search").addEventListener("input", render);
  document.getElementById("typeFilter").addEventListener("change", render);
  document.getElementById("loginBtn").addEventListener("click", openLogin);
  document.getElementById("logoutBtn").addEventListener("click", logout);
  document.getElementById("addBtn").addEventListener("click", () => openEdit(null));
  document.getElementById("loginSubmit").addEventListener("click", login);
  document.getElementById("loginCancel").addEventListener("click", closeLogin);
  document.getElementById("password").addEventListener("keydown", e => { if (e.key === "Enter") login(); });
  document.getElementById("saveBtn").addEventListener("click", saveAircraft);
  document.getElementById("editCancel").addEventListener("click", closeEdit);
  document.getElementById("deleteBtn").addEventListener("click", removeAircraft);
  document.getElementById("detailClose").addEventListener("click", closeDetail);
  document.getElementById("detailEditBtn").addEventListener("click", () => openEdit(currentId));
  document.getElementById("photoInput").addEventListener("change", e => {
    uploadPhoto(e.target.files[0]);
    e.target.value = "";
  });
  document.getElementById("lightbox").addEventListener("click", () =>
    document.getElementById("lightbox").classList.remove("show"));

  document.body.addEventListener("click", e => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "detail") openDetail(el.dataset.key);
    if (action === "edit") openEdit(el.dataset.key);
    if (action === "zoom") {
      document.getElementById("lightboxImg").src = el.dataset.url;
      document.getElementById("lightbox").classList.add("show");
    }
    if (action === "delphoto") deletePhoto(el.dataset.id, el.dataset.path);
  });
}
