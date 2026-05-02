import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import Compressor from "compressorjs";
import ResearchPage from "./ResearchPage";

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

const CATEGORIES = [
  "Burns","Free Flaps","Pedicled Flaps","Facial Fractures",
  "Cleft Lip & Palate","Skin Grafting","Hand Surgery",
  "Breast Reconstruction","Head & Neck","Trauma & Wound",
  "Orthognathic Surgery","Microsurgery","Other",
];

const PHASES = {
  preop:   { label:"Pre-Op",   color:"#3b82f6", bg:"#eff6ff", icon:"🔵" },
  intraop: { label:"Intra-Op", color:"#d97706", bg:"#fffbeb", icon:"🟠" },
  postop:  { label:"Post-Op",  color:"#059669", bg:"#ecfdf5", icon:"🟢" },
};

const catColors = {
  "Burns":"#ef4444","Free Flaps":"#8b5cf6","Pedicled Flaps":"#a78bfa",
  "Facial Fractures":"#f59e0b","Cleft Lip & Palate":"#ec4899",
  "Skin Grafting":"#14b8a6","Hand Surgery":"#0ea5e9",
  "Breast Reconstruction":"#f43f5e","Head & Neck":"#6366f1",
  "Trauma & Wound":"#dc2626","Orthognathic Surgery":"#84cc16",
  "Microsurgery":"#06b6d4","Other":"#94a3b8",
};

const S = {
  overlay:    { position:"fixed",inset:0,background:"rgba(15,23,42,0.7)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:500,backdropFilter:"blur(4px)",padding:"16px" },
  modal:      { background:"#fff",borderRadius:20,width:"100%",maxWidth:460,maxHeight:"90vh",overflowY:"auto",boxShadow:"0 32px 80px rgba(0,0,0,0.25)" },
  label:      { display:"block",fontWeight:700,color:"#475569",fontSize:12,marginBottom:4,textTransform:"uppercase",letterSpacing:"0.05em" },
  input:      { width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"9px 12px",fontSize:14,outline:"none",boxSizing:"border-box",background:"#f8fafc",color:"#1e293b" },
  btnPrimary: { background:"linear-gradient(135deg,#1e40af,#3b82f6)",color:"#fff",border:"none",borderRadius:10,padding:"10px 20px",cursor:"pointer",fontWeight:700,fontSize:14 },
  btnGhost:   { background:"#f1f5f9",color:"#475569",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 20px",cursor:"pointer",fontWeight:700,fontSize:14 },
};

// ── RECENT PATIENTS (localStorage) ───────────────────────────
const RECENT_KEY = "svault_recent_ids";
function getRecentIds() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)||"[]"); } catch { return []; }
}
function pushRecentId(id) {
  try {
    const ids = [id, ...getRecentIds().filter(x=>x!==id)].slice(0,3);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {}
}

// ── IMAGE COMPRESSION ─────────────────────────────────────────
const compressImage = (file) =>
  new Promise((resolve, reject) =>
    new Compressor(file, {
      quality:0.65, maxWidth:1920, maxHeight:1920,
      convertSize:500000, success:resolve, error:reject,
    })
  );

const safeName = (s) => (s||"Unknown").replace(/[\\/:*?"<>|]/g,"_").trim();

// ── FOLDER EXPORT ─────────────────────────────────────────────
async function writeFileToDir(rootHandle, pathParts, filename, blob) {
  let dir = rootHandle;
  for (const part of pathParts) dir = await dir.getDirectoryHandle(safeName(part), { create:true });
  const fh = await dir.getFileHandle(filename, { create:true });
  const w = await fh.createWritable();
  await w.write(blob); await w.close();
}

async function exportToFolder(patientsToExport, setStatus) {
  if (!("showDirectoryPicker" in window)) {
    alert("Use Chrome or Edge desktop for direct folder export."); return;
  }
  setStatus("picking");
  let rootHandle;
  try { rootHandle = await window.showDirectoryPicker({ mode:"readwrite" }); }
  catch { setStatus(null); return; }
  setStatus("exporting");
  let done=0, total=0;
  for (const p of patientsToExport)
    total += Object.values(p._photos||{}).reduce((s,a)=>s+a.length,0);
  for (const pat of patientsToExport) {
    const patFolder = `${safeName(pat.name)}_${safeName(pat.uhid)}`;
    const catFolder = safeName(pat.category||"Other");
    const info = ["PATIENT DETAILS","================",
      `Name: ${pat.name}`,`UHID: ${pat.uhid}`,`Age: ${pat.age}`,
      `Gender: ${pat.gender}`,`Category: ${pat.category}`,
      `Ward: ${pat.ward}`,`Bed: ${pat.bed_number}`,
      `Phone: ${pat.phone||""}`,
      `Diagnosis: ${pat.diagnosis}`,`Resident: ${pat.resident_name||""}`,
      `Exported: ${new Date().toLocaleString("en-IN")}`,
    ].join("\n");
    await writeFileToDir(rootHandle,[catFolder,patFolder],"patient_info.txt",
      new Blob([info],{type:"text/plain"}));
    for (const [phase, list] of Object.entries(pat._photos||{})) {
      const phLabel = PHASES[phase]?.label || phase;
      for (const photo of list) {
        try {
          const blob = await fetch(photo.url).then(r=>r.blob());
          const fname = photo.photo_label
            ? `${safeName(photo.photo_label)}_${photo.id.slice(0,6)}.jpg`
            : `${phLabel}_${photo.id.slice(0,8)}.jpg`;
          await writeFileToDir(rootHandle,[catFolder,patFolder,phLabel],fname,blob);
          done++; setStatus(`Exporting ${done}/${total} photos...`);
        } catch {}
      }
    }
  }
  setStatus("done"); setTimeout(()=>setStatus(null),3000);
}

// ── QR CODE (inline, no lib needed) ──────────────────────────
// Uses Google Chart API to render a QR code image
function QRCode({ value, size=160 }) {
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}&format=png&color=1e293b&bgcolor=ffffff&margin=8`;
  return (
    <img src={url} alt="QR Code" width={size} height={size}
      style={{ borderRadius:12, display:"block" }} loading="lazy" />
  );
}

// ── QR MODAL ──────────────────────────────────────────────────
function QRModal({ patient, onClose }) {
  const appUrl = window.location.origin;
  const deepLink = `${appUrl}/?patient=${patient.id}`;
  const printQR = () => {
    const win = window.open("","_blank");
    win.document.write(`<!DOCTYPE html><html><head><title>QR – ${patient.name}</title>
    <style>
      body{font-family:Arial,sans-serif;display:flex;flex-direction:column;align-items:center;
        justify-content:center;min-height:100vh;margin:0;background:#fff;padding:20px}
      .box{border:2px dashed #334155;border-radius:16px;padding:24px 32px;text-align:center;max-width:280px}
      h2{margin:0 0 4px;font-size:18px;color:#1e293b}
      p{margin:4px 0;font-size:13px;color:#64748b}
      img{margin:16px 0}
      .badge{display:inline-block;background:#1e40af;color:#fff;padding:3px 12px;border-radius:99px;
        font-size:12px;font-weight:800;margin-top:4px}
    </style></head><body>
    <div class="box">
      <h2>🏥 ${patient.name}</h2>
      <p>UHID: <b>${patient.uhid}</b></p>
      ${patient.ward ? `<p>Ward: ${patient.ward}${patient.bed_number ? " · Bed "+patient.bed_number : ""}</p>` : ""}
      <img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(deepLink)}&format=png&margin=8" width="200" height="200" />
      <div class="badge">${patient.category}</div>
      <p style="font-size:11px;margin-top:12px;color:#94a3b8">Scan to upload photos directly</p>
    </div>
    </body></html>`);
    win.document.close();
    win.onload = () => win.print();
  };
  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:340, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"14px 20px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0, color:"#fff", fontWeight:900, fontSize:16 }}>📲 Patient QR Code</p>
          <p style={{ margin:"2px 0 0", color:"#94a3b8", fontSize:12 }}>Scan to open patient directly on any phone</p>
        </div>
        <div style={{ padding:20, display:"flex", flexDirection:"column", alignItems:"center", gap:12 }}>
          <div style={{ background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:14, padding:16, textAlign:"center" }}>
            <QRCode value={deepLink} size={180} />
            <p style={{ margin:"10px 0 2px", fontWeight:900, color:"#1e293b", fontSize:15 }}>{patient.name}</p>
            <p style={{ margin:0, fontSize:12, color:"#64748b" }}>UHID: {patient.uhid}</p>
            {patient.bed_number && <p style={{ margin:0, fontSize:12, color:"#64748b" }}>Bed {patient.bed_number}{patient.ward ? " · "+patient.ward : ""}</p>}
            <span style={{ display:"inline-block", marginTop:6, background:catColors[patient.category]||"#94a3b8",
              color:"#fff", padding:"2px 12px", borderRadius:99, fontSize:11, fontWeight:800 }}>
              {patient.category}
            </span>
          </div>
          <p style={{ margin:0, fontSize:11, color:"#94a3b8", textAlign:"center", lineHeight:1.5 }}>
            💡 Print this and stick on the patient's case file.<br/>
            Scan on any phone → opens upload page directly.
          </p>
          <div style={{ display:"flex", gap:8, width:"100%" }}>
            <button style={{ ...S.btnPrimary, flex:1 }} onClick={printQR}>🖨️ Print QR</button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PWA INSTALL BANNER ────────────────────────────────────────
function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if already installed
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || window.navigator.standalone === true;
    if (isStandalone) return;
    try { if (localStorage.getItem("pwa_dismissed")) return; } catch {}

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // iOS Safari: no beforeinstallprompt, show manual instructions
  const [showIOS, setShowIOS] = useState(false);
  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isStandalone = window.navigator.standalone === true;
    try { if (localStorage.getItem("pwa_dismissed")) return; } catch {}
    if (isIOS && !isStandalone) setShowIOS(true);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setShow(false);
    if (outcome === "accepted") {
      try { localStorage.setItem("pwa_dismissed","1"); } catch {}
    }
  };

  const dismiss = () => {
    setShow(false); setShowIOS(false); setDismissed(true);
    try { localStorage.setItem("pwa_dismissed","1"); } catch {}
  };

  if (dismissed) return null;

  if (show) return (
    <div style={{ background:"linear-gradient(135deg,#1e40af,#3b82f6)", padding:"12px 16px",
      display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
      <span style={{ fontSize:22 }}>📲</span>
      <div style={{ flex:1, minWidth:180 }}>
        <p style={{ margin:0, color:"#fff", fontWeight:800, fontSize:13 }}>Install Surgical Photo Vault</p>
        <p style={{ margin:0, color:"#bfdbfe", fontSize:12 }}>Add to home screen for one-tap access</p>
      </div>
      <button onClick={install}
        style={{ background:"#fff", color:"#1e40af", border:"none", borderRadius:10,
          padding:"8px 16px", cursor:"pointer", fontWeight:800, fontSize:13, flexShrink:0 }}>
        Install App
      </button>
      <button onClick={dismiss}
        style={{ background:"rgba(255,255,255,0.15)", color:"#fff", border:"none",
          borderRadius:8, padding:"8px 12px", cursor:"pointer", fontWeight:700, fontSize:13 }}>
        ✕
      </button>
    </div>
  );

  if (showIOS) return (
    <div style={{ background:"#1e293b", padding:"12px 16px",
      display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
      <span style={{ fontSize:22 }}>📲</span>
      <div style={{ flex:1, minWidth:180 }}>
        <p style={{ margin:0, color:"#fff", fontWeight:800, fontSize:13 }}>Add to Home Screen (iOS)</p>
        <p style={{ margin:0, color:"#94a3b8", fontSize:12 }}>
          Tap <b style={{ color:"#fff" }}>Share</b> → <b style={{ color:"#fff" }}>Add to Home Screen</b> for app-like access
        </p>
      </div>
      <button onClick={dismiss}
        style={{ background:"rgba(255,255,255,0.1)", color:"#fff", border:"none",
          borderRadius:8, padding:"8px 12px", cursor:"pointer", fontWeight:700, fontSize:13 }}>
        ✕
      </button>
    </div>
  );

  return null;
}

// ── QUICK UPLOAD FAB ──────────────────────────────────────────
// Photo FIRST, then patient picker — matches how residents actually work
function QuickUploadFAB({ patients, onUploaded }) {
  const [step, setStep]         = useState(null); // null | "phase" | "patient" | "uploading"
  const [phase, setPhase]       = useState("postop");
  const [pendingFiles, setPendingFiles] = useState(null);
  const [patSearch, setPatSearch]       = useState("");
  const [caption, setCaption]           = useState("");
  const [targetPatient, setTargetPatient] = useState(null);
  const [progress, setProgress] = useState("");
  const cameraRef = useRef();
  const galleryRef = useRef();

  const filteredPats = patients.filter(p => {
    const q = patSearch.toLowerCase();
    return p.name?.toLowerCase().includes(q)
      || p.uhid?.toLowerCase().includes(q)
      || p.bed_number?.toLowerCase().includes(q);
  }).slice(0,8);

  const handleFiles = (files) => {
    if (!files?.length) return;
    setPendingFiles(files);
    setStep("patient");
  };

  const doUpload = async () => {
    if (!targetPatient || !pendingFiles?.length) return;
    setStep("uploading");
    for (const file of Array.from(pendingFiles)) {
      try {
        setProgress(`Uploading ${file.name}...`);
        const compressed = await compressImage(file);
        const ext = compressed.type === "image/jpeg" ? "jpg" : "png";
        const path = `${targetPatient.id}/${phase}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: e1 } = await supabase.storage.from("patient-photos")
          .upload(path, compressed, { contentType: compressed.type });
        if (e1) throw e1;
        await supabase.from("patient_photos").insert([{
          patient_id:   targetPatient.id,
          phase,
          storage_path: path,
          file_name:    file.name,
          photo_label:  caption || null,
        }]);
        pushRecentId(targetPatient.id);
      } catch (e) { alert("Upload error: " + e.message); }
    }
    setProgress("");
    setStep("done");
    onUploaded();
    setTimeout(() => { setStep(null); setPendingFiles(null);
      setTargetPatient(null); setCaption(""); setPatSearch(""); }, 2000);
  };

  const reset = () => { setStep(null); setPendingFiles(null);
    setTargetPatient(null); setCaption(""); setPatSearch(""); };

  return (
    <>
      {/* Hidden file inputs */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" multiple
        style={{ display:"none" }} onChange={e=>handleFiles(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple
        style={{ display:"none" }} onChange={e=>handleFiles(e.target.files)} />

      {/* FAB */}
      <div style={{ position:"fixed", bottom:24, right:20, zIndex:300, display:"flex",
        flexDirection:"column", alignItems:"flex-end", gap:10 }}>

        {/* Phase selector mini menu (shown on first tap) */}
        {step === "phase" && (
          <div style={{ background:"#fff", borderRadius:16, padding:12,
            boxShadow:"0 8px 32px rgba(0,0,0,0.2)", display:"flex", flexDirection:"column", gap:8, minWidth:200 }}>
            <p style={{ margin:"0 0 4px", fontWeight:900, color:"#1e293b", fontSize:13 }}>
              📷 Quick Upload — Select Phase
            </p>
            {Object.entries(PHASES).map(([key,info])=>(
              <button key={key}
                onClick={()=>{ setPhase(key); }}
                style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px",
                  borderRadius:10, border:`2px solid ${phase===key?info.color:"#e2e8f0"}`,
                  background:phase===key?info.bg:"#f8fafc", cursor:"pointer",
                  fontWeight:800, color:phase===key?info.color:"#64748b", fontSize:13 }}>
                <span>{info.icon}</span> {info.label}
              </button>
            ))}
            <div style={{ display:"flex", gap:6, marginTop:4 }}>
              <button style={{ ...S.btnPrimary, flex:1, padding:"9px", fontSize:13 }}
                onClick={()=>cameraRef.current.click()}>📷 Camera</button>
              <button style={{ ...S.btnGhost, flex:1, padding:"9px", fontSize:13 }}
                onClick={()=>galleryRef.current.click()}>🖼️ Gallery</button>
            </div>
            <button onClick={reset}
              style={{ background:"none", border:"none", color:"#94a3b8", cursor:"pointer", fontSize:12, marginTop:-4 }}>
              Cancel
            </button>
          </div>
        )}

        {/* Patient picker */}
        {step === "patient" && (
          <div style={{ background:"#fff", borderRadius:16, padding:16,
            boxShadow:"0 8px 32px rgba(0,0,0,0.2)", width:"min(340px,90vw)" }}>
            <p style={{ margin:"0 0 8px", fontWeight:900, color:"#1e293b", fontSize:14 }}>
              👤 Which patient? ({pendingFiles?.length} photo{pendingFiles?.length!==1?"s":""} ready)
            </p>

            {/* Caption input */}
            <input style={{ ...S.input, marginBottom:8 }}
              value={caption} placeholder="Caption (optional)"
              onChange={e=>setCaption(e.target.value)} />

            {/* Search */}
            <input style={{ ...S.input, marginBottom:8 }}
              value={patSearch} placeholder="🔍 Search name, UHID, bed..."
              onChange={e=>setPatSearch(e.target.value)} autoFocus />

            <div style={{ maxHeight:220, overflowY:"auto", display:"flex", flexDirection:"column", gap:6 }}>
              {filteredPats.map(p=>(
                <button key={p.id}
                  onClick={()=>setTargetPatient(p)}
                  style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px",
                    borderRadius:10, border:`2px solid ${targetPatient?.id===p.id?catColors[p.category]||"#3b82f6":"#e2e8f0"}`,
                    background:targetPatient?.id===p.id?"#f0f9ff":"#f8fafc",
                    cursor:"pointer", textAlign:"left" }}>
                  <div style={{ width:10, height:10, borderRadius:"50%", flexShrink:0,
                    background:catColors[p.category]||"#94a3b8" }} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:13,
                      whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.name}</p>
                    <p style={{ margin:0, color:"#94a3b8", fontSize:11 }}>
                      {p.uhid}{p.bed_number ? " · Bed "+p.bed_number : ""}
                    </p>
                  </div>
                  {targetPatient?.id===p.id && <span style={{ color:"#3b82f6", fontWeight:900 }}>✓</span>}
                </button>
              ))}
              {filteredPats.length===0 && (
                <p style={{ margin:0, color:"#94a3b8", fontSize:13, textAlign:"center", padding:12 }}>
                  No patients found
                </p>
              )}
            </div>

            <div style={{ display:"flex", gap:8, marginTop:10 }}>
              <button style={{ ...S.btnPrimary, flex:2, padding:"10px",
                opacity:!targetPatient?0.5:1 }}
                disabled={!targetPatient} onClick={doUpload}>
                ⬆️ Upload to {targetPatient?.name || "Patient"}
              </button>
              <button style={{ ...S.btnGhost, flex:1, padding:"10px" }} onClick={reset}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Uploading state */}
        {step === "uploading" && (
          <div style={{ background:"#1e293b", borderRadius:14, padding:"12px 18px",
            boxShadow:"0 8px 24px rgba(0,0,0,0.3)", color:"#fff", fontSize:13, fontWeight:700 }}>
            ⏳ {progress || "Uploading..."}
          </div>
        )}

        {/* Done state */}
        {step === "done" && (
          <div style={{ background:"#059669", borderRadius:14, padding:"12px 18px",
            boxShadow:"0 8px 24px rgba(0,0,0,0.3)", color:"#fff", fontSize:13, fontWeight:700 }}>
            ✅ Photos uploaded!
          </div>
        )}

        {/* Main FAB button */}
        <button
          onClick={()=>setStep(step==="phase"?null:"phase")}
          style={{ width:58, height:58, borderRadius:"50%",
            background:"linear-gradient(135deg,#1e40af,#3b82f6)",
            border:"none", color:"#fff", fontSize:26, cursor:"pointer",
            boxShadow:"0 6px 20px rgba(59,130,246,0.5)",
            display:"flex", alignItems:"center", justifyContent:"center",
            transition:"transform 0.2s, box-shadow 0.2s",
            transform: step==="phase" ? "rotate(45deg)" : "none" }}>
          📷
        </button>
      </div>
    </>
  );
}

// ── LOGBOOK EXPORT ────────────────────────────────────────────
function generateLogbookHTML(residentName, patients, outcomes) {
  const catCount = {};
  patients.forEach(p => { catCount[p.category] = (catCount[p.category]||0)+1; });

  const rows = patients.map((p, i) => {
    const oc = outcomes[p.id];
    return `<tr>
      <td>${i+1}</td>
      <td>${p.name||""}</td>
      <td>${p.uhid||""}</td>
      <td>${p.age||""}${p.gender?" / "+p.gender[0]:""}</td>
      <td>${p.diagnosis||""}</td>
      <td><span class="cat-badge" style="background:${catColors[p.category]||"#94a3b8"}">${p.category||""}</span></td>
      <td>${p.ward||""}${p.bed_number?" · Bed "+p.bed_number:""}</td>
      <td>${oc?`<span class="oc-badge oc-${(oc.overall_outcome||"").toLowerCase()}">${oc.overall_outcome}</span>`:"<span style='color:#94a3b8'>—</span>"}</td>
      <td>${oc?.vss_total!=null&&oc.vss_total>0?oc.vss_total+"/13":"—"}</td>
      <td>${oc?.complication&&oc.complication!=="None"?`<span style="color:#dc2626;font-weight:700">${oc.complication}</span>`:"None"}</td>
    </tr>`;
  }).join("");

  const summaryRows = Object.entries(catCount).sort((a,b)=>b[1]-a[1]).map(([cat,n])=>
    `<tr><td>${cat}</td><td><b>${n}</b></td><td>${((n/patients.length)*100).toFixed(1)}%</td></tr>`
  ).join("");

  const totalWithOutcome = Object.values(outcomes).length;
  const goodOutcomes = Object.values(outcomes).filter(o=>["Excellent","Good"].includes(o.overall_outcome)).length;
  const complications = Object.values(outcomes).filter(o=>o.complication&&o.complication!=="None").length;

  return `<!DOCTYPE html><html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Surgical Logbook — ${residentName}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',Arial,sans-serif;background:#f8fafc;color:#1e293b;font-size:13px}
.page{max-width:1100px;margin:0 auto;padding:32px 24px}
.header{background:linear-gradient(135deg,#0f172a,#1e3a8a);border-radius:16px;padding:28px 32px;margin-bottom:24px;color:#fff;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px}
.header h1{font-size:24px;font-weight:900;margin-bottom:4px}
.header p{color:#93c5fd;font-size:13px}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-bottom:24px}
.kpi{background:#fff;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,.06);text-align:center;border-top:3px solid var(--c)}
.kpi .num{font-size:28px;font-weight:900;color:var(--c)}
.kpi .lbl{font-size:11px;color:#94a3b8;font-weight:700;margin-top:4px;text-transform:uppercase;letter-spacing:.05em}
.section-title{font-size:15px;font-weight:900;color:#1e293b;margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.06)}
th{background:#f1f5f9;color:#475569;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;padding:10px 12px;text-align:left}
td{padding:9px 12px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
tr:last-child td{border-bottom:none}
.logbook-wrap{overflow-x:auto;margin-bottom:24px}
.logbook-wrap table{min-width:900px}
.cat-badge{display:inline-block;padding:2px 10px;border-radius:99px;color:#fff;font-size:11px;font-weight:800}
.oc-badge{display:inline-block;padding:2px 10px;border-radius:99px;font-size:11px;font-weight:800;color:#fff}
.oc-excellent{background:#059669}.oc-good{background:#3b82f6}.oc-fair{background:#d97706}.oc-poor{background:#ef4444}.oc-complication{background:#7c3aed}
@media print{body{background:#fff}.page{padding:16px}table{box-shadow:none}tr{page-break-inside:avoid}}
</style></head><body><div class="page">
<div class="header">
  <div><h1>📋 Surgical Logbook</h1><p>Department of Plastic &amp; Reconstructive Surgery</p>
  <p style="margin-top:8px;font-size:15px;font-weight:800;color:#fff">Dr. ${residentName}</p></div>
  <div style="text-align:right">
    <p style="font-weight:800;font-size:14px;color:#fff">MCh Plastic Surgery</p>
    <p>Generated: ${new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}</p>
    <p>Total Cases: <b style="color:#fff">${patients.length}</b></p>
  </div>
</div>
<div class="kpi-grid">
  <div class="kpi" style="--c:#6366f1"><div class="num">${patients.length}</div><div class="lbl">Total Cases</div></div>
  <div class="kpi" style="--c:#3b82f6"><div class="num">${Object.keys(catCount).length}</div><div class="lbl">Categories</div></div>
  <div class="kpi" style="--c:#059669"><div class="num">${totalWithOutcome>0?Math.round((goodOutcomes/totalWithOutcome)*100)+"%":"—"}</div><div class="lbl">Good/Excellent</div></div>
  <div class="kpi" style="--c:#ef4444"><div class="num">${complications}</div><div class="lbl">Complications</div></div>
  <div class="kpi" style="--c:#d97706"><div class="num">${totalWithOutcome}</div><div class="lbl">Outcomes Recorded</div></div>
</div>
<div class="two-col">
  <div><p class="section-title">📊 Case Distribution</p>
    <table><thead><tr><th>Category</th><th>Cases</th><th>%</th></tr></thead><tbody>${summaryRows}</tbody></table>
  </div>
  <div><p class="section-title">📈 Outcome Summary</p>
    <table><thead><tr><th>Outcome</th><th>Count</th></tr></thead><tbody>
      ${["Excellent","Good","Fair","Poor","Complication"].map(o=>{
        const n=Object.values(outcomes).filter(x=>x.overall_outcome===o).length;
        return n>0?`<tr><td>${o}</td><td><b>${n}</b></td></tr>`:"";
      }).join("")}
      ${totalWithOutcome===0?"<tr><td colspan='2' style='color:#94a3b8;text-align:center'>No outcomes recorded</td></tr>":""}
    </tbody></table>
  </div>
</div>
<p class="section-title">📝 Case Log</p>
<div class="logbook-wrap"><table>
  <thead><tr><th>#</th><th>Patient</th><th>UHID</th><th>Age/Sex</th><th>Diagnosis</th><th>Category</th><th>Ward/Bed</th><th>Outcome</th><th>VSS</th><th>Complication</th></tr></thead>
  <tbody>${rows}</tbody>
</table></div>
<p style="text-align:center;color:#94a3b8;font-size:11px;margin-top:8px">Generated from Surgical Photo Vault · ${new Date().toLocaleString("en-IN")}</p>
</div></body></html>`;
}

function LogbookModal({ patients, onClose }) {
  const [residentFilter, setResidentFilter] = useState("All");
  const [generating, setGenerating]         = useState(false);

  const residents = ["All", ...Array.from(new Set(
    patients.map(p=>p.resident_name).filter(Boolean)
  )).sort()];

  const filtered = residentFilter==="All"
    ? patients
    : patients.filter(p=>p.resident_name===residentFilter);

  const getOutcomes = async () => {
    const ids = filtered.map(p=>p.id);
    const outcomes = {};
    const { data } = await supabase.from("patient_outcomes").select("*").in("patient_id",ids);
    (data||[]).forEach(o=>{ outcomes[o.patient_id]=o; });
    return outcomes;
  };

  const exportLogbook = async () => {
    if (!filtered.length) return alert("No cases.");
    setGenerating(true);
    const outcomes = await getOutcomes();
    const resName = residentFilter==="All" ? "All Residents" : residentFilter;
    const html = generateLogbookHTML(resName, filtered, outcomes);
    const blob = new Blob([html],{type:"text/html"});
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href=url; a.download=`Logbook_${safeName(resName)}_${new Date().toLocaleDateString("en-IN").replace(/\//g,"-")}.html`;
    a.click(); URL.revokeObjectURL(url);
    setGenerating(false);
  };

  const printLogbook = async () => {
    if (!filtered.length) return alert("No cases.");
    setGenerating(true);
    const outcomes = await getOutcomes();
    const resName = residentFilter==="All" ? "All Residents" : residentFilter;
    const html = generateLogbookHTML(resName, filtered, outcomes);
    const win = window.open("","_blank");
    win.document.write(html); win.document.close();
    win.onload = ()=>win.print();
    setGenerating(false);
  };

  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:500, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#0f172a,#312e81)", padding:"16px 24px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0, color:"#fff", fontWeight:900, fontSize:16 }}>📋 Resident Logbook</p>
          <p style={{ margin:"2px 0 0", color:"#a5b4fc", fontSize:12 }}>Exportable HTML → Print → Save as PDF</p>
        </div>
        <div style={{ padding:20 }}>
          <div style={{ marginBottom:16 }}>
            <label style={S.label}>Select Resident</label>
            <select style={S.input} value={residentFilter} onChange={e=>setResidentFilter(e.target.value)}>
              {residents.map(r=>(
                <option key={r} value={r}>
                  {r==="All" ? `All Residents (${patients.length} cases)` : `Dr. ${r} (${patients.filter(p=>p.resident_name===r).length} cases)`}
                </option>
              ))}
            </select>
          </div>
          {/* Category breakdown preview */}
          {filtered.length > 0 && (
            <div style={{ background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:12, padding:14, marginBottom:16 }}>
              <p style={{ margin:"0 0 10px", fontWeight:800, color:"#1e293b", fontSize:13 }}>
                {filtered.length} cases across {new Set(filtered.map(p=>p.category)).size} categories
              </p>
              {Object.entries(
                filtered.reduce((acc,p)=>{ acc[p.category]=(acc[p.category]||0)+1; return acc; },{})
              ).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([cat,n])=>(
                <div key={cat} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                  <div style={{ width:10, height:10, borderRadius:"50%", background:catColors[cat]||"#94a3b8", flexShrink:0 }} />
                  <div style={{ flex:1, background:"#f1f5f9", borderRadius:99, height:6, overflow:"hidden" }}>
                    <div style={{ width:`${(n/filtered.length)*100}%`, height:"100%", background:catColors[cat]||"#94a3b8", borderRadius:99 }} />
                  </div>
                  <span style={{ fontSize:11, color:"#475569", fontWeight:700, minWidth:80 }}>{cat} ({n})</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ background:"#eff6ff", border:"1px solid #bfdbfe", borderRadius:10, padding:"10px 14px", marginBottom:16, fontSize:12, color:"#1d4ed8" }}>
            💡 Download as <b>HTML</b> → open in Chrome → <b>Ctrl+P → Save as PDF</b> for submission
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <button style={{ ...S.btnPrimary, flex:2 }} onClick={exportLogbook} disabled={generating||!filtered.length}>
              {generating?"Generating...":"⬇️ Download Logbook"}
            </button>
            <button style={{ background:"#7c3aed",color:"#fff",border:"none",borderRadius:10,padding:"10px 16px",cursor:"pointer",fontWeight:700,fontSize:14,flex:1 }}
              onClick={printLogbook} disabled={generating||!filtered.length}>🖨️ Print</button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── OUTCOME MODAL ─────────────────────────────────────────────
function OutcomeModal({ patientId, existing, onClose, onSaved }) {
  const [f, setF] = useState(existing || {
    overall_outcome:"Good", flap_status:"N/A", graft_take:"N/A",
    wound_healing:"Primary", complication:"None", complication_notes:"",
    vss_vascularity:0, vss_pliability:0, vss_pigmentation:0, vss_height:0,
  });
  const [saving, setSaving] = useState(false);
  const vssTotal = (parseInt(f.vss_vascularity)||0)+(parseInt(f.vss_pliability)||0)
                 +(parseInt(f.vss_pigmentation)||0)+(parseInt(f.vss_height)||0);
  const vssColor = vssTotal<=4?"#059669":vssTotal<=9?"#d97706":"#dc2626";

  const save = async () => {
    setSaving(true);
    const payload = { ...f, patient_id:patientId, vss_total:vssTotal };
    const { error } = existing?.id
      ? await supabase.from("patient_outcomes").update(payload).eq("id",existing.id)
      : await supabase.from("patient_outcomes").insert([payload]);
    setSaving(false);
    if (error) return alert(error.message);
    onSaved(); onClose();
  };

  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:480, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#0f172a,#1e3a8a)", padding:"16px 24px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0,color:"#fff",fontWeight:900,fontSize:16 }}>📊 Outcome Scoring</p>
          <p style={{ margin:"2px 0 0",color:"#93c5fd",fontSize:12 }}>Record clinical outcome and VSS scar score</p>
        </div>
        <div style={{ padding:20, overflowY:"auto", maxHeight:"75vh" }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
            {[
              ["overall_outcome","Overall Outcome",["Excellent","Good","Fair","Poor","Complication"]],
              ["wound_healing","Wound Healing",["Primary","Delayed","Partial","Dehisced"]],
              ["flap_status","Flap Status",["N/A","Total survival","Partial loss","Total loss","Venous congestion","Arterial insufficiency"]],
              ["graft_take","Graft Take",["N/A",">95%","75-95%","50-75%","<50%","Failed"]],
              ["complication","Complication",["None","SSI","Haematoma","Seroma","Flap failure","Partial graft loss","Total graft loss","Wound dehiscence","Other"]],
            ].map(([key,lbl,opts])=>(
              <div key={key}>
                <label style={S.label}>{lbl}</label>
                <select style={S.input} value={f[key]} onChange={e=>setF({...f,[key]:e.target.value})}>
                  {opts.map(o=><option key={o}>{o}</option>)}
                </select>
              </div>
            ))}
            <div>
              <label style={S.label}>Complication Notes</label>
              <input style={S.input} value={f.complication_notes||""} placeholder="Details..."
                onChange={e=>setF({...f,complication_notes:e.target.value})} />
            </div>
          </div>
          <div style={{ background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:12, padding:14, marginBottom:16 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:14 }}>Vancouver Scar Scale (VSS)</p>
              <div>
                <span style={{ fontSize:24, fontWeight:900, color:vssColor }}>{vssTotal}</span>
                <span style={{ color:"#94a3b8", fontSize:13 }}>/13 · </span>
                <span style={{ color:vssColor, fontWeight:700, fontSize:13 }}>{vssTotal<=4?"Mild":vssTotal<=9?"Moderate":"Severe"}</span>
              </div>
            </div>
            {[
              {key:"vss_vascularity",label:"Vascularity",opts:["0 – Normal","1 – Pink","2 – Red","3 – Purple"]},
              {key:"vss_pliability",label:"Pliability",opts:["0 – Normal","1 – Supple","2 – Yielding","3 – Firm","4 – Banding","5 – Contracture"]},
              {key:"vss_pigmentation",label:"Pigmentation",opts:["0 – Normal","1 – Hypopigmentation","2 – Mixed","3 – Hyperpigmentation"]},
              {key:"vss_height",label:"Height",opts:["0 – Flat","1 – <2mm","2 – 2-5mm","3 – >5mm"]},
            ].map(({key,label,opts})=>(
              <div key={key} style={{ marginBottom:10 }}>
                <label style={S.label}>{label}</label>
                <select style={S.input} value={f[key]} onChange={e=>setF({...f,[key]:parseInt(e.target.value)})}>
                  {opts.map((o,i)=><option key={i} value={i}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button style={{ ...S.btnPrimary, flex:1 }} onClick={save} disabled={saving}>{saving?"Saving...":"Save Outcome"}</button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SIDE BY SIDE VIEWER ───────────────────────────────────────
function SideBySideViewer({ allPhotos, onClose }) {
  const [left, setLeft]   = useState(0);
  const [right, setRight] = useState(Math.min(1, allPhotos.length - 1));
  if (allPhotos.length < 2) return (
    <div style={S.overlay}>
      <div style={{ background:"#fff", borderRadius:16, padding:32, textAlign:"center" }}>
        <p style={{ color:"#64748b" }}>Need at least 2 photos to compare.</p>
        <button style={S.btnPrimary} onClick={onClose}>Close</button>
      </div>
    </div>
  );
  return (
    <div style={{ ...S.overlay, background:"rgba(0,0,0,0.95)", flexDirection:"column", padding:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", width:"100%", maxWidth:920, marginBottom:12 }}>
        <p style={{ margin:0, color:"#fff", fontWeight:800, fontSize:16 }}>🔍 Side-by-Side Comparison</p>
        <button onClick={onClose} style={{ background:"rgba(255,255,255,0.15)", border:"none", color:"#fff", borderRadius:8, padding:"6px 14px", cursor:"pointer", fontWeight:700 }}>✕ Close</button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, width:"100%", maxWidth:920 }}>
        {[{idx:left,set:setLeft},{idx:right,set:setRight}].map(({idx,set},col)=>(
          <div key={col}>
            <select style={{ ...S.input, marginBottom:8, background:"rgba(255,255,255,0.08)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff" }}
              value={idx} onChange={e=>set(parseInt(e.target.value))}>
              {allPhotos.map((p,i)=>(
                <option key={p.id} value={i} style={{ color:"#000" }}>
                  {PHASES[p.phase]?.label}{p.photo_label?` · ${p.photo_label}`:""} · {new Date(p.uploaded_at).toLocaleDateString("en-IN")}
                </option>
              ))}
            </select>
            <img src={allPhotos[idx]?.url} alt=""
              style={{ width:"100%", borderRadius:12, maxHeight:"55vh", objectFit:"contain", background:"#111" }} />
            <p style={{ margin:"6px 0 0", color:"#94a3b8", fontSize:12, textAlign:"center" }}>
              {PHASES[allPhotos[idx]?.phase]?.label}{allPhotos[idx]?.photo_label?` · ${allPhotos[idx].photo_label}`:""}
              {" · "}{new Date(allPhotos[idx]?.uploaded_at).toLocaleDateString("en-IN")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PATIENT MODAL ─────────────────────────────────────────────
function PatientModal({ onClose, onSaved, existing, residentList }) {
  const blank = { name:"", uhid:"", age:"", gender:"Male", diagnosis:"",
    ward:"", bed_number:"", category:"Burns", resident_name:"", phone:"" };
  const [f, setF]       = useState(existing ? { ...existing } : blank);
  const [saving, setSaving] = useState(false);
  const [customResident, setCustomResident] = useState(false);

  const handleResidentChange = (val) => {
    if (val === "__new__") { setCustomResident(true); setF({...f,resident_name:""}); }
    else { setCustomResident(false); setF({...f,resident_name:val}); }
  };

  const save = async () => {
    if (!f.name.trim() || !f.uhid.trim()) return alert("Name and UHID required");
    setSaving(true);
    const { id, ...rest } = f;
    const payload = { ...rest, age: f.age===""||f.age===null ? null : parseInt(f.age,10) };
    let data, error;
    if (existing) {
      ({ data, error } = await supabase.from("patients").update(payload).eq("id",existing.id).select().single());
    } else {
      ({ data, error } = await supabase.from("patients").insert([payload]).select().single());
    }
    setSaving(false);
    if (error) return alert(error.message);
    onSaved(data); onClose();
  };

  const dropdownValue = customResident ? "__new__"
    : (residentList.includes(f.resident_name) ? f.resident_name : (f.resident_name ? "__new__" : ""));

  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:480, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#1e40af,#3b82f6)", padding:"16px 24px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0,color:"#fff",fontWeight:900,fontSize:16 }}>{existing?"✏️ Edit Patient":"➕ New Patient"}</p>
        </div>
        <div style={{ padding:20 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            {[["name","Full Name *"],["uhid","UHID / MRD *"]].map(([k,lbl])=>(
              <div key={k}><label style={S.label}>{lbl}</label>
                <input style={S.input} value={f[k]||""} placeholder={lbl} onChange={e=>setF({...f,[k]:e.target.value})} />
              </div>
            ))}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <div><label style={S.label}>Age</label>
              <input style={S.input} value={f.age||""} placeholder="Age" onChange={e=>setF({...f,age:e.target.value})} /></div>
            <div><label style={S.label}>Gender</label>
              <select style={S.input} value={f.gender} onChange={e=>setF({...f,gender:e.target.value})}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select></div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <div><label style={S.label}>Phone Number</label>
              <input style={S.input} value={f.phone||""} placeholder="Patient phone" type="tel"
                onChange={e=>setF({...f,phone:e.target.value})} /></div>
            <div><label style={S.label}>Bed No</label>
              <input style={S.input} value={f.bed_number||""} placeholder="Bed No"
                onChange={e=>setF({...f,bed_number:e.target.value})} /></div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <div><label style={S.label}>Ward</label>
              <input style={S.input} value={f.ward||""} placeholder="Ward"
                onChange={e=>setF({...f,ward:e.target.value})} /></div>
            <div><label style={S.label}>Category</label>
              <select style={S.input} value={f.category} onChange={e=>setF({...f,category:e.target.value})}>
                {CATEGORIES.map(c=><option key={c}>{c}</option>)}
              </select></div>
          </div>
          <div style={{ marginBottom:10 }}>
            <label style={S.label}>Resident Name</label>
            {residentList.length > 0 ? (
              <>
                <select style={{ ...S.input, marginBottom:customResident?8:0 }}
                  value={dropdownValue} onChange={e=>handleResidentChange(e.target.value)}>
                  <option value="">— Select Resident —</option>
                  {residentList.map(r=><option key={r} value={r}>Dr. {r}</option>)}
                  <option value="__new__">➕ Add new resident...</option>
                </select>
                {customResident && (
                  <input style={S.input} value={f.resident_name||""} placeholder="New resident name (without Dr.)"
                    autoFocus onChange={e=>setF({...f,resident_name:e.target.value})} />
                )}
              </>
            ) : (
              <input style={S.input} value={f.resident_name||""} placeholder="Resident name"
                onChange={e=>setF({...f,resident_name:e.target.value})} />
            )}
          </div>
          <div style={{ marginBottom:20 }}>
            <label style={S.label}>Diagnosis / Procedure</label>
            <input style={S.input} value={f.diagnosis||""} placeholder="e.g. Post-burn contracture release"
              onChange={e=>setF({...f,diagnosis:e.target.value})} />
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button style={{ ...S.btnPrimary, flex:1 }} onClick={save} disabled={saving}>
              {saving?"Saving...":existing?"Update":"Save Patient"}
            </button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CAPTION MODAL ─────────────────────────────────────────────
function CaptionModal({ onConfirm, onSkip }) {
  const [caption, setCaption] = useState("");
  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:360, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"14px 20px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0,color:"#fff",fontWeight:900,fontSize:15 }}>🏷️ Add Caption</p>
          <p style={{ margin:"2px 0 0",color:"#94a3b8",fontSize:12 }}>Optional label for this photo</p>
        </div>
        <div style={{ padding:20 }}>
          <label style={S.label}>Caption (optional)</label>
          <input style={{ ...S.input, marginBottom:16 }} value={caption}
            placeholder="e.g. Day 5 graft take, Flap inset..." autoFocus
            onChange={e=>setCaption(e.target.value)}
            onKeyDown={e=>{ if(e.key==="Enter") onConfirm(caption); }} />
          <div style={{ display:"flex", gap:8 }}>
            <button style={{ ...S.btnPrimary, flex:2 }} onClick={()=>onConfirm(caption)}>✓ Upload</button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onSkip}>Skip</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PHASE UPLOAD PANEL ────────────────────────────────────────
function PhaseUploadPanel({ phase, patientId, photos, onUploaded }) {
  const [uploading, setUploading]       = useState(false);
  const [pendingFiles, setPendingFiles] = useState(null);
  const [showCaption, setShowCaption]   = useState(false);
  const cameraRef  = useRef();
  const galleryRef = useRef();
  const phaseInfo  = PHASES[phase];

  const doUpload = async (files, caption) => {
    setUploading(true);
    for (const file of Array.from(files)) {
      try {
        const compressed = await compressImage(file);
        const ext = compressed.type==="image/jpeg"?"jpg":"png";
        const path = `${patientId}/${phase}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error:e1 } = await supabase.storage.from("patient-photos")
          .upload(path, compressed, { contentType:compressed.type });
        if (e1) throw e1;
        await supabase.from("patient_photos").insert([{
          patient_id: patientId, phase, storage_path:path,
          file_name: file.name, photo_label: caption||null,
        }]);
      } catch(e) { alert("Upload error: "+e.message); }
    }
    setUploading(false); onUploaded();
  };

  const handleFiles = (files) => {
    if (!files?.length) return;
    setPendingFiles(files); setShowCaption(true);
  };

  const deletePhoto = async (p) => {
    await supabase.storage.from("patient-photos").remove([p.storage_path]);
    await supabase.from("patient_photos").delete().eq("id",p.id);
    onUploaded();
  };

  return (
    <>
      {showCaption && <CaptionModal
        onConfirm={(cap)=>{ setShowCaption(false); doUpload(pendingFiles,cap); setPendingFiles(null); }}
        onSkip={()=>{ setShowCaption(false); doUpload(pendingFiles,""); setPendingFiles(null); }} />}
      <div style={{ background:"#fff", borderRadius:16, padding:16, marginBottom:12,
        boxShadow:"0 2px 8px rgba(0,0,0,0.06)", borderTop:`3px solid ${phaseInfo.color}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:18 }}>{phaseInfo.icon}</span>
            <div>
              <p style={{ margin:0, fontWeight:900, color:"#1e293b", fontSize:15 }}>{phaseInfo.label}</p>
              <p style={{ margin:0, color:"#94a3b8", fontSize:12 }}>{photos.length} photo{photos.length!==1?"s":""}</p>
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" multiple
              style={{ display:"none" }} onChange={e=>handleFiles(e.target.files)} />
            <input ref={galleryRef} type="file" accept="image/*" multiple
              style={{ display:"none" }} onChange={e=>handleFiles(e.target.files)} />
            <button style={{ background:phaseInfo.color, color:"#fff", border:"none", borderRadius:10,
              padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13, opacity:uploading?0.6:1 }}
              onClick={()=>cameraRef.current.click()} disabled={uploading}>📷 Camera</button>
            <button style={{ background:"#f1f5f9", color:"#475569",
              border:`1.5px solid ${phaseInfo.color}33`, borderRadius:10,
              padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13, opacity:uploading?0.6:1 }}
              onClick={()=>galleryRef.current.click()} disabled={uploading}>🖼️ Gallery</button>
          </div>
        </div>
        {uploading && (
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px",
            background:phaseInfo.bg, borderRadius:10, marginBottom:10 }}>
            <span style={{ fontSize:16 }}>⏳</span>
            <span style={{ color:phaseInfo.color, fontWeight:700, fontSize:13 }}>Uploading & compressing...</span>
          </div>
        )}
        {photos.length > 0 ? (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(88px,1fr))", gap:8 }}>
            {photos.map(p=>(
              <div key={p.id} style={{ position:"relative", borderRadius:10, overflow:"hidden",
                boxShadow:"0 1px 4px rgba(0,0,0,0.1)", background:"#f1f5f9" }}>
                <img src={p.url} alt={p.photo_label||phase}
                  style={{ width:"100%", aspectRatio:"1", objectFit:"cover", display:"block" }} />
                {p.photo_label && (
                  <div style={{ position:"absolute", bottom:0, left:0, right:0,
                    background:"rgba(0,0,0,0.6)", padding:"3px 6px" }}>
                    <p style={{ margin:0, fontSize:9, color:"#fff", lineHeight:1.3,
                      whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.photo_label}</p>
                  </div>
                )}
                <button onClick={()=>deletePhoto(p)}
                  style={{ position:"absolute", top:4, right:4,
                    background:"rgba(220,38,38,0.85)", color:"#fff", border:"none",
                    borderRadius:"50%", width:22, height:22, cursor:"pointer",
                    fontSize:11, lineHeight:"22px", textAlign:"center", padding:0, fontWeight:900 }}>✕</button>
              </div>
            ))}
          </div>
        ) : !uploading && (
          <div style={{ textAlign:"center", padding:"20px 0", color:"#cbd5e1" }}>
            <p style={{ fontSize:28, margin:"0 0 6px" }}>📂</p>
            <p style={{ margin:0, fontSize:13, fontWeight:600 }}>No photos yet</p>
            <p style={{ margin:"2px 0 0", fontSize:12 }}>Use Camera or Gallery above</p>
          </div>
        )}
      </div>
    </>
  );
}

// ── PATIENT DETAIL ────────────────────────────────────────────
function PatientDetail({ patient, onBack, onDeleted, residentList }) {
  const [allPhotos, setAllPhotos]       = useState([]);
  const [outcome, setOutcome]           = useState(null);
  const [showEdit, setShowEdit]         = useState(false);
  const [showOutcome, setShowOutcome]   = useState(false);
  const [showCompare, setShowCompare]   = useState(false);
  const [showQR, setShowQR]             = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const [current, setCurrent]           = useState(patient);
  const [lightbox, setLightbox]         = useState(null);
  const [activePhase, setActivePhase]   = useState("preop");

  const fetchAll = async () => {
    const { data } = await supabase.from("patient_photos").select("*")
      .eq("patient_id",current.id).order("uploaded_at");
    if (data) {
      setAllPhotos(data.map(row => {
        const { data:u } = supabase.storage.from("patient-photos").getPublicUrl(row.storage_path);
        return { ...row, url:u.publicUrl };
      }));
    }
    const { data:od } = await supabase.from("patient_outcomes").select("*")
      .eq("patient_id",current.id).order("created_at",{ ascending:false }).limit(1);
    if (od?.[0]) setOutcome(od[0]);
  };

  useEffect(()=>{ fetchAll(); pushRecentId(current.id); },[]);// eslint-disable-line

  const handleExport = async () => {
    const grouped = { preop:[], intraop:[], postop:[] };
    allPhotos.forEach(p => grouped[p.phase]?.push(p));
    await exportToFolder([{ ...current, _photos:grouped }], setExportStatus);
  };

  const deletePatient = async () => {
    if (allPhotos.length)
      await supabase.storage.from("patient-photos").remove(allPhotos.map(p=>p.storage_path));
    await supabase.from("patients").delete().eq("id",current.id);
    onDeleted();
  };

  const photosByPhase = (ph) => allPhotos.filter(p=>p.phase===ph);
  const cc = catColors[current.category] || "#94a3b8";
  const outcomeColor = outcome
    ? ({Excellent:"#059669",Good:"#3b82f6",Fair:"#d97706",Poor:"#ef4444",Complication:"#7c3aed"}[outcome.overall_outcome]||"#94a3b8")
    : null;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showEdit && <PatientModal existing={current} residentList={residentList}
        onClose={()=>setShowEdit(false)} onSaved={u=>{ setCurrent(u); setShowEdit(false); }} />}
      {showOutcome && <OutcomeModal patientId={current.id} existing={outcome}
        onClose={()=>setShowOutcome(false)} onSaved={fetchAll} />}
      {showCompare && <SideBySideViewer allPhotos={allPhotos} onClose={()=>setShowCompare(false)} />}
      {showQR && <QRModal patient={current} onClose={()=>setShowQR(false)} />}

      {lightbox && (
        <div style={{ ...S.overlay, background:"rgba(0,0,0,0.94)", zIndex:1000 }}
          onClick={()=>setLightbox(null)}>
          <div style={{ textAlign:"center", padding:"0 16px" }}>
            <img src={lightbox.url} alt=""
              style={{ maxWidth:"95vw", maxHeight:"80vh", borderRadius:12, objectFit:"contain" }} />
            {lightbox.photo_label && (
              <p style={{ color:"#e2e8f0", fontWeight:700, marginTop:10, fontSize:14 }}>{lightbox.photo_label}</p>
            )}
          </div>
          <button onClick={()=>setLightbox(null)}
            style={{ position:"absolute", top:20, right:24, background:"rgba(255,255,255,0.15)",
              border:"none", color:"#fff", borderRadius:8, padding:"8px 16px", cursor:"pointer", fontWeight:700 }}>✕</button>
        </div>
      )}

      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)",
          background:exportStatus==="done"?"#059669":"#1e293b",
          color:"#fff", padding:"12px 28px", borderRadius:12, fontWeight:700,
          zIndex:2000, fontSize:14, whiteSpace:"nowrap", boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
          {exportStatus==="picking"?"📁 Select folder..."
            :exportStatus==="done"?"✅ Files saved!"
            :`⏳ ${exportStatus}`}
        </div>
      )}

      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"20px 20px 70px" }}>
        <div style={{ maxWidth:760, margin:"0 auto" }}>
          <button onClick={onBack}
            style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)",
              color:"#fff", borderRadius:10, padding:"7px 14px", cursor:"pointer",
              fontWeight:700, marginBottom:14, fontSize:13 }}>← Back</button>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:10 }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                <h1 style={{ margin:0, color:"#fff", fontSize:22, fontWeight:900 }}>{current.name}</h1>
                <span style={{ background:cc, color:"#fff", padding:"3px 12px", borderRadius:99, fontSize:12, fontWeight:800 }}>
                  {current.category}
                </span>
              </div>
              <p style={{ color:"#94a3b8", margin:"6px 0 2px", fontSize:13 }}>
                UHID: <b style={{ color:"#e2e8f0" }}>{current.uhid}</b>
                {current.bed_number && <> · Bed: <b style={{ color:"#e2e8f0" }}>{current.bed_number}</b></>}
                {current.ward && <> · Ward: <b style={{ color:"#e2e8f0" }}>{current.ward}</b></>}
              </p>
              <p style={{ color:"#94a3b8", margin:0, fontSize:13 }}>
                {current.diagnosis}
                {current.resident_name && ` · 👨‍⚕️ Dr. ${current.resident_name}`}
                {current.phone && ` · 📱 ${current.phone}`}
              </p>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button style={{ background:"rgba(99,102,241,0.3)", border:"1px solid rgba(165,180,252,0.4)",
                color:"#c7d2fe", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={()=>setShowQR(true)}>📲 QR</button>
              <button style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)",
                color:"#fff", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={()=>setShowEdit(true)}>✏️</button>
              <button style={{ background:"rgba(220,38,38,0.2)", border:"1px solid #fca5a5",
                color:"#fca5a5", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={deletePatient}>🗑</button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth:760, margin:"-50px auto 0", padding:"0 16px" }}>
        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginBottom:14 }}>
          {[
            { l:"Total",    v:allPhotos.length,                               c:"#6366f1" },
            { l:"Pre-Op",   v:allPhotos.filter(p=>p.phase==="preop").length,  c:"#3b82f6" },
            { l:"Intra-Op", v:allPhotos.filter(p=>p.phase==="intraop").length,c:"#d97706" },
            { l:"Post-Op",  v:allPhotos.filter(p=>p.phase==="postop").length, c:"#059669" },
          ].map(({l,v,c})=>(
            <div key={l} style={{ background:"#fff", borderRadius:14, padding:"12px 8px",
              textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.08)", borderTop:`3px solid ${c}` }}>
              <p style={{ margin:0, fontSize:22, fontWeight:900, color:c }}>{v}</p>
              <p style={{ margin:"2px 0 0", fontSize:11, color:"#94a3b8", fontWeight:700 }}>{l}</p>
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
          <button style={{ ...S.btnPrimary, flex:1, padding:"11px", fontSize:13 }}
            onClick={()=>setShowOutcome(true)}>
            📊 {outcome?"Update Outcome":"Add Outcome"}
          </button>
          <button style={{ ...S.btnGhost, flex:1, padding:"11px", fontSize:13 }}
            onClick={()=>setShowCompare(true)} disabled={allPhotos.length<2}>
            🔍 Compare
          </button>
          <button style={{ background:"#059669", color:"#fff", border:"none", borderRadius:10,
            cursor:"pointer", fontWeight:700, fontSize:13, flex:1, padding:"11px" }}
            onClick={handleExport}>
            💾 Export
          </button>
        </div>

        {/* Outcome banner */}
        {outcome && (
          <div style={{ background:"#fff", borderRadius:14, padding:14, marginBottom:14,
            boxShadow:"0 2px 8px rgba(0,0,0,0.06)", borderLeft:`4px solid ${outcomeColor}` }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8 }}>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
                <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:13, marginRight:4 }}>Outcome:</p>
                <span style={{ background:outcomeColor, color:"#fff", padding:"2px 12px", borderRadius:99, fontWeight:800, fontSize:13 }}>
                  {outcome.overall_outcome}
                </span>
                {outcome.vss_total>0 && (
                  <span style={{ background:"#f1f5f9", color:"#475569", padding:"2px 12px", borderRadius:99, fontSize:13, fontWeight:700 }}>
                    VSS: {outcome.vss_total}/13
                  </span>
                )}
                {outcome.complication!=="None" && (
                  <span style={{ background:"#fee2e2", color:"#dc2626", padding:"2px 12px", borderRadius:99, fontSize:13, fontWeight:700 }}>
                    ⚠️ {outcome.complication}
                  </span>
                )}
              </div>
              <button style={{ ...S.btnGhost, padding:"5px 12px", fontSize:12 }}
                onClick={()=>setShowOutcome(true)}>Edit</button>
            </div>
          </div>
        )}

        {/* Phase tabs */}
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          {Object.entries(PHASES).map(([key,info])=>(
            <button key={key} onClick={()=>setActivePhase(key)}
              style={{ flex:1, padding:"10px 4px",
                border:`2px solid ${activePhase===key?info.color:"#e2e8f0"}`,
                borderRadius:12, cursor:"pointer", fontWeight:800, fontSize:13,
                background:activePhase===key?info.bg:"#fff",
                color:activePhase===key?info.color:"#94a3b8",
                transition:"all 0.2s" }}>
              {info.icon} {info.label}
              <span style={{ display:"block", fontSize:11, fontWeight:700,
                color:activePhase===key?info.color:"#cbd5e1" }}>
                {photosByPhase(key).length} photo{photosByPhase(key).length!==1?"s":""}
              </span>
            </button>
          ))}
        </div>

        {/* Upload panel */}
        <PhaseUploadPanel key={activePhase} phase={activePhase}
          patientId={current.id} photos={photosByPhase(activePhase)} onUploaded={fetchAll} />

        {/* All photos strip */}
        {allPhotos.length > 0 && (
          <div style={{ background:"#fff", borderRadius:14, padding:16,
            boxShadow:"0 2px 8px rgba(0,0,0,0.06)", marginTop:4, marginBottom:100 }}>
            <p style={{ margin:"0 0 12px", fontWeight:800, color:"#1e293b", fontSize:14 }}>
              🖼 All Photos ({allPhotos.length})
            </p>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(80px,1fr))", gap:8 }}>
              {allPhotos.map(p=>(
                <div key={p.id} onClick={()=>setLightbox({ url:p.url, photo_label:p.photo_label||"" })}
                  style={{ position:"relative", borderRadius:10, overflow:"hidden",
                    cursor:"pointer", boxShadow:"0 1px 4px rgba(0,0,0,0.1)" }}>
                  <img src={p.url} alt=""
                    style={{ width:"100%", aspectRatio:"1", objectFit:"cover", display:"block" }} />
                  <div style={{ position:"absolute", bottom:0, left:0, right:0,
                    background:"rgba(0,0,0,0.55)", padding:"2px 5px" }}>
                    <p style={{ margin:0, fontSize:9, color:"#fff", lineHeight:1.3 }}>
                      {PHASES[p.phase]?.label}{p.photo_label?` · ${p.photo_label}`:""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────
export default function App() {
  const [patients, setPatients]         = useState([]);
  const [selected, setSelected]         = useState(null);
  const [showAdd, setShowAdd]           = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [showLogbook, setShowLogbook]   = useState(false);
  const [search, setSearch]             = useState("");
  const [filterCat, setFilterCat]       = useState("All");
  const [exportStatus, setExportStatus] = useState(null);
  const [recentPatients, setRecentPatients] = useState([]);

  const fetchPatients = async () => {
    const { data } = await supabase.from("patients").select("*")
      .order("created_at",{ ascending:false });
    if (data) {
      setPatients(data);
      // Build recent patients list from localStorage IDs
      const recentIds = getRecentIds();
      const recent = recentIds
        .map(id => data.find(p=>p.id===id))
        .filter(Boolean);
      setRecentPatients(recent);
    }
  };

  useEffect(()=>{ fetchPatients(); },[]);// eslint-disable-line

  // Handle deep link: ?patient=<id>
  useEffect(()=>{
    const params = new URLSearchParams(window.location.search);
    const patId = params.get("patient");
    if (patId && patients.length > 0) {
      const pat = patients.find(p=>p.id===patId);
      if (pat) { setSelected(pat); window.history.replaceState({},"",window.location.pathname); }
    }
  },[patients]);// eslint-disable-line

  const residentList = Array.from(new Set(
    patients.map(p=>p.resident_name).filter(Boolean)
  )).sort();

  const handleExportAll = async () => {
    if (!filtered.length) return;
    setExportStatus("loading");
    const pats = [];
    for (const pat of filtered) {
      const { data } = await supabase.from("patient_photos").select("*").eq("patient_id",pat.id);
      const grouped = { preop:[], intraop:[], postop:[] };
      for (const row of (data||[])) {
        const { data:u } = supabase.storage.from("patient-photos").getPublicUrl(row.storage_path);
        grouped[row.phase]?.push({ ...row, url:u.publicUrl });
      }
      pats.push({ ...pat, _photos:grouped });
    }
    await exportToFolder(pats, setExportStatus);
  };

  const filtered = patients.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = p.name?.toLowerCase().includes(q)
      || p.uhid?.toLowerCase().includes(q)
      || p.bed_number?.toLowerCase().includes(q)
      || p.resident_name?.toLowerCase().includes(q)
      || p.phone?.toLowerCase().includes(q);
    return matchSearch && (filterCat==="All" || p.category===filterCat);
  });

  if (showResearch)
    return <ResearchPage onClose={()=>{ setShowResearch(false); fetchPatients(); }} />;
  if (selected)
    return <PatientDetail patient={selected} residentList={residentList}
      onBack={()=>{ setSelected(null); fetchPatients(); }}
      onDeleted={()=>{ setSelected(null); fetchPatients(); }} />;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showAdd && (
        <PatientModal residentList={residentList}
          onClose={()=>setShowAdd(false)}
          onSaved={p=>{ fetchPatients(); setSelected(p); }} />
      )}
      {showLogbook && (
        <LogbookModal patients={patients} onClose={()=>setShowLogbook(false)} />
      )}

      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)",
          background:exportStatus==="done"?"#059669":"#1e293b",
          color:"#fff", padding:"12px 28px", borderRadius:12, fontWeight:700,
          zIndex:2000, fontSize:14, whiteSpace:"nowrap", boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
          {exportStatus==="picking"?"📁 Choose folder..."
            :exportStatus==="done"?"✅ Export complete!"
            :exportStatus==="loading"?"🔄 Loading..."
            :`⏳ ${exportStatus}`}
        </div>
      )}

      {/* PWA Install Banner — appears at very top */}
      <PWAInstallBanner />

      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#0f172a 0%,#1e40af 100%)", padding:"22px 20px 32px" }}>
        <div style={{ maxWidth:760, margin:"0 auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
            flexWrap:"wrap", gap:12, marginBottom:20 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <span style={{ fontSize:24 }}>🏥</span>
              <div>
                <h1 style={{ margin:0, color:"#fff", fontSize:20, fontWeight:900, lineHeight:1.1 }}>
                  Surgical Photo Vault
                </h1>
                <p style={{ margin:0, color:"#93c5fd", fontSize:12 }}>
                  {patients.length} patient{patients.length!==1?"s":""}
                  {residentList.length>0 && ` · ${residentList.length} resident${residentList.length!==1?"s":""}`}
                </p>
              </div>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              <button style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)",
                color:"#fff", borderRadius:10, padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={()=>setShowResearch(true)}>🔬 Research</button>
              <button style={{ background:"rgba(99,102,241,0.85)", color:"#fff",
                border:"1px solid rgba(165,180,252,0.3)", borderRadius:10, padding:"9px 14px",
                cursor:"pointer", fontWeight:700, fontSize:13, opacity:patients.length===0?0.4:1 }}
                onClick={()=>setShowLogbook(true)} disabled={patients.length===0}>📋 Logbook</button>
              <button style={{ background:"#059669", color:"#fff", border:"none",
                borderRadius:10, padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13,
                opacity:patients.length===0?0.4:1 }}
                onClick={handleExportAll} disabled={patients.length===0}>💾 Export All</button>
              <button style={{ background:"#3b82f6", color:"#fff", border:"none",
                borderRadius:10, padding:"9px 16px", cursor:"pointer", fontWeight:800, fontSize:14 }}
                onClick={()=>setShowAdd(true)}>➕ New Patient</button>
            </div>
          </div>

          {/* Search */}
          <input style={{ width:"100%", border:"none", borderRadius:12, padding:"11px 16px",
            fontSize:14, outline:"none", boxSizing:"border-box",
            background:"rgba(255,255,255,0.1)", color:"#fff", marginBottom:10 }}
            placeholder="🔍  Search name, UHID, bed, resident, phone..."
            value={search} onChange={e=>setSearch(e.target.value)} />

          {/* Resident filter pills */}
          {residentList.length > 0 && (
            <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:6, marginBottom:6 }}>
              <button onClick={()=>setSearch("")}
                style={{ flexShrink:0, padding:"4px 12px", borderRadius:99, cursor:"pointer",
                  fontWeight:700, fontSize:11, border:"none", whiteSpace:"nowrap",
                  background:"rgba(165,180,252,0.2)", color:"rgba(255,255,255,0.7)" }}>
                👨‍⚕️ Residents:
              </button>
              {residentList.map(r=>(
                <button key={r} onClick={()=>setSearch(r)}
                  style={{ flexShrink:0, padding:"4px 12px", borderRadius:99, cursor:"pointer",
                    fontWeight:700, fontSize:11, border:"none", whiteSpace:"nowrap",
                    background:search===r?"#fff":"rgba(255,255,255,0.12)",
                    color:search===r?"#1e293b":"rgba(255,255,255,0.8)" }}>
                  Dr. {r} ({patients.filter(p=>p.resident_name===r).length})
                </button>
              ))}
            </div>
          )}

          {/* Category filter */}
          <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:4 }}>
            {["All",...CATEGORIES].map(cat=>(
              <button key={cat} onClick={()=>setFilterCat(cat)}
                style={{ flexShrink:0, padding:"5px 14px", borderRadius:99, cursor:"pointer",
                  fontWeight:700, fontSize:12, border:"none", whiteSpace:"nowrap",
                  background: filterCat===cat ? (cat==="All"?"#fff":(catColors[cat]||"#6366f1")) : "rgba(255,255,255,0.12)",
                  color: filterCat===cat ? (cat==="All"?"#1e293b":"#fff") : "rgba(255,255,255,0.7)" }}>
                {cat} {cat!=="All" && `(${patients.filter(p=>p.category===cat).length})`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Patient list */}
      <div style={{ maxWidth:760, margin:"0 auto", padding:"16px 16px 100px" }}>

        {/* ── RECENT PATIENTS STRIP ─────────────────────── */}
        {!search && filterCat==="All" && recentPatients.length > 0 && (
          <div style={{ marginBottom:20 }}>
            <p style={{ margin:"0 0 10px", fontWeight:800, color:"#475569", fontSize:12,
              textTransform:"uppercase", letterSpacing:"0.05em" }}>
              ⏱ Recently Viewed
            </p>
            <div style={{ display:"grid", gridTemplateColumns:`repeat(${recentPatients.length},1fr)`, gap:8 }}>
              {recentPatients.map(p=>(
                <button key={p.id} onClick={()=>setSelected(p)}
                  style={{ background:"#fff", border:`2px solid ${catColors[p.category]||"#94a3b8"}22`,
                    borderRadius:14, padding:"12px 10px", cursor:"pointer", textAlign:"left",
                    boxShadow:"0 2px 8px rgba(0,0,0,0.06)",
                    borderTop:`3px solid ${catColors[p.category]||"#94a3b8"}` }}>
                  <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4 }}>
                    <div style={{ width:8, height:8, borderRadius:"50%",
                      background:catColors[p.category]||"#94a3b8", flexShrink:0 }} />
                    <span style={{ fontSize:10, color:catColors[p.category]||"#94a3b8",
                      fontWeight:800, textTransform:"uppercase", letterSpacing:"0.03em",
                      whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                      {p.category}
                    </span>
                  </div>
                  <p style={{ margin:0, fontWeight:900, color:"#1e293b", fontSize:13,
                    whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{p.name}</p>
                  <p style={{ margin:"2px 0 0", color:"#94a3b8", fontSize:11 }}>
                    {p.uhid}{p.bed_number ? " · Bed "+p.bed_number : ""}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {filtered.length===0 ? (
          <div style={{ textAlign:"center", padding:"60px 20px", color:"#94a3b8" }}>
            <p style={{ fontSize:40, margin:"0 0 12px" }}>🔍</p>
            <p style={{ fontWeight:800, fontSize:16, color:"#1e293b", margin:"0 0 4px" }}>No patients found</p>
            <p style={{ margin:0, fontSize:14 }}>
              {search ? "Try a different search term" : "Add your first patient to get started"}
            </p>
            {!search && (
              <button style={{ ...S.btnPrimary, marginTop:16 }} onClick={()=>setShowAdd(true)}>
                ➕ Add Patient
              </button>
            )}
          </div>
        ) : (
          <>
            <p style={{ margin:"0 0 12px", fontWeight:700, color:"#64748b", fontSize:13 }}>
              {filtered.length} patient{filtered.length!==1?"s":""}
              {filterCat!=="All" && ` · ${filterCat}`}
              {search && ` · "${search}"`}
            </p>
            {filtered.map(pat=>{
              const cc = catColors[pat.category]||"#94a3b8";
              return (
                <div key={pat.id} onClick={()=>setSelected(pat)}
                  style={{ background:"#fff", borderRadius:16, padding:"14px 16px",
                    marginBottom:10, cursor:"pointer",
                    boxShadow:"0 2px 8px rgba(0,0,0,0.06)", borderLeft:`4px solid ${cc}`,
                    transition:"box-shadow 0.2s, transform 0.15s" }}
                  onMouseEnter={e=>{ e.currentTarget.style.boxShadow="0 6px 20px rgba(0,0,0,0.12)"; e.currentTarget.style.transform="translateY(-1px)"; }}
                  onMouseLeave={e=>{ e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,0.06)"; e.currentTarget.style.transform="none"; }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8 }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:4 }}>
                        <p style={{ margin:0, fontWeight:900, color:"#1e293b", fontSize:15 }}>{pat.name}</p>
                        <span style={{ background:cc, color:"#fff", padding:"2px 10px",
                          borderRadius:99, fontSize:11, fontWeight:800, flexShrink:0 }}>
                          {pat.category}
                        </span>
                      </div>
                      <p style={{ margin:0, color:"#64748b", fontSize:12 }}>
                        UHID: <b>{pat.uhid}</b>
                        {pat.bed_number && ` · Bed ${pat.bed_number}`}
                        {pat.ward && ` · ${pat.ward}`}
                        {pat.resident_name && ` · 👨‍⚕️ Dr. ${pat.resident_name}`}
                        {pat.phone && ` · 📱 ${pat.phone}`}
                      </p>
                      {pat.diagnosis && (
                        <p style={{ margin:"3px 0 0", color:"#94a3b8", fontSize:12,
                          whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                          {pat.diagnosis}
                        </p>
                      )}
                    </div>
                    <span style={{ color:"#cbd5e1", fontSize:18, flexShrink:0 }}>›</span>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Floating Quick Upload FAB */}
      <QuickUploadFAB patients={patients} onUploaded={fetchPatients} />
    </div>
  );
}
