import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '..');
const GENERATED_JSON = path.join(FRONTEND_DIR, 'src/data/social-snapshots.generated.json');
const PUBLIC_SOCIALS_DIR = path.join(FRONTEND_DIR, 'public/socials');

const PLATFORMS = ['github', 'linkedin', 'instagram', 'threads', 'x'];

function getMeta(html, prop) {
  const m =
    html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, 'i')) ||
    html.match(new RegExp(`<meta[^>]+name=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'));
  return m?.[1]?.replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
}

function getTitle(html) {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return m?.[1]?.trim();
}

async function saveImage(src, filename, htmlDir) {
  if (!src) return undefined;
  const decodedSrc = decodeURIComponent(src.replace(/&amp;/g, '&'));
  await fs.mkdir(PUBLIC_SOCIALS_DIR, { recursive: true });
  const outPath = path.join(PUBLIC_SOCIALS_DIR, filename);

  if (decodedSrc.startsWith('http')) {
    try {
      const res = await fetch(decodedSrc, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return undefined;
      const buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(outPath, buf);
      return `/socials/${filename}`;
    } catch (err) {
      console.warn(`[snapshot] Gagal mengunduh gambar ${decodedSrc}:`, err.message);
      return undefined;
    }
  }

  if (htmlDir) {
    const localImgPath = path.resolve(htmlDir, decodedSrc);
    try {
      await fs.copyFile(localImgPath, outPath);
      return `/socials/${filename}`;
    } catch (err) {
      console.warn(`[snapshot] Gagal menyalin gambar lokal ${localImgPath}:`, err.message);
      return undefined;
    }
  }

  return undefined;
}

function parseGitHubContributions(html) {
  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|(\d{4}))/i);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;
  const year = totalMatch?.[2] ? Number(totalMatch[2]) : new Date().getUTCFullYear();
  const cellRegex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g;
  const cells = [];
  let match;
  while ((match = cellRegex.exec(html)) !== null) {
    cells.push({ date: match[1], level: Number(match[2]) });
  }
  if (cells.length === 0) return undefined;
  cells.sort((a, b) => a.date.localeCompare(b.date));
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    const chunk = cells.slice(i, i + 7).map((c) => c.level);
    while (chunk.length < 7) chunk.push(0);
    weeks.push(chunk);
  }
  return { total, year, weeks: weeks.slice(-18) };
}

async function snapshotGitHub(targetArg) {
  if (!targetArg) throw new Error('Gunakan: npm run snapshot github <username>');
  let username = targetArg.trim();
  if (username.toLowerCase().endsWith('.html') || username.includes('\\') || username.includes('/')) {
    username = path.basename(username, path.extname(username));
  }
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-v2-snapshot',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const [userRes, reposRes, contribRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=8`, { headers }).catch(() => null),
    fetch(`https://github.com/users/${encodeURIComponent(username)}/contributions`).catch(() => null),
  ]);

  if (!userRes.ok) throw new Error(`GitHub API error: ${userRes.status}`);
  const user = await userRes.json();

  let topics;
  if (reposRes && reposRes.ok) {
    const repos = await reposRes.json();
    if (Array.isArray(repos)) {
      topics = [...new Set(repos.map((r) => r.language).filter(Boolean))].slice(0, 4);
    }
  }

  const contribHtml = contribRes && contribRes.ok ? await contribRes.text() : '';
  const contributions = contribHtml ? parseGitHubContributions(contribHtml) : undefined;
  const avatarUrl = await saveImage(`${user.avatar_url}&s=256`, 'github-avatar.jpg');
  const joinedYear = user.created_at ? new Date(user.created_at).getUTCFullYear() : undefined;

  return {
    displayName: user.name || user.login,
    handle: `@${user.login}`,
    bio: user.bio || undefined,
    affiliation: user.company || undefined,
    website: user.blog || undefined,
    location: user.location || undefined,
    badgeText: joinedYear ? `Since ${joinedYear}` : undefined,
    avatarUrl: avatarUrl || user.avatar_url,
    topics: topics && topics.length > 0 ? topics : undefined,
    stats: [
      { label: 'followers', value: String(user.followers ?? 0) },
      { label: 'following', value: String(user.following ?? 0) },
      { label: 'repos', value: String(user.public_repos ?? 0) },
    ],
    contributions,
  };
}

async function snapshotInstagram(html, htmlDir) {
  const ogTitle = getMeta(html, 'og:title') || '';
  const nameMatch = ogTitle.match(/^(.*?)\s*\(@([^)]+)\)/);
  const ogImage = getMeta(html, 'og:image');
  const ogDesc = getMeta(html, 'og:description') || '';
  const counts = ogDesc.match(/([\d.,]+[KM]?)\s*Followers,\s*([\d.,]+[KM]?)\s*Following,\s*([\d.,]+[KM]?)\s*Posts/i);
  const bioMatch = html.match(/"biography":"((?:[^"\\]|\\.)*)"/);
  const bio = bioMatch ? JSON.parse(`"${bioMatch[1]}"`) : undefined;
  const avatarUrl = await saveImage(ogImage, 'instagram-avatar.jpg', htmlDir);

  return {
    displayName: nameMatch?.[1]?.trim() || 'Instagram Profile',
    handle: nameMatch?.[2] ? `@${nameMatch[2]}` : '@ftthreign',
    bio,
    avatarUrl,
    stats: counts
      ? [
          { label: 'posts', value: counts[3] },
          { label: 'followers', value: counts[1] },
          { label: 'following', value: counts[2] },
        ]
      : undefined,
  };
}

async function snapshotThreads(html, htmlDir) {
  const ogTitle = getMeta(html, 'og:title') || '';
  const nameMatch = ogTitle.match(/^(.*?)\s*\(@([^)]+)\)/);
  const ogDesc = getMeta(html, 'og:description') || '';
  const ogImage = getMeta(html, 'og:image');
  const counts = ogDesc.match(/^([\d.,]+[KM]?)\s*Followers\s*[•·]\s*([\d.,]+[KM]?)\s*Threads\s*[•·]\s*(.*)$/i);
  const avatarUrl = await saveImage(ogImage, 'threads-avatar.jpg', htmlDir);

  return {
    displayName: nameMatch?.[1]?.trim() || 'Threads Profile',
    handle: nameMatch?.[2] ? `@${nameMatch[2]}` : '@ftthreign',
    bio: counts?.[3]?.replace(/\s*See the latest conversations.*$/, '').trim() || ogDesc || undefined,
    avatarUrl,
    stats: counts
      ? [
          { label: 'threads', value: counts[2] },
          { label: 'followers', value: counts[1] },
        ]
      : undefined,
  };
}

async function snapshotLinkedIn(html, htmlDir) {
  const rawTitle = getTitle(html) || getMeta(html, 'og:title') || '';
  const displayName = rawTitle
    .replace(/^\(\d+\)\s*/, '')
    .replace(/\s*\|\s*LinkedIn.*$/i, '')
    .trim() || 'LinkedIn Profile';

  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
  let handle;
  if (canonicalMatch?.[1]) {
    const inMatch = canonicalMatch[1].match(/linkedin\.com\/in\/([^/?#]+)/i);
    if (inMatch?.[1]) handle = `in/${inMatch[1]}`;
  }

  let headline = getMeta(html, 'og:description') || '';
  let affiliation;
  let location;
  let bannerSrc;
  let avatarSrc = getMeta(html, 'og:image');

  const topIdx = html.search(/componentkey="[^"]*Topcard"/i);
  if (topIdx !== -1) {
    const slice = html.slice(topIdx, topIdx + 16000);
    const imgs = [...slice.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
    if (imgs[0]) bannerSrc = imgs[0];
    if (imgs[1]) avatarSrc = imgs[1];

    const lines = [...slice.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
      .filter((t) => t && t !== 'He/Him' && t !== 'She/Her' && !t.includes('terverifikasi'));

    const dotIdx = lines.indexOf('·');
    if (dotIdx >= 2) {
      location = lines[dotIdx - 1];
      const candidateHeadline = lines[1] || lines[dotIdx - 2];
      if (candidateHeadline && candidateHeadline !== displayName) {
        headline = candidateHeadline;
      }
      const rawAffiliation = lines.find((l) => l.includes('·') && l.length > 3);
      if (rawAffiliation) {
        affiliation = rawAffiliation
          .replace(/^Verifikasi sekarang\s*/i, '')
          .replace(/\s*\+\s*\d+\s*lainnya/gi, '')
          .trim();
      }
    }
  }

  let aboutText;
  const aboutIdx = html.search(/componentkey="[^"]*About"/i);
  if (aboutIdx !== -1) {
    const aboutSlice = html.slice(aboutIdx, aboutIdx + 6000);
    const aboutLines = [...aboutSlice.matchAll(/<(?:p|span)[^>]*>([\s\S]*?)<\/(?:p|span)>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 30);
    if (aboutLines[0]) {
      aboutText = aboutLines[0];
    }
  }

  const followersMatch = html.match(/([\d.,]+[KM]?)\s+(?:followers|pengikut)/i);
  const connMatch = html.match(/([\d.,]+\+?)\s+(?:connections|koneksi)/i);

  const avatarUrl = await saveImage(avatarSrc, 'linkedin-avatar.jpg', htmlDir);
  const bannerUrl = await saveImage(bannerSrc, 'linkedin-banner.jpg', htmlDir);

  const stats = [];
  if (followersMatch) stats.push({ label: 'followers', value: followersMatch[1] });
  if (connMatch) stats.push({ label: 'connections', value: connMatch[1] });

  return {
    displayName,
    handle,
    affiliation: affiliation || undefined,
    bio: headline || aboutText || undefined,
    location: location || undefined,
    avatarUrl,
    bannerUrl,
    stats: stats.length > 0 ? stats : undefined,
  };
}

async function snapshotX(html, htmlDir) {
  const title = getTitle(html) || getMeta(html, 'og:title') || '';
  const ogDesc = getMeta(html, 'og:description') || '';
  const ogImage = getMeta(html, 'og:image');
  const nameMatch = title.match(/^(.*?)\s*\(@([^)]+)\)/);
  const avatarUrl = await saveImage(ogImage, 'x-avatar.jpg', htmlDir);

  return {
    displayName: nameMatch?.[1]?.trim() || title || 'X Profile',
    handle: nameMatch?.[2] ? `@${nameMatch[2]}` : '@ftthreign',
    bio: ogDesc || undefined,
    avatarUrl,
  };
}

async function main() {
  const [platformArg, targetArg] = process.argv.slice(2);
  const platform = (platformArg || '').toLowerCase();

  if (!PLATFORMS.includes(platform)) {
    console.error(`Penggunaan:\n  npm run snapshot github <username>\n  npm run snapshot <linkedin|instagram|threads|x> <path-ke-file.html>`);
    process.exit(1);
  }

  let data;
  if (platform === 'github') {
    data = await snapshotGitHub(targetArg);
  } else {
    if (!targetArg) {
      throw new Error(`Platform ${platform} membutuhkan file HTML hasil Save Page As: npm run snapshot ${platform} <file.html>`);
    }
    const resolvedHtmlPath = path.resolve(process.cwd(), targetArg);
    const htmlDir = path.dirname(resolvedHtmlPath);
    const html = await fs.readFile(resolvedHtmlPath, 'utf8');
    if (platform === 'instagram') data = await snapshotInstagram(html, htmlDir);
    else if (platform === 'threads') data = await snapshotThreads(html, htmlDir);
    else if (platform === 'linkedin') data = await snapshotLinkedIn(html, htmlDir);
    else if (platform === 'x') data = await snapshotX(html, htmlDir);
  }

  let existing = {};
  try {
    existing = JSON.parse(await fs.readFile(GENERATED_JSON, 'utf8'));
  } catch {
    existing = {};
  }

  // Strip undefined fields cleanly
  const cleaned = JSON.parse(JSON.stringify(data));
  existing[platform] = {
    ...existing[platform],
    ...cleaned,
    updatedAt: new Date().toISOString(),
  };

  await fs.writeFile(GENERATED_JSON, `${JSON.stringify(existing, null, 2)}\n`, 'utf8');
  console.log(`[snapshot] Berhasil menyimpan snapshot ${platform} ke src/data/social-snapshots.generated.json`);
}

main().catch((err) => {
  console.error('[snapshot] Error:', err.message);
  process.exit(1);
});
