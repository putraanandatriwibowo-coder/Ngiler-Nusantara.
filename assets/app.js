import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

export function say(el, text, ok = false) {
  if (!el) return;
  el.textContent = text;
  el.className = "message show" + (ok ? "" : " error");
}
export function esc(value) {
  const node = document.createElement("span");
  node.textContent = value ?? "";
  return node.innerHTML;
}
function waLink(phone) { return "https://wa.me/" + String(phone || "").replace(/\D/g, ""); }

async function loadSellers() {
  const list = document.querySelector("#sellers");
  const status = document.querySelector("#public-status");
  const city = document.querySelector("#city");
  if (!list || !status || !city) return;
  try {
    const { data, error } = await supabase.from("sellers")
      .select("id,nama_usaha,kota,jenis_menu,harga_kisaran,jam_jual,lokasi,deskripsi,whatsapp,approved_at")
      .eq("status", "approved").order("approved_at", { ascending: false });
    if (error) throw error;
    const rows = data || [];
    status.textContent = rows.length ? rows.length + " warung tersedia" : "Belum ada warung disetujui. Pemilik dapat mendaftar gratis.";
    [...new Set(rows.map(r => r.kota).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"id")).forEach(name => {
      const opt=document.createElement("option"); opt.value=name; opt.textContent=name; city.appendChild(opt);
    });
    function draw() {
      const selected=city.value;
      const filtered=selected ? rows.filter(r=>r.kota===selected) : rows;
      list.replaceChildren();
      if (!filtered.length) { const p=document.createElement("p");p.className="card";p.textContent="Belum ada warung yang disetujui untuk kota ini.";list.appendChild(p);return; }
      filtered.forEach(r=>{
        const article=document.createElement("article");article.className="card";
        const h=document.createElement("h3");h.textContent=r.nama_usaha;
        const p1=document.createElement("p");p1.textContent=[r.kota,r.jenis_menu].filter(Boolean).join(" · ");
        const p2=document.createElement("p");p2.textContent=[r.harga_kisaran||"Tanya harga",r.jam_jual||"Tanya jam buka"].join(" · ");
        const p3=document.createElement("p");p3.textContent=r.lokasi||"";
        const p4=document.createElement("p");p4.textContent=r.deskripsi||"";
        const a=document.createElement("a");a.className="btn primary";a.href=waLink(r.whatsapp);a.target="_blank";a.rel="noopener";a.textContent="Chat WhatsApp";
        article.append(h,p1,p2,p3,p4,a);list.appendChild(article);
      });
    }
    city.addEventListener("change",draw); draw();
  } catch (err) { status.textContent="Daftar warung belum dapat dimuat. Periksa koneksi dan aturan database."; console.error(err); }
}

function sellerPayloadFromForm(fd) {
  const payload = {};
  ["nama_usaha", "nama_pemilik", "kota", "jenis_menu", "harga_kisaran", "jam_jual", "lokasi", "deskripsi"].forEach((k) => {
    payload[k] = String(fd.get(k) || "").trim();
  });
  payload.whatsapp = String(fd.get("whatsapp") || "").replace(/\D/g, "");
  return payload;
}

async function registerSeller() {
  const form = document.querySelector("#seller-form");
  if (!form) return;
  const msg = document.querySelector("#seller-message");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim().toLowerCase();
    const password = String(fd.get("password") || "");
    const password2 = String(fd.get("password2") || "");
    if (password !== password2) return say(msg, "Kata sandi tidak sama.");
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return say(msg, "Kata sandi minimal 10 karakter dan harus berisi huruf serta angka.");
    }
    const payload = sellerPayloadFromForm(fd);
    if (!payload.nama_usaha || !payload.kota || !payload.jenis_menu || !payload.lokasi || payload.whatsapp.length < 9) {
      return say(msg, "Lengkapi nama warung, kota, makanan, lokasi, dan WhatsApp minimal 9 angka.");
    }

    let { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      const dup = /already|registered|exists|duplicate/i.test(error.message);
      if (dup) return say(msg, "Email ini sudah terdaftar. Buka halaman masuk pemilik untuk melanjutkan.");
      return say(msg, error.message);
    }

    let user = data.user;
    if (!data.session) {
      const signIn = await supabase.auth.signInWithPassword({ email, password });
      if (signIn.error) {
        return say(
          msg,
          "Akun dibuat tetapi belum bisa menyimpan warung. Di Supabase matikan Confirm email (Authentication → Providers → Email), lalu daftar lagi dengan email baru atau hubungi admin."
        );
      }
      user = signIn.data.user;
    }
    if (!user) return say(msg, "Gagal masuk setelah daftar. Coba lagi atau hubungi admin.");

    payload.owner_id = user.id;
    payload.status = "pending";
    const result = await supabase.from("sellers").insert(payload);
    if (result.error) {
      if (result.error.code === "23505") {
        return say(msg, "Warung untuk email ini sudah terdaftar. Gunakan halaman masuk pemilik.");
      }
      return say(msg, result.error.message);
    }

    sessionStorage.removeItem("nn_pending_seller");
    say(
      msg,
      "Warung terkirim dan menunggu persetujuan admin di situs. Tidak perlu cek email. Anda akan diarahkan ke panel pemilik.",
      true
    );
    setTimeout(() => { location.href = "penjual-panel.html"; }, 1200);
  });
}

async function loginSeller() {
  const form=document.querySelector("#seller-login");if(!form)return;
  const msg=document.querySelector("#seller-message");
  form.addEventListener("submit",async e=>{
    e.preventDefault();const fd=new FormData(form);
    const {error}=await supabase.auth.signInWithPassword({email:String(fd.get("email")||"").trim(),password:String(fd.get("password")||"")});
    if(error)return say(msg,error.message);location.href="penjual-panel.html";
  });
}

async function sellerPanel() {
  const form=document.querySelector("#seller-profile");if(!form)return;
  const msg=document.querySelector("#seller-message"), status=document.querySelector("#seller-status");
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user){location.href="penjual-masuk.html";return;}
  let {data:s,error}=await supabase.from("sellers").select("*").eq("owner_id",user.id).maybeSingle();
  if(error)return say(msg,error.message);
  if(s){
    status.textContent=s.status==="approved"?"Tayang di daftar warung":s.status==="rejected"?"Belum disetujui":"Menunggu pemeriksaan admin";
    Object.entries(s).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v||"";});
  } else if(new URLSearchParams(location.search).get("buat-profil")==="1") {
    const pending=sessionStorage.getItem("nn_pending_seller");
    if(pending){const d=JSON.parse(pending);Object.entries(d).forEach(([k,v])=>{if(form.elements[k]&&k!=="password"&&k!=="password2")form.elements[k].value=v||"";});}
    status.textContent="Lengkapi dan simpan profil warung Anda.";
  } else status.textContent="Akun aktif. Lengkapi profil warung di bawah.";
  form.addEventListener("submit",async e=>{
    e.preventDefault();const fd=new FormData(form), payload={};
    ["nama_usaha","nama_pemilik","kota","jenis_menu","harga_kisaran","jam_jual","lokasi","deskripsi"].forEach(k=>payload[k]=String(fd.get(k)||"").trim());
    payload.whatsapp=String(fd.get("whatsapp")||"").replace(/\D/g,"");
    if(!payload.nama_usaha||!payload.kota||!payload.jenis_menu||!payload.lokasi||payload.whatsapp.length<9)return say(msg,"Lengkapi nama warung, kota, makanan, lokasi, dan WhatsApp minimal 9 angka.");
    let result;
    if(s){payload.status="pending";payload.approved_at=null;result=await supabase.from("sellers").update(payload).eq("owner_id",user.id);}
    else {payload.owner_id=user.id;payload.status="pending";result=await supabase.from("sellers").insert(payload);}
    if(result.error)return say(msg,result.error.message);
    sessionStorage.removeItem("nn_pending_seller");s=true;status.textContent="Menunggu pemeriksaan admin";say(msg,"Profil tersimpan dan menunggu persetujuan admin.",true);
  });
  document.querySelector("#logout")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.href="penjual-masuk.html";});
}

const STATUS_LABEL = { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak" };

async function setSellerStatus(sellerId, status, msgEl) {
  const { error } = await supabase.from("sellers").update({
    status,
    approved_at: status === "approved" ? new Date().toISOString() : null
  }).eq("id", sellerId);
  if (error) {
    say(msgEl, error.message);
    return false;
  }
  say(msgEl, status === "approved" ? "Warung disetujui dan sekarang tampil di beranda." : "Warung ditolak.", true);
  return true;
}

function renderAdminWaitlist(rows) {
  const body = document.querySelector("#admin-waitlist");
  if (!body) return;
  body.replaceChildren();
  (rows || []).forEach(w => {
    const tr = document.createElement("tr");
    [w.email, w.kota, w.created_at ? new Date(w.created_at).toLocaleString("id-ID") : ""].forEach(v => {
      const td = document.createElement("td");
      td.textContent = v || "";
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
}

function renderPendingCards(sellers, msgEl, onDone) {
  const wrap = document.querySelector("#pending-cards");
  const empty = document.querySelector("#pending-empty");
  const count = document.querySelector("#pending-count");
  if (!wrap) return;
  const pending = (sellers || []).filter(s => s.status === "pending");
  wrap.replaceChildren();
  if (count) count.textContent = pending.length ? `${pending.length} warung menunggu konfirmasi Anda` : "Tidak ada warung menunggu";
  if (empty) empty.classList.toggle("hidden", pending.length > 0);
  pending.forEach(s => {
    const card = document.createElement("article");
    card.className = "card";
    const h = document.createElement("h3");
    h.textContent = s.nama_usaha || "(tanpa nama)";
    const meta = document.createElement("p");
    meta.textContent = [s.kota, s.jenis_menu, s.nama_pemilik].filter(Boolean).join(" · ");
    const lok = document.createElement("p");
    lok.textContent = s.lokasi || "";
    const desc = document.createElement("p");
    desc.textContent = s.deskripsi || "";
    const wa = document.createElement("p");
    wa.textContent = "WhatsApp: " + (s.whatsapp || "—");
    const actions = document.createElement("p");
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn primary";
    ok.textContent = "Setujui warung";
    ok.onclick = async () => {
      ok.disabled = true;
      if (await setSellerStatus(s.id, "approved", msgEl)) onDone();
      else ok.disabled = false;
    };
    const no = document.createElement("button");
    no.type = "button";
    no.className = "btn secondary";
    no.textContent = "Tolak";
    no.onclick = async () => {
      if (!confirm(`Tolak pendaftaran "${s.nama_usaha}"?`)) return;
      no.disabled = true;
      if (await setSellerStatus(s.id, "rejected", msgEl)) onDone();
      else no.disabled = false;
    };
    actions.append(ok, " ", no);
    card.append(h, meta, lok, desc, wa, actions);
    wrap.appendChild(card);
  });
}

function renderAdminSellerTable(sellers, msgEl, onDone) {
  const body = document.querySelector("#admin-sellers");
  if (!body) return;
  body.replaceChildren();
  (sellers || []).forEach(s => {
    const tr = document.createElement("tr");
    [s.nama_usaha, s.kota, s.jenis_menu, s.whatsapp, STATUS_LABEL[s.status] || s.status].forEach(v => {
      const td = document.createElement("td");
      td.textContent = v || "";
      tr.appendChild(td);
    });
    const td = document.createElement("td");
    if (s.status === "pending") {
      const ok = document.createElement("button");
      ok.className = "small";
      ok.textContent = "Setujui";
      ok.onclick = async () => { if (await setSellerStatus(s.id, "approved", msgEl)) onDone(); };
      const no = document.createElement("button");
      no.className = "small";
      no.style.background = "#666";
      no.textContent = "Tolak";
      no.onclick = async () => { if (await setSellerStatus(s.id, "rejected", msgEl)) onDone(); };
      td.append(ok, " ", no);
    } else if (s.status === "approved") {
      const undo = document.createElement("button");
      undo.className = "small";
      undo.style.background = "#666";
      undo.textContent = "Cabut tayang";
      undo.onclick = async () => { if (await setSellerStatus(s.id, "rejected", msgEl)) onDone(); };
      td.appendChild(undo);
    } else {
      const again = document.createElement("button");
      again.className = "small";
      again.textContent = "Setujui";
      again.onclick = async () => { if (await setSellerStatus(s.id, "approved", msgEl)) onDone(); };
      td.appendChild(again);
    }
    tr.appendChild(td);
    body.appendChild(tr);
  });
}

async function loadAdminData() {
  const msgEl = document.querySelector("#admin-message");
  const [sr, wr] = await Promise.all([
    supabase.from("sellers").select("*").order("created_at", { ascending: false }),
    supabase.from("waitlist").select("*").order("created_at", { ascending: false })
  ]);
  if (sr.error || wr.error) {
    say(msgEl, (sr.error || wr.error).message);
    return;
  }
  const refresh = () => loadAdminData();
  renderPendingCards(sr.data, msgEl, refresh);
  renderAdminSellerTable(sr.data, msgEl, refresh);
  renderAdminWaitlist(wr.data);
}

async function adminPanel() {
  const root = document.querySelector("#admin-panel");
  const loginBox = document.querySelector("#admin-login-box");
  if (!root) return;
  const msgEl = document.querySelector("#admin-message");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    loginBox?.classList.remove("hidden");
    return;
  }
  const { data: isAdmin, error } = await supabase.rpc("is_nn_admin");
  if (error || !isAdmin) {
    loginBox?.classList.remove("hidden");
    say(msgEl, "Akun ini belum diberi hak admin.");
    return;
  }
  loginBox?.classList.add("hidden");
  root.classList.remove("hidden");
  await loadAdminData();
  const refreshBtn = document.querySelector("#admin-refresh");
  if (refreshBtn && !refreshBtn.dataset.bound) {
    refreshBtn.dataset.bound = "1";
    refreshBtn.addEventListener("click", loadAdminData);
  }
  const logoutBtn = document.querySelector("#admin-logout");
  if (logoutBtn && !logoutBtn.dataset.bound) {
    logoutBtn.dataset.bound = "1";
    logoutBtn.addEventListener("click", async () => {
      await supabase.auth.signOut();
      location.reload();
    });
  }
}
async function adminLogin(){
 const form=document.querySelector("#admin-login");if(!form)return;const msg=document.querySelector("#admin-message");
 form.addEventListener("submit",async e=>{e.preventDefault();const fd=new FormData(form);const {error}=await supabase.auth.signInWithPassword({email:String(fd.get("email")||"").trim(),password:String(fd.get("password")||"")});if(error)return say(msg,error.message);await adminPanel();});
}
async function waitlistForm(){
 const form=document.querySelector("#waitlist-form");if(!form)return;const msg=document.querySelector("#waitlist-message");
 form.addEventListener("submit",async e=>{e.preventDefault();const fd=new FormData(form);const email=String(fd.get("email")||"").trim().toLowerCase(),kota=String(fd.get("kota")||"").trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))return say(msg,"Masukkan email yang benar.");const {error}=await supabase.from("waitlist").insert({email,kota});if(error)return say(msg,error.code==="23505"?"Email ini sudah terdaftar.":error.message);say(msg,"Terdaftar. Terima kasih!",true);form.reset();});
}
loadSellers();registerSeller();loginSeller();sellerPanel();adminLogin();adminPanel();waitlistForm();
