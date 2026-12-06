/* Shared by the page and the service worker: the cache version and the files needed to work offline.
   Change CACHE_VERSION whenever any of these files change, so browsers fetch the new copies. */
(function (root) {
  root.NS_CACHE_VERSION = 'neuroscan-v2.7.0';
  root.NS_PRECACHE = [
    './', 'index.html', 'css/styles.css', 'manifest.webmanifest',
    'js/config.js', 'js/precache.js', 'js/i18n.js', 'js/engine.js', 'js/worker.js', 'js/scanguard.js', 'js/trust.js',
    'js/pdf-lite.js', 'js/assistant.js', 'js/app.js', 'js/home.js',
    'model/model.json', 'model/model.bin',
    'samples/sample-glioma.jpg', 'samples/sample-meningioma.jpg', 'samples/sample-pituitary.jpg', 'samples/sample-notumor.jpg',
    'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'
  ];
})(typeof self !== 'undefined' ? self : this);
