import {NextRequest,NextResponse} from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const feeds={
 africa:"https://feeds.bbci.co.uk/news/world/africa/rss.xml",
 kenya:"https://feeds.bbci.co.uk/news/topics/c40rjmqdlzzt/rss.xml",
 world:"https://feeds.bbci.co.uk/news/rss.xml?edition=int"
} as const;
type Region=keyof typeof feeds;
function decode(value:string){return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();}
function parse(xml:string,region:Region){
 const items=[...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map(match=>{
  const block=match[1];
  const field=(name:string)=>{const m=block.match(new RegExp("<"+name+"[^>]*>([\\s\\S]*?)<\/"+name+">","i"));return m?decode(m[1]):"";};
  const title=field("title"),link=field("link"),description=field("description"),pubDate=field("pubDate");
  let safeLink="";try{const u=new URL(link);if(u.protocol==="https:"&&/(^|\.)bbc\.co\.uk$|(^|\.)bbc\.com$/.test(u.hostname))safeLink=u.toString();}catch{}
  return {title,link:safeLink,description:description.slice(0,320),pubDate,source:"BBC News",region};
 }).filter(x=>x.title&&x.link);
 return items.slice(0,20);
}
export async function GET(request:NextRequest){
 const requested=(new URL(request.url).searchParams.get("region")??"all").toLowerCase();
 const selected:Region[]=requested==="all"?["kenya","africa","world"]:[(requested in feeds?requested:"africa") as Region];
 const results=await Promise.allSettled(selected.map(async region=>{
  const response=await fetch(feeds[region],{headers:{"user-agent":"PICCO-News/1.0"},signal:AbortSignal.timeout(9000),cache:"no-store"});
  if(!response.ok)throw new Error("News source unavailable");
  return {region,articles:parse(await response.text(),region)};
 }));
 const articles=results.flatMap(result=>result.status==="fulfilled"?result.value.articles:[]);
 const failed_regions=results.flatMap((result,index)=>result.status==="rejected"?[selected[index]]:[]);
 if(articles.length===0){
  console.error("PICCO news feeds unavailable",{failed_regions});
  return NextResponse.json({error:"News is temporarily unavailable. Please try again later.",articles:[],failed_regions},{status:502});
 }
 articles.sort((a,b)=>{
  const aTime=Date.parse(a.pubDate||"");
  const bTime=Date.parse(b.pubDate||"");
  return (Number.isFinite(bTime)?bTime:0)-(Number.isFinite(aTime)?aTime:0);
 });
 return NextResponse.json({articles,updated_at:new Date().toISOString(),source:"BBC News RSS",failed_regions});
}
