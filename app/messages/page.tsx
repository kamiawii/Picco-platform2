'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { ArrowLeft, Send, Plus, Users } from 'lucide-react';

type Conversation={id:string;is_group:boolean;title:string|null;last_message:string|null;unread_count:number;participants:{username:string;display_name:string;avatar_url:string|null}[]};
type Message={id:string;body:string;media_url:string|null;media_type:string|null;expires_at:string|null;created_at:string;sender_id:string;username:string;display_name:string;avatar_url:string|null;my_reaction:string|null;reactions:{reaction:string;count:number}[]|null};
export default function MessagesPage(){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState('');const [audioFile,setAudioFile]=useState<File|null>(null);const [expireAfter,setExpireAfter]=useState(0);
 const [newUsername,setNewUsername]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [showNew,setShowNew]=useState(false);
 async function loadConversations(){
  setLoading(true);setError('');
  try{const r=await fetch('/api/conversations');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load conversations.');setConversations(d.conversations??[]);}
  catch(e){setError(e instanceof Error?e.message:'Could not load messages.');}
  finally{setLoading(false);}
 }
 async function loadMessages(id:string){
  setSelected(id);setError('');
  try{const r=await fetch('/api/conversations/'+id+'/messages');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load messages.');setMessages(d.messages??[]);}
  catch(e){setError(e instanceof Error?e.message:'Could not load this conversation.');}
 }
 useEffect(()=>{loadConversations();},[]);
 useEffect(()=>{
  if(!selected)return;
  let active=true;
  const refresh=async()=>{try{const r=await fetch('/api/conversations/'+selected+'/messages');const d=await r.json();if(r.ok&&active)setMessages(d.messages??[]);}catch{}};
  const timer=setInterval(refresh,5000);
  return ()=>{active=false;clearInterval(timer);};
 },[selected]);
 async function react(message:Message){
  if(!selected)return;
  try{const r=await fetch('/api/conversations/'+selected+'/messages/'+message.id+'/reactions',{method:message.my_reaction?'DELETE':'POST',headers:message.my_reaction?undefined:{'Content-Type':'application/json'},body:message.my_reaction?undefined:JSON.stringify({reaction:'❤️'})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not react.');await loadMessages(selected);}
  catch(e){setError(e instanceof Error?e.message:'Could not react to message.');}
 }
 async function send(e:FormEvent){
  e.preventDefault();if(!selected||!draft.trim()||busy)return;
  setBusy(true);setError('');
  try{let blob:{url:string}|null=null;if(audioFile){if(audioFile.size>100*1024*1024)throw new Error('Audio must be 100 MB or smaller.');blob=await upload(audioFile.name,audioFile,{access:'public',handleUploadUrl:'/api/upload'});}
   const r=await fetch('/api/conversations/'+selected+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:draft.trim(),media_url:blob?.url??null,media_type:audioFile?(audioFile.type.startsWith('audio/')?'audio':audioFile.type.startsWith('image/')?'image':audioFile.type.startsWith('video/')?'video':'file'):null,expire_after:expireAfter})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not send message.');setMessages(v=>[...v,d.message]);setDraft('');setAudioFile(null);await loadConversations();}
  catch(e){setError(e instanceof Error?e.message:'Could not send message.');}
  finally{setBusy(false);}
 }
 async function start(e:FormEvent){
  e.preventDefault();if(!newUsername.trim()||busy)return;setBusy(true);setError('');
  try{const r=await fetch('/api/conversations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usernames:newUsername.split(',').map(s=>s.trim()).filter(Boolean)})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not start conversation.');setNewUsername('');setShowNew(false);await loadConversations();await loadMessages(d.conversation.id);}
  catch(e){setError(e instanceof Error?e.message:'Could not start conversation.');}
  finally{setBusy(false);}
 }
 return <main className="messages-page">
  <header className="messages-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>Messages</h1><button onClick={()=>setShowNew(v=>!v)} aria-label="New conversation"><Plus/></button></header>
  {showNew&&<form className="new-conversation" onSubmit={start}><label>Start a conversation<input value={newUsername} onChange={e=>setNewUsername(e.target.value)} placeholder="PICCO username(s), comma separated"/></label><button disabled={busy||!newUsername.trim()}>Start</button></form>}
  {error&&<p className="messages-error">{error}</p>}
  <div className="messages-layout">
   <aside className="conversation-list"><h2>Your conversations</h2>{loading?<p>Loading…</p>:conversations.length?conversations.map(c=><button key={c.id} className={selected===c.id?'conversation selected':'conversation'} onClick={()=>loadMessages(c.id)}><span className="conversation-avatar">{c.is_group?<Users size={17}/>:((c.participants?.[0]?.display_name??'?').slice(0,1).toUpperCase())}</span><span><b>{c.title||c.participants?.map(p=>p.display_name).join(', ')||'Conversation'}</b><small>{c.last_message||'Start the conversation'}</small></span>{Number(c.unread_count)>0&&<i>{c.unread_count}</i>}</button>):<p className="messages-empty">No conversations yet. Start one with the + button.</p>}</aside>
   <section className="message-thread">{selected?<><div className="thread-heading"><b>{conversations.find(c=>c.id===selected)?.title||conversations.find(c=>c.id===selected)?.participants?.map(p=>p.display_name).join(', ')||'Conversation'}</b></div><div className="thread-messages">{messages.map(m=><article key={m.id} className="message-bubble"><b>{m.display_name}</b>{m.body&&<p>{m.body}</p>}{m.media_url&&m.media_type==='audio'&&<audio controls src={m.media_url}/>}
 {m.media_url&&m.media_type==='image'&&<img className="message-attachment-image" src={m.media_url} alt="Message attachment"/>}
 {m.media_url&&m.media_type==='video'&&<video className="message-attachment-image" src={m.media_url} controls playsInline/>}
 {m.media_url&&m.media_type==='file'&&<a className="message-file" href={m.media_url} target="_blank" rel="noreferrer">Open attachment</a>}
 <div className="message-meta"><small>{new Date(m.created_at).toLocaleString()}</small><button className={m.my_reaction?'message-react active':'message-react'} onClick={()=>react(m)} aria-label="React with heart">❤️</button>{(m.reactions??[]).map(r=><span className="message-reaction" key={r.reaction}>{r.reaction} {r.count}</span>)}</div></article>)}</div><form className="message-send" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={5000}/><label className="message-attach">Attach<input type="file" accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/aac,image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf,text/plain,application/zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>setAudioFile(e.target.files?.[0]??null)}/></label><select className="message-expiry" value={expireAfter} onChange={e=>setExpireAfter(Number(e.target.value))} aria-label="Message expiry"><option value={0}>Keep</option><option value={3600}>1 hour</option><option value={86400}>1 day</option><option value={604800}>7 days</option></select><button disabled={busy||(!draft.trim()&&!audioFile)} aria-label="Send message"><Send size={18}/></button></form>{audioFile&&<small className="audio-selected">{audioFile.name}</small>}</>:<div className="thread-placeholder"><Send size={28}/><b>Your messages</b><p>Choose a conversation or start a new one.</p></div>}</section>
  </div>
 </main>;
}
