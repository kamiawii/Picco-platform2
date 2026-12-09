'use client';

import { useEffect,useState,FormEvent } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { ArrowLeft,Plus,ImagePlus } from 'lucide-react';

type Story={id:string;media_url:string;media_type:string;caption:string|null;created_at:string;expires_at:string;username:string;display_name:string;avatar_url:string|null;viewed:boolean};
export default function StoriesPage(){
 const [stories,setStories]=useState<Story[]>([]);
 const [file,setFile]=useState<File|null>(null);
 const [caption,setCaption]=useState('');
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 async function load(){setLoading(true);try{const r=await fetch('/api/stories');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load stories.');setStories(d.stories??[]);}catch(e){setError(e instanceof Error?e.message:'Could not load stories.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 async function publish(e:FormEvent){e.preventDefault();if(!file||busy)return;setBusy(true);setError('');try{
  const blob=await upload(file.name,file,{access:'public',handleUploadUrl:'/api/upload'});
  const r=await fetch('/api/stories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({media_url:blob.url,media_type:file.type.startsWith('video/')?'video':'image',caption})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not publish story.');
  setFile(null);setCaption('');await load();
 }catch(e){setError(e instanceof Error?e.message:'Could not publish story.');}finally{setBusy(false);}}
 async function view(story:Story){if(!story.viewed){await fetch('/api/stories/'+story.id+'/view',{method:'POST'});setStories(v=>v.map(s=>s.id===story.id?{...s,viewed:true}:s));}}
 return <main className="stories-page">
  <header className="stories-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>Stories</h1></header>
  <form className="story-create" onSubmit={publish}><h2>Share a story</h2><label className="story-file"><ImagePlus size={18}/>{file?file.name:'Choose a photo or video'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={e=>setFile(e.target.files?.[0]??null)}/></label><input className="story-caption" maxLength={300} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Add a caption (optional)"/><button disabled={!file||busy}>{busy?'Uploading…':'Share story'}</button></form>
  {error&&<p className="stories-error">{error}</p>}
  <section className="story-grid">{loading?<p>Loading stories…</p>:stories.length?stories.map(s=><button className="story-tile" key={s.id} onClick={()=>view(s)}><div className="story-media">{s.media_type==='video'?<video src={s.media_url} muted playsInline/>:<img src={s.media_url} alt={s.caption||'PICCO story'}/>}<span className={s.viewed?'story-viewed':'story-unviewed'}/></div><b>{s.display_name}</b><small>@{s.username}</small>{s.caption&&<p>{s.caption}</p>}</button>):<p className="story-empty">No active stories yet. Be the first to share one!</p>}</section>
 </main>;
}
