export type BlogMedia = {
  id: string;
  pathname: string;
  kind: "image" | "video";
  label: string;
  transcript?: string;
};

const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function publishedMedia(value: unknown, slug: string): BlogMedia[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is BlogMedia => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !idPattern.test(item.id)
      || typeof item.pathname !== "string" || typeof item.label !== "string" || !item.label.trim()) return false;
    const prefix = `blog/${slug}/${item.id}.`;
    if (!item.pathname.startsWith(prefix)) return false;
    const extension = item.pathname.slice(prefix.length);
    if (item.kind === "image") return ["jpg", "png", "webp"].includes(extension);
    return item.kind === "video" && ["mp4", "webm"].includes(extension)
      && typeof item.transcript === "string" && item.transcript.trim().length > 0;
  });
}

export function mediaPath(slug: string, id: string) {
  return `/blog/${slug}/media/${id}`;
}
