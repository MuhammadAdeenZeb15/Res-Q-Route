// Frontend settings. Nothing secret belongs in this file except a
// Google Maps key that you have restricted to your own website address.
window.RESQ_CONFIG = {
  // Where the Java backend runs. Default: same computer as this page, port 8080.
  API_BASE: `http://${location.hostname || 'localhost'}:8080/api`,
  // true = no backend needed, everything runs in the browser. Or open with ?demo=1
  DEMO_MODE: new URLSearchParams(location.search).has('demo'),
  // Leave empty to use free OpenStreetMap. Paste a key to use Google Maps.
  GOOGLE_MAPS_API_KEY: '',
  // Street map images and road-following lines (need internet).
  ONLINE_MAP: true,
  // Adds a "Google Maps" tab with real streets and directions. No key needed.
  GOOGLE_EMBED: true
};
