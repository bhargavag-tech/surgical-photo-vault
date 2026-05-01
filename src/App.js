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

const compressImage = (file) =>
  new Promise((resolve, reject) =>
    new Compressor(file, {
      quality:0.65, maxWidth:1920, maxHeight:1920,
      convertSize:500000, success:resolve, error:reject,
    })
  );

const safeName = (s) => (s||"Unknown").replace(/[\\/:*?"<>|]/g,"_").trim();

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

// ── OUTCOME MODAL ────────────────────────────────────────────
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
          <p style={{ margin:0, color:"#fff", fontWeight:900, fontSize:16 }}>📊 Outcome Scoring</p>
          <p style={{ margin:"2px 0 0", color:"#93c5fd", fontSize:12 }}>Record clinical outcome and VSS scar score</p>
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
              {key:"vss_vascularity", label:"Vascularity",   opts:["0 – Normal","1 – Pink","2 – Red","3 – Purple"]},
              {key:"vss_pliability",  label:"Pliability",    opts:["0 – Normal","1 – Supple","2 – Yielding","3 – Firm","4 – Banding","5 – Contracture"]},
              {key:"vss_pigmentation",label:"Pigmentation",  opts:["0 – Normal","1 – Hypopigmentation","2 – Mixed","3 – Hyperpigmentation"]},
              {key:"vss_height",      label:"Height",        opts:["0 – Flat","1 – <2mm","2 – 2-5mm","3 – >5mm"]},
            ].map(({key,label,opts})=>(
              <div key={key} style={{ marginBottom:10 }}>
                <label style={S.label}>{label}</label>
                <select style={S.input} value={f[key]}
                  onChange={e=>setF({...f,[key]:parseInt(e.target.value)})}>
                  {opts.map((o,i)=><option key={i} value={i}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button style={{ ...S.btnPrimary, flex:1 }} onClick={save} disabled={saving}>
              {saving?"Saving...":"Save Outcome"}
            </button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SIDE BY SIDE VIEWER ──────────────────────────────────────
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
            <select
              style={{ ...S.input, marginBottom:8, background:"rgba(255,255,255,0.08)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff" }}
              value={idx} onChange={e=>set(parseInt(e.target.value))}>
              {allPhotos.map((p,i)=>(
                <option key={p.id} value={i} style={{ color:"#000" }}>
                  {PHASES[p.phase]?.label}{p.photo_label ? ` · ${p.photo_label}` : ""} · {new Date(p.uploaded_at).toLocaleDateString("en-IN")}
                </option>
              ))}
            </select>
            <img src={allPhotos[idx]?.url} alt=""
              style={{ width:"100%", borderRadius:12, maxHeight:"55vh", objectFit:"contain", background:"#111" }} />
            <p style={{ margin:"6px 0 0", color:"#94a3b8", fontSize:12, textAlign:"center" }}>
              {PHASES[allPhotos[idx]?.phase]?.label}{allPhotos[idx]?.photo_label ? ` · ${allPhotos[idx].photo_label}` : ""}
              {" · "}{new Date(allPhotos[idx]?.uploaded_at).toLocaleDateString("en-IN")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PATIENT MODAL ────────────────────────────────────────────
function PatientModal({ onClose, onSaved, existing }) {
  const blank = { name:"", uhid:"", age:"", gender:"Male", diagnosis:"", ward:"", bed_number:"", category:"Burns", resident_name:"" };
  const [f, setF] = useState(existing ? { ...existing } : blank);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!f.name.trim() || !f.uhid.trim()) return alert("Name and UHID required");
    setSaving(true);
    const { id, ...rest } = f;
    const payload = { ...rest, age: f.age===""||f.age===null ? null : parseInt(f.age,10) };
    let data, error;
    if (existing) {
      ({ data, error } = await supabase.from("patients").update(payload).eq("id",existing.id).select().single());
    } else {
      ({ data, error } = await supabase.rpc('insert_patient', { payload }));
    }
    setSaving(false);
    if (error) return alert(error.message);
    onSaved(data); onClose();
  };

  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:460, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#1e40af,#3b82f6)", padding:"16px 24px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0, color:"#fff", fontWeight:900, fontSize:16 }}>{existing?"✏️ Edit Patient":"➕ New Patient"}</p>
        </div>
        <div style={{ padding:20 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            {[["name","Full Name *"],["uhid","UHID / MRD *"],["age","Age"],["bed_number","Bed No"],["ward","Ward"],["resident_name","Resident Name"]].map(([k,lbl])=>(
              <div key={k}>
                <label style={S.label}>{lbl}</label>
                <input style={S.input} value={f[k]||""} placeholder={lbl}
                  onChange={e=>setF({...f,[k]:e.target.value})} />
              </div>
            ))}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
            <div>
              <label style={S.label}>Gender</label>
              <select style={S.input} value={f.gender} onChange={e=>setF({...f,gender:e.target.value})}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </div>
            <div>
              <label style={S.label}>Category</label>
              <select style={S.input} value={f.category} onChange={e=>setF({...f,category:e.target.value})}>
                {CATEGORIES.map(c=><option key={c}>{c}</option>)}
              </select>
            </div>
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
function CaptionModal({ onConfirm, onSkip, onClose }) {
  const [caption, setCaption] = useState("");
  return (
    <div style={S.overlay}>
      <div style={{ ...S.modal, width:360, padding:0 }}>
        <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"14px 20px", borderRadius:"20px 20px 0 0" }}>
          <p style={{ margin:0, color:"#fff", fontWeight:900, fontSize:15 }}>🏷️ Add Caption</p>
          <p style={{ margin:"2px 0 0", color:"#94a3b8", fontSize:12 }}>Optional label for this photo</p>
        </div>
        <div style={{ padding:20 }}>
          <label style={S.label}>Caption (optional)</label>
          <input
            style={{ ...S.input, marginBottom:16 }}
            value={caption}
            placeholder="e.g. Day 5 graft take, Flap inset..."
            autoFocus
            onChange={e=>setCaption(e.target.value)}
            onKeyDown={e=>{ if(e.key==="Enter") onConfirm(caption); }}
          />
          <div style={{ display:"flex", gap:8 }}>
            <button style={{ ...S.btnPrimary, flex:2 }} onClick={()=>onConfirm(caption)}>
              ✓ Upload
            </button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={()=>onSkip()}>
              Skip
            </button>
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
        const ext = compressed.type === "image/jpeg" ? "jpg" : "png";
        const path = `${patientId}/${phase}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: e1 } = await supabase.storage.from("patient-photos")
          .upload(path, compressed, { contentType: compressed.type });
        if (e1) throw e1;
        await supabase.from("patient_photos").insert([{
          patient_id:   patientId,
          phase,
          storage_path: path,
          file_name:    file.name,
          photo_label:  caption || null,
        }]);
      } catch (e) { alert("Upload error: " + e.message); }
    }
    setUploading(false);
    onUploaded();
  };

  const handleFiles = (files) => {
    if (!files?.length) return;
    setPendingFiles(files);
    setShowCaption(true);
  };

  const handleConfirm = (caption) => {
    setShowCaption(false);
    doUpload(pendingFiles, caption);
    setPendingFiles(null);
  };

  const handleSkip = () => {
    setShowCaption(false);
    doUpload(pendingFiles, "");
    setPendingFiles(null);
  };

  const deletePhoto = async (p) => {
    await supabase.storage.from("patient-photos").remove([p.storage_path]);
    await supabase.from("patient_photos").delete().eq("id", p.id);
    onUploaded();
  };

  return (
    <>
      {showCaption && (
        <CaptionModal
          onConfirm={handleConfirm}
          onSkip={handleSkip}
          onClose={()=>{ setShowCaption(false); setPendingFiles(null); }}
        />
      )}

      <div style={{
        background:"#fff", borderRadius:16, padding:16, marginBottom:12,
        boxShadow:"0 2px 8px rgba(0,0,0,0.06)",
        borderTop:`3px solid ${phaseInfo.color}`,
      }}>
        {/* Phase header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:18 }}>{phaseInfo.icon}</span>
            <div>
              <p style={{ margin:0, fontWeight:900, color:"#1e293b", fontSize:15 }}>{phaseInfo.label}</p>
              <p style={{ margin:0, color:"#94a3b8", fontSize:12 }}>{photos.length} photo{photos.length!==1?"s":""}</p>
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            {/* Hidden inputs */}
            <input
              ref={cameraRef}
              type="file" accept="image/*" capture="environment" multiple
              style={{ display:"none" }}
              onChange={e=>handleFiles(e.target.files)}
            />
            <input
              ref={galleryRef}
              type="file" accept="image/*" multiple
              style={{ display:"none" }}
              onChange={e=>handleFiles(e.target.files)}
            />
            {/* Camera button (opens rear camera on mobile) */}
            <button
              style={{
                background: phaseInfo.color, color:"#fff", border:"none",
                borderRadius:10, padding:"9px 14px", cursor:"pointer",
                fontWeight:700, fontSize:13, display:"flex", alignItems:"center", gap:6,
                opacity: uploading ? 0.6 : 1,
              }}
              onClick={()=>cameraRef.current.click()}
              disabled={uploading}
              title="Take photo with camera"
            >
              📷 Camera
            </button>
            {/* Gallery button (choose from files) */}
            <button
              style={{
                background:"#f1f5f9", color:"#475569",
                border:`1.5px solid ${phaseInfo.color}33`,
                borderRadius:10, padding:"9px 14px", cursor:"pointer",
                fontWeight:700, fontSize:13, display:"flex", alignItems:"center", gap:6,
                opacity: uploading ? 0.6 : 1,
              }}
              onClick={()=>galleryRef.current.click()}
              disabled={uploading}
              title="Choose from gallery"
            >
              🖼️ Gallery
            </button>
          </div>
        </div>

        {/* Upload spinner */}
        {uploading && (
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px",
            background: phaseInfo.bg, borderRadius:10, marginBottom:10 }}>
            <span style={{ fontSize:16, animation:"spin 1s linear infinite" }}>⏳</span>
            <span style={{ color: phaseInfo.color, fontWeight:700, fontSize:13 }}>Uploading & compressing...</span>
          </div>
        )}

        {/* Photo grid */}
        {photos.length > 0 && (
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
                      whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                      {p.photo_label}
                    </p>
                  </div>
                )}
                <button
                  onClick={()=>deletePhoto(p)}
                  style={{
                    position:"absolute", top:4, right:4,
                    background:"rgba(220,38,38,0.85)", color:"#fff",
                    border:"none", borderRadius:"50%",
                    width:22, height:22, cursor:"pointer",
                    fontSize:11, lineHeight:"22px", textAlign:"center", padding:0,
                    fontWeight:900,
                  }}
                  title="Delete photo"
                >✕</button>
              </div>
            ))}
          </div>
        )}

        {photos.length === 0 && !uploading && (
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

// ── PATIENT DETAIL ───────────────────────────────────────────
function PatientDetail({ patient, onBack, onDeleted }) {
  const [allPhotos, setAllPhotos]       = useState([]);
  const [outcome, setOutcome]           = useState(null);
  const [showEdit, setShowEdit]         = useState(false);
  const [showOutcome, setShowOutcome]   = useState(false);
  const [showCompare, setShowCompare]   = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const [current, setCurrent]           = useState(patient);
  const [lightbox, setLightbox]         = useState(null);
  const [activePhase, setActivePhase]   = useState("preop");

  const fetchAll = async () => {
    const { data } = await supabase.from("patient_photos").select("*")
      .eq("patient_id", current.id).order("uploaded_at");
    if (data) {
      setAllPhotos(data.map(row => {
        const { data:u } = supabase.storage.from("patient-photos").getPublicUrl(row.storage_path);
        return { ...row, url:u.publicUrl };
      }));
    }
    const { data:od } = await supabase.from("patient_outcomes").select("*")
      .eq("patient_id", current.id).order("created_at",{ ascending:false }).limit(1);
    if (od?.[0]) setOutcome(od[0]);
  };

  useEffect(() => { fetchAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleExport = async () => {
    const grouped = { preop:[], intraop:[], postop:[] };
    allPhotos.forEach(p => grouped[p.phase]?.push(p));
    await exportToFolder([{ ...current, _photos:grouped }], setExportStatus);
  };

  const deletePatient = async () => {
    if (allPhotos.length)
      await supabase.storage.from("patient-photos").remove(allPhotos.map(p=>p.storage_path));
    await supabase.from("patients").delete().eq("id", current.id);
    onDeleted();
  };

  const photosByPhase = (ph) => allPhotos.filter(p=>p.phase===ph);
  const cc = catColors[current.category] || "#94a3b8";
  const outcomeColor = outcome
    ? ({Excellent:"#059669",Good:"#3b82f6",Fair:"#d97706",Poor:"#ef4444",Complication:"#7c3aed"}[outcome.overall_outcome]||"#94a3b8")
    : null;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showEdit && (
        <PatientModal existing={current} onClose={()=>setShowEdit(false)}
          onSaved={u=>{ setCurrent(u); setShowEdit(false); }} />
      )}
      {showOutcome && (
        <OutcomeModal patientId={current.id} existing={outcome}
          onClose={()=>setShowOutcome(false)} onSaved={fetchAll} />
      )}
      {showCompare && <SideBySideViewer allPhotos={allPhotos} onClose={()=>setShowCompare(false)} />}

      {/* Lightbox */}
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
              border:"none", color:"#fff", borderRadius:8, padding:"8px 16px", cursor:"pointer", fontWeight:700 }}>
            ✕
          </button>
        </div>
      )}

      {/* Export toast */}
      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)",
          background: exportStatus==="done"?"#059669":"#1e293b",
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
              fontWeight:700, marginBottom:14, fontSize:13 }}>
            ← Back
          </button>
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
                {current.resident_name && ` · 👨‍⚕️ ${current.resident_name}`}
              </p>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button
                style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)",
                  color:"#fff", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={()=>setShowEdit(true)}>✏️</button>
              <button
                style={{ background:"rgba(220,38,38,0.2)", border:"1px solid #fca5a5",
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
            { l:"Total",    v:allPhotos.length,                              c:"#6366f1" },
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
          <button
            style={{ background:"#059669", color:"#fff", border:"none", borderRadius:10,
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

        {/* Phase tab switcher */}
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          {Object.entries(PHASES).map(([key, info])=>(
            <button key={key} onClick={()=>setActivePhase(key)}
              style={{
                flex:1, padding:"10px 4px",
                border:`2px solid ${activePhase===key ? info.color : "#e2e8f0"}`,
                borderRadius:12, cursor:"pointer", fontWeight:800, fontSize:13,
                background: activePhase===key ? info.bg : "#fff",
                color: activePhase===key ? info.color : "#94a3b8",
                transition:"all 0.2s",
              }}>
              {info.icon} {info.label}
              <span style={{ display:"block", fontSize:11, fontWeight:700,
                color: activePhase===key ? info.color : "#cbd5e1" }}>
                {photosByPhase(key).length} photo{photosByPhase(key).length!==1?"s":""}
              </span>
            </button>
          ))}
        </div>

        {/* Active phase upload panel */}
        <PhaseUploadPanel
          key={activePhase}
          phase={activePhase}
          patientId={current.id}
          photos={photosByPhase(activePhase)}
          onUploaded={fetchAll}
        />

        {/* All photos strip (tap to lightbox) */}
        {allPhotos.length > 0 && (
          <div style={{ background:"#fff", borderRadius:14, padding:16,
            boxShadow:"0 2px 8px rgba(0,0,0,0.06)", marginTop:4, marginBottom:20 }}>
            <p style={{ margin:"0 0 12px", fontWeight:800, color:"#1e293b", fontSize:14 }}>
              🖼 All Photos ({allPhotos.length})
            </p>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(80px,1fr))", gap:8 }}>
              {allPhotos.map(p=>(
                <div key={p.id}
                  onClick={()=>setLightbox({ url:p.url, photo_label:p.photo_label||"" })}
                  style={{ position:"relative", borderRadius:10, overflow:"hidden",
                    cursor:"pointer", boxShadow:"0 1px 4px rgba(0,0,0,0.1)" }}>
                  <img src={p.url} alt=""
                    style={{ width:"100%", aspectRatio:"1", objectFit:"cover", display:"block" }} />
                  <div style={{ position:"absolute", bottom:0, left:0, right:0,
                    background:"rgba(0,0,0,0.55)", padding:"2px 5px" }}>
                    <p style={{ margin:0, fontSize:9, color:"#fff", lineHeight:1.3 }}>
                      {PHASES[p.phase]?.label}{p.photo_label ? ` · ${p.photo_label}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { to { transform:rotate(360deg); } }`}</style>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────
export default function App() {
  const [patients, setPatients]         = useState([]);
  const [selected, setSelected]         = useState(null);
  const [showAdd, setShowAdd]           = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [search, setSearch]             = useState("");
  const [filterCat, setFilterCat]       = useState("All");
  const [exportStatus, setExportStatus] = useState(null);

  const fetchPatients = async () => {
    const { data } = await supabase.from("patients").select("*")
      .order("created_at",{ ascending:false });
    if (data) setPatients(data);
  };

  useEffect(() => { fetchPatients(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleExportAll = async () => {
    if (!filtered.length) return;
    setExportStatus("loading");
    const pats = [];
    for (const pat of filtered) {
      const { data } = await supabase.from("patient_photos").select("*").eq("patient_id", pat.id);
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
      || p.resident_name?.toLowerCase().includes(q);
    return matchSearch && (filterCat==="All" || p.category===filterCat);
  });

  if (showResearch)
    return <ResearchPage onClose={()=>{ setShowResearch(false); fetchPatients(); }} />;
  if (selected)
    return <PatientDetail patient={selected}
      onBack={()=>{ setSelected(null); fetchPatients(); }}
      onDeleted={()=>{ setSelected(null); fetchPatients(); }} />;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showAdd && (
        <PatientModal onClose={()=>setShowAdd(false)}
          onSaved={p=>{ fetchPatients(); setSelected(p); }} />
      )}

      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)",
          background: exportStatus==="done"?"#059669":"#1e293b",
          color:"#fff", padding:"12px 28px", borderRadius:12, fontWeight:700,
          zIndex:2000, fontSize:14, whiteSpace:"nowrap",
          boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
          {exportStatus==="picking"?"📁 Choose folder..."
            :exportStatus==="done"?"✅ Export complete!"
            :exportStatus==="loading"?"🔄 Loading..."
            :`⏳ ${exportStatus}`}
        </div>
      )}

      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#0f172a 0%,#1e40af 100%)", padding:"22px 20px 32px" }}>
        <div style={{ maxWidth:760, margin:"0 auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
            flexWrap:"wrap", gap:12, marginBottom:20 }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:24 }}>🏥</span>
                <div>
                  <h1 style={{ margin:0, color:"#fff", fontSize:20, fontWeight:900, lineHeight:1.1 }}>
                    Surgical Photo Vault
                  </h1>
                  <p style={{ margin:0, color:"#93c5fd", fontSize:12 }}>
                    {patients.length} patient{patients.length!==1?"s":""}
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button
                style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)",
                  color:"#fff", borderRadius:10, padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }}
                onClick={()=>setShowResearch(true)}>
                🔬 Research
              </button>
              <button
                style={{ background:"#059669", color:"#fff", border:"none",
                  borderRadius:10, padding:"9px 14px", cursor:"pointer", fontWeight:700, fontSize:13,
                  opacity: patients.length===0 ? 0.4 : 1 }}
                onClick={handleExportAll}
                disabled={patients.length===0}
                title="Export all visible patients to folder">
                💾 Export All
              </button>
              <button
                style={{ background:"#3b82f6", color:"#fff", border:"none",
                  borderRadius:10, padding:"9px 16px", cursor:"pointer", fontWeight:800, fontSize:14 }}
                onClick={()=>setShowAdd(true)}>
                ➕ New Patient
              </button>
            </div>
          </div>

          {/* Search */}
          <input
            style={{ width:"100%", border:"none", borderRadius:12, padding:"11px 16px",
              fontSize:14, outline:"none", boxSizing:"border-box",
              background:"rgba(255,255,255,0.1)", color:"#fff", marginBottom:10 }}
            placeholder="🔍  Search by name, UHID, bed, resident..."
            value={search} onChange={e=>setSearch(e.target.value)}
          />

          {/* Category filter */}
          <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:4 }}>
            {["All", ...CATEGORIES].map(cat=>(
              <button key={cat} onClick={()=>setFilterCat(cat)}
                style={{
                  flexShrink:0, padding:"5px 14px",
                  borderRadius:99, cursor:"pointer", fontWeight:700, fontSize:12,
                  border:"none", whiteSpace:"nowrap",
                  background: filterCat===cat
                    ? (cat==="All"?"#fff":(catColors[cat]||"#6366f1"))
                    : "rgba(255,255,255,0.12)",
                  color: filterCat===cat
                    ? (cat==="All"?"#1e293b":"#fff")
                    : "rgba(255,255,255,0.7)",
                }}>
                {cat} {cat!=="All" && `(${patients.filter(p=>p.category===cat).length})`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Patient list */}
      <div style={{ maxWidth:760, margin:"0 auto", padding:"16px" }}>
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
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <p style={{ margin:0, fontWeight:700, color:"#64748b", fontSize:13 }}>
                {filtered.length} patient{filtered.length!==1?"s":""}
                {filterCat!=="All" && ` · ${filterCat}`}
              </p>

            </div>

            {filtered.map(pat=>{
              const cc = catColors[pat.category]||"#94a3b8";
              return (
                <div key={pat.id} onClick={()=>setSelected(pat)}
                  style={{ background:"#fff", borderRadius:16, padding:"14px 16px",
                    marginBottom:10, cursor:"pointer",
                    boxShadow:"0 2px 8px rgba(0,0,0,0.06)",
                    borderLeft:`4px solid ${cc}`,
                    transition:"box-shadow 0.2s, transform 0.15s",
                  }}
                  onMouseEnter={e=>{ e.currentTarget.style.boxShadow="0 6px 20px rgba(0,0,0,0.12)"; e.currentTarget.style.transform="translateY(-1px)"; }}
                  onMouseLeave={e=>{ e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,0.06)"; e.currentTarget.style.transform="none"; }}
                >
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
                        {pat.resident_name && ` · 👨‍⚕️ ${pat.resident_name}`}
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
    </div>
  );
}
