import { handleContact, json } from './contact.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      if (request.method === 'POST') {
        return handleContact(request, env);
      }
      return json({ ok: false, error: 'Method not allowed' }, 405);
    }

    return env.ASSETS.fetch(request);
  }
};
