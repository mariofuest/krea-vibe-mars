// Draws the Bahn-Bingo app icon (same design as assets/icon.svg) as PNG files.
// Needed because iOS only accepts PNG home-screen icons. No npm needed.
// Run from the repo root:  node tools/make-icons.js

var fs = require("fs");
var zlib = require("zlib");

// Icon design in a 512x512 coordinate space: [x, y, w, h, radius, colour]
var RECTS = [
  [0, 0, 512, 512, 96, "#E4261B"],
  [72, 72, 368, 368, 36, "#14181E"]
];
var GRID_X = [100, 186, 272, 358], GRID_Y = [100, 186, 272, 358];
GRID_Y.forEach(function (y, r) {
  GRID_X.forEach(function (x, c) {
    var w = c === 3 ? 54 : 70, h = r === 3 ? 54 : 70;
    var col = "#2A313B";
    if (r === 1 && c === 1) col = "#19A6B5";
    if (r === 2 && c === 2) col = "#FFD21F";
    RECTS.push([x, y, w, h, 10, col]);
  });
});

function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }

function inside(px, py, r) {
  var x = r[0], y = r[1], w = r[2], h = r[3], rad = r[4];
  if (px < x || py < y || px > x + w || py > y + h) return false;
  var cx = Math.min(Math.max(px, x + rad), x + w - rad);
  var cy = Math.min(Math.max(py, y + rad), y + h - rad);
  var dx = px - cx, dy = py - cy;
  return dx * dx + dy * dy <= rad * rad;
}

// opaque: fill corners with the red too (iOS rounds corners itself and dislikes transparency)
function render(size, opaque) {
  var SS = 4; // supersampling for smooth edges
  var data = Buffer.alloc(size * size * 4);
  var scale = 512 / size;
  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      var acc = [0, 0, 0, 0];
      for (var sy = 0; sy < SS; sy++) for (var sx = 0; sx < SS; sx++) {
        var px = (x + (sx + 0.5) / SS) * scale, py = (y + (sy + 0.5) / SS) * scale;
        var col = null;
        for (var i = 0; i < RECTS.length; i++) {
          var r = RECTS[i];
          if (i === 0 && opaque) { col = r[5]; continue; }
          if (inside(px, py, r)) col = r[5];
        }
        if (col) { var c = hex(col); acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 255; }
      }
      var n = SS * SS, o = (y * size + x) * 4;
      var a = acc[3] / n;
      data[o] = a ? Math.round(acc[0] / (acc[3] / 255)) : 0;
      data[o + 1] = a ? Math.round(acc[1] / (acc[3] / 255)) : 0;
      data[o + 2] = a ? Math.round(acc[2] / (acc[3] / 255)) : 0;
      data[o + 3] = Math.round(a);
    }
  }
  return data;
}

// --- minimal PNG encoder ---
var CRC_TABLE = (function () {
  var t = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  var c = 0xffffffff;
  for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, body) {
  var len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  var tb = Buffer.from(type, "ascii");
  var crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tb, body])));
  return Buffer.concat([len, tb, body, crc]);
}
function png(size, rgba) {
  var ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  var raw = Buffer.alloc(size * (size * 4 + 1));
  for (var y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

[
  ["assets/icon-180.png", 180, true],    // apple-touch-icon
  ["assets/icon-192.png", 192, false],
  ["assets/icon-512.png", 512, false],
  ["assets/icon-maskable-512.png", 512, true]
].forEach(function (job) {
  fs.writeFileSync(job[0], png(job[1], render(job[1], job[2])));
  console.log("wrote " + job[0]);
});
