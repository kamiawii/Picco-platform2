'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,ShieldOff} from 'lucide-react';
type Blocked={username:string;display_name:string;avatar_url:string|null;created_at:string};
export default function BlockedPage(){
 const [items,setItems]=useState<Blocked[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 async function load(){setLoading(true);try{const r=await fetch('/api/blocks');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load blocked accounts.');setItems(d.blocked??[]);}catch(e){setError(e instanceof Error?e.message:'Could not load blocked accounts.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 async function unblock(username:string){const r=await fetch('/api/users/'+encodeURIComponent(username)+'/block',{method:'DELETE'});const d=await r.json();if(!r.ok){setError(d.error||'Could not unblock account.');return;}setItems(v=>v.filter(p=>p.username!==username));}
 return <main className="blocked-page"><header><Link href="/settings"><ArrowLeft/></Link><h1>Blocked accounts</h1></header>{error&&<p className="blocked-error">{error}</p>}{loading?<p className="blocked-empty">Loading…</p>:items.length?items.map(p=><div className="blocked-row" key={p.username}><span>{p.avatar_url?<img src={p.avatar_url} alt=""/>:p.display_name.slice(0,1)}</span><div><b>{p.display_name}</b><small>@{p.username}</small></div><button onClick={()=>unblock(p.username)}>Unblock</button></div>):<p className="blocked-empty">You haven't blocked anyone.</p>}</main>;
}
