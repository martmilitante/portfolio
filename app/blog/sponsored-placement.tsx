// Optional first-party sponsorship. No network script or tracking is loaded.
export function SponsoredPlacement() {
  const label = process.env.BLOG_SPONSOR_NAME?.trim();
  const href = process.env.BLOG_SPONSOR_URL?.trim();
  if (!label || !href) return null;
  let url: URL;
  try { url = new URL(href); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  return <aside aria-label="Advertisement" className="mt-8 rounded-lg border p-4"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Advertisement</p><a className="mt-1 inline-block underline" href={url.href} rel="sponsored noopener noreferrer">{label}</a></aside>;
}
