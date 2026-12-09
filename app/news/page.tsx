'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,Newspaper,ExternalLink,RefreshCw} from 'lucide-react';
type Article={title:string;link:string;description:string;pubDate:string;source:string;region:string};
const tabs=[['all','Top stories'],['kenya','Kenya'],['africa','Africa'],['world','World']];
export default function NewsPage(){
 const [region,setRegion]=useState('all');const [articles,setArticles]=useState<Article[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 async function load(next=region){setLoading(true);setError('');try{const r=await fetch('/api/news?region='+next);const d=await r.json();if(!r.ok)throw new Error(d.error||'News unavailable.');setArticles(d.articles??[]);}catch(e){setError(e instanceof Error?e.message:'News unavailable.');}finally{setLoading(false);}}
 useEffect(()=>{load('all');},[]);
 return <main className="news-page"><header><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><div><Newspaper size={19}/><h1>PICCO News</h1></div><button onClick={()=>load()} disabled={loading}><RefreshCw size={16}/></button></header>
 <nav className="news-tabs">{tabs.map(([value,label])=><button key={value} className={region===value?'active':''} onClick={()=>{setRegion(value);load(value);}}>{label}</button>)}</nav>
 <p className="news-source">Headlines from BBC News · Article links open at the publisher</p>
 {error&&<p className="news-error">{error}</p>}{loading?<p className="news-empty">Loading latest headlines…</p>:articles.length?articles.map((a,i)=><article className="news-item" key={a.link}><span>{String(i+1).padStart(2,'0')}</span><div><small>{a.region.toUpperCase()} · {a.source} · {a.pubDate?new Date(a.pubDate).toLocaleString():''}</small><h2>{a.title}</h2><p>{a.description}</p><a href={a.link} target="_blank" rel="noreferrer">Read at BBC News <ExternalLink size={13}/></a></div></article>):<p className="news-empty">No headlines available right now.</p>}
 </main>;
}
