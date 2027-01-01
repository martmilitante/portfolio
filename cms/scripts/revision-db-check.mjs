// Run against a NEW, disposable loopback PostgreSQL database only.
// The script refuses a nonempty database and never reads production credentials.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import postgres from "postgres";
import { SignJWT } from "jose";
import { loadPublished, listRevisions, reviewEdit, applyRevision } from "../revisions.js";
const url = new URL(process.env.BLOG_REVISION_TEST_DATABASE_URL || "invalid:");
assert.equal(url.protocol, "postgresql:");
assert.equal(url.hostname, "127.0.0.1");
assert.ok(Number(url.port) > 1024, "Supply a disposable loopback database on a high port.");
const admin=postgres(url.href,{max:1,prepare:false,idle_timeout:2,connect_timeout:5});
const origin="https://studio.test";
const secret="test-only-secret-for-a-disposable-database";
const owner="123";
const content={title:"Original",description:"Description",topic:"Test",intro:"\nIntro\r\nSecond line",sections:[["Heading","\nBody\r\nSecond line"]],exampleNote:"Note",snippet:"\nconst a = 1;\nconst b = 2;",source:["Docs","https://example.org/docs"],media:[{id:"11111111-2222-4333-8444-555555555555",kind:"image",pathname:"blog/first/11111111-2222-4333-8444-555555555555.png",label:"Fixture image"}],customMetadata:{keep:true}};
let server,publicServer,publicOrigin,lockedServer,reader,author,author2;
try {
  const [empty]=await admin`SELECT count(*)::int AS total FROM information_schema.tables WHERE table_schema='public'`;
  assert.equal(empty.total,0,"Refusing to run against a nonempty database.");
  await admin.unsafe(await readFile(new URL("../../db/blog.sql",import.meta.url),"utf8")).simple();
  await admin.unsafe(await readFile(new URL("../../db/blog-revisions.sql",import.meta.url),"utf8")).simple();
  await admin.unsafe(await readFile(new URL("../../db/blog-revisions.sql",import.meta.url),"utf8")).simple();
  await admin`INSERT INTO public.portfolio_blog_posts(slug,content,published_at) VALUES
    ('first',${admin.json(content)},'2026-12-21T09:00:00Z'),
    ('other',${admin.json({...content,title:"Other",media:[]})},'2026-12-22T09:00:00Z'),
    ('private-draft',${admin.json({...content,title:"Private",media:[]})},NULL)`;
  // Each runtime connects using its own authenticated limited role, never the
  // admin connection. Passwords are random disposable fixture credentials.
  const readerPassword=randomBytes(24).toString("hex"), authorPassword=randomBytes(24).toString("hex");
  await admin.unsafe(`CREATE ROLE fixture_reader LOGIN PASSWORD '${readerPassword}';
    CREATE ROLE fixture_author LOGIN PASSWORD '${authorPassword}';
    GRANT USAGE ON SCHEMA public TO fixture_reader, fixture_author;
    GRANT SELECT ON public.portfolio_published_blog_posts TO fixture_reader;
    GRANT SELECT,INSERT,UPDATE ON public.portfolio_blog_posts TO fixture_author;
    GRANT SELECT,INSERT ON public.portfolio_blog_revisions TO fixture_author;
    GRANT USAGE ON SEQUENCE public.portfolio_blog_posts_id_seq, public.portfolio_blog_revisions_id_seq TO fixture_author;`).simple();
  const roleUrl=(role,password)=>{const target=new URL(url);target.username=role;target.password=password;return target.href;};
  const readerUrl=roleUrl("fixture_reader",readerPassword),authorUrl=roleUrl("fixture_author",authorPassword);
  const dbOptions={max:1,prepare:false,idle_timeout:2,connect_timeout:5};
  reader=postgres(readerUrl,dbOptions); author=postgres(authorUrl,dbOptions); author2=postgres(authorUrl,dbOptions);
  assert.equal((await reader`SELECT current_user AS name`)[0].name,"fixture_reader");
  assert.equal((await author`SELECT current_user AS name`)[0].name,"fixture_author");
  assert.equal((await author2`SELECT current_user AS name`)[0].name,"fixture_author");
  assert.equal((await reader`SELECT count(*)::int AS total FROM public.portfolio_published_blog_posts`)[0].total,2);
  await assert.rejects(reader`SELECT * FROM public.portfolio_blog_posts`,{code:"42501"});
  await assert.rejects(reader`SELECT * FROM public.portfolio_blog_revisions`,{code:"42501"});
  await assert.rejects(author`UPDATE public.portfolio_blog_revisions SET action='edit' WHERE false`,{code:"42501"});
  await assert.rejects(author`DELETE FROM public.portfolio_blog_revisions WHERE false`,{code:"42501"});
  console.log("PASS: real PostgreSQL reader/author login, positive and negative privileges.");
  const publicRows=()=>admin`SELECT id::text,slug,published_at::text,content FROM public.portfolio_published_blog_posts ORDER BY published_at DESC,id`;
  const before=await publicRows();
  if(process.env.BLOG_REVISION_TEST_PUBLIC==="true") {
    const reserve=createServer();
    await new Promise(resolve=>reserve.listen(0,"127.0.0.1",resolve));
    const port=reserve.address().port;
    await new Promise(resolve=>reserve.close(resolve));
    publicOrigin="http://127.0.0.1:"+port;
    publicServer=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{
      cwd:fileURLToPath(new URL("../../",import.meta.url)),env:{...process.env,BLOG_DATABASE_URL:readerUrl,VERCEL_ENV:"production",NEXT_TELEMETRY_DISABLED:"1"},stdio:"inherit"
    });
    let ready=false;
    for(let i=0;i<120;i++){
      try { if((await fetch(publicOrigin+"/blog/first")).ok){ready=true;break;} } catch {}
      if(publicServer.exitCode!==null)break;
      await sleep(250);
    }
    assert.ok(ready,"Local built public blog did not start.");
  }
  const getPublic=async(path)=>{
    const response=await fetch(publicOrigin+path);
    assert.equal(response.status,200);
    return response.text();
  };
  const firstBefore=before.find(p=>p.slug==="first");
  let feedBefore,sitemapBefore;
  if(publicOrigin){
    const article=await getPublic("/blog/first");
    assert.match(article,/<h1[^>]*>Original<\/h1>/);
    assert.match(article,/rel="canonical" href="https:\/\/reymartmilitante\.dev\/blog\/first"/);
    assert.match(article,/datetime="2026-12-21"/i);
    feedBefore=await getPublic("/feed.xml");sitemapBefore=await getPublic("/sitemap.xml");
    assert.match(feedBefore,/<guid>https:\/\/reymartmilitante\.dev\/blog\/first<\/guid>/);
    assert.doesNotMatch(sitemapBefore,/private-draft/);
  }
  Object.assign(process.env,{CMS_ORIGIN:origin,CMS_GITHUB_USER_ID:owner,CMS_GITHUB_CLIENT_ID:"fixture",
    CMS_GITHUB_CLIENT_SECRET:"fixture",CMS_SESSION_SECRET:secret,CMS_DATABASE_URL:authorUrl,CMS_PUBLISHED_EDIT_READY:"true",CMS_PUBLIC_MEDIA_READY:"false"});
  const {default: app}=await import("../index.js");
  server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  const base="http://127.0.0.1:"+server.address().port;
  const key=new TextEncoder().encode(secret);
  const jwt=subject=>new SignJWT({}).setProtectedHeader({alg:"HS256"}).setIssuer("portfolio-blog-cms").setAudience(origin).setSubject(subject).setIssuedAt().setExpirationTime("1h").sign(key);
  const valid=await jwt(owner);
  const invalid=await jwt("456");
  const request=(path,method,headers,body)=>new Promise((resolve,reject)=>{
    const req=http.request(base+path,{method,headers},res=>{
      let content="";
      res.setEncoding("utf8");res.on("data",chunk=>content+=chunk);
      res.on("end",()=>resolve({status:res.statusCode,headers:res.headers,text:async()=>content,json:async()=>JSON.parse(content)}));
      res.on("error",reject);
    });
    req.on("error",reject);req.end(body);
  });
  const get=async(path,token=valid)=>request(path,"GET",{Host:"studio.test",Cookie:token?`__Host-blog_session=${token}`:""});
  const post=async(path,body,{token=valid,requestOrigin=origin,json=false}={})=>{
    const encoded=new URLSearchParams(body).toString();
    return request(path,"POST",{Host:"studio.test",Origin:requestOrigin,Cookie:token?`__Host-blog_session=${token}`:"", "Content-Type":"application/x-www-form-urlencoded","Content-Length":Buffer.byteLength(encoded),...(json?{Accept:"application/json"}:{})},encoded);
  };
  const extract=(html,name)=>{const m=html.match(new RegExp(`name="${name}" value="([^"]+)"`));assert.ok(m,`missing ${name}`);return m[1];};
  const editForm=async(slug="first")=>{const r=await get("/posts/"+slug);assert.equal(r.status,200);return r.text();};
  const fields=(version,title="Revised")=>({slug:"first",version,title,description:content.description,topic:content.topic,intro:content.intro,heading1:"Heading",section1:"Updated body",exampleNote:content.exampleNote,snippet:content.snippet,sourceLabel:content.source[0],sourceUrl:content.source[1]});
  const review=async(body)=>{const r=await post("/posts/first/revisions/review",body);assert.equal(r.status,200);return extract(await r.text(),"review");};
  const apply=(review,slug="first",token=valid)=>post(`/posts/${slug}/revisions/apply`,{review},{token,json:true});
  const version0=extract(await editForm(),"version");
  assert.equal((await get("/posts/first",null)).status,303);
  assert.equal((await post("/posts/first/revisions/review",fields(version0),{token:invalid,json:true})).status,401);
  assert.equal((await post("/posts/first/revisions/review",fields(version0),{requestOrigin:"https://evil.test",json:true})).status,403);
  // Existing published draft routes still fail closed.
  assert.equal((await post("/posts/first",fields(version0),{json:true})).status,400);
  assert.equal((await post("/posts/first/publish",{}, {json:true})).status,400);
  const token=await review(fields(version0));
  assert.deepEqual(await publicRows(),before,"Review is not a write.");
  assert.equal((await apply(token,"other")).status,400);
  assert.equal((await apply(token,"first",invalid)).status,401);
  const staleToken=await review(fields(version0,"Another edit"));
  const res=await apply(token);
  assert.equal(res.status,200);
  assert.equal((await res.json()).next,"/posts/first?revised=1");
  const after=await publicRows();
  assert.deepEqual(after.map(({id,slug,published_at})=>({id,slug,published_at})),before.map(({id,slug,published_at})=>({id,slug,published_at})));
  assert.deepEqual(after[0],before[0],"Unrelated article stayed unchanged.");
  assert.equal(after[1].content.title,"Revised");
  assert.deepEqual(after[1].content.media,firstBefore.content.media);
  assert.deepEqual(after[1].content.customMetadata,firstBefore.content.customMetadata);
  if(publicOrigin){
    const article=await getPublic("/blog/first");
    assert.match(article,/<h1[^>]*>Revised<\/h1>/);
    assert.match(article,/Updated body/);
    assert.match(article,/rel="canonical" href="https:\/\/reymartmilitante\.dev\/blog\/first"/);
    assert.match(article,/datetime="2026-12-21"/i);
    const feed=await getPublic("/feed.xml"), sitemap=await getPublic("/sitemap.xml");
    const identity=xml=>[...xml.matchAll(/<guid>(.*?)<\/guid>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g)].map(m=>[m[1],m[2]]);
    assert.deepEqual(identity(feed),identity(feedBefore),"Feed GUID and original publication dates preserved.");
    assert.deepEqual(sitemap,sitemapBefore,"Sitemap unchanged during revision.");
  }
  const live1=await loadPublished(admin,"first");
  const history1=await listRevisions(admin,live1.id);
  assert.equal(history1.length,1);
  const [snapshot]=await admin`SELECT previous_content FROM public.portfolio_blog_revisions WHERE post_id=${live1.id}::bigint`;
  assert.deepEqual(snapshot.previous_content,firstBefore.content);
  assert.equal((await apply(token)).status,409,"Replayed token must not mutate.");
  assert.equal((await apply(staleToken)).status,409,"Stale review must not mutate.");
  const rev1=history1[0].id;
  const other=await loadPublished(admin,"other");
  const forbiddenRestore=await post(`/posts/other/revisions/${rev1}/review`,{version:other.version},{json:true});
  assert.equal(forbiddenRestore.status,400);
  const restore=await post(`/posts/first/revisions/${rev1}/review`,{version:live1.version});
  assert.equal(restore.status,200);
  const restoreToken=extract(await restore.text(),"review");
  // Even an administrator's out-of-band alteration of the selected snapshot
  // cannot silently substitute different text after the owner reviewed it.
  await admin`UPDATE public.portfolio_blog_revisions SET previous_content=jsonb_set(previous_content,'{title}','"Unreviewed"') WHERE id=${rev1}::bigint`;
  assert.equal((await apply(restoreToken)).status,409);
  await admin`UPDATE public.portfolio_blog_revisions SET previous_content=${admin.json(snapshot.previous_content)} WHERE id=${rev1}::bigint`;
  assert.equal((await apply(restoreToken)).status,200);
  assert.deepEqual(await publicRows(),before,"Restore keeps exact original content and publication identity.");
  const live2=await loadPublished(admin,"first");
  assert.notEqual(live2.version,version0,"ABA restoration invalidates even original baseline.");
  assert.equal((await apply(staleToken)).status,409);
  const history2=await listRevisions(admin,live2.id);
  assert.equal(history2.length,2);
  assert.equal(history2[0].restored_revision_id,rev1);
  // No-op uses no history snapshot and no update.
  const noOp=await post("/posts/first/revisions/review",{...fields(live2.version,"Original"),section1:content.sections[0][1]});
  assert.equal(noOp.status,200);
  assert.match(await noOp.text(),/No content changes/);
  assert.equal((await listRevisions(admin,live2.id)).length,2);
  // Force failure of the UPDATE after snapshot INSERT to prove transaction rollback.
  const failToken=await review(fields(live2.version,"Failure must roll back"));
  await admin.unsafe(`ALTER TABLE public.portfolio_blog_posts ADD CONSTRAINT fixture_reject CHECK (content->>'title' <> 'Failure must roll back')`).simple();
  assert.equal((await apply(failToken)).status,503);
  assert.deepEqual(await publicRows(),before);
  assert.equal((await listRevisions(admin,live2.id)).length,2);
  await admin.unsafe("ALTER TABLE public.portfolio_blog_posts DROP CONSTRAINT fixture_reject").simple();
  // Force history failure to prove no live write. Existing draft and publication
  // path remain available, regardless of editing.
  await admin.unsafe("ALTER TABLE public.portfolio_blog_revisions ADD CONSTRAINT fixture_no_edit CHECK (action <> 'edit') NOT VALID").simple();
  assert.equal((await apply(failToken)).status,503);
  assert.deepEqual(await publicRows(),before);
  assert.equal((await listRevisions(admin,live2.id)).length,2);
  await admin.unsafe("ALTER TABLE public.portfolio_blog_revisions DROP CONSTRAINT fixture_no_edit").simple();
  if(process.env.BLOG_REVISION_TEST_BROWSER==="true") {
    const require=createRequire(import.meta.url);
    const {chromium}=require("playwright");
    const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    try {
      const context=await browser.newContext({viewport:{width:390,height:844}});
      await context.addCookies([{name:"__Host-blog_session",value:valid,url:origin,secure:true,httpOnly:true,sameSite:"Lax"}]);
      const page=await context.newPage();
      page.setDefaultTimeout(10000);
      // All network is intercepted. Only fixture CMS operations reach loopback;
      // Blob preview/protected OAuth are explicitly excluded.
      await page.route("**/*",async route=>{
        const req=route.request(), target=new URL(req.url());
        if(target.origin!==origin || target.pathname.includes("/media/") || target.pathname.startsWith("/auth/"))return route.abort();
        const headers=await req.allHeaders();
        const body=req.postData()??undefined;
        const response=await request(target.pathname+target.search,req.method(),{
          Host:"studio.test",Cookie:headers.cookie??"",...(headers.origin?{Origin:headers.origin}:{}),
          ...(headers.accept?{Accept:headers.accept}:{}),...(body?{"Content-Type":headers["content-type"],"Content-Length":Buffer.byteLength(body)}:{})},body);
        if(req.method()==="POST")console.log("Fixture browser POST",target.pathname,headers.origin??"no origin",response.status);
        const received=Object.fromEntries(Object.entries(response.headers).filter(([key,value])=>!["content-length","transfer-encoding","connection"].includes(key)&&typeof value==="string"));
        return route.fulfill({status:response.status,headers:received,body:await response.text()});
      });
      await page.goto(origin+"/posts/first");
      await page.getByRole("heading",{name:"Edit published post"}).waitFor();
      await page.getByLabel("Title",{exact:true}).fill("Browser revised");
      await page.getByRole("button",{name:"Review changes",exact:true}).click();
      await page.getByRole("heading",{name:"Review live changes"}).waitFor().catch(async error=>{console.log("Fixture review page",page.url(),(await page.locator("body").innerText()).slice(0,400));throw error;});
      assert.equal(await page.getByRole("button",{name:"Apply changes to live article"}).isVisible(),true);
      assert.deepEqual(await page.locator(".revision-diff h2").allTextContents(),["title"]);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal((await loadPublished(admin,"first")).content.title,"Original");
      await page.getByRole("link",{name:"Cancel",exact:true}).click();
      await page.getByRole("heading",{name:"Edit published post"}).waitFor();
      assert.equal(await page.getByLabel("Title",{exact:true}).inputValue(),"Original");
      await page.getByLabel("Title",{exact:true}).fill("Browser revised");
      await page.getByRole("button",{name:"Review changes",exact:true}).click();
      await page.getByRole("button",{name:"Apply changes to live article"}).click();
      await page.getByText("Live article updated.",{exact:false}).waitFor();
      const browserEdited=(await loadPublished(admin,"first")).content;
      assert.deepEqual(browserEdited,{...content,title:"Browser revised"});
      await page.getByRole("button",{name:"Review restore"}).first().click();
      await page.getByRole("heading",{name:"Review restoration"}).waitFor();
      await page.getByRole("button",{name:"Restore this revision"}).click();
      await page.getByText("Live article updated.",{exact:false}).waitFor();
      assert.deepEqual(await publicRows(),before);
      await context.close();
      console.log("PASS: Chromium 390px actual Studio form review/cancel/apply/restore, no horizontal overflow.");
    } finally {await browser.close();}
  }
  const newDraft=await post("/new",{...fields("", "Fresh draft"),slug:"fresh-draft"},{json:true});
  assert.equal(newDraft.status,200);
  assert.deepEqual(await publicRows(),before);
  assert.equal((await post("/posts/fresh-draft/publish",{},{json:true})).status,200);
  assert.equal((await publicRows()).length,3);
  // Disabled-feature boot has no history dependency and cannot apply live edits.
  process.env.CMS_PUBLISHED_EDIT_READY="false";
  const {default:lockedApp}=await import("../index.js?locked");
  lockedServer=lockedApp.listen(0,"127.0.0.1");
  await new Promise(resolve=>lockedServer.once("listening",resolve));
  const lockedBase="http://127.0.0.1:"+lockedServer.address().port;
  const lockedPage=await new Promise((resolve,reject)=>{
    const req=http.get(lockedBase+"/posts/first",{headers:{Host:"studio.test",Cookie:`__Host-blog_session=${valid}`}},res=>{
      let text="";res.setEncoding("utf8");res.on("data",c=>text+=c);res.on("end",()=>resolve({status:res.statusCode,text}));
    });req.on("error",reject);
  });
  assert.equal(lockedPage.status,200);assert.match(lockedPage.text,/Editing live posts is disabled/);
  assert.doesNotMatch(lockedPage.text,/Review changes/);
  const lockedApply=await new Promise((resolve,reject)=>{
    const body=new URLSearchParams({review:failToken}).toString();
    const req=http.request(lockedBase+"/posts/first/revisions/apply",{method:"POST",headers:{Host:"studio.test",Origin:origin,Cookie:`__Host-blog_session=${valid}`,"Content-Type":"application/x-www-form-urlencoded","Content-Length":Buffer.byteLength(body)}},res=>{res.resume();res.on("end",()=>resolve(res.statusCode));});
    req.on("error",reject);req.end(body);
  });
  assert.equal(lockedApply,404);
  // Actual URL-encoded round trip for a 30-section legacy admin article whose
  // URL was valid before percent encoding, using real limited author runtime.
  const long={...content,title:"Legacy long article",source:["Docs",new URL("https://example.org/"+"漢".repeat(7900)).href],
    sections:Array.from({length:30},(_,i)=>[i===0?"Heading":i===1?" Heading":"Heading "+i,"漢".repeat(8000)]),media:[]};
  await admin`INSERT INTO public.portfolio_blog_posts(slug,content,published_at) VALUES ('long-article',${admin.json(long)},'2026-12-20T00:00:00Z')`;
  const longVersion=extract(await editForm("long-article"),"version");
  const longBody={...fields(longVersion,"Legacy edited"),slug:"long-article",section1:long.sections[0][1],sourceUrl:long.source[1]};
  long.sections.forEach(([h,b],i)=>{longBody["heading"+(i+1)]=h;longBody["section"+(i+1)]=b;});
  assert.ok(Buffer.byteLength(new URLSearchParams(longBody).toString())>100*1024);
  const longReview=await post("/posts/long-article/revisions/review",longBody);
  assert.equal(longReview.status,200);
  const longToken=extract(await longReview.text(),"review");
  assert.ok(longToken.length>200000);
  assert.equal((await apply(longToken,"long-article")).status,200);
  const longEdited=await loadPublished(author,"long-article");
  const historyLong=await listRevisions(author,longEdited.id);
  const longRestore=await post(`/posts/long-article/revisions/${historyLong[0].id}/review`,{version:longEdited.version});
  assert.equal(longRestore.status,200);
  assert.equal((await apply(extract(await longRestore.text(),"review"),"long-article")).status,200);
  assert.deepEqual((await loadPublished(author,"long-article")).content,long);
  // Race independent connections against one baseline; the row lock permits
  // exactly one real write and one stale conflict.
  const raceVersion=(await loadPublished(author,"first")).version;
  const [race1,race2]=await Promise.all([reviewEdit(author,"first",fields(raceVersion,"Race one")),reviewEdit(author2,"first",fields(raceVersion,"Race two"))]);
  const outcomes=await Promise.allSettled([applyRevision(author,{...race1,slug:"first",version:raceVersion}),applyRevision(author2,{...race2,slug:"first",version:raceVersion})]);
  assert.equal(outcomes.filter(outcome=>outcome.status==="fulfilled").length,1);
  assert.equal(outcomes.filter(outcome=>outcome.status==="rejected"&&outcome.reason?.constructor.name==="RevisionConflict").length,1);
  console.log("PASS: long legacy HTTP review/apply/restore and concurrent independent author sessions.");
  console.log("PASS: owner/origin guards; published lock on old routes; review-only; foreign/tampered/stale/replay; safe apply and restore; unchanged public view identity/media/metadata; no-op; failure rollback; draft and publish regression; grants.");
} finally {
  if(publicServer && publicServer.exitCode===null)publicServer.kill("SIGTERM");
  if(lockedServer)await new Promise(resolve=>lockedServer.close(resolve));
  if(server)await new Promise(resolve=>server.close(resolve));
  await Promise.all([reader?.end(),author?.end(),author2?.end()]);
  await admin.end();
}
