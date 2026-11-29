// Photo proof: shrink to max 1280 px and about 300 KB, as JPEG.
// Re-drawing on a canvas drops all EXIF metadata (including GPS) automatically.

(function () {
  var BB = window.BB;
  var MAX_SIDE = 1280;
  var MAX_BYTES = 300 * 1024;

  function loadImage(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () {
        return loadViaImg(file);
      });
    }
    return loadViaImg(file);
  }

  function loadViaImg(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Bild konnte nicht gelesen werden")); };
      img.src = url;
    });
  }

  function toBlob(canvas, quality) {
    return new Promise(function (resolve) { canvas.toBlob(resolve, "image/jpeg", quality); });
  }

  function compress(file) {
    return loadImage(file).then(function (img) {
      var w = img.width, h = img.height;
      var scale = Math.min(1, MAX_SIDE / Math.max(w, h));
      var canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      if (img.close) img.close();

      var quality = 0.82;
      function attempt() {
        return toBlob(canvas, quality).then(function (blob) {
          if (blob.size <= MAX_BYTES || quality <= 0.4) return blob;
          quality -= 0.1;
          // still too big at low quality: also shrink the picture
          if (quality < 0.55) {
            var c2 = document.createElement("canvas");
            c2.width = Math.round(canvas.width * 0.8);
            c2.height = Math.round(canvas.height * 0.8);
            c2.getContext("2d").drawImage(canvas, 0, 0, c2.width, c2.height);
            canvas = c2;
          }
          return attempt();
        });
      }
      return attempt();
    });
  }

  BB.photo = { compress: compress, MAX_BYTES: MAX_BYTES };
})();
