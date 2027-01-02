export const THEME_KEY = "kefi-theme";
const BAR_COLOURS = { dark: "#0a0b0a", light: "#f4f6f4" };

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOURS[theme]);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be unavailable. The saved setting still applies on the next load.
  }
}

// Runs before the first paint so a light theme never flashes dark.
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;
