'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { Bell, Bookmark, Compass, Home, ImagePlus, MessageCircle, MoreHorizontal, Plus, Search, Send, Settings, Smile, Video, Heart, MessageSquare, Share2, X, Sparkles, Newspaper, UserRound, Menu, Music } from 'lucide-react';

type Post = { id: string; name: string; handle: string; time: string; text: string; tag: string; likes: number; comments: number; image?: string; postType?: string; metadata?: {options?:string[];location?:string}; pollCounts?:number[]; myPollVote?:number|null; mediaItems?:string[] };
type Comment = { id: string; display_name: string; username: string; body: string; created_at: string };
async function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file);
    const video=document.createElement('video');
    video.preload='metadata';
    video.onloadedmetadata=()=>{URL.revokeObjectURL(url);resolve(video.duration);};
    video.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not read this video file.'));};
    video.src=url;
  });
}
const nav = [{label:'Home',icon:Home},{label:'Explore',icon:Compass},{label:'Shorts',icon:Video},{label:'News',icon:Newspaper},{label:'Messages',icon:MessageCircle},{label:'Notifications',icon:Bell},{label:'Saved',icon:Bookmark}];

export default function HomePage() {
  const [posts,setPosts] = useState<Post[]>([]);
  const [stories,setStories] = useState<{name:string;initial:string;own:boolean}[]>([{name:'Your story',initial:'+',own:true}]);
  const [liked,setLiked] = useState<string[]>([]);
  const [savedIds,setSavedIds] = useState<string[]>([]);
  const [currentUsername,setCurrentUsername] = useState('');
  const [postMenu,setPostMenu] = useState<string|null>(null);
  const [publishError,setPublishError] = useState('');
  const [likeError,setLikeError] = useState('');
  const [feedError,setFeedError] = useState('');
  const [topHeadline,setTopHeadline] = useState('');
  const [loadingPosts,setLoadingPosts] = useState(true);
  const [openComments,setOpenComments] = useState<string | null>(null);
  const [commentsByPost,setCommentsByPost] = useState<Record<string, Comment[]>>({});
  const [commentDrafts,setCommentDrafts] = useState<Record<string, string>>({});
  const [commentErrors,setCommentErrors] = useState<Record<string, string>>({});
  const [commentLoading,setCommentLoading] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/news?region=all').then(r=>r.json()).then(d=>{if(d.articles?.[0]?.title)setTopHeadline(d.articles[0].title);}).catch(()=>{});
  }, []);
  useEffect(() => {
    fetch('/api/auth/me').then(r=>r.json()).then(d=>setCurrentUsername(d.user?.username??'')).catch(()=>{});
  }, []);
  useEffect(() => {
    fetch('/api/saved-posts').then(r=>r.json()).then(data=>setSavedIds((data.posts??[]).map((p:any)=>String(p.id)))).catch(()=>{});
  }, []);
  useEffect(() => {
    fetch('/api/stories').then(r=>r.json()).then(data=>{
      const unique = new Map<string,{name:string;initial:string;own:boolean}>();
      for (const story of data.stories ?? []) if (!unique.has(story.username)) unique.set(story.username,{name:story.display_name,initial:String(story.display_name||'?').slice(0,1).toUpperCase(),own:false});
      setStories([{name:'Your story',initial:'+',own:true},...Array.from(unique.values()).slice(0,6)]);
    }).catch(()=>{});
  }, []);
  useEffect(() => {
    let active = true;
    fetch('/api/posts').then(async response => {
      if (!response.ok) throw new Error('Could not load posts');
      const data = await response.json();
      if (!active) return;
      const saved = (data.posts ?? []).map((p: any) => ({
        id: String(p.id), name: p.display_name, handle: '@' + p.username,
        time: new Date(p.created_at).toLocaleString(), text: p.body,
        tag: 'Community', likes: Number(p.likes ?? 0), comments: Number(p.comments ?? 0),
        image: p.media_url ?? undefined,
        postType: p.post_type ?? 'text', metadata: p.metadata ?? undefined,
        pollCounts: (p.poll_counts ?? []).reduce((arr:number[],v:any)=>{arr[Number(v.option_index)]=Number(v.votes);return arr;},[]),
        myPollVote: p.my_poll_vote === null || p.my_poll_vote === undefined ? null : Number(p.my_poll_vote),
        mediaItems: Array.isArray(p.media_items) ? p.media_items : [],
      }));
      setPosts(saved);
      setLiked((data.posts ?? []).filter((p: any) => p.liked_by_me).map((p: any) => String(p.id)));
    }).catch(() => { if (active) setFeedError('We could not load your feed. Check your connection and try again.'); })
      .finally(() => { if (active) setLoadingPosts(false); });
    return () => { active = false; };
  }, []);
  const [active,setActive] = useState('Home');
  const [query,setQuery] = useState('');
  const [composer,setComposer] = useState(false);
  const [draft,setDraft] = useState('');
  const [postType,setPostType] = useState('text');
  const [pollOptions,setPollOptions] = useState(['','']);
  const [locationText,setLocationText] = useState('');
  const [taggedUsernames,setTaggedUsernames] = useState('');
  const [mediaFile,setMediaFile] = useState<File|null>(null);
  const [carouselFiles,setCarouselFiles] = useState<File[]>([]);
  const [uploading,setUploading] = useState(false);
  const [mobileMenu,setMobileMenu] = useState(false);
  const filtered = useMemo(() => posts.filter(p => (p.text + p.name + p.tag).toLowerCase().includes(query.toLowerCase())),[posts,query]);
  async function toggleLike(post: Post) {
    setLikeError('');
    const currentlyLiked = liked.includes(post.id);
    try {
      const response = await fetch(`/api/posts/${post.id}/like`, { method: currentlyLiked ? 'DELETE' : 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update your like.');
      setLiked(current => data.liked ? [...current.filter(id => id !== post.id), post.id] : current.filter(id => id !== post.id));
      setPosts(current => current.map(item => item.id === post.id ? { ...item, likes: Number(data.likes) } : item));
    } catch (error) {
      setLikeError(error instanceof Error ? error.message : 'Could not update your like.');
    }
  }
  async function sharePost(post:Post) {
    const url=window.location.origin+'/post/'+post.id;
    try {
      if(navigator.share) await navigator.share({title:'PICCO post',text:post.text,url});
      else {await navigator.clipboard.writeText(url);setLikeError('Post link copied.');}
    } catch {}
  }
  async function editPost(post:Post) {
    setPostMenu(null);
    const next=window.prompt('Edit your post',post.text);
    if(next===null)return;
    try{const r=await fetch('/api/posts/'+post.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:next})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not edit post.');setPosts(v=>v.map(p=>p.id===post.id?{...p,text:d.post.body}:p));}
    catch(e){setLikeError(e instanceof Error?e.message:'Could not edit post.');}
  }
  async function deletePost(post:Post) {
    setPostMenu(null);
    if(!window.confirm('Delete this post permanently?'))return;
    try{const r=await fetch('/api/posts/'+post.id,{method:'DELETE'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not delete post.');setPosts(v=>v.filter(p=>p.id!==post.id));setLiked(v=>v.filter(id=>id!==post.id));setSavedIds(v=>v.filter(id=>id!==post.id));}
    catch(e){setLikeError(e instanceof Error?e.message:'Could not delete post.');}
  }
  async function reportPost(post:Post) {
    setPostMenu(null);
    const reason=window.prompt('Why are you reporting this post? (spam, harassment, hate, violence, scam, other)','spam');
    if(!reason)return;
    try{const r=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target_type:'post',target_id:post.id,reason:reason.toLowerCase()})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not submit report.');setLikeError('Report submitted. Thank you for helping keep PICCO safe.');}
    catch(e){setLikeError(e instanceof Error?e.message:'Could not submit report.');}
  }
  async function votePoll(post:Post,optionIndex:number) {
    try {
      const response=await fetch('/api/posts/'+post.id+'/poll-vote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({option_index:optionIndex})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not record your vote.');
      setPosts(current=>current.map(p=>p.id===post.id?{...p,myPollVote:data.option_index,pollCounts:data.counts}:p));
    } catch(error) { setLikeError(error instanceof Error?error.message:'Could not vote.'); }
  }
  async function toggleSaved(postId: string) {
    const isSaved = savedIds.includes(postId);
    try {
      const response = await fetch('/api/saved-posts'+(isSaved?'?post_id='+postId:''), {
        method: isSaved ? 'DELETE' : 'POST',
        headers: isSaved ? undefined : { 'Content-Type':'application/json' },
        body: isSaved ? undefined : JSON.stringify({post_id:postId}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update saved posts.');
      setSavedIds(current => isSaved ? current.filter(id=>id!==postId) : [...current,postId]);
    } catch(error) {
      setLikeError(error instanceof Error ? error.message : 'Could not update saved posts.');
    }
  }
  async function showComments(postId: string) {
    if (openComments === postId) { setOpenComments(null); return; }
    setOpenComments(postId);
    if (commentsByPost[postId]) return;
    setCommentLoading(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/comments`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load comments.');
      setCommentsByPost(current => ({ ...current, [postId]: data.comments ?? [] }));
    } catch (error) {
      setCommentErrors(current => ({ ...current, [postId]: error instanceof Error ? error.message : 'Could not load comments.' }));
    } finally { setCommentLoading(null); }
  }
  async function addComment(postId: string) {
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    setCommentErrors(current => ({ ...current, [postId]: '' }));
    try {
      const response = await fetch(`/api/posts/${postId}/comments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not publish your comment.');
      setCommentsByPost(current => ({ ...current, [postId]: [...(current[postId] ?? []), data.comment] }));
      setPosts(current => current.map(post => post.id === postId ? { ...post, comments: post.comments + 1 } : post));
      setCommentDrafts(current => ({ ...current, [postId]: '' }));
    } catch (error) {
      setCommentErrors(current => ({ ...current, [postId]: error instanceof Error ? error.message : 'Could not publish your comment.' }));
    }
  }
  async function publish() {
    if (!draft.trim() && !mediaFile && !carouselFiles.length && postType!=='poll' && postType!=='location') return;
    setPublishError('');
    setUploading(true);
    try {
      let uploaded: { url: string } | null = null;
      let durationSeconds: number | null = null;
      if (mediaFile && mediaFile.size > 100 * 1024 * 1024) throw new Error('Media must be 100 MB or smaller.');
      if (carouselFiles.some(file=>file.size>100*1024*1024)) throw new Error('Each carousel photo must be 100 MB or smaller.');
      const uploadedItems:string[]=[];
      if (carouselFiles.length) {
        for (const file of carouselFiles) {
          const item=await upload(file.name,file,{access:'public',handleUploadUrl:'/api/upload'});
          uploadedItems.push(item.url);
        }
        uploaded={url:uploadedItems[0]};
      }
      if (mediaFile?.type.startsWith('video/')) {
        durationSeconds = await readVideoDuration(mediaFile);
        if (!Number.isFinite(durationSeconds) || durationSeconds > 600) throw new Error('PICCO Shorts videos must be 10 minutes or shorter.');
      }
      if (mediaFile) {
        uploaded = await upload(mediaFile.name, mediaFile, { access: 'public', handleUploadUrl: '/api/upload' });
      }
      const response = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: draft.trim(), media_url: uploaded?.url ?? null, media_type: carouselFiles.length ? 'image' : mediaFile?.type.startsWith('video/') ? 'video' : mediaFile?.type.startsWith('audio/') ? 'audio' : mediaFile ? 'image' : null, duration_seconds: durationSeconds, post_type: carouselFiles.length ? 'carousel' : mediaFile ? (mediaFile.type.startsWith('video/')?'video':mediaFile.type.startsWith('audio/')?'music':'photo') : postType, media_items: carouselFiles.length ? uploadedItems : null, metadata: postType==='poll'?{options:pollOptions}:postType==='location'?{location:locationText}:null, tagged_usernames:taggedUsernames.split(',').map(s=>s.trim()).filter(Boolean) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not publish your post.');
      const p = data.post;
      const savedPost: Post = { id: String(p.id), name: p.display_name, handle: '@' + p.username, time: 'Just now', text: p.body, tag: 'Your post', likes: 0, comments: 0, image: p.media_url ?? undefined, postType:p.post_type, metadata:p.metadata, pollCounts:[], myPollVote:null, mediaItems:uploadedItems };
      setPosts(current => [savedPost, ...current]);
      setDraft(''); setMediaFile(null); setCarouselFiles([]); setPostType('text'); setPollOptions(['','']); setLocationText(''); setTaggedUsernames(''); setComposer(false);
    } catch (error) { setPublishError(error instanceof Error ? error.message : 'Could not publish your post.'); }
    finally { setUploading(false); }
  }
  return <main className="app-shell">
    <aside className="left-rail">
      <a className="brand" href="#"><span className="brand-symbol">P</span><span>PICCO</span></a>
      <Link className="profile-mini" href="/profile"><div className="avatar avatar-blue">P</div><div><b>Your profile</b><small>Open your account</small></div><MoreHorizontal size={18}/></Link>
      <nav className="side-nav">{nav.map(item => <button key={item.label} className={active===item.label?'nav-item selected':'nav-item'} onClick={()=>item.label==='Messages'?window.location.assign('/messages'):item.label==='Notifications'?window.location.assign('/notifications'):item.label==='Saved'?window.location.assign('/saved'):item.label==='Explore'?window.location.assign('/explore'):item.label==='Shorts'?window.location.assign('/shorts'):item.label==='News'?window.location.assign('/news'):setActive(item.label)}><item.icon size={20}/>{item.label}{item.label==='Notifications' && <i className="notification-dot"/>}</button>)}</nav>
      <button className="primary-button compose-wide" onClick={()=>setComposer(true)}><Plus size={19}/> Create post</button>
      <div className="side-bottom"><button className="nav-item" onClick={()=>window.location.assign('/settings')}><Settings size={20}/> Settings</button><p>Made for moments that matter.</p><small>© 2026 PICCO</small></div>
    </aside>

    <section className="main-column">
      <header className="mobile-header"><button onClick={()=>setMobileMenu(!mobileMenu)} aria-label="Open menu"><Menu/></button><a className="brand" href="#"><span className="brand-symbol">P</span><span>PICCO</span></a><button aria-label="Notifications"><Bell/></button></header>
      <div className="topbar"><div><span className="eyebrow">YOUR WORLD, YOUR WAY</span><h1>{active === 'Home' ? 'Your feed' : active}</h1></div><label className="searchbox"><Search size={18}/><input placeholder="Search PICCO" value={query} onChange={e=>setQuery(e.target.value)}/>{query && <button onClick={()=>setQuery('')} aria-label="Clear search"><X size={15}/></button>}</label></div>

      <section className="news-card"><div className="news-copy"><span className="news-label"><Sparkles size={14}/> TOP NEWS</span><h2>{topHeadline || 'Stories shaping the world today.'}</h2><p>Catch up on ideas, people and moments worth sharing.</p><button onClick={()=>window.location.assign('/news')}>Explore the headlines <span>→</span></button></div><div className="news-art"><span className="news-orbit orbit-one"/><span className="news-orbit orbit-two"/><span className="news-pill">PICCO / NOW</span><Newspaper size={76} strokeWidth={1.1}/></div></section>

      <section className="stories-section"><div className="section-heading"><h2>Stories</h2><button onClick={()=>window.location.assign('/stories')}>See all</button></div><div className="stories-row">{stories.map((s,i)=><button key={s.name} className="story" onClick={()=>window.location.assign('/stories')}><span className={s.own?'story-ring own':'story-ring'}><span className={s.own?'story-avatar own-avatar':'story-avatar'}>{s.initial}</span></span><small>{s.name}</small></button>)}</div></section>

      <section className="composer-card"><div className="avatar avatar-blue">Y</div><button className="composer-prompt" onClick={()=>setComposer(true)}>Share something with your community…</button><button className="composer-icon" onClick={()=>setComposer(true)} aria-label="Add photo"><ImagePlus/></button><button className="composer-icon" onClick={()=>setComposer(true)} aria-label="Add video"><Video/></button></section>

      <div className="feed-tabs"><button className="active-tab">For you</button><button onClick={()=>setActive('Following')}>Following</button><button onClick={()=>setActive('Latest')}>Latest</button></div>
      {likeError && <p className="form-error">{likeError}</p>}
      <section className="feed">{loadingPosts ? <div className="empty-state">Loading your PICCO feed…</div> : feedError ? <div className="empty-state">{feedError}</div> : filtered.length ? filtered.map(post=><article className="post-card" key={post.id}><div className="post-head"><div className="avatar avatar-gradient">{post.name.slice(0,1)}</div><div className="post-author"><b>{post.name}</b><small>{post.handle} · {post.time}</small></div><button className="icon-button" aria-label="More options" onClick={()=>setPostMenu(postMenu===post.id?null:post.id)}><MoreHorizontal/></button>{postMenu===post.id&&<div className="post-menu">{post.handle.slice(1)===currentUsername?<><button onClick={()=>editPost(post)}>Edit post</button><button onClick={()=>deletePost(post)}>Delete post</button></>:<button onClick={()=>reportPost(post)}>Report post</button>}</div>}</div>{post.text && <p className="post-text">{post.text}</p>}{post.postType==='poll' && <div className="poll-card">{(post.metadata?.options??[]).map((option,index)=><button key={index} className={post.myPollVote===index?'poll-option voted':'poll-option'} onClick={()=>votePoll(post,index)}><span>{option}</span><b>{post.pollCounts?.[index]??0}</b></button>)}</div>}{post.postType==='location'&&post.metadata?.location&&<p className="post-location">📍 {post.metadata.location}</p>}{post.mediaItems && post.mediaItems.length>1 ? <div className="post-carousel">{post.mediaItems.map((url,index)=><img key={url+index} src={url} alt={'Carousel image '+(index+1)}/>)}</div> : post.image && (post.postType==='music' ? <audio className="post-audio" src={post.image} controls/> : post.image.toLowerCase().match(/\.(mp4|webm|mov)(\?|$)/) ? <video className="post-image" src={post.image} controls playsInline/> : <img className="post-image" src={post.image} alt="Shared post"/>)}<div className="post-actions"><button className={liked.includes(post.id)?'liked':''} onClick={()=>toggleLike(post)}><Heart size={19} fill={liked.includes(post.id)?'currentColor':'none'}/>{post.likes}</button><button onClick={()=>showComments(post.id)}><MessageSquare size={18}/>{post.comments}</button><button onClick={()=>sharePost(post)}><Share2 size={18}/>Share</button><button className={savedIds.includes(post.id)?'save-action saved':'save-action'} onClick={()=>toggleSaved(post.id)} aria-label={savedIds.includes(post.id)?'Remove saved post':'Save post'}><Bookmark size={18} fill={savedIds.includes(post.id)?'currentColor':'none'}/></button></div>{openComments === post.id && <section className="comments-panel">
        {commentLoading === post.id ? <p className="comments-note">Loading comments…</p> : (commentsByPost[post.id] ?? []).map(comment => <div className="comment-item" key={comment.id}><b>{comment.display_name}</b><span>@{comment.username}</span><p>{comment.body}</p></div>)}
        {commentErrors[post.id] && <p className="form-error">{commentErrors[post.id]}</p>}
        <div className="comment-compose"><input aria-label="Write a comment" placeholder="Write a comment…" value={commentDrafts[post.id] ?? ''} onChange={e=>setCommentDrafts(current=>({...current,[post.id]:e.target.value}))}/><button className="primary-button" disabled={!(commentDrafts[post.id] ?? '').trim()} onClick={()=>addComment(post.id)}>Send</button></div>
      </section>}</article>) : <div className="empty-state">No posts match “{query}”. Try another search.</div>}</section>
    </section>

    <aside className="right-rail"><div className="right-top"><button aria-label="Messages" onClick={()=>window.location.assign('/messages')}><Send size={19}/></button><button aria-label="Notifications" onClick={()=>window.location.assign('/notifications')}><Bell size={19}/></button><div className="avatar avatar-blue">Y</div></div><section className="welcome-panel"><span className="eyebrow">WELCOME TO PICCO</span><h2>Good things happen when we connect.</h2><p>Follow people, share your perspective and find your community.</p><button onClick={()=>setActive('Explore')}>Discover people <span>→</span></button></section><section className="trend-panel"><div className="section-heading"><h2>Trending now</h2><button>•••</button></div>{[['#PICCOCommunity','2.4K posts','Community'],['#CreativeKenya','1.8K posts','Culture'],['#DailyInspiration','956 posts','Ideas']].map(t=><button className="trend" key={t[0]} onClick={()=>setQuery(t[0])}><small>{t[2]} · Trending</small><b>{t[0]}</b><small>{t[1]}</small></button>)}</section><div className="right-footer"><Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link><br/>© 2026 PICCO</div></aside>

    {mobileMenu && <div className="mobile-menu"><button className="close-menu" onClick={()=>setMobileMenu(false)}><X/></button>{nav.map(item=><button key={item.label} onClick={()=>{setMobileMenu(false);if(item.label==='Messages')window.location.assign('/messages');else if(item.label==='Notifications')window.location.assign('/notifications');else if(item.label==='Saved')window.location.assign('/saved');else if(item.label==='Explore')window.location.assign('/explore');else if(item.label==='Shorts')window.location.assign('/shorts');else if(item.label==='News')window.location.assign('/news');else setActive(item.label)}}><item.icon size={19}/>{item.label}</button>)}<button onClick={()=>window.location.assign('/settings')}><Settings size={19}/> Settings</button></div>}
    {composer && <div className="modal-backdrop" onClick={()=>setComposer(false)}><section className="composer-modal" onClick={e=>e.stopPropagation()}><div className="modal-heading"><h2>Create a post</h2><button onClick={()=>setComposer(false)} aria-label="Close"><X/></button></div><textarea autoFocus value={draft} onChange={e=>setDraft(e.target.value)} placeholder="What's happening in your world?"/>{publishError && <p className="form-error">{publishError}</p>}<label className="composer-type">Post type<select value={postType} onChange={e=>{setPostType(e.target.value);setMediaFile(null);setCarouselFiles([]);}}><option value="text">Text</option><option value="poll">Poll</option><option value="location">Location</option><option value="music">Music</option><option value="carousel">Carousel</option></select></label>{postType==='poll'&&<div className="poll-inputs">{pollOptions.map((value,index)=><input key={index} maxLength={80} value={value} onChange={e=>setPollOptions(v=>v.map((x,i)=>i===index?e.target.value:x))} placeholder={'Poll option '+(index+1)}/>)}</div>}{postType==='location'&&<input className="location-input" maxLength={120} value={locationText} onChange={e=>setLocationText(e.target.value)} placeholder="Add a place or location"/>}<input className="location-input" maxLength={300} value={taggedUsernames} onChange={e=>setTaggedUsernames(e.target.value)} placeholder="Tag people (usernames, comma separated)"/><div className="modal-tools"><label className="media-picker"><ImagePlus size={18}/> Photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment" onChange={e=>{setMediaFile(e.target.files?.[0]??null);setPostType('photo')}}/></label><label className="media-picker"><Video size={18}/> Video<input type="file" accept="video/mp4,video/webm,video/quicktime" capture="environment" onChange={e=>{setMediaFile(e.target.files?.[0]??null);setPostType('video')}}/></label><label className="media-picker"><Music size={18}/> Audio<input type="file" accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/aac" onChange={e=>{setMediaFile(e.target.files?.[0]??null);setCarouselFiles([]);setPostType('music')}}/></label><label className="media-picker"><ImagePlus size={18}/> Carousel<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{setCarouselFiles(Array.from(e.target.files??[]));setMediaFile(null);setPostType('carousel')}}/></label><span><Smile size={18}/> Feeling</span><button className="primary-button" disabled={(!draft.trim()&&!mediaFile&&!carouselFiles.length&&postType!=='poll'&&postType!=='location')||(postType==='location'&&!locationText.trim())||(postType==='poll'&&pollOptions.filter(x=>x.trim()).length<2)||uploading} onClick={publish}>{uploading?'Uploading…':'Publish'}</button></div>{mediaFile && <p className="selected-media">Selected: {mediaFile.name}</p>}{carouselFiles.length>0&&<p className="selected-media">{carouselFiles.length} carousel photos selected</p>}</section></div>}
    <nav className="mobile-nav">{[{label:'Home',icon:Home},{label:'Explore',icon:Compass},{label:'Shorts',icon:Video},{label:'Create',icon:Plus},{label:'Messages',icon:MessageCircle},{label:'Profile',icon:UserRound}].map(item=><button key={item.label} className={active===item.label?'mobile-active':''} onClick={()=>item.label==='Create'?setComposer(true):item.label==='Profile'?window.location.assign('/profile'):item.label==='Messages'?window.location.assign('/messages'):item.label==='Explore'?window.location.assign('/explore'):item.label==='Shorts'?window.location.assign('/shorts'):setActive(item.label)}><item.icon size={21}/><small>{item.label}</small></button>)}</nav>
  </main>;
}
