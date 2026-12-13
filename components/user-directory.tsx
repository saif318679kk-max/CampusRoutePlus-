'use client';

import {useCallback, useEffect, useMemo, useState} from 'react';
import {RefreshCw, Search, ShieldCheck, UserPlus, Users, X} from 'lucide-react';

type Account = {
  user_id:string; email:string; display_name:string; roll_number:string|null;
  university_email:string|null; profile_updated_at:string|null;
  first_seen_at:string|null; last_seen_at:string|null; suspended:number;
  role:'owner'|'coordinator'|'student'; can_manage:boolean;
};
type StudentForm = {name:string;rollNumber:string;accountEmail:string;universityEmail:string};
const emptyForm:StudentForm={name:'',rollNumber:'',accountEmail:'',universityEmail:''};

function when(value:string|null) {
  if (!value) return 'Not recorded';
  const d=new Date(value);
  return Number.isNaN(d.valueOf()) ? 'Not recorded' : d.toLocaleString('en-PK', {
    timeZone:'Asia/Karachi', day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'
  });
}

export default function UserDirectory({busy, action}:{busy:boolean;action:(v:any)=>Promise<any>}) {
  const [users,setUsers]=useState<Account[]>([]);
  const [query,setQuery]=useState('');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [selectedId,setSelectedId]=useState('');
  const [adding,setAdding]=useState(false);
  const [form,setForm]=useState<StudentForm>(emptyForm);
  const load=useCallback(async()=>{
    try {
      const res=await fetch('/api/action?view=users',{cache:'no-store'});
      const data=await res.json() as {users:Account[];error?:string};
      if(!res.ok) throw new Error(data.error||'Could not load users.');
      setUsers(data.users); setError('');
    } catch(e:any) {setUsers([]);setError(e.message||'Could not load users.');}
    finally {setLoading(false);}
  },[]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),5000);return()=>window.clearInterval(timer)},[load]);
  useEffect(()=>{
    if(!selectedId)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setSelectedId('')};
    window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
  },[selectedId]);
  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase();
    return q?users.filter(user=>[user.display_name,user.email,user.roll_number,user.university_email].some(v=>v?.toLowerCase().includes(q))):users;
  },[query,users]);
  const selected=users.find(user=>user.user_id===selectedId);
  const change=async(user:Account)=>{
    const pause=!user.suspended;
    if(!window.confirm((pause?'Remove app access for ':'Restore app access for ')+(user.display_name || user.email)+'?'))return;
    if(await action({action:'set_user_status',userId:user.user_id,suspended:pause})) await load();
  };
  const removePending=async(user:Account)=>{
    if(!window.confirm('Delete this pending student record for '+(user.display_name||user.email)+'?'))return;
    if(await action({action:'remove_pending_student',userId:user.user_id})){setSelectedId('');await load();}
  };
  const addStudent=async(event:React.FormEvent)=>{
    event.preventDefault();
    if(await action({action:'add_student',...form})){setForm(emptyForm);setAdding(false);await load();}
  };
  return <section className="panel user-directory" aria-labelledby="user-directory-title">
    <div className="directory-header"><div><h2 id="user-directory-title">Student details</h2><p>Registered users and manually added students</p></div><span className="directory-count"><Users size={16}/>{users.length}</span></div>
    <div className="directory-tools"><label className="directory-search"><Search size={18}/><span className="sr-only">Search users</span><input type="search" placeholder="Search name, email or roll number" value={query} onChange={e=>setQuery(e.target.value)}/></label><button type="button" className="directory-refresh" onClick={()=>void load()} aria-label="Refresh users" title="Refresh users"><RefreshCw size={17}/></button><button type="button" className="primary directory-add" onClick={()=>setAdding(!adding)} aria-expanded={adding}><UserPlus size={17}/> {adding?'Close':'Add student'}</button></div>
    {adding&&<form className="student-add-form" onSubmit={addStudent}>
      <h3>Add a student record</h3>
      <p>Use the email the student will use to sign in. This creates a pending record; it does not create their sign-in account.</p>
      <div className="student-form-grid"><label className="field-label">Name<input required minLength={2} maxLength={80} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label className="field-label">Roll number<input required maxLength={40} placeholder="e.g. 20260000-123" value={form.rollNumber} onChange={e=>setForm({...form,rollNumber:e.target.value})}/></label><label className="field-label">Sign-in email<input required type="email" maxLength={254} placeholder="student@example.com" value={form.accountEmail} onChange={e=>setForm({...form,accountEmail:e.target.value})}/></label><label className="field-label">University email<input required type="email" maxLength={254} placeholder="student@uog.edu.pk" value={form.universityEmail} onChange={e=>setForm({...form,universityEmail:e.target.value})}/></label></div>
      <button className="primary" type="submit" disabled={busy}>Save student record</button>
    </form>}
    {error?<div className="directory-empty" role="alert">{error}</div>:loading?<div className="directory-empty">Loading users…</div>:filtered.length===0?<div className="directory-empty">{query?'No users match your search.':'No accounts have been recorded yet.'}</div>:<div className="directory-table-wrap"><table className="directory-table">
      <thead><tr><th scope="col">Sr. No.</th><th scope="col">Roll No.</th><th scope="col">Name</th><th scope="col">View complete details</th></tr></thead>
      <tbody>{filtered.map((user,index)=><tr key={user.user_id}><td>{index+1}</td><td>{user.roll_number||'Not provided'}</td><td dir="auto">{user.display_name||'Unnamed user'}</td><td><button type="button" className="directory-view" onClick={()=>setSelectedId(user.user_id)} aria-label={'View complete details for '+(user.display_name||user.email)}>View details</button></td></tr>)}</tbody>
    </table></div>}
    <p className="directory-note">University details are self-reported. New accounts appear after sign-in. Removing access pauses signed-in app features; the public map remains available.</p>
    {selected&&<div className="modal-backdrop directory-modal-backdrop" onClick={()=>setSelectedId('')}><section className="modal directory-modal" role="dialog" aria-modal="true" aria-labelledby="student-detail-title" onClick={e=>e.stopPropagation()}>
      <button type="button" className="close-modal" aria-label="Close student details" onClick={()=>setSelectedId('')}><X size={20}/></button>
      <span className="eyebrow">ACCOUNT DETAILS</span><h2 id="student-detail-title" dir="auto">{selected.display_name||'Unnamed user'}</h2>
      <p className="directory-modal-status">{selected.user_id.startsWith('pending:')?(selected.suspended?'Pending first sign-in · access paused':'Pending first sign-in'):selected.suspended?'Access paused':'Active'}</p>
      <dl className="directory-details"><div><dt>Role</dt><dd>{selected.role==='owner'?'Owner':selected.role==='coordinator'?'Coordinator':'Student'}</dd></div><div><dt>Roll number</dt><dd>{selected.roll_number||'Not provided'}</dd></div><div><dt>Sign-in email</dt><dd>{selected.email}</dd></div><div><dt>University email</dt><dd>{selected.university_email||'Not provided'}</dd></div><div><dt>First recorded</dt><dd>{when(selected.first_seen_at)}</dd></div><div><dt>Last seen</dt><dd>{when(selected.last_seen_at)}</dd></div></dl>
      <div className="directory-actions">{selected.can_manage?<><button type="button" className={selected.suspended?'restore-account':'pause-account'} disabled={busy} onClick={()=>void change(selected)}>{selected.suspended?'Restore access':'Remove access'}</button>{selected.user_id.startsWith('pending:')&&<button type="button" className="outline" disabled={busy} onClick={()=>void removePending(selected)}>Delete pending record</button>}</>:<span><ShieldCheck size={16}/> Protected account</span>}</div>
    </section></div>}
  </section>;
}
