'use client';
import {useState} from 'react';
import {UserRound, X} from 'lucide-react';

type Profile={display_name:string;roll_number:string;university_email:string}|null;
export default function ProfileDialog({profile,email,name,required,coordinator,busy,onSave,onClose,theme}:{profile:Profile;email:string;name:string;required:boolean;coordinator:boolean;busy:boolean;onSave:(v:any)=>Promise<any>;onClose:()=>void;theme:string}){
 const [displayName,setDisplayName]=useState(profile?.display_name||name||'');
 const [rollNumber,setRollNumber]=useState(profile?.roll_number||'');
 const [universityEmail,setUniversityEmail]=useState(profile?.university_email||'');
 return <div className="modal-backdrop" data-theme={theme}><div className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
  {!required&&<button className="close-modal" onClick={onClose} aria-label="Close profile"><X size={20}/></button>}
  <span className="modal-icon"><UserRound size={24}/></span><h2 id="profile-title">{required?'Complete your profile':'Your profile'}</h2>
  <p>{required?'Add your university details to use CampusRoute+.':'Review and update your personal details.'}</p>
  <div className="profile-identity"><small>Signed-in account</small><strong>{email}</strong><span>Managed by your sign-in provider</span></div>
  <form onSubmit={async e=>{e.preventDefault();if(await onSave({action:'profile',displayName,rollNumber,universityEmail}))onClose()}}>
   <label className="field-label">Full name<input required minLength={2} maxLength={80} value={displayName} onChange={e=>setDisplayName(e.target.value)} autoComplete="name"/></label>
   <label className="field-label">University roll number {coordinator&&'(optional)'}<input required={!coordinator} maxLength={40} value={rollNumber} onChange={e=>setRollNumber(e.target.value)} placeholder="e.g. 20260000-123"/></label>
   <label className="field-label">University email {coordinator&&'(optional)'}<input required={!coordinator} type="email" maxLength={254} value={universityEmail} onChange={e=>setUniversityEmail(e.target.value)} placeholder="name@uog.edu.pk"/></label>
   <div className="profile-verification"><strong>University verification pending</strong><span>Your details are saved, but UOG records and email ownership are not connected for verification yet.</span></div>
   <button className="primary" type="submit" disabled={busy}>Save profile</button>
  </form><a className="profile-signout" href="/signout-with-chatgpt?return_to=%2F">Sign out</a>
 </div></div>;
}
