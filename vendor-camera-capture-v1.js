(function () {
  'use strict';

  function enableVendorCamera(root) {
    var nodes = [];
    if (root && root.nodeType === 1 && root.matches('input[type="file"]')) nodes.push(root);
    if (root && root.querySelectorAll) nodes = nodes.concat(Array.prototype.slice.call(root.querySelectorAll('input[type="file"]')));
    nodes.forEach(function (input) {
      var accept = String(input.getAttribute('accept') || '').toLowerCase();
      var isProductPhoto = input.id === 'dbestProductImageFile' || input.name === 'imageFile' || accept.indexOf('image/') >= 0;
      if (isProductPhoto) input.setAttribute('capture', 'environment');
    });
  }

  enableVendorCamera(document);
  if (window.MutationObserver && document.documentElement) {
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        Array.prototype.forEach.call(record.addedNodes, enableVendorCamera);
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
