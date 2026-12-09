'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { ArrowLeft, UserPlus, UserCheck } from 'lucide-react';

type Profile = { id:string; username:string; display_name:string; bio:string|null; avatar_url:string|null; is_private:boolean; account_type:string; location:string|null; last_active_at:string|null; activity_status:boolean; show_last_seen:boolean; posts_count:number; followers_count:number; following_count:number; following:boolean; follow_requested:boolean; blocked_by_me:boolean; blocked_me:boolean };
type Post = { id:string; body:string; created_at:string; likes:number; comments:number; media_url:string|null };

export default function UserProfilePage() {
  const params = useParams<{username:string}>();
  const username = params.username;
  const [profile,setProfile] = useState<Profile|null>(null);
  const [posts,setPosts] = useState<Post[]>([]);
  const [isOwner,setIsOwner] = useState(false);
  const [canView,setCanView] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [edit,setEdit] = useState(false);
  const [displayName,setDisplayName] = useState('');
  const [bio,setBio] = useState('');
  const [avatarFile,setAvatarFile] = useState<File|null>(null);
  const [accountType,setAccountType] = useState('personal');
  const [location,setLocation] = useState('');
  const [message,setMessage] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/users/'+encodeURIComponent(username));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load profile.');
      setProfile(data.profile); setPosts(data.posts ?? []); setIsOwner(Boolean(data.is_owner)); setCanView(Boolean(data.can_view_posts));
      setDisplayName(data.profile.display_name); setBio(data.profile.bio ?? ''); setAccountType(data.profile.account_type??'personal'); setLocation(data.profile.location??'');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load profile.'); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ if(username) load(); },[username]);

  async function follow() {
    if (!profile || busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/users/'+encodeURIComponent(username)+'/follow',{method:(profile.following||profile.follow_requested)?'DELETE':'POST'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update follow.');
      setProfile({...profile,following:data.following,follow_requested:Boolean(data.requested),followers_count:data.followers});
      if (data.following) await load();
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Could not update follow.'); }
    finally { setBusy(false); }
  }
  async function blockUser() {
    if(!profile||busy)return;
    const next=!profile.blocked_by_me;
    if(next&&!window.confirm('Block @'+profile.username+'? They will not be able to interact with you.'))return;
    setBusy(true);setMessage('');
    try{const r=await fetch('/api/users/'+encodeURIComponent(username)+'/block',{method:next?'POST':'DELETE'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not update block settings.');setProfile({...profile,blocked_by_me:next,following:false,follow_requested:false});if(next){setCanView(false);setPosts([]);}else await load();}
    catch(e){setMessage(e instanceof Error?e.message:'Could not update block settings.');}
    finally{setBusy(false);}
  }
  async function saveProfile() {
    if (!profile || busy) return;
    setBusy(true); setMessage('');
    try {
      let avatarUrl:string|undefined;
      if(avatarFile){if(avatarFile.size>10*1024*1024)throw new Error('Profile photos must be 10 MB or smaller.');const blob=await upload(avatarFile.name,avatarFile,{access:'public',handleUploadUrl:'/api/upload'});avatarUrl=blob.url;}
      const response = await fetch('/api/users/'+encodeURIComponent(username),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({display_name:displayName,bio,account_type:accountType,avatar_url:avatarUrl,location})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save profile.');
      setProfile({...profile,...data.profile}); setAvatarFile(null); setEdit(false); setMessage('Profile updated.');
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Could not save profile.'); }
    finally { setBusy(false); }
  }

  return <main className="profile-page">
    <header className="profile-top"><Link href="/" aria-label="Back to feed"><ArrowLeft/></Link><div><b>{profile?.display_name ?? 'Profile'}</b><small>@{username}</small></div></header>
    {loading ? <p className="profile-message">Loading profile…</p> : error ? <p className="profile-message">{error}</p> : profile && <>
      <section className="profile-hero">
        <div className="profile-cover"/>
        <div className="profile-main">
          <div className="profile-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt={profile.display_name}/> : profile.display_name.slice(0,1).toUpperCase()}</div>
          <div className="profile-buttons">{isOwner ? <button onClick={()=>setEdit(!edit)} className="profile-edit">Edit profile</button> : <><button onClick={follow} disabled={busy||profile.blocked_me||profile.blocked_by_me} className="profile-follow">{profile.following?<UserCheck size={17}/>:<UserPlus size={17}/>} {profile.following?'Following':profile.follow_requested?'Requested':'Follow'}</button><button onClick={blockUser} disabled={busy||profile.blocked_me} className="profile-block">{profile.blocked_by_me?'Unblock':'Block'}</button></>}</div>
          <h1>{profile.display_name}</h1><p className="profile-handle">@{profile.username}</p>{profile.activity_status&&profile.last_active_at&&Date.now()-new Date(profile.last_active_at).getTime()<5*60*1000?<p className="profile-activity">● Active now</p>:profile.show_last_seen&&profile.last_active_at?<p className="profile-activity">Last seen {new Date(profile.last_active_at).toLocaleString()}</p>:null}
          {profile.location&&<p className="profile-location">📍 {profile.location}</p>}<p className="profile-bio">{profile.bio || (isOwner ? 'Add a short bio to tell people about yourself.' : 'No bio yet.')}</p>
          <div className="profile-stats"><span><b>{profile.posts_count}</b> posts</span><span><b>{profile.followers_count}</b> followers</span><span><b>{profile.following_count}</b> following</span></div>
          {edit && <div className="profile-edit-form"><label>Display name<input maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label>Bio<textarea maxLength={160} value={bio} onChange={e=>setBio(e.target.value)}/></label><label>Location<input maxLength={100} value={location} onChange={e=>setLocation(e.target.value)} placeholder="City or area"/></label><label>Account type<select value={accountType} onChange={e=>setAccountType(e.target.value)}><option value="personal">Personal</option><option value="creator">Creator</option><option value="business">Business</option></select></label><label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setAvatarFile(e.target.files?.[0]??null)}/></label><button className="profile-save" disabled={busy} onClick={saveProfile}>Save changes</button></div>}
          {message && <p className="profile-message">{message}</p>}
        </div>
      </section>
      <section className="profile-posts"><h2>Posts</h2>{!canView ? <p className="profile-message">{profile.blocked_by_me?'You blocked this account.':profile.blocked_me?'This account has blocked you.':'This is a private account. Follow to see their posts.'}</p> : posts.length ? posts.map(post=><article className="profile-post" key={post.id}><p>{post.body}</p>{post.media_url && <img src={post.media_url} alt="Post media"/>}<small>{new Date(post.created_at).toLocaleString()} · {post.likes} likes · {post.comments} comments</small></article>) : <p className="profile-message">No posts yet.</p>}</section>
    </>}
  </main>;
}
