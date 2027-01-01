import express from "express";
import { parseCookie, stringifySetCookie } from "cookie";
import { GitHub, generateState } from "arctic";
import { SignJWT, jwtVerify } from "jose";
import { BlobNotFoundError, get, head, issueSignedToken, presignUrl } from "@vercel/blob";
import { handleUploadPresigned } from "@vercel/blob/client";
import { fileTypeFromBuffer } from "file-type";
import postgres from "postgres";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { esc, readPost, isSlug, mediaFile, required, InputError, existingAttachment } from "./model.js";
import { RevisionConflict, loadPublished, listRevisions, reviewEdit, reviewRestore, signReview, readReview, applyRevision, reviewBody, revisionFormLimit } from "./revisions.js";

const app=express();
const root=dirname(fileURLToPath(import.meta.url));
const ajax=express.json({limit:"32kb"});
const form=express.urlencoded({extended:false,limit:"100kb"});
const revisionForm=express.urlencoded({extended:false,limit:revisionFormLimit});
const revisionsReady=process.env.CMS_PUBLISHED_EDIT_READY==="true";
const minutes=60;
const sessionName="__Host-blog_session";
const stateName="__Host-blog_oauth";
const configuredOrigin=process.env.CMS_ORIGIN??"";
const allowedOwner=process.env.CMS_GITHUB_USER_ID??"";
let origin;
try { const x=new URL(configuredOrigin); if(x.protocol==="https:" && x.origin===configuredOrigin) origin=x; } catch {}
const key=new TextEncoder().encode(process.env.CMS_SESSION_SECRET??"");
const configured=origin && /^\d+$/.test(allowedOwner) && key.length>=32 && process.env.CMS_GITHUB_CLIENT_ID && process.env.CMS_GITHUB_CLIENT_SECRET && process.env.CMS_DATABASE_URL;
const github=configured?new GitHub(process.env.CMS_GITHUB_CLIENT_ID,process.env.CMS_GITHUB_CLIENT_SECRET,`${origin.origin}/auth/callback`):null;
const sql=configured?postgres(process.env.CMS_DATABASE_URL,{max:1,prepare:false,idle_timeout:20,connect_timeout:5}):null;
const jwtOptions={issuer:"portfolio-blog-cms",audience:origin?.origin,algorithms:["HS256"]};
const cookieOpts={httpOnly:true,secure:true,sameSite:"lax",path:"/"};
const setCookie=(res,name,value,maxAge)=>res.append("Set-Cookie",stringifySetCookie({name,value,...cookieOpts,maxAge}));
const through = (req,res,next) => res.setHeader("Cache-Control","private, no-store");
const expectsJson=req=>req.get("Accept")?.includes("application/json")===true;
const feedback='<p data-submit-status role="status" aria-live="polite"></p>';
function afterForm(req,res,next) {
  if(expectsJson(req))return res.json({ok:true,next});
  return res.status(303).location(next).type("html").set("Content-Disposition","inline")
    .send(`<!doctype html><html lang="en"><title>Continue to Blog Studio</title><p><a href="${esc(next)}">Continue to Blog Studio</a></p></html>`);
}
app.disable("x-powered-by");
app.use((req,res,next)=>{
  through(req,res);
  res.set({
    "X-Robots-Tag":"noindex, nofollow, noarchive",
    "Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: https://*.blob.vercel-storage.com; media-src 'self' https://*.blob.vercel-storage.com; connect-src 'self' https://blob.vercel-storage.com https://*.blob.vercel-storage.com https://vercel.com/api/blob/; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  });
  if(req.path==="/robots.txt") return res.type("text").send("User-agent: *\nDisallow: /\n");
  if(!configured) return res.status(503).type("text").send("The editor has not been configured.");
  if(req.get("Host")?.toLowerCase()!==origin.host) return res.status(404).end();
  if(req.method==="POST" && req.get("Origin")!==origin.origin) {
    const message="Open Blog Studio directly in your browser and try again.";
    return expectsJson(req)?res.status(403).json({error:message}):res.status(403).type("html").set("Content-Disposition","inline").send(wrap("Couldn’t submit",`<p>${esc(message)}</p><a href="/">Back to posts</a>`,false));
  }
  next();
});
app.use(express.static(resolve(root,"public"),{index:false,dotfiles:"deny"}));

function wrap(title,body,admin=true) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | Blog Studio</title><link rel="stylesheet" href="/cms.css">${admin?'<script src="/cms.js" defer></script>':""}</head><body><header><a href="/">Blog Studio</a>${admin?'<form action="/logout" method="post"><button type="submit" class="secondary">Sign out</button></form>':""}</header><main><p class="eyebrow">PRIVATE EDITOR</p><h1>${esc(title)}</h1>${body}</main></body></html>`;
}
async function owner(req,res,next) {
  const token=parseCookie(req.headers.cookie??"")[sessionName];
  try {
    if(!token) throw Error();
    const {payload}=await jwtVerify(token,key,jwtOptions);
    if(payload.sub!==allowedOwner) throw Error();
  } catch {
    if(req.method==="GET") return res.redirect(303,"/login");
    return res.status(401).json({error:"Sign in again."});
  }
  next();
}
app.get("/login",(_req,res)=>res.send(wrap("Sign in",'<p>Use the owner’s GitHub account to manage the portfolio blog.</p><a class="button" href="/auth/github">Continue with GitHub</a>',false)));
app.get("/auth/github",(_req,res)=>{
  const state=generateState();
  setCookie(res,stateName,state,10*minutes);
  return res.redirect(302,github.createAuthorizationURL(state,[]).href);
});
app.get("/auth/callback",async(req,res)=>{
  const state=parseCookie(req.headers.cookie??"")[stateName];
  setCookie(res,stateName,"",0);
  if(!state || typeof req.query.code!=="string" || typeof req.query.state!=="string" || req.query.state!==state)
    return res.status(400).send(wrap("Sign-in link expired",'<a href="/login">Start over</a>',false));
  try {
    const tokens=await github.validateAuthorizationCode(req.query.code);
    const reply=await fetch("https://api.github.com/user",{headers:{Authorization:`Bearer ${tokens.accessToken()}`,Accept:"application/vnd.github+json","User-Agent":"portfolio-blog-cms"},signal:AbortSignal.timeout(5000)});
    if(!reply.ok) throw Error();
    const profile=await reply.json();
    if(String(profile.id)!==allowedOwner) return res.status(403).send(wrap("This is a private editor",'<a href="/login">Try a different account</a>',false));
    const token=await new SignJWT({}).setProtectedHeader({alg:"HS256"}).setIssuer(jwtOptions.issuer)
      .setAudience(jwtOptions.audience).setSubject(allowedOwner).setIssuedAt().setExpirationTime("8h").sign(key);
    setCookie(res,sessionName,token,8*60*minutes);
    res.redirect(303,"/");
  } catch { res.status(502).send(wrap("Couldn’t finish signing in",'<a href="/login">Try again</a>',false)); }
});
app.use(owner);
app.post("/logout",(_req,res)=>{setCookie(res,sessionName,"",0);res.redirect(303,"/login");});
app.get("/",async(_req,res)=>{
  const rows=await sql`SELECT slug,content->>'title' AS title,published_at FROM public.portfolio_blog_posts ORDER BY published_at NULLS FIRST,id DESC LIMIT 100`;
  const links=rows.map(r=>`<li><a href="/posts/${esc(r.slug)}">${esc(r.title)}</a><small>${r.published_at?"Published":"Draft"}</small></li>`).join("");
  res.send(wrap("Posts",`<p>Write a draft, attach media, then choose when to publish.</p><a class="button" href="/new">New draft</a><ul class="posts">${links||"<li>No posts yet.</li>"}</ul>`));
});
function field(name,label,value,long=false,optional=false) {
  return `<label>${esc(label)}${long?`<textarea name="${name}" ${optional?"":"required"}>\n${esc(value)}</textarea>`:`<input name="${name}" value="${esc(value)}" ${optional?"":"required"}>`}</label>`;
}
function editBody(slug="",c={},changed=false,locked=false,revision=null) {
  if(locked && !revision) return `<p>This post is already published. Editing live posts is disabled in this version.</p><a href="https://reymartmilitante.dev/blog/${esc(slug)}">View the public post</a>`;
  const q=`/posts/${esc(slug)}`;
  const fields=[["slug","URL slug",slug],["title","Title",c.title],["description","Search description",c.description,true],["topic","Topic",c.topic],["intro","Opening paragraph",c.intro,true]]
    .map(f=>slug&&f[0]==="slug"?`<input type="hidden" name="slug" value="${esc(slug)}">`:field(...f)).join("");
  const sections=Array.from({length:revision?Math.max(5,c.sections?.length??0):5},(_,i)=>`<fieldset><legend>Section ${i+1}${i?" (optional)":""}</legend>${field(`heading${i+1}`,"Heading",c.sections?.[i]?.[0],false,i>0)}${field(`section${i+1}`,"Text",c.sections?.[i]?.[1],true,i>0)}</fieldset>`).join("");
  const count=Array.isArray(c.media)?c.media.length:0;
  const media=slug&&!revision?`<section><h2>Attachments</h2><p>${count} of 8 files attached. Draft attachments aren’t public.</p><ul>${(c.media??[]).map(m=>attachmentPreview(slug,m)).join("")}</ul>
  <form id="upload" data-slug="${esc(slug)}"><label>Image or video<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" required></label>${field("label","Image alt text or video label","")}${field("transcript","Video transcript (required for video)", "",true,true)}<button type="submit">Upload to draft</button> <button type="button" class="secondary" data-cancel-upload disabled>Cancel upload</button><output aria-live="polite"></output><p><small>If an upload fails, retry the same upload. To choose a different file, reload and check existing attachments first.</small></p></form></section>
  <section><h2>Publish</h2><p>Publishing makes this post visible at the portfolio’s public blog URL.</p><a href="${q}/publish" class="button secondary">Review publishing</a></section>`:"";
  if(revision) {
    const history=revision.history.map(r=>`<li><strong>${esc(r.title)}</strong> — ${esc(new Date(r.created_at).toISOString())}, ${esc(r.action)}
      <form action="${q}/revisions/${esc(r.id)}/review" method="post"><input type="hidden" name="version" value="${esc(revision.version)}"><button class="secondary" type="submit">Review restore</button></form></li>`).join("");
    return `${changed?'<p role="status">Live article updated. The blog list and feed may take a minute to refresh.</p>':""}
      <p>This article is public. Review your changes before applying them. The original URL, publication date and attachments will stay unchanged.</p>
      <p><a href="https://reymartmilitante.dev/blog/${esc(slug)}">View public article</a></p>
      <form action="${q}/revisions/review" method="post"><input type="hidden" name="version" value="${esc(revision.version)}">${fields}${sections}${field("exampleNote","Example introduction",c.exampleNote,true)}${field("snippet","Code or example",c.snippet,true)}${field("sourceLabel","Reference label",c.source?.[0])}${field("sourceUrl","HTTPS reference URL",c.source?.[1])}<button type="submit">Review changes</button></form>
      <section><h2>Existing attachments</h2><p>${count} attached. Published attachments cannot be edited here.</p><ul>${(c.media??[]).map(m=>attachmentPreview(slug,m)).join("")}</ul></section>
      <section><h2>Revision history</h2><p>Up to 50 most recent changes. Restoring also saves the current content as a new history entry.</p><ul>${history||"<li>No revisions yet.</li>"}</ul></section>`;
  }
  return `${changed?'<p role="status">Draft saved.</p>':""}<form action="${slug?q:"/new"}" method="post" data-studio-action>${fields}${sections}${field("exampleNote","Example introduction",c.exampleNote,true)}${field("snippet","Code or example",c.snippet,true)}${field("sourceLabel","Reference label",c.source?.[0])}${field("sourceUrl","HTTPS reference URL",c.source?.[1])}<button type="submit">Save draft</button>${feedback}</form>${media}`;
}
function attachmentPreview(slug, media) {
  try {
    const {id,kind} = mediaFile(slug,media.pathname);
    if(id!==media.id || kind!==media.kind) return "";
    const href=`/posts/${esc(slug)}/media/${esc(id)}`;
    const label=esc(media.label);
    const visual=kind==="video"
      ? `<video controls playsinline preload="metadata" src="${href}" aria-label="${label}"></video>`
      : `<img loading="lazy" src="${href}" alt="${label}">`;
    return `<li class="attachment"><p>${label}</p>${visual}${media.transcript?`<details><summary>Video transcript</summary><p>${esc(media.transcript)}</p></details>`:""}</li>`;
  } catch { return ""; }
}
const find=async slug=>isSlug(slug)?(await sql`SELECT slug,content,published_at FROM public.portfolio_blog_posts WHERE slug = ${slug}`)[0]:null;
app.get("/new",(_req,res)=>res.send(wrap("New draft",editBody())));
app.post("/new",form,async(req,res)=>{
  const {slug,content}=readPost(req.body);
  const rows=await sql`INSERT INTO public.portfolio_blog_posts (slug,content) VALUES (${slug},${sql.json(content)}) ON CONFLICT (slug) DO NOTHING RETURNING slug`;
  if(!rows.length) throw new InputError("That URL slug already exists. Open its draft or choose a different slug.");
  afterForm(req,res,`/posts/${slug}?saved=1`);
});
app.get("/posts/:slug",async(req,res)=>{
  const post=await find(req.params.slug);
  if(!post) return res.status(404).send(wrap("Post not found",'<a href="/">Back to posts</a>'));
  if(post.published_at && revisionsReady) {
    const live=await loadPublished(sql,post.slug);
    const history=await listRevisions(sql,live.id);
    // Native form POSTs require a non-null same-origin Origin header. Chromium
    // emits Origin: null for these POSTs with no-referrer. This still sends no
    // referrer cross-origin and keeps the exact Origin/host guard unchanged.
    res.set("Referrer-Policy","same-origin");
    return res.send(wrap("Edit published post",editBody(live.slug,live.content,req.query.revised==="1",true,{version:live.version,history})));
  }
  res.send(wrap(post.published_at?"Published post":"Edit draft",editBody(post.slug,post.content,req.query.saved==="1",Boolean(post.published_at))));
});
app.post("/posts/:slug",form,async(req,res)=>{
  const {slug,content}=readPost(req.body);
  if(slug!==req.params.slug) throw new InputError("An existing draft’s URL slug cannot be changed.");
  const rows=await sql`UPDATE public.portfolio_blog_posts
    SET content=${sql.json(content)} || CASE WHEN content ? 'media' THEN jsonb_build_object('media',content->'media') ELSE '{}'::jsonb END
    WHERE slug=${slug} AND published_at IS NULL RETURNING slug`;
  if(!rows.length) throw new InputError("That draft no longer exists or has been published.");
  afterForm(req,res,`/posts/${slug}?saved=1`);
});
// Live edits use a distinct review/apply route. The legacy draft and publishing
// routes keep their published_at guard. A failed/missing migration cannot edit a post.
function enabledRevisions(req,res,next) {
  if(!revisionsReady) return res.status(404).end();
  next();
}
app.post("/posts/:slug/revisions/review",enabledRevisions,revisionForm,async(req,res)=>{
  const review=await reviewEdit(sql,req.params.slug,req.body);
  const token=await signReview(review,key,allowedOwner);
  res.set("Referrer-Policy","same-origin").send(wrap("Review live changes",reviewBody(review,token)));
});
app.post("/posts/:slug/revisions/:id/review",enabledRevisions,form,async(req,res)=>{
  const review=await reviewRestore(sql,req.params.slug,req.body,req.params.id);
  const token=await signReview(review,key,allowedOwner);
  res.set("Referrer-Policy","same-origin").send(wrap("Review restoration",reviewBody(review,token)));
});
app.post("/posts/:slug/revisions/apply",enabledRevisions,revisionForm,async(req,res)=>{
  const review=await readReview(req.body?.review,req.params.slug,key,allowedOwner);
  const result=await applyRevision(sql,review);
  afterForm(req,res,`/posts/${req.params.slug}${result.changed?"?revised=1":""}`);
});
app.get("/posts/:slug/publish",async(req,res)=>{
  const post=await find(req.params.slug);
  if(!post || post.published_at) return res.status(404).end();
  if(post.content.media?.length && process.env.CMS_PUBLIC_MEDIA_READY!=="true")
    return res.status(409).send(wrap("Media delivery isn’t live yet",'<p>This draft will stay private until the public media player is verified.</p><a href="/">Back to posts</a>'));
  res.send(wrap("Publish this post?",`<p><strong>${esc(post.content.title)}</strong> will become public.</p><form action="/posts/${esc(post.slug)}/publish" method="post" data-studio-action><button type="submit">Publish now</button> <a href="/posts/${esc(post.slug)}">Go back</a>${feedback}</form>`));
});
app.post("/posts/:slug/publish",form,async(req,res)=>{
  const slug=req.params.slug;
  if(!isSlug(slug)) return res.status(404).end();
  const rows=await sql`UPDATE public.portfolio_blog_posts SET published_at=now()
    WHERE slug=${slug} AND published_at IS NULL
      AND (${process.env.CMS_PUBLIC_MEDIA_READY==="true"} OR jsonb_array_length(COALESCE(content->'media','[]'::jsonb))=0)
    RETURNING slug`;
  if(!rows.length) {
    const post=await find(slug);
    if(post && !post.published_at && post.content.media?.length && process.env.CMS_PUBLIC_MEDIA_READY!=="true")
      throw new InputError("Media publishing is still disabled. Your draft and its attachments are unchanged.");
    throw new InputError("Couldn’t publish. Refresh the draft and check if it is still eligible.");
  }
  afterForm(req,res,`/posts/${slug}`);
});

async function previewAttachment(req,res) {
  const p=await find(req.params.slug);
  const media=Array.isArray(p?.content.media)?p.content.media.find(item=>item?.id===req.params.id):null;
  if(!media) return res.status(404).end();
  const file=mediaFile(req.params.slug,media.pathname);
  if(file.id!==req.params.id || file.kind!==media.kind) return res.status(404).end();
  const operation=req.method==="HEAD"?"head":"get";
  const token=await issueSignedToken({pathname:file.pathname,operations:[operation],validUntil:Date.now()+20*60*1000});
  const {presignedUrl}=await presignUrl(token,{pathname:file.pathname,operation,access:"private"});
  res.redirect(307,presignedUrl);
}
app.route("/posts/:slug/media/:id").head(previewAttachment).get(previewAttachment);

app.post("/posts/:slug/sign-upload",ajax,async(req,res)=>{
  const slug=req.params.slug;
  if(req.body?.type!=="blob.generate-presigned-url") return res.status(400).json({error:"Invalid upload request."});
  const p=await find(slug);
  if(!p || p.published_at || (p.content.media?.length??0)>=8) return res.status(409).json({error:"Use an unpublished draft with space for attachments."});
  const result=await handleUploadPresigned({body:req.body,request:req,
    getSignedToken:async(pathname)=>{
      const file=mediaFile(slug,pathname);
      const constraints={allowedContentTypes:[file.type],maximumSizeInBytes:file.max,validUntil:Date.now()+15*60*1000};
      return {token:await issueSignedToken({pathname,operations:["put"],...constraints}),
        urlOptions:{...constraints,allowOverwrite:false,addRandomSuffix:false}};
    }});
  res.json(result);
});
async function sniff(pathname) {
  const b=await get(pathname,{access:"private"});
  if(!b || b.statusCode!==200 || !b.stream) return null;
  const reader=b.stream.getReader();
  const parts=[];
  let n=0;
  try {
    while(n<65536) {
      const {done,value}=await reader.read();
      if(done)break;
      const chunk=value.subarray(0,65536-n);parts.push(chunk);n+=chunk.length;
    }
  } finally { await reader.cancel().catch(()=>{}); }
  return (await fileTypeFromBuffer(Buffer.concat(parts)))?.mime;
}
app.post("/posts/:slug/attach",ajax,async(req,res)=>{
  const slug=req.params.slug;
  const file=mediaFile(slug,req.body?.pathname);
  const label=required(req.body?.label,500,"Alt text or video label");
  const transcript=file.kind==="video"?required(req.body?.transcript,8000,"Video transcript"):undefined;
  const p=await find(slug);
  if(!p || p.published_at) return res.status(409).json({error:"This draft is no longer editable."});
  const media={id:file.id,pathname:file.pathname,kind:file.kind,label,...(transcript?{transcript}:{})};
  const prior=existingAttachment(p,media);
  if(prior==="same") return res.json({ok:true});
  if(prior==="conflict") return res.status(409).json({error:"The existing attachment has different details."});
  let b;
  try { b=await head(file.pathname); }
  catch(error) {
    if(error instanceof BlobNotFoundError) return res.status(404).json({code:"BLOB_MISSING",error:"The file has not been uploaded."});
    throw error;
  }
  if(b.pathname!==file.pathname || b.contentType!==file.type || b.size<1 || b.size>file.max || await sniff(file.pathname)!==file.type)
    return res.status(400).json({error:"The uploaded file does not match its file type or size limit."});
  const rows=await sql`UPDATE public.portfolio_blog_posts
    SET content=jsonb_set(content,'{media}',COALESCE(content->'media','[]'::jsonb) || ${sql.json([media])})
    WHERE slug=${slug} AND published_at IS NULL AND jsonb_array_length(COALESCE(content->'media','[]'::jsonb))<8
      AND NOT (COALESCE(content->'media','[]'::jsonb) @> ${sql.json([{id:file.id}])}) RETURNING slug`;
  if(!rows.length) {
    const current=await find(slug);
    if(current && !current.published_at && existingAttachment(current,media)==="same") return res.json({ok:true});
    return res.status(409).json({error:"The attachment already exists or the draft can’t accept more files."});
  }
  res.json({ok:true});
});
app.use((_req,res)=>res.status(404).type("text").send("Not found"));
app.use((err,req,res,_next)=>{
  const userError=err instanceof InputError;
  const tooLarge=err?.type==="entity.too.large";
  const status=err instanceof RevisionConflict?409:userError?400:tooLarge?413:503;
  const message=userError?err.message:tooLarge?"The submission is too large. Review fewer changes at a time.":"The editor couldn’t finish that request. Try again.";
  if(expectsJson(req) || req.path.endsWith("/attach") || req.path.endsWith("/sign-upload"))return res.status(status).json({error:message});
  res.status(status).type("html").set("Content-Disposition","inline").send(wrap("Couldn’t complete the request",`<p>${esc(message)}</p><a href="/">Back to posts</a>`));
});
if(!process.env.VERCEL && process.argv.includes("--serve"))app.listen(process.env.PORT||3000,"127.0.0.1");
export default app;
