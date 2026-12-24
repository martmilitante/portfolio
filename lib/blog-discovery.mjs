/**
 * Keep the existing published ordering within each tier, but prioritize
 * other articles on the same topic. Never recommend the current article.
 *
 * @template {{slug: string, topic: string}} T
 * @param {T[]} posts
 * @param {{slug: string, topic: string}} current
 * @returns {T[]}
 */
export function relatedArticles(posts, current) {
  const others = posts.filter(post => post.slug !== current.slug);
  return [
    ...others.filter(post => post.topic === current.topic),
    ...others.filter(post => post.topic !== current.topic),
  ].slice(0, 3);
}
