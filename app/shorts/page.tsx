'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,Heart,MessageCircle} from 'lucide-react';
type Short={id:string;body:string;media_url:string;created_at:string;duration_seconds:number|null;username:string;display_name:string;likes:number;comments:number;liked_by_me:boolean};
export default function ShortsPage(){
 const [items,setItems]=useState<Short[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 useEffect(()=>{fetch('/api/posts?type=shorts').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load Shorts.');setItems(d.posts??[]);}).catch(e=>setError(e instanceof Error?e.message:'Could not load Shorts.')).finally(()=>setLoading(false));},[]);
 async function like(p:Short){const r=await fetch('/api/posts/'+p.id+'/like',{method:p.liked_by_me?'DELETE':'POST'});const d=await r.json();if(!r.ok){setError(d.error||'Could not update like.');return;}setItems(v=>v.map(x=>x.id===p.id?{...x,liked_by_me:d.liked,likes:d.likes}:x));}
 return <main className="shorts-page"><header><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>PICCO Shorts</h1><span>Up to 10 minutes</span></header>{error&&<p className="shorts-error">{error}</p>}{loading?<p className="shorts-empty">Loading Shorts…</p>:items.length?items.map(p=><article className="short-card" key={p.id}><video src={p.media_url} controls playsInline preload="metadata"/><div className="short-info"><b>{p.display_name} <small>@{p.username}</small></b>{p.body&&<p>{p.body}</p>}<div><button onClick={()=>like(p)} className={p.liked_by_me?'liked':''}><Heart size={17} fill={p.liked_by_me?'currentColor':'none'}/>{p.likes}</button><span><MessageCircle size={16}/>{p.comments}</span></div></div></article>):<p className="shorts-empty">No Shorts yet. Upload a video of up to 10 minutes from Create post.</p>}</main>;
}
