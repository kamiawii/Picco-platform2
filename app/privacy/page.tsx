export default function PrivacyPage(){
 return <main className="legal-page">
  <a href="/">← Back to PICCO</a><h1>Privacy Policy</h1><p className="legal-updated">Draft for pre-launch review · December 2026</p>
  <p>PICCO is a social platform for sharing posts, photos, videos, stories and messages. This draft explains the information the current application is designed to process.</p>
  <h2>Information you provide</h2><p>When you create an account, PICCO stores your email address, username, display name and password hash. Your profile may also contain a biography, profile image, account type and privacy preferences.</p>
  <h2>Content and activity</h2><p>PICCO stores posts, comments, likes, follows, stories, saved posts, messages, message reactions, notifications, reports and account settings that you create or use. Stories are designed to expire after 24 hours. Short videos are limited to 10 minutes.</p>
  <h2>Media and service providers</h2><p>Account and social data are stored in a Neon PostgreSQL database. Uploaded media is stored using Vercel Blob. The app is hosted on Vercel. These providers process data to operate the service under their own terms and privacy documentation.</p>
  <h2>Visibility and controls</h2><p>Public posts may be visible to people who are not signed in. Private accounts restrict posts and stories to approved followers. You can change privacy settings, block accounts, remove saved posts and request account deletion from your settings.</p>
  <h2>Security and retention</h2><p>PICCO uses password hashing and secure session cookies. No online service can guarantee perfect security. Content may remain in backups or logs for a limited period after deletion, as permitted by law and operational requirements.</p>
  <h2>Children and eligibility</h2><p>PICCO's minimum age and parental-consent rules must be finalized before public launch and must comply with the laws in the countries where the service is offered. Do not launch until these requirements have been reviewed.</p>
  <h2>Changes and contact</h2><p>This is a pre-launch draft, not a final legal policy. Before public release, add the legal operator's name, contact email, final retention periods, international transfer details and a process for privacy requests.</p>
 </main>;
}
