'use client';
import {useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,Search,UserRound,Image,Play,BookOpen,Hash} from 'lucide-react';
type Person={id:string;username:string;display_name:string;bio:string|null;avatar_url:string|null};
type Post={id:string;body:string;media_url:string|null;media_type:string|null;post_type:string;username:string;display_name:string};
type Place={id:string;username:string;display_name:string;location:string;avatar_url:string|null};
const categories=[['all','All'],['people','People'],['posts','Posts'],['shorts','Shorts'],['stories','Stories'],['hashtags','Hashtags'],['music','Music'],['places','Places']] as const;
export default function ExplorePage(){
 const [query,setQuery]=useState('');const [type,setType]=useState<string>('all');const [people,setPeople]=useState<Person[]>([]);const [posts,setPosts]=useState<Post[]>([]);const [stories,setStories]=useState<any[]>([]);const [places,setPlaces]=useState<Place[]>([]);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 async function search(value=query,category=type){setQuery(value);setType(category);if(value.trim().length<2){setPeople([]);setPosts([]);setStories([]);setPlaces([]);return;}setLoading(true);setError('');try{const r=await fetch('/api/search?q='+encodeURIComponent(value)+'&type='+category);const d=await r.json();if(!r.ok)throw new Error(d.error||'Search failed.');setPeople(d.people??[]);setPosts(d.posts??[]);setStories(d.stories??[]);setPlaces(d.places??[]);}catch(e){setError(e instanceof Error?e.message:'Search failed.');}finally{setLoading(false);}}
 return <main className="explore-page"><header className="explore-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>Explore PICCO</h1></header>
 <label className="explore-search"><Search size={19}/><input value={query} onChange={e=>search(e.target.value)} placeholder="Search people, posts and stories…"/></label>
 <nav className="explore-categories">{categories.map(([value,label])=><button key={value} className={type===value?'active':''} onClick={()=>search(query,value)}>{label}</button>)}</nav>
 {error&&<p className="explore-empty">{error}</p>}{loading&&<p className="explore-empty">Searching…</p>}
 {people.length>0&&<section className="explore-section"><h2><UserRound size={17}/> People</h2>{people.map(p=><Link className="explore-person" key={p.id} href={'/u/'+p.username}><span>{p.avatar_url?<img src={p.avatar_url} alt=""/>:p.display_name.slice(0,1)}</span><div><b>{p.display_name}</b><small>@{p.username}</small>{p.bio&&<small>{p.bio}</small>}</div></Link>)}</section>}
 {posts.length>0&&<section className="explore-section"><h2><Image size={17}/> Posts</h2>{posts.map(p=><article className="explore-post" key={p.id}><b>{p.display_name} · @{p.username}</b><p>{p.body}</p>{p.media_url&&(p.media_type==='video'?<video src={p.media_url} controls/>:p.media_type==='audio'?<audio src={p.media_url} controls/>:<img src={p.media_url} alt="Post media"/>)}</article>)}</section>}
 {places.length>0&&<section className="explore-section"><h2>Places</h2>{places.map(p=><Link className="explore-person" key={p.id} href={'/u/'+p.username}><span>{p.avatar_url?<img src={p.avatar_url} alt=""/>:p.display_name.slice(0,1)}</span><div><b>{p.display_name}</b><small>@{p.username} · {p.location}</small></div></Link>)}</section>}
 {stories.length>0&&<section className="explore-section"><h2><BookOpen size={17}/> Stories</h2><div className="explore-story-grid">{stories.map(s=><article key={s.id}><img src={s.media_url} alt={s.caption||'Story'}/><b>{s.display_name}</b><small>@{s.username}</small></article>)}</div></section>}
 {query.length>=2&&!loading&&!people.length&&!posts.length&&!stories.length&&!places.length&&<p className="explore-empty">No results found for “{query}”.</p>}
 {query.length<2&&<p className="explore-empty">Search for people, conversations and content across PICCO.</p>}
 </main>;
}
