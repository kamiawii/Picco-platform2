'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,Bell,Heart,MessageCircle,UserPlus,Send} from 'lucide-react';
type N={id:string;kind:string;message:string;is_read:boolean;created_at:string;actor_username:string|null;actor_display_name:string|null;actor_avatar:string|null};
export default function NotificationsPage(){
 const [items,setItems]=useState<N[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 async function load(){setLoading(true);try{const r=await fetch('/api/notifications');const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load notifications.');setItems(d.notifications??[]);}catch(e){setError(e instanceof Error?e.message:'Could not load notifications.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 async function mark(id?:string){await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(id?{id}:{all:true})});setItems(v=>v.map(n=>!id||n.id===id?{...n,is_read:true}:n));}
 const icon=(kind:string)=>kind==='like'?<Heart size={17}/>:kind==='comment'?<MessageCircle size={17}/>:kind==='follow'?<UserPlus size={17}/>:kind==='message'?<Send size={17}/>:<Bell size={17}/>;
 return <main className="notifications-page"><header className="notifications-header"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><h1>Notifications</h1><button onClick={()=>mark()}>Mark all read</button></header>
 {error&&<p className="notifications-error">{error}</p>}{loading?<p className="notifications-empty">Loading notifications…</p>:items.length?items.map(n=><button className={n.is_read?'notification-row':'notification-row unread'} key={n.id} onClick={()=>mark(n.id)}><span className="notification-icon">{icon(n.kind)}</span><span className="notification-copy"><b>{n.actor_display_name||'PICCO member'}</b><span>{n.message}</span><small>{new Date(n.created_at).toLocaleString()}</small></span>{!n.is_read&&<i/>}</button>):<p className="notifications-empty">You're all caught up. New activity will appear here.</p>}
 </main>;
}
