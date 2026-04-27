import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import Compressor from "compressorjs";
import ResearchPage from "./ResearchPage";

const supabase = createClient(
  process.env.https://odeksfrfjptbjlzzeohk.supabase.co,
  process.env.eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kZWtzZnJmanB0Ympsenplb2hrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMDIwMDQsImV4cCI6MjA4OTc3ODAwNH0.ykC9pbZyq6ceV0nyBZM0AMHTszIXVopTDsQjrorZ278
);

const CATEGORIES = [
  "Burns","Free Flaps","Pedicled Flaps","Facial Fractures",
  "Cleft Lip & Palate","Skin Grafting","Hand Surgery",
  "Breast Reconstruction","Head & Neck","Trauma & Wound",
  "Orthognathic Surgery","Microsurgery","Other",
];

// Each checklist item: { label, phase }
// phase drives which tab it appears under but filename = label
const PHOTO_CHECKLIST = {
  "Burns": [
    { label:"Wound bed full view",       phase:"preop"   },
    { label:"Wound bed close-up",        phase:"preop"   },
    { label:"Wound depth assessment",    phase:"preop"   },
    { label:"Flap or graft design marked", phase:"preop" },
    { label:"Donor site",                phase:"intraop" },
    { label:"Graft harvest",             phase:"intraop" },
    { label:"Graft inset",               phase:"intraop" },
    { label:"Post-op day 1",             phase:"postop"  },
    { label:"Post-op day 5",             phase:"postop"  },
    { label:"Post-op day 14",            phase:"postop"  },
    { label:"1 month result",            phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
    { label:"Scar at 6 months",          phase:"postop"  },
  ],
  "Free Flaps": [
    { label:"Defect pre-flap",           phase:"preop"   },
    { label:"Flap design marked",        phase:"preop"   },
    { label:"Doppler perforator marked", phase:"preop"   },
    { label:"Flap elevation",            phase:"intraop" },
    { label:"Pedicle dissection",        phase:"intraop" },
    { label:"Anastomosis site",          phase:"intraop" },
    { label:"Flap inset",                phase:"intraop" },
    { label:"Donor site closure",        phase:"intraop" },
    { label:"Flap day 1 colour",         phase:"postop"  },
    { label:"Flap day 3 check",          phase:"postop"  },
    { label:"Flap day 5 check",          phase:"postop"  },
    { label:"1 month result",            phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Pedicled Flaps": [
    { label:"Defect size",               phase:"preop"   },
    { label:"Flap design marked",        phase:"preop"   },
    { label:"Flap elevation",            phase:"intraop" },
    { label:"Flap inset",                phase:"intraop" },
    { label:"Donor site",                phase:"intraop" },
    { label:"Post-op day 5",             phase:"postop"  },
    { label:"1 month result",            phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Facial Fractures": [
    { label:"Frontal view",              phase:"preop"   },
    { label:"Lateral left",              phase:"preop"   },
    { label:"Lateral right",             phase:"preop"   },
    { label:"Worm's eye view",           phase:"preop"   },
    { label:"Bird's eye view",           phase:"preop"   },
    { label:"Intraoral occlusion",       phase:"preop"   },
    { label:"Fracture exposure",         phase:"intraop" },
    { label:"Plate fixation",            phase:"intraop" },
    { label:"Post-op frontal",           phase:"postop"  },
    { label:"Post-op lateral",           phase:"postop"  },
    { label:"Post-op OPG",               phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Cleft Lip & Palate": [
    { label:"Frontal face",              phase:"preop"   },
    { label:"Lip close-up",              phase:"preop"   },
    { label:"Intraoral palate",          phase:"preop"   },
    { label:"Nasal view",                phase:"preop"   },
    { label:"Repair intraop",            phase:"intraop" },
    { label:"Post-op day 7",             phase:"postop"  },
    { label:"1 month result",            phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Skin Grafting": [
    { label:"Recipient bed",             phase:"preop"   },
    { label:"Graft harvest site",        phase:"intraop" },
    { label:"Graft inset",               phase:"intraop" },
    { label:"Tie-over dressing",         phase:"intraop" },
    { label:"Day 5 graft take",          phase:"postop"  },
    { label:"Day 14 result",             phase:"postop"  },
    { label:"1 month result",            phase:"postop"  },
    { label:"Donor site healed",         phase:"postop"  },
  ],
  "Hand Surgery": [
    { label:"Dorsal view",               phase:"preop"   },
    { label:"Palmar view",               phase:"preop"   },
    { label:"Lateral view",              phase:"preop"   },
    { label:"X-ray",                     phase:"preop"   },
    { label:"Intraop dissection",        phase:"intraop" },
    { label:"Repair or reconstruction",  phase:"intraop" },
    { label:"Active motion post-op",     phase:"postop"  },
    { label:"Passive motion post-op",    phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Orthognathic Surgery": [
    { label:"Frontal face",              phase:"preop"   },
    { label:"Right lateral",             phase:"preop"   },
    { label:"Left lateral",              phase:"preop"   },
    { label:"Dental occlusion",          phase:"preop"   },
    { label:"Lateral cephalogram",       phase:"preop"   },
    { label:"Osteotomy intraop",         phase:"intraop" },
    { label:"Fixation intraop",          phase:"intraop" },
    { label:"Post-op frontal",           phase:"postop"  },
    { label:"Post-op occlusion",         phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
  "Microsurgery": [
    { label:"Defect pre-op",             phase:"preop"   },
    { label:"Flap design",               phase:"preop"   },
    { label:"Vessel preparation",        phase:"intraop" },
    { label:"Anastomosis",               phase:"intraop" },
    { label:"Flap inset",                phase:"intraop" },
    { label:"Day 1 flap check",          phase:"postop"  },
    { label:"Day 3 flap check",          phase:"postop"  },
    { label:"Day 7 result",              phase:"postop"  },
    { label:"3 month result",            phase:"postop"  },
  ],
};

// Generic checklist for categories without specific prompts
const GENERIC_CHECKLIST = [
  { label:"Pre-op frontal view",         phase:"preop"   },
  { label:"Pre-op close-up",             phase:"preop"   },
  { label:"Intraop view",                phase:"intraop" },
  { label:"Post-op day 1",               phase:"postop"  },
  { label:"Post-op day 7",               phase:"postop"  },
  { label:"1 month result",              phase:"postop"  },
];

const PHASES = {
  preop:   { label:"Pre-Op",   color:"#3b82f6", bg:"#eff6ff" },
  intraop: { label:"Intra-Op", color:"#d97706", bg:"#fffbeb" },
  postop:  { label:"Post-Op",  color:"#059669", bg:"#ecfdf5" },
};

const catColors = {
  "Burns":"#ef4444","Free Flaps":"#8b5cf6","Pedicled Flaps":"#a78bfa",
  "Facial Fractures":"#f59e0b","Cleft Lip & Palate":"#ec4899",
  "Skin Grafting":"#14b8a6","Hand Surgery":"#0ea5e9",
  "Breast Reconstruction":"#f43f5e","Head & Neck":"#6366f1",
  "Trauma & Wound":"#dc2626","Orthognathic Surgery":"#84cc16",
  "Microsurgery":"#06b6d4","Other":"#94a3b8",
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
  for (const p of patientsToExport) total += Object.values(p._photos||{}).reduce((s,a)=>s+a.length,0);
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
    await writeFileToDir(rootHandle,[catFolder,patFolder],"patient_info.txt",new Blob([info],{type:"text/plain"}));
    // photos are stored with their label as filename already
    for (const [phase, list] of Object.entries(pat._photos||{})) {
      const phLabel = PHASES[phase]?.label || phase;
      for (const photo of list) {
        try {
          const blob = await fetch(photo.url).then(r=>r.blob());
          // use stored photo_label as filename, fallback to storage name
          const fname = photo.photo_label
            ? `${safeName(photo.photo_label)}.jpg`
            : `${phLabel}_${photo.id.slice(0,8)}.jpg`;
          await writeFileToDir(rootHandle,[catFolder,patFolder,phLabel],fname,blob);
          done++; setStatus(`Exporting ${done}/${total} photos...`);
        } catch {}
      }
    }
  }
  setStatus("done"); setTimeout(()=>setStatus(null),3000);
}

// ════════════════════════════════════════════════════════════
// OUTCOME MODAL
// ════════════════════════════════════════════════════════════
function OutcomeModal({ patientId, existing, onClose, onSaved }) {
  const [f, setF] = useState(existing || {
    overall_outcome:"Good", flap_status:"N/A", graft_take:"N/A",
    wound_healing:"Primary", complication:"None", complication_notes:"",
    vss_vascularity:0, vss_pliability:0, vss_pigmentation:0, vss_height:0,
  });
  const [saving, setSaving] = useState(false);
  const vssTotal = (parseInt(f.vss_vascularity)||0)+(parseInt(f.vss_pliability)||0)+(parseInt(f.vss_pigmentation)||0)+(parseInt(f.vss_height)||0);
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
              <input style={S.input} value={f.complication_notes||""} placeholder="Details..." onChange={e=>setF({...f,complication_notes:e.target.value})} />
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

// ════════════════════════════════════════════════════════════
// SIDE BY SIDE VIEWER
// ════════════════════════════════════════════════════════════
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
                  {p.photo_label || (PHASES[p.phase]?.label)} · {new Date(p.uploaded_at).toLocaleDateString("en-IN")}
                </option>
              ))}
            </select>
            <img src={allPhotos[idx]?.url} alt="" style={{ width:"100%", borderRadius:12, maxHeight:"55vh", objectFit:"contain", background:"#111" }} />
            <p style={{ margin:"6px 0 0", color:"#94a3b8", fontSize:12, textAlign:"center" }}>
              {allPhotos[idx]?.photo_label || PHASES[allPhotos[idx]?.phase]?.label} · {new Date(allPhotos[idx]?.uploaded_at).toLocaleDateString("en-IN")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// PATIENT MODAL
// ════════════════════════════════════════════════════════════
function PatientModal({ onClose, onSaved, existing }) {
  const blank = { name:"",uhid:"",age:"",gender:"Male",diagnosis:"",ward:"",bed_number:"",category:"Burns",resident_name:"",consent_obtained:false };
  const [f, setF] = useState(existing ? { ...existing } : blank);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!f.name.trim()||!f.uhid.trim()) return alert("Name and UHID required");
    setSaving(true);
    let data, error;
    if (existing) {
      ({data,error} = await supabase.from("patients").update(f).eq("id",existing.id).select().single());
    } else {
      ({data,error} = await supabase.from("patients").insert([f]).select().single());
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
                <input style={S.input} value={f[k]||""} placeholder={lbl} onChange={e=>setF({...f,[k]:e.target.value})} />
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
          <div style={{ marginBottom:12 }}>
            <label style={S.label}>Diagnosis / Procedure</label>
            <input style={S.input} value={f.diagnosis||""} placeholder="e.g. Post-burn contracture release" onChange={e=>setF({...f,diagnosis:e.target.value})} />
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18, background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:10, padding:"10px 14px" }}>
            <input type="checkbox" id="consent" checked={!!f.consent_obtained} onChange={e=>setF({...f,consent_obtained:e.target.checked})} style={{ width:18, height:18, cursor:"pointer" }} />
            <label htmlFor="consent" style={{ fontSize:13, fontWeight:700, color:"#166534", cursor:"pointer" }}>✅ Photography consent obtained</label>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button style={{ ...S.btnPrimary, flex:1 }} onClick={save} disabled={saving}>{saving?"Saving...":existing?"Update":"Save Patient"}</button>
            <button style={{ ...S.btnGhost, flex:1 }} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// CHECKLIST UPLOAD ITEM — one row per photo prompt
// ════════════════════════════════════════════════════════════
function ChecklistItem({ item, patientId, existingPhotos, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef();
  const uploaded = existingPhotos.filter(p => p.photo_label === item.label);
  const phaseInfo = PHASES[item.phase];

  const upload = async (files) => {
    if (!files?.length) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      try {
        const compressed = await compressImage(file);
        const ext = compressed.type === "image/jpeg" ? "jpg" : "png";
        // filename = exact label, no pre-op/post-op prefix
        const path = `${patientId}/${item.phase}/${safeName(item.label)}_${Date.now()}.${ext}`;
        const { error: e1 } = await supabase.storage.from("patient-photos")
          .upload(path, compressed, { contentType: compressed.type });
        if (e1) throw e1;
        await supabase.from("patient_photos").insert([{
          patient_id: patientId,
          phase: item.phase,
          storage_path: path,
          file_name: `${safeName(item.label)}.jpg`,
          photo_label: item.label,
        }]);
      } catch (e) { alert("Upload error: " + e.message); }
    }
    setUploading(false);
    onUploaded();
  };

  const deletePhoto = async (p, e) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${p.photo_label || p.file_name}"?`)) return;
    await supabase.storage.from("patient-photos").remove([p.storage_path]);
    await supabase.from("patient_photos").delete().eq("id", p.id);
    onUploaded();
  };

  return (
    <div style={{ background:"#fff", borderRadius:12, padding:14, marginBottom:10, boxShadow:"0 1px 4px rgba(0,0,0,0.06)", border:`1px solid ${uploaded.length > 0 ? "#bbf7d0" : "#e2e8f0"}` }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, flexWrap:"wrap" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, flex:1 }}>
          {/* Status dot */}
          <div style={{ width:12, height:12, borderRadius:"50%", flexShrink:0, background: uploaded.length > 0 ? "#22c55e" : "#e2e8f0" }} />
          <div>
            <p style={{ margin:0, fontWeight:700, color:"#1e293b", fontSize:14 }}>{item.label}</p>
            <span style={{ background:phaseInfo.bg, color:phaseInfo.color, fontSize:11, fontWeight:700, padding:"1px 8px", borderRadius:99 }}>{phaseInfo.label}</span>
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {uploaded.length > 0 && (
            <span style={{ background:"#dcfce7", color:"#166534", fontSize:12, fontWeight:700, padding:"3px 10px", borderRadius:99 }}>
              ✓ {uploaded.length} uploaded
            </span>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple capture="environment" style={{ display:"none" }} onChange={e=>upload(e.target.files)} />
          <button
            style={{ background: uploaded.length > 0 ? "#f0fdf4" : phaseInfo.color, color: uploaded.length > 0 ? "#16a34a" : "#fff", border: uploaded.length > 0 ? "1.5px solid #bbf7d0" : "none", borderRadius:10, padding:"8px 16px", cursor:"pointer", fontWeight:700, fontSize:13, whiteSpace:"nowrap" }}
            onClick={() => fileRef.current.click()} disabled={uploading}
          >
            {uploading ? "⏳" : uploaded.length > 0 ? "➕ Add More" : "📷 Upload"}
          </button>
        </div>
      </div>

      {/* Thumbnails of uploaded photos for this label */}
      {uploaded.length > 0 && (
        <div style={{ display:"flex", gap:8, marginTop:10, flexWrap:"wrap" }}>
          {uploaded.map(p => (
            <div key={p.id} style={{ position:"relative", borderRadius:8, overflow:"hidden", width:72, height:72, flexShrink:0 }}>
              <img src={p.url} alt={p.photo_label} style={{ width:"100%", height:"100%", objectFit:"cover" }} />
              <button onClick={(e)=>deletePhoto(p,e)} style={{ position:"absolute", top:3, right:3, background:"rgba(0,0,0,0.65)", color:"#fff", border:"none", borderRadius:"50%", width:18, height:18, cursor:"pointer", fontSize:10, lineHeight:"18px", textAlign:"center", padding:0 }}>✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// PATIENT DETAIL
// ════════════════════════════════════════════════════════════
function PatientDetail({ patient, onBack, onDeleted }) {
  const [allPhotos, setAllPhotos]     = useState([]);
  const [outcome, setOutcome]         = useState(null);
  const [showEdit, setShowEdit]       = useState(false);
  const [showOutcome, setShowOutcome] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const [current, setCurrent]         = useState(patient);
  const [lightbox, setLightbox]       = useState(null);
  const [activePhaseTab, setActivePhaseTab] = useState("all");

  useEffect(() => { fetchAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAll = async () => {
    const { data } = await supabase.from("patient_photos").select("*")
      .eq("patient_id", current.id).order("uploaded_at");
    if (data) {
      const withUrls = data.map(row => {
        const { data: u } = supabase.storage.from("patient-photos").getPublicUrl(row.storage_path);
        return { ...row, url: u.publicUrl };
      });
      setAllPhotos(withUrls);
    }
    const { data: od } = await supabase.from("patient_outcomes").select("*")
      .eq("patient_id", current.id).order("created_at", { ascending:false }).limit(1);
    if (od?.[0]) setOutcome(od[0]);
  };

  const handleExport = async () => {
    const grouped = { preop:[], intraop:[], postop:[] };
    allPhotos.forEach(p => grouped[p.phase]?.push(p));
    await exportToFolder([{ ...current, _photos:grouped }], setExportStatus);
  };

  const deletePatient = async () => {
    if (!window.confirm(`Permanently delete ${current.name} and ALL data?`)) return;
    if (allPhotos.length) await supabase.storage.from("patient-photos").remove(allPhotos.map(p=>p.storage_path));
    await supabase.from("patients").delete().eq("id", current.id);
    onDeleted();
  };

  const checklist = PHOTO_CHECKLIST[current.category] || GENERIC_CHECKLIST;
  const phaseGroups = { preop: checklist.filter(i=>i.phase==="preop"), intraop: checklist.filter(i=>i.phase==="intraop"), postop: checklist.filter(i=>i.phase==="postop") };
  const completedCount = checklist.filter(item => allPhotos.some(p => p.photo_label === item.label)).length;
  const cc = catColors[current.category] || "#94a3b8";
  const outcomeColor = outcome ? ({Excellent:"#059669",Good:"#3b82f6",Fair:"#d97706",Poor:"#ef4444",Complication:"#7c3aed"}[outcome.overall_outcome]||"#94a3b8") : null;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showEdit && <PatientModal existing={current} onClose={()=>setShowEdit(false)} onSaved={u=>{setCurrent(u);setShowEdit(false);}} />}
      {showOutcome && <OutcomeModal patientId={current.id} existing={outcome} onClose={()=>setShowOutcome(false)} onSaved={fetchAll} />}
      {showCompare && <SideBySideViewer allPhotos={allPhotos} onClose={()=>setShowCompare(false)} />}

      {lightbox && (
        <div style={{ ...S.overlay, background:"rgba(0,0,0,0.94)", zIndex:1000 }} onClick={()=>setLightbox(null)}>
          <div style={{ textAlign:"center" }}>
            <img src={lightbox.url} alt="" style={{ maxWidth:"95vw", maxHeight:"80vh", borderRadius:12, objectFit:"contain" }} />
            <p style={{ color:"#e2e8f0", fontWeight:700, marginTop:10, fontSize:14 }}>{lightbox.label}</p>
          </div>
          <button onClick={()=>setLightbox(null)} style={{ position:"absolute", top:20, right:24, background:"rgba(255,255,255,0.15)", border:"none", color:"#fff", borderRadius:8, padding:"8px 16px", cursor:"pointer", fontWeight:700 }}>✕</button>
        </div>
      )}

      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", background:exportStatus==="done"?"#059669":"#1e293b", color:"#fff", padding:"12px 28px", borderRadius:12, fontWeight:700, zIndex:2000, fontSize:14, whiteSpace:"nowrap", boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
          {exportStatus==="picking"?"📁 Select your SurgicalPhotoVault folder...":exportStatus==="done"?"✅ Files saved!": `⏳ ${exportStatus}`}
        </div>
      )}

      {/* Hero */}
      <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"20px 20px 80px" }}>
        <div style={{ maxWidth:760, margin:"0 auto" }}>
          <button onClick={onBack} style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff", borderRadius:10, padding:"7px 14px", cursor:"pointer", fontWeight:700, marginBottom:14, fontSize:13 }}>← Back</button>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:10 }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                <h1 style={{ margin:0, color:"#fff", fontSize:24, fontWeight:900 }}>{current.name}</h1>
                <span style={{ background:cc, color:"#fff", padding:"3px 12px", borderRadius:99, fontSize:12, fontWeight:800 }}>{current.category}</span>
                {current.consent_obtained && <span style={{ background:"#059669", color:"#fff", padding:"3px 10px", borderRadius:99, fontSize:11, fontWeight:700 }}>✅ Consent</span>}
              </div>
              <p style={{ color:"#94a3b8", margin:"6px 0 2px", fontSize:13 }}>
                UHID: <b style={{ color:"#e2e8f0" }}>{current.uhid}</b> · Bed: <b style={{ color:"#e2e8f0" }}>{current.bed_number||"—"}</b> · Ward: <b style={{ color:"#e2e8f0" }}>{current.ward||"—"}</b>
              </p>
              <p style={{ color:"#94a3b8", margin:0, fontSize:13 }}>{current.diagnosis}{current.resident_name&&` · 👨‍⚕️ ${current.resident_name}`}</p>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              <button style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }} onClick={()=>setShowEdit(true)}>✏️</button>
              <button style={{ background:"rgba(220,38,38,0.2)", border:"1px solid #fca5a5", color:"#fca5a5", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontWeight:700, fontSize:13 }} onClick={deletePatient}>🗑</button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth:760, margin:"-50px auto 0", padding:"0 16px" }}>
        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginBottom:14 }}>
          {[
            {l:"Total",    v:allPhotos.length,                                    c:"#6366f1"},
            {l:"Pre-Op",   v:allPhotos.filter(p=>p.phase==="preop").length,       c:"#3b82f6"},
            {l:"Intra-Op", v:allPhotos.filter(p=>p.phase==="intraop").length,     c:"#d97706"},
            {l:"Post-Op",  v:allPhotos.filter(p=>p.phase==="postop").length,      c:"#059669"},
          ].map(({l,v,c})=>(
            <div key={l} style={{ background:"#fff", borderRadius:14, padding:"12px 8px", textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.08)", borderTop:`3px solid ${c}` }}>
              <p style={{ margin:0, fontSize:22, fontWeight:900, color:c }}>{v}</p>
              <p style={{ margin:"2px 0 0", fontSize:11, color:"#94a3b8", fontWeight:700 }}>{l}</p>
            </div>
          ))}
        </div>

        {/* Checklist Progress */}
        <div style={{ background:"#fff", borderRadius:14, padding:14, marginBottom:14, boxShadow:"0 2px 8px rgba(0,0,0,0.06)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
            <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:14 }}>📋 Photo Checklist</p>
            <span style={{ fontWeight:800, color: completedCount===checklist.length?"#059669":"#6366f1", fontSize:14 }}>{completedCount}/{checklist.length} complete</span>
          </div>
          <div style={{ background:"#f1f5f9", borderRadius:99, height:8, overflow:"hidden" }}>
            <div style={{ background: completedCount===checklist.length?"#22c55e":"#6366f1", height:"100%", width:`${(completedCount/checklist.length)*100}%`, borderRadius:99, transition:"width 0.4s" }} />
          </div>
        </div>

        {/* Action Row */}
        <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
          <button style={{ ...S.btnPrimary, flex:1, padding:"11px", fontSize:13 }} onClick={()=>setShowOutcome(true)}>
            📊 {outcome?"Update Outcome":"Add Outcome Score"}
          </button>
          <button style={{ ...S.btnGhost, flex:1, padding:"11px", fontSize:13 }} onClick={()=>setShowCompare(true)} disabled={allPhotos.length<2}>
            🔍 Compare
          </button>
          <button style={{ background:"#059669", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, fontSize:13, flex:1, padding:"11px" }} onClick={handleExport}>
            💾 Export
          </button>
        </div>

        {/* Outcome Summary */}
        {outcome && (
          <div style={{ background:"#fff", borderRadius:14, padding:14, marginBottom:14, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", borderLeft:`4px solid ${outcomeColor}` }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8 }}>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
                <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:13, marginRight:4 }}>Outcome:</p>
                <span style={{ background:outcomeColor, color:"#fff", padding:"2px 12px", borderRadius:99, fontWeight:800, fontSize:13 }}>{outcome.overall_outcome}</span>
                {outcome.vss_total>0 && <span style={{ background:"#f1f5f9", color:"#475569", padding:"2px 12px", borderRadius:99, fontSize:13, fontWeight:700 }}>VSS: {outcome.vss_total}/13</span>}
                {outcome.complication!=="None" && <span style={{ background:"#fee2e2", color:"#dc2626", padding:"2px 12px", borderRadius:99, fontSize:13, fontWeight:700 }}>⚠️ {outcome.complication}</span>}
              </div>
              <button style={{ ...S.btnGhost, padding:"5px 12px", fontSize:12 }} onClick={()=>setShowOutcome(true)}>Edit</button>
            </div>
          </div>
        )}

        {/* Phase Tabs for Checklist */}
        <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
          {[["all","All Photos"],["preop","Pre-Op"],["intraop","Intra-Op"],["postop","Post-Op"]].map(([key,label])=>(
            <button key={key} onClick={()=>setActivePhaseTab(key)} style={{
              padding:"8px 18px", border:`2px solid ${activePhaseTab===key ? (key==="all"?"#6366f1":PHASES[key]?.color||"#6366f1") : "#e2e8f0"}`,
              borderRadius:99, cursor:"pointer", fontWeight:700, fontSize:13,
              background: activePhaseTab===key ? (key==="all"?"#eef2ff":PHASES[key]?.bg||"#eef2ff") : "#fff",
              color: activePhaseTab===key ? (key==="all"?"#6366f1":PHASES[key]?.color||"#6366f1") : "#94a3b8",
            }}>{label} ({key==="all"?checklist.length:(phaseGroups[key]?.length||0)})</button>
          ))}
        </div>

        {/* Checklist Items */}
        {(activePhaseTab==="all" ? checklist : phaseGroups[activePhaseTab]||[]).map((item,i) => (
          <ChecklistItem
            key={i}
            item={item}
            patientId={current.id}
            existingPhotos={allPhotos}
            onUploaded={fetchAll}
          />
        ))}

        {/* All Photos Gallery (compact) */}
        {allPhotos.length > 0 && (
          <div style={{ background:"#fff", borderRadius:14, padding:16, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", marginTop:14, marginBottom:14 }}>
            <p style={{ margin:"0 0 12px", fontWeight:800, color:"#1e293b", fontSize:14 }}>🖼 All Uploaded Photos</p>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(90px,1fr))", gap:8 }}>
              {allPhotos.map(p=>(
                <div key={p.id} onClick={()=>setLightbox({ url:p.url, label:p.photo_label||PHASES[p.phase]?.label })}
                  style={{ position:"relative", borderRadius:10, overflow:"hidden", cursor:"pointer", boxShadow:"0 1px 4px rgba(0,0,0,0.1)" }}>
                  <img src={p.url} alt="" style={{ width:"100%", aspectRatio:"1", objectFit:"cover", display:"block" }} />
                  <div style={{ position:"absolute", bottom:0, left:0, right:0, background:"rgba(0,0,0,0.55)", padding:"3px 5px" }}>
                    <p style={{ margin:0, fontSize:9, color:"#fff", lineHeight:1.3 }}>{p.photo_label || PHASES[p.phase]?.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <div style={{ height:40 }} />
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// MAIN APP
// ════════════════════════════════════════════════════════════
export default function App() {
  const [patients, setPatients]         = useState([]);
  const [selected, setSelected]         = useState(null);
  const [showAdd, setShowAdd]           = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [search, setSearch]             = useState("");
  const [filterCat, setFilterCat]       = useState("All");
  const [exportStatus, setExportStatus] = useState(null);

  useEffect(() => { fetchPatients(); }, []);

  const fetchPatients = async () => {
    const { data } = await supabase.from("patients").select("*").order("created_at", { ascending:false });
    if (data) setPatients(data);
  };

  const handleExportAll = async () => {
    if (!filtered.length) return;
    if (!window.confirm(`Export all ${filtered.length} patients?`)) return;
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
    const matchSearch = p.name?.toLowerCase().includes(q)||p.uhid?.toLowerCase().includes(q)||p.bed_number?.toLowerCase().includes(q)||p.resident_name?.toLowerCase().includes(q);
    return matchSearch && (filterCat==="All"||p.category===filterCat);
  });

  if (showResearch) return <ResearchPage onClose={()=>{ setShowResearch(false); fetchPatients(); }} />;
  if (selected) return <PatientDetail patient={selected} onBack={()=>{ setSelected(null); fetchPatients(); }} onDeleted={()=>{ setSelected(null); fetchPatients(); }} />;

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {showAdd && <PatientModal onClose={()=>setShowAdd(false)} onSaved={p=>{ fetchPatients(); setSelected(p); }} />}

      {exportStatus && (
        <div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", background:exportStatus==="done"?"#059669":"#1e293b", color:"#fff", padding:"12px 28px", borderRadius:12, fontWeight:700, zIndex:2000, fontSize:14, whiteSpace:"nowrap", boxShadow:"0 8px 24px rgba(0,0,0,0.3)" }}>
          {exportStatus==="picking"?"📁 Choose folder...":exportStatus==="done"?"✅ Export complete!":exportStatus==="loading"?"🔄 Loading...": `⏳ ${exportStatus}`}
        </div>
      )}

      <div style={{ background:"linear-gradient(135deg,#0f172a 0%,#1e40af 100%)", padding:"22px 20px 32px" }}>
        <div style={{ maxWidth:760, margin:"0 auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10, marginBottom:18 }}>
            <div>
              <h1 style={{ margin:0, color:"#fff", fontSize:22, fontWeight:900 }}>🏥 Surgical Photo Vault</h1>
              <p style={{ margin:"4px 0 0", color:"#93c5fd", fontSize:13 }}>{patients.length} patients registered</p>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              <button style={{ ...S.btnPrimary, padding:"9px 14px", fontSize:13 }} onClick={()=>setShowAdd(true)}>➕ New Patient</button>
              <button style={{ background:"#7c3aed", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, fontSize:13, padding:"9px 14px" }} onClick={()=>setShowResearch(true)}>🔬 Research</button>
              <button style={{ background:"#059669", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, fontSize:13, padding:"9px 14px" }} onClick={handleExportAll}>💾 Export All</button>
            </div>
          </div>
          <input style={{ ...S.input, background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff", borderRadius:12 }}
            placeholder="🔍 Search name, UHID, bed or resident..."
            value={search} onChange={e=>setSearch(e.target.value)}
          />
        </div>
      </div>

      <div style={{ maxWidth:760, margin:"0 auto", padding:"0 16px" }}>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap", padding:"14px 0 8px" }}>
          {["All",...CATEGORIES].map(c=>(
            <button key={c} onClick={()=>setFilterCat(c)} style={{ padding:"6px 12px", border:"none", borderRadius:99, cursor:"pointer", fontSize:11, fontWeight:700, whiteSpace:"nowrap", background:filterCat===c?(catColors[c]||"#6366f1"):"#fff", color:filterCat===c?"#fff":"#64748b", boxShadow:"0 1px 3px rgba(0,0,0,0.08)" }}>{c}</button>
          ))}
        </div>

        {filtered.length===0
          ? <div style={{ textAlign:"center", padding:"60px 0", color:"#94a3b8" }}>
              <p style={{ fontSize:36, margin:0 }}>🏥</p>
              <p style={{ fontWeight:700, color:"#64748b" }}>No patients found</p>
            </div>
          : filtered.map(p=>{
              const cc = catColors[p.category]||"#94a3b8";
              return (
                <div key={p.id} onClick={()=>setSelected(p)}
                  style={{ background:"#fff", borderRadius:14, padding:14, marginBottom:10, cursor:"pointer", boxShadow:"0 2px 8px rgba(0,0,0,0.06)", borderLeft:`4px solid ${cc}` }}
                  onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-1px)";e.currentTarget.style.boxShadow="0 6px 16px rgba(0,0,0,0.1)";}}
                  onMouseLeave={e=>{e.currentTarget.style.transform="none";e.currentTarget.style.boxShadow="0 2px 8px rgba(0,0,0,0.06)";}}
                >
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div style={{ flex:1 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:3 }}>
                        <span style={{ fontWeight:800, fontSize:15, color:"#1e293b" }}>{p.name}</span>
                        <span style={{ background:cc, color:"#fff", padding:"2px 10px", borderRadius:99, fontSize:11, fontWeight:800 }}>{p.category}</span>
                        {!p.consent_obtained && <span style={{ background:"#fee2e2", color:"#dc2626", padding:"2px 8px", borderRadius:99, fontSize:10, fontWeight:700 }}>⚠️ No Consent</span>}
                      </div>
                      <p style={{ margin:"2px 0", color:"#64748b", fontSize:12 }}>UHID: {p.uhid} · Bed: {p.bed_number||"—"} · Ward: {p.ward||"—"}</p>
                      {p.resident_name && <p style={{ margin:"1px 0 0", color:"#94a3b8", fontSize:12 }}>👨‍⚕️ {p.resident_name}</p>}
                    </div>
                    <span style={{ color:"#cbd5e1", fontSize:20 }}>›</span>
                  </div>
                </div>
              );
            })
        }
        <div style={{ height:40 }} />
      </div>
    </div>
  );
}

const S = {
  overlay:{ position:"fixed", inset:0, background:"rgba(0,0,0,0.55)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:999, padding:16 },
  modal:{ background:"#fff", borderRadius:20, maxHeight:"92vh", overflowY:"auto", boxShadow:"0 20px 60px rgba(0,0,0,0.3)" },
  input:{ width:"100%", padding:"10px 14px", borderRadius:10, border:"1px solid #e2e8f0", fontSize:13, boxSizing:"border-box" },
  label:{ display:"block", fontSize:12, fontWeight:700, color:"#475569", marginBottom:3 },
  btnPrimary:{ padding:"10px 20px", background:"#2563eb", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:700 },
  btnGhost:{ padding:"10px 20px", background:"transparent", color:"#64748b", border:"1.5px solid #e2e8f0", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:700 },
};