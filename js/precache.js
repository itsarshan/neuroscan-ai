/* Shared by the page and the service worker: the cache version and the files needed to work offline.
   Change CACHE_VERSION whenever any of these files change, so browsers fetch the new copies. */
(function (root) {
  root.NS_CACHE_VERSION = 'neuroscan-v3.4.1';
  root.NS_PRECACHE = [
    './', 'index.html', 'css/styles.css', 'manifest.json', 'favicon.ico',
    'js/config.js', 'js/precache.js', 'js/i18n.js', 'js/engine.js', 'js/worker.js', 'js/scanguard.js', 'js/trust.js',
    'js/pdf-lite.js', 'js/assistant.js', 'js/team.js', 'team/arshan-alam.webp', 'team/devansh-mishra.webp', 'team/akshay-varshney.webp', 'team/abhayanshu-kumar.webp', 'js/app.js', 'js/home.js', 'js/commands.js', 'js/voice.js', 'js/voice-live.js', 'js/pcm-worklet.js',
    'model/model.json', 'model/model.bin',
    'samples/sample-glioma.jpg', 'samples/sample-meningioma.jpg', 'samples/sample-pituitary.jpg', 'samples/sample-notumor.jpg',
    'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
  ];
})(typeof self !== 'undefined' ? self : this);
