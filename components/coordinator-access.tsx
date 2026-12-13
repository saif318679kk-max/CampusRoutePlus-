'use client';
import {useState} from 'react';
import {ShieldCheck,UserPlus} from 'lucide-react';
export default function CoordinatorAccess({coordinators,busy,action}:{coordinators:{email:string;created_at:string}[];busy:boolean;action:(v:any)=>Promise<any>}){
 const [email,setEmail]=useState('');
 return <section className="panel coordinator-access"><div className="card-title"><div><span className="eyebrow">OWNER CONTROLS</span><h2>Coordinator access</h2></div><ShieldCheck size={22}/></div>
  <p className="section-copy">Only an owner can add or remove coordinators. A person must also have permission to open this Site and sign in with the same email.</p>
  <form onSubmit={async e=>{e.preventDefault();if(await action({action:'grant_coordinator',email}))setEmail('')}}><label className="field-label">Account email<input type="email" required maxLength={254} placeholder="coordinator@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="primary" disabled={busy}><UserPlus size={16}/> Add coordinator</button></form>
  <div className="coordinator-list">{coordinators.length?coordinators.map(c=><div key={c.email}><span>{c.email}</span><button className="text-link" disabled={busy} onClick={()=>{if(window.confirm(`Remove coordinator access for ${c.email}?`))void action({action:'revoke_coordinator',email:c.email})}}>Remove</button></div>):<small>No additional coordinators yet.</small>}</div>
  <p className="tiny-note">The three owner accounts are protected and cannot be removed here.</p>
 </section>;
}
