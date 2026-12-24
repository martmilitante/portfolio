import { issueSignedToken, presignUrl } from "@vercel/blob";
import { publishedMedia } from "@/lib/blog-media";
import { findPost } from "@/lib/posts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ slug: string; id: string }> };
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

async function serveMedia({ params }: Context, operation: "get" | "head") {
  const { slug, id } = await params;
  const post = await findPost(slug);
  const media = publishedMedia(post?.media, slug).find(item => item.id === id);
  if (!media) return new Response(null, { status: 404, headers });

  try {
    const token = await issueSignedToken({
      pathname: media.pathname, operations: [operation], validUntil: Date.now() + 20 * 60 * 1000,
    });
    const { presignedUrl } = await presignUrl(token, {
      pathname: media.pathname, operation, access: "private",
    });
    return new Response(null, { status: 307, headers: { ...headers, Location: presignedUrl } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

export function GET(_request: Request, ctx: Context) {
  return serveMedia(ctx, "get");
}
export function HEAD(_request: Request, ctx: Context) {
  return serveMedia(ctx, "head");
}
