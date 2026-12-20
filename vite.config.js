import { defineConfig } from 'vite';
import handlebars from 'vite-plugin-handlebars';
import { seoContentInjector } from './scripts/seo-content-injector.js';

// Import blog metadata generator
import { blogMetadataGenerator } from './scripts/blog-metadata-generator.js';

export default defineConfig({
  plugins: [
    handlebars({
      partialDirectory: 'src/partials'
    }),
    // SEO: Inject English translations into built HTML for crawlers
    seoContentInjector(),
    // Blog: Generate individual blog post HTML files with metadata
    blogMetadataGenerator()
  ],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: 'index.html',
        blog: 'blog.html',
        contact: 'contact.html',
        services: 'services.html'
      }
    }
  },
  root: '.',
  publicDir: 'public'
});