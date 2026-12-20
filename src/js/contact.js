class Contact {
  constructor() {
    this.formLoadTime = null;
    this.MIN_SUBMIT_TIME_MS = 3000; // Minimum 3 seconds to fill form
    this.ENDPOINT_URL = import.meta.env.VITE_CONTACT_ENDPOINT || '/api/contact';
  }

  static getInstance() {
    if (!this.instance) {
      this.instance = new Contact();
    }
    return this.instance;
  }

  initialize() {
    const form = document.querySelector('#contactForm');
    if (form) {
      this.formLoadTime = Date.now();
      form.addEventListener('submit', (e) => this.submit(e, form));

      // Pre-select topic from ?topic= query parameter (services page CTAs)
      const topicParam = new URLSearchParams(window.location.search).get('topic');
      if (topicParam) {
        const select = form.querySelector('#Topic');
        if (select && [...select.options].some(o => o.value === topicParam)) {
          select.value = topicParam;
        }
      }

      // Set language field based on current app state
      this.updateLanguageField();

      // Subscribe to language changes
      if (window.appState) {
        window.appState.subscribe(() => this.updateLanguageField());
      }
    }
  }

  updateLanguageField() {
    const langField = document.querySelector('#Lang');
    if (langField && window.appState) {
      langField.value = window.appState.currentLanguage;
    }
  }

  isBot(form) {
    // Check honeypot field
    const honeypot = form.querySelector('input[name="website"]');
    if (honeypot && honeypot.value) {
      return true;
    }
    // Check timing (bots submit too fast)
    if (this.formLoadTime && (Date.now() - this.formLoadTime) < this.MIN_SUBMIT_TIME_MS) {
      return true;
    }
    return false;
  }

  async submit(e, form) {
    e.preventDefault();

    // Bot detection - silently fail
    if (this.isBot(form)) {
      return;
    }

    // UI - show loading state
    const button = document.querySelector('#contactSubmit');
    const btnText = button.querySelector('.btn-text');
    const originalText = btnText.textContent;

    button.setAttribute('aria-busy', 'true');
    button.setAttribute('disabled', '');

    // Ensure lang field is up to date before submission
    this.updateLanguageField();

    // Prepare form data (honeypot included so the server can catch bots)
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch(this.ENDPOINT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      let result = null;
      try {
        result = await response.json();
      } catch (parseErr) {
        // Non-JSON response; treated as failure below
      }

      if (!response.ok || !result || result.ok !== true) {
        throw new Error((result && result.error) || `HTTP ${response.status}`);
      }

      button.setAttribute('aria-busy', 'false');

      // Show success SVG icon
      btnText.innerHTML = `
        <svg class="icon" width="24" height="24" aria-hidden="true"><use href="/icons.svg#check-circle-fill"></use></svg>
      `;
      button.classList.add('success');

    } catch (err) {
      console.error('Contact form submission failed:', err);
      button.setAttribute('aria-busy', 'false');

      // Show error SVG icon
      btnText.innerHTML = `
        <svg class="icon" width="24" height="24" aria-hidden="true"><use href="/icons.svg#x-circle-fill"></use></svg>
      `;
      button.classList.add('error');

    } finally {
      // Auto-clear after 1.5 seconds
      setTimeout(() => {
        this.clear(form);
        button.removeAttribute('disabled');
        button.classList.remove('success', 'error');
        // Restore button text from translations or original
        const translatedText = window.appState?.t('contactPage.form.submit');
        btnText.textContent = translatedText || originalText;
      }, 1500);
    }
  }

  clear(form) {
    // Clear all inputs except hidden fields
    const inputs = form.querySelectorAll('input:not([type="hidden"])');
    inputs.forEach(input => input.value = '');

    // Clear textarea
    const message = form.querySelector('textarea');
    if (message) {
      message.value = '';
    }

    // Reset select to first option
    const select = form.querySelector('select');
    if (select) {
      select.selectedIndex = 0;
    }

    // Reset form load time for next submission
    this.formLoadTime = Date.now();
  }
}

export const contact = Contact.getInstance();

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  contact.initialize();
});
