'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function MyProfileRedirect() {
  const router = useRouter();
  const [message,setMessage] = useState('Opening your profile…');
  useEffect(()=>{
    let active = true;
    fetch('/api/auth/me').then(r=>r.json()).then(data=>{
      if(!active) return;
      if(data.user?.username) router.replace('/u/'+encodeURIComponent(data.user.username));
      else { setMessage('Please sign in to view your profile.'); router.replace('/account'); }
    }).catch(()=>{ if(active) setMessage('Could not load your account. Please sign in again.'); });
    return ()=>{active=false;};
  },[router]);
  return <main className="profile-page"><p className="profile-message">{message}</p></main>;
}
