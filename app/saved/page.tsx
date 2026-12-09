'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,Bookmark,Trash2} from 'lucide-react';
type Post={id:string;body:string;media_url:string|null;media_type:string|null;created_at:string;username:string;display_name:string};
export default function SavedPage(){
 const [posts,setPosts]=useState<Post[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 async function load(){setLoading(true);try{const r=await fetch('/api/saved-posts');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load saved posts.');setPosts(d.posts??[]);}catch(e){setError(e instanceof Error?e.message:'Could not load saved posts.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 async function remove(id:string){const r=await fetch('/api/saved-posts?post_id='+id,{method:'DELETE'});if(r.ok)setPosts(v=>v.filter(p=>p.id!==id));}
 return <main className="saved-page"><header className="saved-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1><Bookmark size={19}/> Saved posts</h1></header>
 {error&&<p className="saved-empty">{error}</p>}{loading?<p className="saved-empty">Loading saved posts…</p>:posts.length?posts.map(p=><article className="saved-post" key={p.id}><div><b>{p.display_name}</b><small>@{p.username}</small></div><p>{p.body}</p>{p.media_url&&(p.media_type==='video'?<video src={p.media_url} controls/>:<img src={p.media_url} alt="Saved post media"/>)}<button onClick={()=>remove(p.id)}><Trash2 size={15}/> Remove from saved</button></article>):<p className="saved-empty">Posts you save will appear here.</p>}
 </main>;
}
