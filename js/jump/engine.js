// Mini-game engine: a 5–10 second one-tap level in a fullscreen overlay.
// Tap / click / Space = jump (or "act"). Fail = tap to retry at once. Win = submit the run.
// Levels register themselves via BB.jump.register(id, def) in js/jump/levels.js.
//
// A level def: {
//   name, hint,
//   create(rand) -> state,
//   update(state, dt, tapped, t) -> undefined | { win: true } | { fail: "message" },
//   draw(ctx, state, t),
//   hud(state, t) -> short status text
// }

(function () {
  var BB = window.BB;
  // Scene is W x H; the canvas adds a ceiling band of TOP px above it (square-ish, bigger on phones).
  var W = 144, H = 108, GROUND = 92, TOP = 36, CANVAS_H = H + TOP;
  var GRAVITY = 560, JUMP_V = 200;
  var levels = {};

  // ---------- pixel sprites ----------
  // Rows of characters; each character is a palette key, "." is transparent.
  function sprite(rows, palette) {
    var c = document.createElement("canvas");
    c.width = rows[0].length;
    c.height = rows.length;
    var x = c.getContext("2d");
    rows.forEach(function (row, y) {
      for (var i = 0; i < row.length; i++) {
        var col = palette[row[i]];
        if (col) { x.fillStyle = col; x.fillRect(i, y, 1, 1); }
      }
    });
    return c;
  }

  var PAL = {
    h: "#3A2A22", s: "#F1C7A0", r: "#E4261B", b: "#19A6B5", B: "#11808C",
    d: "#2B3440", k: "#111418", g: "#9A6A35", w: "#FFFFFF"
  };
  var PLAYER = {
    run1: sprite([
      "..hhh...", ".hhsss..", "..ssss..", "...rr...", "..bbbb..", ".bbbbbg.",
      ".sbbbbg.", "..bbBb..", "..dddd..", "..d..d..", ".dd...d.", ".kk...kk"], PAL),
    run2: sprite([
      "..hhh...", ".hhsss..", "..ssss..", "...rr...", "..bbbb..", ".bbbbbg.",
      ".bbbbsg.", "..bbBb..", "..dddd..", "...dd...", "...dd...", "...kk..."], PAL),
    jump: sprite([
      "..hhh...", ".hhsss..", "..ssss.s", "...rr.b.", "..bbbbb.", ".bbbbbg.",
      "sbbbbbg.", "..bbBb..", "..dddd..", ".dd..dd.", ".k....k.", "........"], PAL),
    stand: sprite([
      "..hhh...", ".hhsss..", "..ssss..", "...rr...", "..bbbb..", ".bbbbbg.",
      ".sbbbbg.", "..bbBb..", "..dddd..", "..d..d..", "..d..d..", ".kk..kk."], PAL),
    push: sprite([
      "...hhh..", "..hhsss.", "...ssss.", "....rr..", "...bbbbs", "..bbbbb.",
      "..bbbbg.", "..bbBbg.", "..dddd..", "..d...dd", ".d......", "kk......"], PAL)
  };

  // ---------- shared player physics ----------
  function makePlayer(x) { return { x: x, y: GROUND, vy: 0, onGround: true, stumble: 0 }; }
  function jumpPlayer(p) {
    if (p.onGround && p.stumble <= 0) { p.vy = -JUMP_V; p.onGround = false; return true; }
    return false;
  }
  function stepPlayer(p, dt) {
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.onGround = true; }
    if (p.stumble > 0) p.stumble -= dt;
  }
  // hit box (a little smaller than the sprite, to be fair)
  function playerBox(p) { return { x: p.x + 2, y: p.y - 11, w: 4, h: 10 }; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  function drawPlayer(ctx, p, t, pose) {
    var img;
    if (pose) img = PLAYER[pose];
    else if (!p.onGround) img = PLAYER.jump;
    else img = Math.floor(t * 10) % 2 ? PLAYER.run1 : PLAYER.run2;
    if (p.stumble > 0 && Math.floor(t * 20) % 2) return; // blink while stumbling
    ctx.drawImage(img, Math.round(p.x), Math.round(p.y - 12));
  }

  // ---------- shared scenery ----------
  function drawStation(ctx, scroll) {
    ctx.fillStyle = "#1B2430"; ctx.fillRect(0, 0, W, H);                 // hall
    ctx.fillStyle = "#232F3D";                                              // roof beams
    for (var i = -1; i < 8; i++) {
      var x = Math.round(i * 32 - (scroll * 0.3) % 32);
      ctx.fillRect(x, 0, 3, 40);
    }
    ctx.fillStyle = "#596370"; ctx.fillRect(0, GROUND, W, H - GROUND);    // platform
    ctx.fillStyle = "#E8E8E8"; ctx.fillRect(0, GROUND, W, 1);              // edge line
    ctx.fillStyle = "#4B5460";
    for (var j = -1; j < 14; j++) {
      ctx.fillRect(Math.round(j * 16 - scroll % 16), GROUND + 6, 8, 1);    // floor tiles
    }
  }

  // A fantasy train car (not modelled on any real vehicle)
  function drawCar(ctx, x, y, w, opts) {
    opts = opts || {};
    x = Math.round(x);
    ctx.fillStyle = "#C9D1D9"; ctx.fillRect(x, y, w, 40);
    ctx.fillStyle = "#AEB7C1"; ctx.fillRect(x, y + 36, w, 4);
    ctx.fillStyle = "#19A6B5"; ctx.fillRect(x, y + 26, w, 3);                // turquoise band
    ctx.fillStyle = "#24303C";
    for (var wx = x + 6; wx < x + w - 10; wx += 14) ctx.fillRect(wx, y + 8, 10, 10);
    if (opts.door != null) {
      var dx = Math.round(x + opts.door);
      ctx.fillStyle = "#8C97A3"; ctx.fillRect(dx, y + 6, 10, 30);
      ctx.fillStyle = opts.doorOpen ? "#0F151B" : "#E4261B"; ctx.fillRect(dx + 1, y + 7, 8, 28);
    }
    ctx.fillStyle = "#11161C";
    ctx.fillRect(x + 6, y + 40, 6, 3); ctx.fillRect(x + w - 12, y + 40, 6, 3); // wheels
  }

  // ---------- overlay + loop ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function play(levelId) {
    var def = levels[levelId];
    if (!def) return Promise.resolve(null);

    return new Promise(function (resolve) {
      var ov = el("div", "jump-overlay");
      ov.setAttribute("role", "dialog");
      ov.setAttribute("aria-label", "Mini-Spiel " + def.name);

      var head = el("div", "jump-head");
      head.appendChild(el("span", "jump-title", def.name));
      var close = el("button", "jump-close", "×");
      close.type = "button";
      close.setAttribute("aria-label", "Abbrechen");
      head.appendChild(close);

      var canvas = el("canvas", "jump-canvas");
      canvas.width = W; canvas.height = CANVAS_H;
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;

      var hud = el("div", "jump-hud", "");
      var status = el("div", "jump-status", def.hint);
      var tapHint = el("div", "jump-tap", "Tippen zum Start");
      var actions = el("div", "jump-actions");
      actions.hidden = true;

      ov.appendChild(head);
      ov.appendChild(canvas);
      ov.appendChild(hud);
      ov.appendChild(status);
      ov.appendChild(tapHint);
      ov.appendChild(actions);
      document.body.appendChild(ov);
      document.body.classList.add("no-scroll");

      var mode = "ready";   // ready | play | fail | win
      var state = null, t = 0, attempts = 0, seed = 0, tapped = false, lockUntil = 0, raf = 0, last = 0;
      var preview = def.create(BB.rng.create(1));

      function start() {
        attempts++;
        seed = (Date.now() ^ (attempts * 2654435761)) >>> 0;
        state = def.create(BB.rng.create(seed));
        t = 0;
        tapped = false;
        mode = "play";
        status.textContent = def.hint;
        tapHint.textContent = "";
        actions.hidden = true;
      }

      function finish(run) {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
        document.body.classList.remove("no-scroll");
        ov.remove();
        resolve(run);
      }

      function onTap() {
        var now = performance.now();
        if (now < lockUntil) return;
        if (mode === "ready" || mode === "fail") start();
        else if (mode === "play") tapped = true;
      }
      ov.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        e.preventDefault();
        onTap();
      });
      function onKey(e) {
        if (e.key === " " || e.key === "ArrowUp" || e.key === "Enter") { e.preventDefault(); onTap(); }
        if (e.key === "Escape") finish(null);
      }
      window.addEventListener("keydown", onKey);
      close.addEventListener("click", function () { finish(null); });

      function showWin() {
        var ms = Math.round(t * 1000);
        mode = "win";
        status.textContent = "Geschafft in " + (ms / 1000).toFixed(1) + " s" + (attempts > 1 ? " (Versuch " + attempts + ")" : "") + "!";
        tapHint.textContent = "";
        actions.textContent = "";
        var ok = el("button", "btn btn-primary", "Feld einreichen");
        ok.type = "button";
        ok.addEventListener("click", function () {
          finish({ level: levelId, ms: ms, attempts: attempts, seed: seed });
        });
        var again = el("button", "btn btn-ghost jump-again", "Nochmal für eine bessere Zeit");
        again.type = "button";
        again.addEventListener("click", function () { attempts = 0; start(); });
        actions.appendChild(ok);
        actions.appendChild(again);
        actions.hidden = false;
      }

      function frame(now) {
        var dt = Math.min(0.034, (now - (last || now)) / 1000);
        last = now;
        if (mode === "play") {
          t += dt;
          var r = def.update(state, dt, tapped, t);
          tapped = false;
          if (r && r.fail) {
            mode = "fail";
            status.textContent = r.fail;
            tapHint.textContent = "Tippen = sofort nochmal";
            lockUntil = performance.now() + 350;   // avoid an accidental instant retry
          } else if (r && r.win) {
            showWin();
          }
        }
        // ceiling band above the scene (the canvas is taller than the scene, so things look bigger on phones)
        ctx.fillStyle = "#151C25"; ctx.fillRect(0, 0, W, TOP);
        ctx.fillStyle = "#F2E6B8";
        for (var lx = 12; lx < W; lx += 40) ctx.fillRect(lx, TOP - 6, 14, 2);   // lamps
        ctx.save();
        ctx.translate(0, TOP);
        if (state) {
          def.draw(ctx, state, t);
          hud.textContent = def.hud(state, t) || "";
        } else {
          def.draw(ctx, preview, 0);   // still picture before the first start
        }
        ctx.restore();
        if (mode === "fail") { ctx.fillStyle = "rgba(228,38,27,0.25)"; ctx.fillRect(0, 0, W, CANVAS_H); }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    });
  }

  BB.jump = {
    play: play,
    register: function (id, def) { levels[id] = def; },
    has: function (id) { return !!levels[id]; },
    level: function (id) { return levels[id]; },   // for automated checks
    util: {
      W: W, H: H, GROUND: GROUND, PAL: PAL, sprite: sprite,
      makePlayer: makePlayer, jumpPlayer: jumpPlayer, stepPlayer: stepPlayer,
      playerBox: playerBox, overlap: overlap, drawPlayer: drawPlayer,
      drawStation: drawStation, drawCar: drawCar
    }
  };
})();
