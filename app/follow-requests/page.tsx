'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,UserCheck,UserX} from 'lucide-react';
type Request={username:string;display_name:string;avatar_url:string|null;created_at:string};
export default function FollowRequestsPage(){
 const [items,setItems]=useState<Request[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 async function load(){setLoading(true);try{const r=await fetch('/api/follow-requests');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load requests.');setItems(d.requests??[]);}catch(e){setError(e instanceof Error?e.message:'Could not load requests.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 async function update(username:string,action:'accept'|'reject'){const r=await fetch('/api/follow-requests',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,action})});const d=await r.json();if(!r.ok){setError(d.error||'Could not update request.');return;}setItems(v=>v.filter(x=>x.username!==username));}
 return <main className="blocked-page"><header><Link href="/settings"><ArrowLeft/></Link><h1>Follow requests</h1></header>{error&&<p className="blocked-error">{error}</p>}{loading?<p className="blocked-empty">Loading…</p>:items.length?items.map(p=><div className="blocked-row" key={p.username}><span>{p.avatar_url?<img src={p.avatar_url} alt=""/>:p.display_name.slice(0,1)}</span><div><b>{p.display_name}</b><small>@{p.username}</small></div><button onClick={()=>update(p.username,'accept')}><UserCheck size={14}/> Accept</button><button onClick={()=>update(p.username,'reject')}><UserX size={14}/> Decline</button></div>):<p className="blocked-empty">No pending follow requests.</p>}</main>;
}
