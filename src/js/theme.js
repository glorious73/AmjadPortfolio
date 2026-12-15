// Theme Management
class ThemeManager {
  constructor() {
    this.themeToggle = document.getElementById('themeToggle');
    this.mobileThemeToggle = document.getElementById('mobileThemeToggle');
    this.themeIcon = this.themeToggle?.querySelector('.theme-icon');
    this.themeText = this.themeToggle?.querySelector('.theme-text');
    this.mobileThemeIcon = this.mobileThemeToggle?.querySelector('.theme-icon');
    this.mobileThemeText = this.mobileThemeToggle?.querySelector('.theme-text');
    
    this.init();
  }
  
  init() {
    // Theme may already be set by the inline head script (FOUC prevention)
    const presetTheme = document.documentElement.getAttribute('data-theme');
    const savedTheme = localStorage.getItem('theme');
    const deviceTheme = this.getDeviceThemePreference();
    const theme = presetTheme || savedTheme || deviceTheme;
    this.setTheme(theme);
    
    // Add event listeners
    if (this.themeToggle) {
      this.themeToggle.addEventListener('click', () => this.toggleTheme());
    }
    
    if (this.mobileThemeToggle) {
      this.mobileThemeToggle.addEventListener('click', () => this.toggleTheme());
    }
  }
  
  getDeviceThemePreference() {
    // Check if device prefers dark mode
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  
  setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    this.updateThemeUI(theme);
  }
  
  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    this.setTheme(newTheme);
  }
  
  updateThemeUI(theme) {
    const iconId = theme === 'dark' ? '/icons.svg#sun' : '/icons.svg#moon';
    const label = theme === 'dark' ? 'Light' : 'Dark';

    // Update desktop theme toggle
    if (this.themeIcon && this.themeText) {
      this.themeIcon.querySelector('use')?.setAttribute('href', iconId);
      this.themeText.textContent = label;
    }

    // Update mobile theme toggle
    if (this.mobileThemeIcon && this.mobileThemeText) {
      this.mobileThemeIcon.querySelector('use')?.setAttribute('href', iconId);
      this.mobileThemeText.textContent = label;
    }
  }
}

// Initialize theme manager when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new ThemeManager();
});