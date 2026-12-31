export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isSlug = s => typeof s === "string" && s.length <= 100 && slugPattern.test(s);
export const formats = Object.freeze({
  jpg: { type: "image/jpeg", kind: "image", max: 10 * 1024 ** 2 },
  png: { type: "image/png", kind: "image", max: 10 * 1024 ** 2 },
  webp: { type: "image/webp", kind: "image", max: 10 * 1024 ** 2 },
  mp4: { type: "video/mp4", kind: "video", max: 80 * 1024 ** 2 },
  webm: { type: "video/webm", kind: "video", max: 80 * 1024 ** 2 },
});
export class InputError extends Error {}
export function required(value, max, name) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new InputError(`${name} is required and must be at most ${max} characters.`);
  return value.trim();
}
export function readPost(b, sectionCount = 5) {
  if (!Number.isInteger(sectionCount) || sectionCount < 5 || sectionCount > 30) throw new InputError("Unsupported section count.");
  const slug = required(b.slug,100,"Slug");
  if (!isSlug(slug)) throw new InputError("Use lowercase words separated by hyphens in the slug.");
  const names = ["title","description","topic","intro","exampleNote","snippet","sourceLabel"];
  const limits = [160,320,80,8000,8000,16000,160];
  const v = names.map((k,i)=>required(b[k],limits[i],k));
  let src;
  try { src = new URL(required(b.sourceUrl,2000,"Source URL")); } catch { throw new InputError("Enter a valid HTTPS source URL."); }
  if (src.protocol!=="https:" || src.username || src.password) throw new InputError("Enter an HTTPS source URL without credentials.");
  const fields = Array.from({length:sectionCount},(_,n)=>[b[`heading${n+1}`],b[`section${n+1}`]]);
  const sections=fields.filter(pair=>pair.some(s=>typeof s==="string"&&s.trim())).map(([h,s])=>[required(h,160,"Section heading"),required(s,8000,"Section text")]);
  if (!sections.length || new Set(sections.map(([h])=>h)).size!==sections.length) throw new InputError("Add at least one section, with a unique heading.");
  const [title,description,topic,intro,exampleNote,snippet,sourceLabel]=v;
  return { slug, content:{title,description,topic,intro,exampleNote,snippet,sections,source:[sourceLabel,src.href]} };
}
export function mediaFile(slug, pathname) {
  if (!isSlug(slug) || typeof pathname!=="string") throw new InputError("Invalid upload destination.");
  const prefix=`blog/${slug}/`;
  if (!pathname.startsWith(prefix)) throw new InputError("That upload must belong to this draft.");
  const hit=/^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.(jpg|png|webp|mp4|webm)$/.exec(pathname.slice(prefix.length));
  if (!hit) throw new InputError("Invalid upload filename or type.");
  return {id:hit[1], pathname, ...formats[hit[2]]};
}
export const esc = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Replaying the exact attachment after a lost response is a successful no-op.
export function existingAttachment(post, media) {
  const prior=Array.isArray(post?.content?.media)?post.content.media.find(item=>item?.id===media.id):null;
  if(!prior) return "missing";
  return ["id","pathname","kind","label","transcript"].every(key=>prior[key]===media[key])?"same":"conflict";
}
