import React,{useEffect,useRef,useState} from 'react';
import {DocumentPanel} from './documents';
export type Patient={id:string;mrn:string;full_name:string;phone:string|null;birth_date?:string|null;sex?:string|null;address?:string|null;age_years?:number|null;age_recorded_on?:string|null;emergency_name?:string|null;emergency_phone?:string|null;version:number};
type SearchResult={items:Patient[];page:number;has_more:boolean};
type Fields={full_name:string;phone:string;birth_date:string;age_years:string;sex:string;address:string;emergency_name:string;emergency_phone:string};
type Payload=Omit<Fields,'age_years'|'sex'>&{age_years:number|null;duplicate_reason:string|null;request_id?:string;version?:number;sex:string|null};
class PatientError extends Error{constructor(message:string,readonly code?:string,readonly matches:Patient[]=[]){super(message)}}
async function api<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
 const res=await fetch('/api/patients'+path,{method,headers:{Authorization:'Bearer '+sessionStorage.getItem('clinic-development-token'),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal});
 const result=await res.json() as {error?:string;code?:string;matches?:Patient[]};
 if(!res.ok)throw new PatientError(result.error||'Unable to complete the request',result.code,result.matches);
 return result as T;
}
function usePatientSearch(query:string,page:number,revision:number,limit=25){
 const [result,setResult]=useState<SearchResult>({items:[],page:1,has_more:false});const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 useEffect(()=>{const abort=new AbortController();let active=true;setLoading(true);setError('');setResult({items:[],page,has_more:false});
 const timer=window.setTimeout(()=>api<SearchResult>('/search','POST',{query,page,limit},abort.signal).then(r=>{if(active)setResult(r)}).catch(e=>{if(active)setError(e.message||'Search failed')}).finally(()=>{if(active)setLoading(false)}),query?250:0);
 return()=>{active=false;abort.abort();window.clearTimeout(timer)}},[query,page,revision,limit]);
 return {result,loading,error};
}
function details(p:Patient){return [p.mrn,p.phone||'No phone',p.birth_date?'DOB '+p.birth_date:p.age_years!=null?'Age '+p.age_years+' (recorded '+(p.age_recorded_on||'unknown date')+')':''].filter(Boolean).join(' · ')}
function fieldsFor(p?:Patient):Fields{return {full_name:p?.full_name||'',phone:p?.phone||'',birth_date:p?.birth_date||'',age_years:p?.age_years==null?'':String(p.age_years),sex:p?.sex||'',address:p?.address||'',emergency_name:p?.emergency_name||'',emergency_phone:p?.emergency_phone||''}}
export function PatientPicker({label,selected,onSelect}:{label:string;selected:Patient|null;onSelect:(p:Patient)=>void}){
 const [query,setQuery]=useState('');const [page,setPage]=useState(1);const [retry,setRetry]=useState(0);const {result,loading,error}=usePatientSearch(query,page,retry,12);
 return <div className="patient-picker"><label>{label}<input placeholder="Name, mobile or patient ID" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>{selected&&<div className="patient-feedback"><strong>{selected.full_name}</strong><br/><small>{details(selected)}</small></div>}
 {error&&<div role="alert">{error} <button type="button" onClick={()=>setRetry(v=>v+1)}>Retry</button></div>}{loading&&<small role="status">Searching…</small>}
 {!loading&&!error&&!result.items.length&&<p>No matching patients.</p>}
 {result.items.map(p=><button type="button" className={'record '+(selected?.id===p.id?'chosen':'')} key={p.id} onClick={()=>onSelect(p)}><b>{p.full_name}</b><span>{details(p)}</span></button>)}
 {(page>1||result.has_more)&&<div className="patient-pagination"><button type="button" disabled={page===1||loading} onClick={()=>setPage(p=>p-1)}>Previous</button><button type="button" disabled={!result.has_more||loading} onClick={()=>setPage(p=>p+1)}>Next</button></div>}</div>
}
function PatientForm({existing,onCancel,onSaved,onOpen}:{existing?:Patient;onCancel:()=>void;onSaved:(p:Patient)=>void;onOpen:(p:Patient)=>void}){
 const [values,setValues]=useState<Fields>(()=>fieldsFor(existing));const [busy,setBusy]=useState(false);const lock=useRef(false);const [error,setError]=useState('');const [matches,setMatches]=useState<Patient[]>([]);const [reason,setReason]=useState('');const [review,setReview]=useState(false);const requestId=useRef(crypto.randomUUID());const dirty=useRef(false);
 function change(k:keyof Fields,value:string){dirty.current=true;setValues(v=>({...v,[k]:value,...(k==='birth_date'&&value?{age_years:''}:k==='age_years'&&value?{birth_date:''}:{})}));setError('');setMatches([]);setReview(false);setReason('')}
 async function submit(){if(lock.current)return;if(matches.length&&(!review||reason.trim().length<10)){setError('Review the possible matches and explain why this is a different patient.');return}
 lock.current=true;setBusy(true);setError('');
 try{const payload:Payload={...values,sex:values.sex||null,age_years:values.age_years===''?null:Number(values.age_years),duplicate_reason:matches.length?reason.trim():null,...(existing?{version:existing.version}:{request_id:requestId.current})};
 const r=await api<{patient:Patient}>(existing?'/'+existing.id:'',existing?'PUT':'POST',payload);
 dirty.current=false;onSaved(r.patient);
 }catch(e){const failure=e as PatientError;setError(failure.message);if(failure.code==='POSSIBLE_DUPLICATE'){setMatches(failure.matches);setReview(false);setReason('')}}finally{lock.current=false;setBusy(false)}}
 function cancel(){if(!dirty.current||window.confirm('Discard unsaved patient details?'))onCancel()}
 return <section className="panel patient-form" aria-labelledby="patient-form-title"><div className="top"><div><h2 id="patient-form-title">{existing?'Edit patient details':'Register new patient'}</h2><p>{existing?existing.mrn:'Enter the name first. Add other details when available.'}</p></div></div>
 <form onSubmit={e=>{e.preventDefault();void submit()}}><fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}><div className="patient-fields">
 <label className="wide">Full name (required)<input autoFocus required minLength={2} maxLength={200} value={values.full_name} onChange={e=>change('full_name',e.target.value)} autoComplete="off"/></label>
 <label>Mobile number<input type="tel" maxLength={30} value={values.phone} onChange={e=>change('phone',e.target.value)} autoComplete="off"/></label>
 <label>Gender / sex (optional)<select value={values.sex} onChange={e=>change('sex',e.target.value)}><option value="">Not recorded</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="not_disclosed">Prefer not to disclose</option></select></label>
 <label>Date of birth<input type="date" min="1900-01-01" max={new Date().toISOString().slice(0,10)} value={values.birth_date} onChange={e=>change('birth_date',e.target.value)}/></label>
 <label>Age in years (if DOB unknown)<input type="number" min={0} max={125} step={1} value={values.age_years} onChange={e=>change('age_years',e.target.value)}/></label>
 <label className="wide">Address (optional)<textarea rows={2} maxLength={1000} value={values.address} onChange={e=>change('address',e.target.value)}/></label>
 </div><details><summary>Emergency contact (optional)</summary><div className="patient-fields"><label>Contact name<input maxLength={200} value={values.emergency_name} onChange={e=>change('emergency_name',e.target.value)}/></label><label>Contact phone<input type="tel" maxLength={30} value={values.emergency_phone} onChange={e=>change('emergency_phone',e.target.value)}/></label></div></details>
 {matches.length>0&&<div className="patient-match"><h3>Check for an existing patient</h3><p>These patients have a matching name or phone. Family members can share a phone number. Never merge records automatically.</p>{matches.map(p=><button className="record" key={p.id} type="button" onClick={()=>{if(window.confirm('Open existing patient and discard this unsaved registration?'))onOpen(p)}}><strong>{p.full_name}</strong><span>{details(p)} · Open existing</span></button>)}<label><span><input style={{width:'auto',minHeight:0}} type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/> I checked the matches; this is a different person.</span></label>{review&&<label>Reason for separate record<input required minLength={10} maxLength={300} value={reason} onChange={e=>setReason(e.target.value)}/></label>}</div>}
 {error&&<div className="warning" role="alert">{error}</div>}
 <div className="patient-actions"><button className="mainbutton" type="submit" disabled={busy||!!matches.length&&(!review||reason.trim().length<10)}>{busy?'Saving…':existing?'Save changes':'Register patient'}</button><button className="secondary-button" type="button" onClick={cancel}>Cancel</button></div></fieldset></form></section>
}
export function PatientDirectory({onOpen,onBook,onChanged,onDocumentBusy,canOpenClinical=true,canDocuments=true}:{onOpen:(p:Patient)=>void;onBook:(p:Patient)=>void;onChanged:()=>Promise<void>;onDocumentBusy?:(v:boolean)=>void;canOpenClinical?:boolean;canDocuments?:boolean}){
 const [query,setQuery]=useState('');const [page,setPage]=useState(1);const [revision,setRevision]=useState(0);const [mode,setMode]=useState<'list'|'new'|'edit'|'documents'>('list');const [editing,setEditing]=useState<Patient>();const [docPatient,setDocPatient]=useState<Patient|null>(null);const [documentBusy,setDocumentBusy]=useState(false);const [saved,setSaved]=useState<Patient|null>(null);const [error,setError]=useState('');const [editBusy,setEditBusy]=useState(false);
 const {result,loading,error:searchError}=usePatientSearch(query,page,revision);
 async function edit(p:Patient){setEditBusy(true);setError('');try{const r=await api<{patient:Patient}>('/'+p.id);setEditing(r.patient);setMode('edit')}catch(e){setError((e as Error).message)}finally{setEditBusy(false)}}
 function afterSave(p:Patient){setMode('list');setEditing(undefined);setSaved(p);setQuery(p.mrn);setPage(1);setRevision(v=>v+1);void onChanged()}
 if(mode==='documents'&&docPatient)return <div className="patient-directory"><div className="top"><div><h2>Historical records</h2><strong>{docPatient.full_name} · {docPatient.mrn}</strong></div><button className="secondary-button" disabled={documentBusy} onClick={()=>{setMode('list');setDocPatient(null)}}>Back to patients</button></div><DocumentPanel key={docPatient.id} patient={docPatient} editable onBusy={v=>{setDocumentBusy(v);onDocumentBusy?.(v)}}/></div>;
 return <div className="patient-directory">{mode!=='list'?<PatientForm key={mode==='edit'?editing?.id:'new'} existing={mode==='edit'?editing:undefined} onCancel={()=>setMode('list')} onSaved={afterSave} onOpen={onOpen}/>:<>
 <div className="top"><div><h2>Patient records</h2><p>Find an existing patient or register someone new.</p></div><button className="mainbutton" onClick={()=>{setSaved(null);setMode('new')}}>+ New patient</button></div>
 {saved&&<div className="patient-feedback" role="status"><strong>Patient saved: {saved.full_name}</strong><p>{saved.mrn}</p><div className="patient-actions">{canOpenClinical&&<button className="secondary-button" onClick={()=>onOpen(saved)}>Open patient</button>}<button className="secondary-button" onClick={()=>onBook(saved)}>Book appointment</button>{canDocuments&&<button className="secondary-button" onClick={()=>{setDocPatient(saved);setMode('documents')}}>Historical records</button>}</div></div>}
 <section className="panel"><div className="patient-search"><input aria-label="Search patients" placeholder="Search patient name, mobile or patient ID" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);setSaved(null)}}/><button className="secondary-button" disabled={!query} onClick={()=>{setQuery('');setPage(1);setSaved(null)}}>Clear</button></div>
 <p>{query?'Search results':'Recently registered patients'}</p>{(searchError||error)&&<div className="warning" role="alert">{searchError||error} <button type="button" onClick={()=>{setError('');setRevision(v=>v+1)}}>Retry</button></div>}
 {loading&&<p role="status">Searching…</p>}{!loading&&!searchError&&result.items.length===0&&<p>No matching patients. Try another search or register a new patient.</p>}
 {result.items.map(p=><div className="patient-result" key={p.id}><button className="patient-result-main" disabled={!canOpenClinical} onClick={()=>onOpen(p)}><strong>{p.full_name}</strong><small>{details(p)}</small></button><button className="secondary-button" aria-label={'Edit '+p.full_name} disabled={editBusy} onClick={()=>void edit(p)}>Edit</button><button className="secondary-button" aria-label={'Book appointment for '+p.full_name} onClick={()=>onBook(p)}>Book</button>{canDocuments&&<button className="secondary-button" aria-label={'Historical records for '+p.full_name} onClick={()=>{setDocPatient(p);setMode('documents')}}>Records</button>}</div>)}
 {(page>1||result.has_more)&&<div className="patient-pagination"><button className="secondary-button" disabled={page===1||loading} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page}</span><button className="secondary-button" disabled={!result.has_more||loading} onClick={()=>setPage(v=>v+1)}>Next</button></div>}</section></>}</div>
}
