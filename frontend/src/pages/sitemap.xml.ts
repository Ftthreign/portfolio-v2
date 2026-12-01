import type { APIRoute } from 'astro';
import { fetchProjectsSafe, fetchBlogPostsSafe } from '../services/api';

const SITE_URL = 'https://my-ftthreign.my.id';

const STATIC_ROUTES = [
  '/',
  '/experience',
  '/projects',
  '/services',
  '/certificate',
  '/blog',
  '/contact',
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async () => {
  const [projectsRes, postsRes] = await Promise.all([
    fetchProjectsSafe(),
    fetchBlogPostsSafe(),
  ]);

  const urls: Array<{ loc: string; lastmod?: string }> = STATIC_ROUTES.map((path) => ({
    loc: `${SITE_URL}${path}`,
  }));

  for (const project of projectsRes.data) {
    if (project.slug) {
      urls.push({
        loc: `${SITE_URL}/projects/${encodeURIComponent(project.slug)}`,
      });
    }
  }

  for (const post of postsRes.data) {
    if (post.slug) {
      urls.push({
        loc: `${SITE_URL}/blog/${encodeURIComponent(post.slug)}`,
        lastmod: post.published_at ? post.published_at.split('T')[0] : undefined,
      });
    }
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''}
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
};
