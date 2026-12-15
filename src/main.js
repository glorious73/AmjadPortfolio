import './css/style.css';
import './js/state.js';
import './js/i18n.js';
import './js/theme.js';
import './js/main.js';
import './js/accordion.js';
import './js/blog.js';
import './js/contact.js';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}