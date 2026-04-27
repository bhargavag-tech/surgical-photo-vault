import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.https://odeksfrfjptbjlzzeohk.supabase.co,
  process.env.eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kZWtzZnJmanB0Ympsenplb2hrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQyMDIwMDQsImV4cCI6MjA4OTc3ODAwNH0.ykC9pbZyq6ceV0nyBZM0AMHTszIXVopTDsQjrorZ278
);

const CATEGORIES = [
  "All","Burns","Free Flaps","Pedicled Flaps","Facial Fractures",
  "Cleft Lip & Palate","Skin Grafting","Hand Surgery",
  "Breast Reconstruction","Head & Neck","Trauma & Wound",
  "Orthognathic Surgery","Microsurgery","Other",
];

const OUTCOMES = ["All","Excellent","Good","Fair","Poor","Complication"];
const COMPLICATIONS = ["None","SSI","Haematoma","Seroma","Flap failure","Partial graft loss","Total graft loss","Wound dehiscence","Other"];

export default function ResearchPage({ onClose }) {
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [searched, setSearched] = useState(false);
  const [logbook, setLogbook]   = useState([]);
  const [tab, setTab]           = useState("search"); // search | logbook | stats

  const [filters, setFilters] = useState({
    category:"All", outcome:"All", complication:"All",
    minAge:"", maxAge:"", gender:"All",
    dateFrom:"", dateTo:"", residentName:"", keyword:"",
  });

  const search = async () => {
    setLoading(true);
    let q = supabase.from("patients").select(`
      *, patient_outcomes(*), patient_photos(id, phase)
    `);
    if (filters.category !== "All") q = q.eq("category", filters.category);
    if (filters.gender !== "All") q = q.eq("gender", filters.gender);
    if (filters.minAge) q = q.gte("age", parseInt(filters.minAge));
    if (filters.maxAge) q = q.lte("age", parseInt(filters.maxAge));
    if (filters.dateFrom) q = q.gte("created_at", filters.dateFrom);
    if (filters.dateTo) q = q.lte("created_at", filters.dateTo + "T23:59:59");
    if (filters.residentName) q = q.ilike("resident_name", `%${filters.residentName}%`);
    if (filters.keyword) q = q.or(`name.ilike.%${filters.keyword}%,diagnosis.ilike.%${filters.keyword}%`);
    const { data } = await q.order("created_at", { ascending:false });
    let filtered = data || [];
    if (filters.outcome !== "All") {
      filtered = filtered.filter(p => p.patient_outcomes?.some(o => o.overall_outcome === filters.outcome));
    }
    if (filters.complication !== "All") {
      filtered = filtered.filter(p => p.patient_outcomes?.some(o => o.complication === filters.complication));
    }
    setResults(filtered);
    setLoading(false);
    setSearched(true);
  };

  const exportCSV = () => {
    const rows = [
      ["Name","UHID","Age","Gender","Category","Diagnosis","Ward","Resident","Date","Photos","Outcome","VSS","Complication","Flap Status","Graft Take"],
      ...results.map(p => {
        const o = p.patient_outcomes?.[0] || {};
        const photoCount = p.patient_photos?.length || 0;
        return [p.name, p.uhid, p.age, p.gender, p.category, p.diagnosis, p.ward, p.resident_name||"", new Date(p.created_at).toLocaleDateString("en-IN"), photoCount, o.overall_outcome||"", o.vss_total||"", o.complication||"", o.flap_status||"", o.graft_take||""];
      })
    ];
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type:"text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `research_export_${new Date().toLocaleDateString("en-IN").replace(/\//g,"-")}.csv`;
    a.click();
  };

  const fetchLogbook = async () => {
    setLoading(true);
    const { data } = await supabase.from("patients")
      .select("resident_name, category, created_at, name, diagnosis, patient_outcomes(overall_outcome)")
      .not("resident_name", "is", null).order("created_at", { ascending:false });
    setLogbook(data || []);
    setLoading(false);
  };

  useEffect(() => { if (tab === "logbook") fetchLogbook(); }, [tab]);

  // Group logbook by resident
  const logbookByResident = logbook.reduce((acc, p) => {
    const r = p.resident_name || "Unknown";
    if (!acc[r]) acc[r] = [];
    acc[r].push(p); return acc;
  }, {});

  return (
    <div style={{ minHeight:"100vh", background:"#f1f5f9" }}>
      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#0f172a,#1e40af)", padding:"20px 20px 28px" }}>
        <div style={{ maxWidth:800, margin:"0 auto" }}>
          <button onClick={onClose} style={{ background:"rgba(255,255,255,0.1)", border:"1px solid rgba(255,255,255,0.2)", color:"#fff", borderRadius:10, padding:"7px 14px", cursor:"pointer", fontWeight:700, marginBottom:14, fontSize:13 }}>← Back</button>
          <h1 style={{ margin:0, color:"#fff", fontSize:22, fontWeight:900 }}>🔬 Research & Logbook</h1>
          <p style={{ margin:"4px 0 0", color:"#93c5fd", fontSize:13 }}>Search cases, export data, view resident logbook</p>
        </div>
      </div>

      <div style={{ maxWidth:800, margin:"0 auto", padding:"20px 16px" }}>
        {/* Tabs */}
        <div style={{ display:"flex", gap:8, marginBottom:20 }}>
          {[["search","🔍 Case Search"],["logbook","📋 Resident Logbook"]].map(([key,label])=>(
            <button key={key} onClick={()=>setTab(key)} style={{ padding:"10px 20px", border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, fontSize:14, background:tab===key?"#1e40af":"#fff", color:tab===key?"#fff":"#64748b", boxShadow:"0 2px 6px rgba(0,0,0,0.08)" }}>{label}</button>
          ))}
        </div>

        {/* ── CASE SEARCH ── */}
        {tab==="search" && (
          <div>
            <div style={{ background:"#fff", borderRadius:16, padding:20, boxShadow:"0 2px 8px rgba(0,0,0,0.06)", marginBottom:16 }}>
              <p style={{ margin:"0 0 14px", fontWeight:900, color:"#1e293b", fontSize:15 }}>Filter Cases</p>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
                <div>
                  <label style={S.label}>Category</label>
                  <select style={S.input} value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}>
                    {CATEGORIES.map(c=><option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={S.label}>Gender</label>
                  <select style={S.input} value={filters.gender} onChange={e=>setFilters({...filters,gender:e.target.value})}>
                    <option value="All">All</option><option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </div>
                <div>
                  <label style={S.label}>Min Age</label>
                  <input style={S.input} type="number" placeholder="e.g. 10" value={filters.minAge} onChange={e=>setFilters({...filters,minAge:e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Max Age</label>
                  <input style={S.input} type="number" placeholder="e.g. 60" value={filters.maxAge} onChange={e=>setFilters({...filters,maxAge:e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Outcome</label>
                  <select style={S.input} value={filters.outcome} onChange={e=>setFilters({...filters,outcome:e.target.value})}>
                    {OUTCOMES.map(o=><option key={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label style={S.label}>Complication</label>
                  <select style={S.input} value={filters.complication} onChange={e=>setFilters({...filters,complication:e.target.value})}>
                    {["All",...COMPLICATIONS].map(c=><option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={S.label}>Date From</label>
                  <input style={S.input} type="date" value={filters.dateFrom} onChange={e=>setFilters({...filters,dateFrom:e.target.value})} />
                </div>
                <div>
                  <label style={S.label}>Date To</label>
                  <input style={S.input} type="date" value={filters.dateTo} onChange={e=>setFilters({...filters,dateTo:e.target.value})} />
                </div>
              </div>
              <div style={{ marginBottom:12 }}>
                <label style={S.label}>Keyword (name / diagnosis)</label>
                <input style={S.input} placeholder="e.g. contracture, DIEP, mandible" value={filters.keyword} onChange={e=>setFilters({...filters,keyword:e.target.value})} />
              </div>
              <div style={{ marginBottom:16 }}>
                <label style={S.label}>Resident Name</label>
                <input style={S.input} placeholder="Filter by resident" value={filters.residentName} onChange={e=>setFilters({...filters,residentName:e.target.value})} />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button style={{ ...S.btnPrimary, flex:2 }} onClick={search} disabled={loading}>{loading?"Searching...":"🔍 Search Cases"}</button>
                <button style={{ ...S.btnGhost, flex:1 }} onClick={()=>{ setFilters({ category:"All",outcome:"All",complication:"All",minAge:"",maxAge:"",gender:"All",dateFrom:"",dateTo:"",residentName:"",keyword:"" }); setResults([]); setSearched(false); }}>Reset</button>
              </div>
            </div>

            {searched && (
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                  <p style={{ margin:0, fontWeight:700, color:"#1e293b" }}>{results.length} case{results.length!==1?"s":""} found</p>
                  {results.length>0 && <button style={{ ...S.btnSuccess, padding:"8px 16px", fontSize:13 }} onClick={exportCSV}>📊 Export CSV</button>}
                </div>
                {results.length===0
                  ? <div style={{ background:"#fff", borderRadius:16, padding:32, textAlign:"center", color:"#94a3b8" }}>No cases match these filters.</div>
                  : results.map(p=>{
                      const o = p.patient_outcomes?.[0];
                      const photoCount = p.patient_photos?.length || 0;
                      return (
                        <div key={p.id} style={{ background:"#fff", borderRadius:14, padding:16, marginBottom:10, boxShadow:"0 1px 4px rgba(0,0,0,0.07)" }}>
                          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:8 }}>
                            <div>
                              <p style={{ margin:0, fontWeight:800, color:"#1e293b", fontSize:15 }}>{p.name} <span style={{ color:"#94a3b8", fontWeight:400, fontSize:13 }}>· {p.age}y {p.gender}</span></p>
                              <p style={{ margin:"3px 0", color:"#64748b", fontSize:13 }}>UHID: {p.uhid} · {p.category} · {p.diagnosis}</p>
                              <p style={{ margin:"2px 0 0", color:"#94a3b8", fontSize:12 }}>Resident: {p.resident_name||"—"} · {new Date(p.created_at).toLocaleDateString("en-IN")} · {photoCount} photos</p>
                            </div>
                            {o && (
                              <div style={{ textAlign:"right" }}>
                                <span style={{ background: o.overall_outcome==="Excellent"?"#d1fae5":o.overall_outcome==="Good"?"#dbeafe":o.overall_outcome==="Fair"?"#fef9c3":o.overall_outcome==="Poor"?"#fee2e2":"#f3f4f6", color:"#1e293b", padding:"3px 12px", borderRadius:99, fontSize:12, fontWeight:700 }}>{o.overall_outcome}</span>
                                {o.vss_total && <p style={{ margin:"4px 0 0", fontSize:12, color:"#64748b" }}>VSS: {o.vss_total}/13</p>}
                                {o.complication && o.complication!=="None" && <p style={{ margin:"2px 0 0", fontSize:12, color:"#ef4444" }}>⚠️ {o.complication}</p>}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                }
              </div>
            )}
          </div>
        )}

        {/* ── RESIDENT LOGBOOK ── */}
        {tab==="logbook" && (
          <div>
            {loading ? <p>Loading...</p> : Object.keys(logbookByResident).length===0
              ? <div style={{ background:"#fff", borderRadius:16, padding:32, textAlign:"center", color:"#94a3b8" }}>
                  <p style={{ fontSize:16 }}>No resident data yet.</p>
                  <p style={{ fontSize:13 }}>Residents need to be assigned to patients. Make sure "Resident Name" is filled when adding patients.</p>
                </div>
              : Object.entries(logbookByResident).map(([resident, cases])=>{
                  const catMap = cases.reduce((a,c)=>{ a[c.category]=(a[c.category]||0)+1; return a; },{});
                  return (
                    <div key={resident} style={{ background:"#fff", borderRadius:16, padding:20, marginBottom:14, boxShadow:"0 2px 8px rgba(0,0,0,0.06)" }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                        <div>
                          <p style={{ margin:0, fontWeight:900, color:"#1e293b", fontSize:16 }}>👨‍⚕️ {resident}</p>
                          <p style={{ margin:"2px 0 0", color:"#64748b", fontSize:13 }}>{cases.length} total cases documented</p>
                        </div>
                        <span style={{ background:"#eff6ff", color:"#1d4ed8", padding:"6px 16px", borderRadius:99, fontWeight:800, fontSize:18 }}>{cases.length}</span>
                      </div>
                      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:14 }}>
                        {Object.entries(catMap).map(([cat,count])=>(
                          <span key={cat} style={{ background:"#f1f5f9", color:"#475569", padding:"3px 10px", borderRadius:99, fontSize:12, fontWeight:700 }}>{cat}: {count}</span>
                        ))}
                      </div>
                      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                        <thead>
                          <tr style={{ background:"#f8fafc" }}>
                            {["Patient","Category","Diagnosis","Date","Outcome"].map(h=>(
                              <th key={h} style={{ padding:"8px 10px", textAlign:"left", color:"#64748b", fontWeight:700, borderBottom:"1px solid #e2e8f0", fontSize:12 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cases.map((c,i)=>(
                            <tr key={i} style={{ borderBottom:"1px solid #f1f5f9" }}>
                              <td style={{ padding:"8px 10px", color:"#1e293b", fontWeight:600 }}>{c.name}</td>
                              <td style={{ padding:"8px 10px", color:"#64748b" }}>{c.category}</td>
                              <td style={{ padding:"8px 10px", color:"#64748b" }}>{c.diagnosis||"—"}</td>
                              <td style={{ padding:"8px 10px", color:"#94a3b8", whiteSpace:"nowrap" }}>{new Date(c.created_at).toLocaleDateString("en-IN")}</td>
                              <td style={{ padding:"8px 10px" }}>{c.patient_outcomes?.[0]?.overall_outcome || <span style={{ color:"#cbd5e1" }}>—</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })
            }
          </div>
        )}
      </div>
    </div>
  );
}

const S = {
  input:{ width:"100%", padding:"9px 12px", borderRadius:9, border:"1px solid #e2e8f0", fontSize:13, boxSizing:"border-box" },
  label:{ display:"block", fontSize:12, fontWeight:700, color:"#475569", marginBottom:3 },
  btnPrimary:{ padding:"10px 20px", background:"#2563eb", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:700 },
  btnSuccess:{ padding:"10px 20px", background:"#059669", color:"#fff", border:"none", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:700 },
  btnGhost:{ padding:"10px 20px", background:"transparent", color:"#64748b", border:"1.5px solid #e2e8f0", borderRadius:10, cursor:"pointer", fontSize:14, fontWeight:700 },
};