'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {ArrowLeft,Shield,Eye,MessageCircle,Phone,AtSign,Tag} from 'lucide-react';
type Settings={activity_status:boolean;last_seen:boolean;read_receipts:boolean;allow_tags:boolean;allow_mentions:boolean;is_private:boolean;allow_messages:string;allow_calls:string};
const defaults:Settings={activity_status:true,last_seen:true,read_receipts:true,allow_tags:true,allow_mentions:true,is_private:false,allow_messages:'everyone',allow_calls:'everyone'};
export default function SettingsPage(){
 const router=useRouter();
 const [settings,setSettings]=useState<Settings>(defaults);const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);const [error,setError]=useState('');const [success,setSuccess]=useState('');
 const [deletionDate,setDeletionDate]=useState<string|null>(null);const [deletionBusy,setDeletionBusy]=useState(false);
 useEffect(()=>{fetch('/api/account/deletion').then(r=>r.json()).then(d=>setDeletionDate(d.deletion?.deletion_scheduled_at??null)).catch(()=>{});},[]);
 useEffect(()=>{fetch('/api/settings').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load settings.');setSettings({...defaults,...d.settings});}).catch(e=>setError(e instanceof Error?e.message:'Could not load settings.')).finally(()=>setLoading(false));},[]);
 type BooleanSetting='activity_status'|'last_seen'|'read_receipts'|'allow_tags'|'allow_mentions'|'is_private';
 function toggle(key:BooleanSetting){setSettings(s=>({...s,[key]:!s[key]}));}
 async function save(){setSaving(true);setError('');setSuccess('');try{const r=await fetch('/api/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not save settings.');setSettings({...defaults,...d.settings});setSuccess('Your privacy settings have been saved.');}catch(e){setError(e instanceof Error?e.message:'Could not save settings.');}finally{setSaving(false);}}
 async function logout(){
  setSaving(true);
  try{await fetch('/api/auth/logout',{method:'POST'});router.push('/account');router.refresh();}
  finally{setSaving(false);}
 }
 async function requestDeletion(){
  if(!window.confirm('Schedule your PICCO account for deletion in 30 days? You can cancel during the grace period.'))return;
  setDeletionBusy(true);setError('');setSuccess('');
  try{const r=await fetch('/api/account/deletion',{method:'DELETE'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not schedule deletion.');setDeletionDate(d.deletion.deletion_scheduled_at);setSuccess(d.message);}
  catch(e){setError(e instanceof Error?e.message:'Could not schedule deletion.');}finally{setDeletionBusy(false);}
 }
 async function cancelDeletion(){
  setDeletionBusy(true);setError('');setSuccess('');
  try{const r=await fetch('/api/account/deletion',{method:'POST'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not cancel deletion.');setDeletionDate(null);setSuccess(d.message);}
  catch(e){setError(e instanceof Error?e.message:'Could not cancel deletion.');}finally{setDeletionBusy(false);}
 }
 const switches:[BooleanSetting,string,string][]=[['activity_status','Activity status','Let people see when you are active.'],['last_seen','Last seen','Show when you were last active.'],['read_receipts','Read receipts','Let people know when you have read messages.'],['allow_tags','Allow tags','Let people tag you in posts.'],['allow_mentions','Allow mentions','Let people mention you.'],['is_private','Private account','Only approved followers can see your posts and stories.']];
 return <main className="settings-page"><header className="settings-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>Privacy & settings</h1></header>
 <section className="settings-intro"><Shield size={23}/><div><b>Your privacy matters</b><p>Choose how people can interact with you on PICCO.</p></div></section>
 {loading?<p className="settings-message">Loading settings…</p>:<><section className="settings-group"><h2>Visibility</h2>{switches.map(([key,title,desc])=><label className="setting-row" key={key}><span><b>{title}</b><small>{desc}</small></span><input type="checkbox" checked={Boolean(settings[key])} onChange={()=>toggle(key)}/></label>)}</section>
 <section className="settings-group"><h2>Messages</h2><label className="setting-select"><span><MessageCircle size={18}/> Who can message you?</span><select value={settings.allow_messages} onChange={e=>setSettings(s=>({...s,allow_messages:e.target.value}))}><option value="everyone">Everyone</option><option value="following">People you follow</option><option value="none">Nobody</option></select></label></section>
 <section className="settings-group"><h2>Calls</h2><label className="setting-select"><span><Phone size={18}/> Who can call you?</span><select value={settings.allow_calls} onChange={e=>setSettings(s=>({...s,allow_calls:e.target.value}))}><option value="everyone">Everyone</option><option value="following">People you follow</option><option value="none">Nobody</option></select></label></section>
 <button className="settings-save" onClick={save} disabled={saving}>{saving?'Saving…':'Save privacy settings'}</button>
 <section className="settings-group deletion-group"><h2>Account deletion</h2>{deletionDate?<><p>Your account is scheduled for deletion on {new Date(deletionDate).toLocaleString()}. You can cancel during the 30-day grace period.</p><button onClick={cancelDeletion} disabled={deletionBusy}>Cancel account deletion</button></>:<><p>Request deletion of your PICCO account. Your account and data will be permanently deleted after a 30-day grace period.</p><button onClick={requestDeletion} disabled={deletionBusy}>Request account deletion</button></>}</section></>}
 <section className="settings-group"><h2>Account controls</h2><Link className="settings-link" href="/blocked">Manage blocked accounts</Link><Link className="settings-link" href="/follow-requests">Review follow requests</Link><button className="settings-logout" onClick={logout} disabled={saving}>Sign out of PICCO</button></section>
 {error&&<p className="settings-error">{error}</p>}{success&&<p className="settings-success">{success}</p>}
 </main>;
}
