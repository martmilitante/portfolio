import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { signReview, readReview, reviewBody, RevisionConflict } from "../revisions.js";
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
