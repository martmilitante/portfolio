import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { signReview, readReview, reviewBody, readRevisionFields, reviewTokenLimit, revisionFormLimit, RevisionConflict } from "../revisions.js";
const key=new TextEncoder().encode("fixture-secret-for-local-tests-not-production");
const owner="123";
const content={title:"Title",description:"Description",topic:"Test",intro:"Intro",sections:[["Heading","Body"]],exampleNote:"Note",snippet:"Example",source:["Docs","https://example.org/docs"]};
const review={post:{slug:"first",version:"a".repeat(64),content},proposed:{...content,title:"<script>bad</script>"},action:"edit"};
test("signed reviews bind owner, slug, baseline and proposed content",async()=>{
  const token=await signReview(review,key,owner);
  const decoded=await readReview(token,"first",key,owner);
  assert.equal(decoded.version,review.post.version);
  assert.deepEqual(decoded.proposed,review.proposed);
  await assert.rejects(readReview(token,"second",key,owner));
  await assert.rejects(readReview(token,"first",key,"456"),RevisionConflict);
  const segments=token.split(".");
  segments[1]=Buffer.from(JSON.stringify({slug:"first",action:"edit"})).toString("base64url");
  await assert.rejects(readReview(segments.join("."),"first",key,owner),RevisionConflict);
});
test("expired or login tokens cannot authorize a revision",async()=>{
  const expired=await new SignJWT({slug:"first",version:"a".repeat(64),proposed:content,action:"edit",restoredRevisionId:null})
    .setProtectedHeader({alg:"HS256"}).setIssuer("portfolio-blog-revision").setAudience("portfolio-blog-revision-apply").setSubject(owner)
    .setIssuedAt(10).setExpirationTime(20).sign(key);
  await assert.rejects(readReview(expired,"first",key,owner),RevisionConflict);
  const login=await new SignJWT({}).setProtectedHeader({alg:"HS256"}).setIssuer("portfolio-blog-cms").setAudience("https://studio.test").setSubject(owner).setIssuedAt().setExpirationTime("8h").sign(key);
  await assert.rejects(readReview(login,"first",key,owner),RevisionConflict);
});
test("review escapes values and shows explicit apply and no-op states",()=>{
  const html=reviewBody(review,"x&y");
  assert.match(html,/Apply changes to live article/);
  assert.match(html,/&lt;script&gt;bad&lt;\/script&gt;/);
  assert.match(html,/x&amp;y/);
  assert.doesNotMatch(html,/<script>/);
  assert.match(reviewBody({...review,proposed:content},"unused"),/No content changes/);
  assert.doesNotMatch(reviewBody({...review,proposed:content},"unused"),/<form/);
});

test("long admin articles and exact legacy headings/URLs remain editable and reversible",async()=>{
  const rawUrl="https://example.org/"+"漢".repeat(7900);
  const legacy={...content,source:["Reference",new URL(rawUrl).href],
    sections:Array.from({length:30},(_,i)=>[i===0?"Heading":i===1?" Heading":"Heading "+i,"漢".repeat(8000)])};
  const body={slug:"first",title:"New title",description:legacy.description,topic:legacy.topic,intro:legacy.intro,
    exampleNote:legacy.exampleNote,snippet:legacy.snippet,sourceLabel:legacy.source[0],sourceUrl:legacy.source[1]};
  legacy.sections.forEach(([heading,text],i)=>{body["heading"+(i+1)]=heading;body["section"+(i+1)]=text;});
  assert.ok(Buffer.byteLength(new URLSearchParams(body).toString())>100*1024);
  assert.ok(Buffer.byteLength(new URLSearchParams(body).toString())<revisionFormLimit);
  const proposed=readRevisionFields(body,30,legacy);
  assert.deepEqual(proposed,{...legacy,title:"New title"});
  const extended={post:{...review.post,content:legacy},proposed,action:"edit"};
  const token=await signReview(extended,key,owner);
  assert.ok(token.length>200000 && token.length<reviewTokenLimit);
  assert.deepEqual((await readReview(token,"first",key,owner)).proposed,proposed);
  const reverse={post:{...review.post,content:proposed},proposed:legacy,action:"restore",restoredRevisionId:"1"};
  const restore=await signReview(reverse,key,owner);
  assert.deepEqual((await readReview(restore,"first",key,owner)).proposed,legacy);
  assert.throws(()=>readRevisionFields({...body,sourceUrl:"https://user:pass@example.org"},30,legacy));
});
test("rejects an oversized forward or reverse comparison before emitting an apply token",async()=>{
  const sections=char=>Array.from({length:30},(_,i)=>["Heading "+i,char.repeat(8000)]);
  const prior={...content,sections:sections("\u0001")};
  const proposed={...content,sections:sections("\u0002")};
  await assert.rejects(signReview({post:{...review.post,content:prior},proposed,action:"edit"},key,owner),/too large/);
  await assert.rejects(signReview({post:{...review.post,content:proposed},proposed:prior,action:"restore",restoredRevisionId:"1"},key,owner),/too large/);
  await assert.rejects(signReview({post:{...review.post,content:{...content,title:""}},proposed:content,action:"restore",restoredRevisionId:"1"},key,owner));
});

test("native browser newline normalization preserves unchanged exact code/body bytes",()=>{
  const previous={...content,title:"Legacy\n title",intro:"\nFirst\r\nSecond",snippet:"\nconst a = 1;\nconst b = 2;",
    sections:[["Heading","\nLine one\r\nLine two"]]};
  const body={slug:"first",title:"Renamed",description:previous.description,topic:previous.topic,
    intro:"\r\nFirst\r\nSecond",snippet:"\r\nconst a = 1;\r\nconst b = 2;",exampleNote:previous.exampleNote,
    heading1:"Heading",section1:"\r\nLine one\r\nLine two",sourceLabel:previous.source[0],sourceUrl:previous.source[1]};
  assert.deepEqual(readRevisionFields(body,5,previous),{...previous,title:"Renamed"});
  assert.equal(readRevisionFields({...body,snippet:"const a = 3;\r\nnext();"},5,previous).snippet,"const a = 3;\nnext();");
  assert.equal(readRevisionFields({...body,title:"Legacy title"},5,previous).title,previous.title);
});
