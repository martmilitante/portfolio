import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { InputError, isSlug, required, esc } from "./model.js";

export class RevisionConflict extends InputError {}
const fields = ["title","description","topic","intro","sections","exampleNote","snippet","source"];
const textLimits = {title:160,description:320,topic:80,intro:8000,exampleNote:8000,snippet:16000};
// The admin importer accepts an 8K URL before canonical percent-encoding.
// Keep the canonical legacy URL editable/restorable, independently of draft limits.
const sourceLimit = 72000;
export const revisionFormLimit = 3 * 1024 * 1024;
export const reviewTokenLimit = 2750000;
// Leave headroom under the hosted 4.5 MB request/response ceiling.
const reviewPageLimit = 4000000;
const sizeError = () => new InputError("This comparison is too large to review and safely restore here. Review fewer changes at a time; no changes were made.");
const idPattern = /^[1-9][0-9]{0,18}$/;
const versionPattern = /^[a-f0-9]{64}$/;
const requireVersion = value => {
  if (typeof value !== "string" || !versionPattern.test(value)) throw new RevisionConflict("Reload the published post before reviewing another change.");
  return value;
};
const revisionId = value => {
  if (typeof value !== "string" || !idPattern.test(value) || BigInt(value) > 9223372036854775807n)
    throw new InputError("Invalid revision.");
  return value;
};

// A token identifies the exact live body AND immutable revision history, avoiding
// stale writes even if someone restores the same text (the ABA case).
function version(post, lastRevision) {
  return createHash("sha256").update(JSON.stringify([post.id, post.slug, post.published_at_text, post.content_text, lastRevision])).digest("hex");
}
async function published(sql, slug, lock = false) {
  if (!isSlug(slug)) throw new InputError("Invalid post.");
  const rows = await sql`SELECT id::text AS id, slug, content, content::text AS content_text, published_at::text AS published_at_text
    FROM public.portfolio_blog_posts WHERE slug=${slug} AND published_at <= now() ${lock ? sql`FOR UPDATE` : sql``}`;
  if (!rows.length) throw new RevisionConflict("This post is not published. Reload the post.");
  const post = rows[0];
  const [last] = await sql`SELECT COALESCE(max(id),0)::text AS id FROM public.portfolio_blog_revisions WHERE post_id=${post.id}::bigint`;
  return {...post, version:version(post,last.id)};
}
function assertVersion(post, value) {
  if (post.version !== requireVersion(value)) throw new RevisionConflict("The live article changed. Reload it, then review your edits again.");
}
function editable(content) {
  // Copy only known textual fields; never touch media or unknown future metadata.
  return Object.fromEntries(fields.map(name => [name,content[name]]));
}
function exactText(value, max, name) {
  required(value,max,name); // validate but preserve the exact stored/entered value
  return value;
}
function safeSource(value) {
  let url;
  try { url=new URL(exactText(value,sourceLimit,"Source URL")); } catch {
    throw new InputError("Enter a valid HTTPS source URL.");
  }
  if(url.protocol!=="https:" || url.username || url.password)
    throw new InputError("Enter an HTTPS source URL without credentials.");
  exactText(url.href,sourceLimit,"Canonical source URL");
  return url.href;
}
function validateContent(content) {
  if (!content || !Array.isArray(content.sections) || content.sections.length < 1 || content.sections.length > 30 ||
      !content.sections.every(pair=>Array.isArray(pair)&&pair.length===2) ||
      !Array.isArray(content.source) || content.source.length !== 2)
    throw new InputError("This article uses an unsupported content format; no changes were made.");
  for(const [name,max] of Object.entries(textLimits)) exactText(content[name],max,name);
  for(const [heading,body] of content.sections) {
    exactText(heading,160,"Section heading"); exactText(body,8000,"Section text");
  }
  if(new Set(content.sections.map(([heading])=>heading)).size!==content.sections.length)
    throw new InputError("Add at least one section, with unique headings.");
  exactText(content.source[0],160,"Source label");
  safeSource(content.source[1]); // preserve the exact stored URL on restoration
  return editable(content);
}
// Browsers normalize native form line endings. Keep original bytes whenever
// the submitted field is identical to what the browser showed; normalize
// genuinely edited textarea values to LF. Text inputs strip CR/LF entirely.
const browserText = value => value.replace(/\r\n|\r/g,"\n");
const browserInput = value => value.replace(/[\r\n]/g,"");
function preserveUnchanged(value, previous, normalize) {
  if(typeof value!=="string") return value;
  const normalized=normalize(value);
  return typeof previous==="string" && normalize(previous)===normalized ? previous : normalized;
}
export function readRevisionFields(body, count, previous) {
  if(!Number.isInteger(count) || count<5 || count>30) throw new InputError("Unsupported section count.");
  const proposed=Object.fromEntries(Object.keys(textLimits).map(name=>[name,preserveUnchanged(body[name],previous[name],
    name==="title"||name==="topic"?browserInput:browserText)]));
  proposed.sections=Array.from({length:count},(_,i)=>[
    preserveUnchanged(body[`heading${i+1}`],previous.sections[i]?.[0],browserInput),
    preserveUnchanged(body[`section${i+1}`],previous.sections[i]?.[1],browserText)
  ]).filter(pair=>pair.some(value=>typeof value==="string"&&value.trim()));
  const source=preserveUnchanged(body.sourceUrl,previous.source[1],browserInput);
  const canonical=safeSource(source);
  proposed.source=[preserveUnchanged(body.sourceLabel,previous.source[0],browserInput),source===previous.source[1]?source:canonical];
  return validateContent(proposed);
}
export async function loadPublished(sql, slug) { return published(sql,slug); }
export async function listRevisions(sql, postId) {
  return sql`SELECT id::text AS id, action, created_at, restored_revision_id::text AS restored_revision_id,
    previous_content->>'title' AS title FROM public.portfolio_blog_revisions
    WHERE post_id=${postId}::bigint ORDER BY id DESC LIMIT 50`;
}
async function readRevision(sql, post, id) {
  const [row] = await sql`SELECT previous_content FROM public.portfolio_blog_revisions
    WHERE post_id=${post.id}::bigint AND id=${revisionId(id)}::bigint`;
  if (!row) throw new InputError("That revision does not belong to this post.");
  return validateContent(row.previous_content);
}
export async function reviewEdit(sql, slug, body) {
  const post = await published(sql,slug);
  assertVersion(post,body.version);
  const count = Math.max(5,post.content.sections?.length ?? 0);
  validateContent(post.content);
  if (slug !== body.slug) throw new InputError("A published article’s URL cannot be changed.");
  const proposed=readRevisionFields(body,count,post.content);
  return {post, proposed, action:"edit"};
}
export async function reviewRestore(sql, slug, body, id) {
  const post = await published(sql,slug);
  assertVersion(post,body.version);
  const proposed = await readRevision(sql,post,id);
  return {post, proposed, action:"restore", restoredRevisionId:revisionId(id)};
}
// Review tokens are distinct from login tokens. Only the owner can request or
// apply one. A short lifetime and exact live baseline prevent stale/replayed writes.
const issuer = "portfolio-blog-revision";
const audience = "portfolio-blog-revision-apply";
async function createReviewToken(review, key, owner) {
  return new SignJWT({slug:review.post.slug,version:review.post.version,proposed:review.proposed,
    action:review.action,restoredRevisionId:review.restoredRevisionId ?? null})
    .setProtectedHeader({alg:"HS256"}).setIssuer(issuer).setAudience(audience).setSubject(owner)
    .setIssuedAt().setExpirationTime("20m").sign(key);
}
export async function signReview(review, key, owner) {
  validateContent(review.post.content);
  validateContent(review.proposed);
  const token=await createReviewToken(review,key,owner);
  const reverse={post:{...review.post,content:review.proposed},proposed:editable(review.post.content),
    action:"restore",restoredRevisionId:"9223372036854775807"};
  const reverseToken=await createReviewToken(reverse,key,owner);
  // Never show an Apply button that the parser will reject, or admit an edit
  // whose exact previous snapshot cannot be reviewed in the reverse direction.
  for(const [candidate,signed] of [[review,token],[reverse,reverseToken]]) {
    if(signed.length>reviewTokenLimit ||
       Buffer.byteLength(new URLSearchParams({review:signed}).toString())>revisionFormLimit ||
       Buffer.byteLength(reviewBody(candidate,signed))>reviewPageLimit) throw sizeError();
  }
  return token;
}
export async function readReview(token, slug, key, owner) {
  if (typeof token !== "string" || token.length>reviewTokenLimit) throw new InputError("Invalid review; review the changes again.");
  let payload;
  try { ({payload}=await jwtVerify(token,key,{issuer,audience,subject:owner,algorithms:["HS256"],requiredClaims:["exp","iat","sub"]})); }
  catch { throw new RevisionConflict("The review expired or is invalid. Reload the article and review again."); }
  if (payload.slug!==slug || !isSlug(slug) || !versionPattern.test(payload.version ?? "") ||
    !["edit","restore"].includes(payload.action) || (payload.action==="edit" && payload.restoredRevisionId!==null))
    throw new InputError("That review is not valid for this article.");
  return {slug,version:payload.version,proposed:validateContent(payload.proposed),action:payload.action,
    restoredRevisionId:payload.action==="restore"?revisionId(payload.restoredRevisionId):null};
}
export async function applyRevision(sql, review) {
  return sql.begin(async tx=>{
    const post=await published(tx,review.slug,true);
    assertVersion(post,review.version);
    // Re-read the selected snapshot while holding the post lock before a restore.
    const proposed=review.action==="restore"?await readRevision(tx,post,review.restoredRevisionId):validateContent(review.proposed);
    if(!isDeepStrictEqual(proposed,review.proposed)) throw new RevisionConflict("The reviewed snapshot changed. Review the article again.");
    const current=validateContent(post.content);
    if(isDeepStrictEqual(current,proposed)) return {changed:false};
    // History and the update are in one transaction, or neither takes effect.
    const saved=await tx`INSERT INTO public.portfolio_blog_revisions(post_id,previous_content,action,restored_revision_id)
      SELECT id,content,${review.action},${review.restoredRevisionId ?? null}::bigint
      FROM public.portfolio_blog_posts WHERE id=${post.id}::bigint RETURNING id`;
    if(saved.length!==1) throw new RevisionConflict("The prior article could not be saved; no changes were made.");
    const updated=await tx`UPDATE public.portfolio_blog_posts SET content=content || ${tx.json(proposed)}
      WHERE id=${post.id}::bigint AND slug=${post.slug} AND published_at <= now() RETURNING slug`;
    if(updated.length!==1) throw new RevisionConflict("The article could not be updated; no changes were made.");
    return {changed:true};
  });
}
const display = value => typeof value==="string"?value:JSON.stringify(value,null,2);
export function reviewBody(review, token) {
  const old=editable(review.post.content);
  const changes=fields.filter(name=>!isDeepStrictEqual(old[name],review.proposed[name]));
  const url=`/posts/${esc(review.post.slug)}`;
  const diff=changes.map(name=>`<section class="revision-diff"><h2>${esc(name)}</h2><h3>Currently published</h3><pre>\n${esc(display(old[name]))}</pre><h3>Proposed</h3><pre>\n${esc(display(review.proposed[name]))}</pre></section>`).join("");
  if(!changes.length)return `<p>No content changes to apply.</p><a href="${url}">Return to article</a>`;
  return `<p>Review the exact changed fields below. Applying will update this live article and keep its URL, original publication date and media unchanged. The previous content is saved to history.</p>${diff}<form method="post" action="${url}/revisions/apply" data-studio-action>
    <input type="hidden" name="review" value="${esc(token)}"><button type="submit">${review.action==="restore"?"Restore this revision":"Apply changes to live article"}</button> <a href="${url}">Cancel</a><p data-submit-status role="status" aria-live="polite"></p></form>`;
}
