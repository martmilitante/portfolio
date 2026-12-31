import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { InputError, isSlug, readPost, esc } from "./model.js";

export class RevisionConflict extends InputError {}
const fields = ["title","description","topic","intro","sections","exampleNote","snippet","source"];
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
function validateContent(content) {
  if (!content || !Array.isArray(content.sections) || content.sections.length < 1 || content.sections.length > 30 || !content.sections.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(value=>typeof value==="string")) || !Array.isArray(content.source) || content.source.length !== 2)
    throw new InputError("This article uses an unsupported content format; no changes were made.");
  // Validate a snapshot without trimming or normalizing it on restore.
  const form = {slug:"validation",...editable(content),sourceLabel:content.source[0],sourceUrl:content.source[1]};
  content.sections.forEach(([h,b],i)=>{form[`heading${i+1}`]=h;form[`section${i+1}`]=b;});
  readPost(form, Math.max(5,content.sections.length));
  return editable(content);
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
  const proposed = readPost(body,count);
  if (slug !== proposed.slug) throw new InputError("A published article’s URL cannot be changed.");
  return {post, proposed:proposed.content, action:"edit"};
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
export async function signReview(review, key, owner) {
  return new SignJWT({slug:review.post.slug,version:review.post.version,proposed:review.proposed,
    action:review.action,restoredRevisionId:review.restoredRevisionId ?? null})
    .setProtectedHeader({alg:"HS256"}).setIssuer(issuer).setAudience(audience).setSubject(owner)
    .setIssuedAt().setExpirationTime("20m").sign(key);
}
export async function readReview(token, slug, key, owner) {
  if (typeof token !== "string" || token.length>200000) throw new InputError("Invalid review; review the changes again.");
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
    const current=editable(post.content);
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
  const diff=changes.map(name=>`<section class="revision-diff"><h2>${esc(name)}</h2><h3>Currently published</h3><pre>${esc(display(old[name]))}</pre><h3>Proposed</h3><pre>${esc(display(review.proposed[name]))}</pre></section>`).join("");
  if(!changes.length)return `<p>No content changes to apply.</p><a href="${url}">Return to article</a>`;
  return `<p>Review the exact changed fields below. Applying will update this live article and keep its URL, original publication date and media unchanged. The previous content is saved to history.</p>${diff}<form method="post" action="${url}/revisions/apply" data-studio-action>
    <input type="hidden" name="review" value="${esc(token)}"><button type="submit">${review.action==="restore"?"Restore this revision":"Apply changes to live article"}</button> <a href="${url}">Cancel</a><p data-submit-status role="status" aria-live="polite"></p></form>`;
}
