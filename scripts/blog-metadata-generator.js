import fs from 'fs';
import fsExtra from 'fs-extra';
import path from 'path';
import { JSDOM } from 'jsdom';

function readFile(path, encoding) {
  return new Promise((resolve, reject) => {
    fs.readFile(path, encoding, (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });
}

const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbzvBWE07omolFyrO7rA-zDjifaRRKCvCnI-3ikjdxn1FA0mFhddW-pddQ0L4NptUsAObQ/exec';

async function fetchPosts() {
  const url = new URL(API_BASE_URL);
  url.searchParams.append('mode', 'api');
  url.searchParams.append('content', 'true');

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Failed to fetch posts');
  }

  return data;
}

/**
 * Vite plugin to generate individual blog post HTML files
 * with dynamic metadata for social media sharing
 */
export function blogMetadataGenerator() {
  return {
    name: 'blog-metadata-generator',
    apply: 'build',
    closeBundle: async () => {
      console.log('\n[Blog Metadata Generator] Starting blog post generation...');

      try {
        const data = await fetchPosts();

        if (!data.posts || data.posts.length === 0) {
          console.log('[Blog Metadata Generator] No posts found, skipping generation.');
          return;
        }

        const distPath = path.resolve(process.cwd(), 'dist');
        const blogDir = path.join(distPath, 'blog');
        const blogTemplatePath = path.join(distPath, 'blog.html');

        await fsExtra.ensureDir(blogDir);

        let generatedCount = 0;

        for (const post of data.posts) {
          const slug = post.slug;
          const fileName = `post-${slug}.html`;
          const filePath = path.join(blogDir, fileName);
          const postUrl = `https://iamamjad.com/blog.html?slug=${slug}`;

          const html = await generateBlogPostHtml(post, postUrl, blogTemplatePath);

          await fsExtra.writeFile(filePath, html, 'utf-8');
          generatedCount++;

          const relativePath = path.relative(process.cwd(), filePath);
          console.log(`  [Blog] ${relativePath}: "${post.title}"`);
        }

        console.log(`[Blog Metadata Generator] Generated ${generatedCount} blog post files.\n`);

        await generateSitemap(distPath, data.posts);
        await generateLlmsFull(distPath, data.posts);
      } catch (error) {
        console.error('[Blog Metadata Generator] Error:', error.message);
        console.warn('[Blog Metadata Generator] Skipping blog post generation due to error.');
      }
    }
  };
}

async function generateBlogPostHtml(post, postUrl, templatePath) {
  const title = post.title || 'Untitled Post';
  const excerpt = post.excerpt || post.metaDescription || '';
  const description = excerpt.length > 160 ? excerpt.substring(0, 157) + '...' : excerpt;
  const updatedAt = post.updatedAt || post.date;
  const imageUrl = post.image ? getImageUrl(post.image, 1200) : null;
  const candidates = post.slug ? [`${post.slug}.jpg`, `${post.slug}.webp`] : [];
  const existingLocal = candidates.find(f => fs.existsSync(path.resolve(process.cwd(), 'public', 'images', 'blog', f)));
  const localImagePath = existingLocal
    ? `https://iamamjad.com/images/blog/${encodeURIComponent(existingLocal)}`
    : (imageUrl || 'https://iamamjad.com/profile/amjad-profile.webp');
  const dir = (post.lang && post.lang === 'ar') ? 'rtl' : 'ltr';
  const lang = post.lang || 'en';

  const templateHtml = await readFile(templatePath, 'utf-8');
  const dom = new JSDOM(templateHtml);
  const document = dom.window.document;

  const titleEl = document.querySelector('title');
  if (titleEl) {
    titleEl.removeAttribute('data-i18n');
    titleEl.textContent = `Amjad Abujamous - ${escapeHtml(title)}`;
  }

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.removeAttribute('data-i18n');
    metaDesc.setAttribute('content', escapeHtml(description));
  }

  const metaKeywords = document.querySelector('meta[name="keywords"]');
  if (metaKeywords) metaKeywords.setAttribute('content', `Amjad Abujamous, software engineer, blog, ${escapeHtml(title)}`);

  const localeEl = document.querySelector('meta[property="og:locale"]');
  const localeAltEl = document.querySelector('meta[property="og:locale:alternate"]');
  if (localeEl) localeEl.setAttribute('content', lang === 'ar' ? 'ar_SA' : 'en_US');
  if (localeAltEl) localeAltEl.setAttribute('content', lang === 'ar' ? 'en_US' : 'ar_SA');

  const ogUrlEl = document.querySelector('meta[property="og:url"]');
  if (ogUrlEl) ogUrlEl.setAttribute('content', postUrl);

  const ogTitleEl = document.querySelector('meta[property="og:title"]');
  if (ogTitleEl) ogTitleEl.setAttribute('content', `Amjad Abujamous - ${escapeHtml(title)}`);

  const ogDescEl = document.querySelector('meta[property="og:description"]');
  if (ogDescEl) ogDescEl.setAttribute('content', escapeHtml(description));

  const ogImageEl = document.querySelector('meta[property="og:image"]');
  if (ogImageEl) ogImageEl.setAttribute('content', localImagePath);

  const twitterUrlEl = document.querySelector('meta[property="twitter:url"]');
  if (twitterUrlEl) twitterUrlEl.setAttribute('content', postUrl);

  const twitterTitleEl = document.querySelector('meta[property="twitter:title"]');
  if (twitterTitleEl) twitterTitleEl.setAttribute('content', `Amjad Abujamous - ${escapeHtml(title)}`);

  const twitterDescEl = document.querySelector('meta[property="twitter:description"]');
  if (twitterDescEl) twitterDescEl.setAttribute('content', escapeHtml(description));

  const twitterImageEl = document.querySelector('meta[property="twitter:image"]');
  if (twitterImageEl) twitterImageEl.setAttribute('content', localImagePath);

  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) canonicalEl.setAttribute('href', postUrl);

  // BlogPosting structured data for SEO and AI answer engines
  const toIsoDate = (value) => {
    const d = new Date(value);
    return isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0];
  };
  const blogPosting = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    'mainEntityOfPage': { '@type': 'WebPage', '@id': postUrl },
    'headline': title,
    'description': description,
    'image': localImagePath,
    'author': { '@type': 'Person', 'name': 'Amjad Abujamous', 'url': 'https://iamamjad.com/#person' },
    'publisher': { '@type': 'Person', 'name': 'Amjad Abujamous', 'url': 'https://iamamjad.com/' },
    'datePublished': toIsoDate(post.date || post.publishedAt || updatedAt),
    'dateModified': toIsoDate(updatedAt),
    'inLanguage': lang === 'ar' ? 'ar' : 'en'
  };
  const ldScript = document.createElement('script');
  ldScript.setAttribute('type', 'application/ld+json');
  ldScript.textContent = JSON.stringify(blogPosting);
  document.querySelector('head').appendChild(ldScript);

  const existingVersionMeta = document.querySelector('meta[name="post-version"]');
  if (existingVersionMeta) existingVersionMeta.remove();

  const head = document.querySelector('head');
  const versionMeta = document.createElement('meta');
  versionMeta.setAttribute('name', 'post-version');
  versionMeta.setAttribute('content', updatedAt);
  head.appendChild(versionMeta);

  const blogPostContent = document.getElementById('blogPostContent');
  if (blogPostContent) {
    blogPostContent.setAttribute('dir', dir);
    blogPostContent.setAttribute('data-post-slug', post.slug);
    blogPostContent.setAttribute('data-post-version', updatedAt);

    const postContentEl = document.getElementById('postContent');
    if (postContentEl) {
      const postDataDiv = document.createElement('div');
      postDataDiv.className = 'post-data';
      postDataDiv.style.display = 'none';

      const scriptTag = document.createElement('script');
      scriptTag.type = 'application/json';
      scriptTag.textContent = JSON.stringify(post);

      postDataDiv.appendChild(scriptTag);
      postContentEl.appendChild(postDataDiv);
    }
  }

  return dom.serialize();
}

async function generateLlmsFull(distPath, posts) {
  const SITE = 'https://iamamjad.com';
  const llmsBase = await fsExtra.readFile(path.resolve(process.cwd(), 'public', 'llms.txt'), 'utf-8').catch(() => '');

  const postSections = (posts || [])
    .filter(p => p.slug)
    .map(post => {
      const url = `${SITE}/blog/post-${post.slug}.html`;
      const excerpt = String(post.excerpt || post.metaDescription || '').trim();
      const date = String(post.updatedAt || post.date || '').split('T')[0];
      const lang = post.lang === 'ar' ? 'Arabic' : 'English';
      return `## Article: ${post.title}\n\nURL: ${url}\nDate: ${date}\nLanguage: ${lang}\n\n${excerpt}\n`;
    })
    .join('\n');

  const content = `${llmsBase}\n\n## Blog Articles\n\n${postSections}`;
  await fsExtra.writeFile(path.join(distPath, 'llms-full.txt'), content, 'utf-8');
  console.log(`[Blog Metadata Generator] Generated llms-full.txt (${posts.length} articles).\n`);
}

async function generateSitemap(distPath, posts) {
  const SITE = 'https://iamamjad.com';
  const today = new Date().toISOString().split('T')[0];

  const entries = [
    { loc: `${SITE}/`, priority: '1.0', changefreq: 'weekly', lastmod: today },
    { loc: `${SITE}/services`, priority: '0.9', changefreq: 'monthly', lastmod: today },
    { loc: `${SITE}/blog.html`, priority: '0.9', changefreq: 'weekly', lastmod: today },
    { loc: `${SITE}/contact.html`, priority: '0.7', changefreq: 'monthly', lastmod: today }
  ];

  (posts || []).forEach(post => {
    if (!post.slug) return;
    const lastmod = String(post.updatedAt || post.date || '').split('T')[0] || today;
    entries.push({
      loc: `${SITE}/blog.html?slug=${encodeURIComponent(post.slug)}`,
      changefreq: 'monthly',
      lastmod
    });
  });

  const body = entries.map(e =>
    `  <url>\n    <loc>${escapeHtml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>${e.priority ? `\n    <priority>${e.priority}</priority>` : ''}\n  </url>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

  await fsExtra.writeFile(path.join(distPath, 'sitemap.xml'), xml, 'utf-8');
  console.log(`[Blog Metadata Generator] Updated sitemap.xml (${entries.length} URLs).\n`);
}

function getImageUrl(image, size) {
  if (!image) return null;

  if (image.driveId) {
    return `https://drive.google.com/thumbnail?id=${image.driveId}&sz=s${size}`;
  }

  return image.url || null;
}

function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
