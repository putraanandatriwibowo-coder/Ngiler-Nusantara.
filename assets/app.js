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

async function registerSeller() {
  const form=document.querySelector("#seller-form"); if(!form)return;
  const msg=document.querySelector("#seller-message");
  form.addEventListener("submit",async event=>{
    event.preventDefault(); const fd=new FormData(form), email=String(fd.get("email")||"").trim().toLowerCase();
    const password=String(fd.get("password")||""), password2=String(fd.get("password2")||"");
    if(password!==password2)return say(msg,"Kata sandi tidak sama.");
    if(password.length<10||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))return say(msg,"Kata sandi minimal 10 karakter dan harus berisi huruf serta angka.");
    const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:new URL("auth-callback.html",location.href).href}});
    if(error)return say(msg,error.message);
    if(data.session){
      sessionStorage.setItem("nn_pending_seller",JSON.stringify(Object.fromEntries(fd.entries())));
      location.href="penjual-panel.html?buat-profil=1";
    } else {
      sessionStorage.setItem("nn_pending_seller",JSON.stringify(Object.fromEntries(fd.entries())));
      say(msg,"Akun dibuat. Buka tautan konfirmasi di email Anda, kemudian masuk kembali untuk mengirim profil warung.",true);
      form.reset();
    }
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

async function adminPanel() {
  const root=document.querySelector("#admin-panel"), loginBox=document.querySelector("#admin-login-box");if(!root)return;
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){loginBox?.classList.remove("hidden");return;}
  const {data:isAdmin,error}=await supabase.rpc("is_nn_admin");
  if(error||!isAdmin){loginBox?.classList.remove("hidden");say(document.querySelector("#admin-message"),"Akun ini belum diberi hak admin.");return;}
  loginBox?.classList.add("hidden");root.classList.remove("hidden");
  const [sr,wr]=await Promise.all([supabase.from("sellers").select("*").order("created_at",{ascending:false}),supabase.from("waitlist").select("*").order("created_at",{ascending:false})]);
  if(sr.error||wr.error)return say(document.querySelector("#admin-message"),(sr.error||wr.error).message);
  document.querySelector("#admin-sellers").replaceChildren();
  (sr.data||[]).forEach(s=>{
    const tr=document.createElement("tr");[s.nama_usaha,s.kota,s.jenis_menu,s.whatsapp,s.status].forEach(v=>{const td=document.createElement("td");td.textContent=v||"";tr.appendChild(td);});
    const td=document.createElement("td");["approved","rejected"].forEach(st=>{const b=document.createElement("button");b.className="small";b.textContent=st==="approved"?"Setujui":"Tolak";b.onclick=async()=>{const {error}=await supabase.from("sellers").update({status:st,approved_at:st==="approved"?new Date().toISOString():null}).eq("id",s.id);if(error)say(document.querySelector("#admin-message"),error.message);else location.reload();};td.appendChild(b);});tr.appendChild(td);document.querySelector("#admin-sellers").appendChild(tr);
  });
  document.querySelector("#admin-waitlist").replaceChildren();
  (wr.data||[]).forEach(w=>{const tr=document.createElement("tr");[w.email,w.kota,w.created_at].forEach(v=>{const td=document.createElement("td");td.textContent=v||"";tr.appendChild(td);});document.querySelector("#admin-waitlist").appendChild(tr);});
  document.querySelector("#admin-logout")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.reload();});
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
