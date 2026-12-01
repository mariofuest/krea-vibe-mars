// Mini-game engine: a 5–10 second one-hand level in a fullscreen overlay, drawn in sketch style.
// Input: tap / click / Space. Levels get `tap` = null (no tap this frame) or { x, y } in scene
// coordinates (x/y are null when the tap was outside the picture or via keyboard).
// Fail = tap to retry at once. Win = submit the run.
// Levels register via BB.jump.register(id, def) (files js/jump/level-*.js).
//
// A level def: {
//   name, hint,
//   create(rand) -> state,
//   update(state, dt, tap, t, input) -> undefined | { win: true } | { fail: "message" },
//     input (for swipe / drag games): { down, pos, pressed, released, segs }
//       down: finger/mouse is pressed; pos: current position; pressed / released: this frame only;
//       segs: swipe line pieces since last frame [{x1,y1,x2,y2}] (all in scene coordinates)
//   draw(ctx, state, t),          // scene is S x S (360 x 360)
//   hud(state, t) -> short status text
// }

(function () {
  var BB = window.BB;
  var S = 360, GROUND = 300;
  var GRAVITY = 1700, JUMP_V = 640, DOUBLE_V = 560;
  var levels = {};

  // ---------- shared runner physics ----------
  function makePlayer(x, y) {
    return { x: x, y: y == null ? GROUND : y, vy: 0, onGround: true, stumble: 0, jumps: 0 };
  }
  // allowDouble: second jump in the air
  function jumpPlayer(p, allowDouble) {
    if (p.stumble > 0) return false;
    if (p.onGround) { p.vy = -JUMP_V; p.onGround = false; p.jumps = 1; return true; }
    if (allowDouble && p.jumps === 1) { p.vy = -DOUBLE_V; p.jumps = 2; return true; }
    return false;
  }
  // floorY optional: height of the ground under the player (for platforms); null = no floor (gap)
  function stepPlayer(p, dt, floorY) {
    var fy = floorY === undefined ? GROUND : floorY;
    var prevY = p.y;
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;
    if (fy !== null && p.vy >= 0 && p.y >= fy && prevY <= fy + 2) {
      p.y = fy; p.vy = 0; p.onGround = true; p.jumps = 0;
    } else {
      p.onGround = false;
    }
    if (p.stumble > 0) p.stumble -= dt;
  }
  function playerBox(p) { return { x: p.x - 7, y: p.y - 46, w: 14, h: 44 }; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  function drawPlayer(ctx, p, t, pose, flip) {
    if (p.stumble > 0 && Math.floor(t * 16) % 2) return;   // blink while stumbling
    // the player looks like the character chosen in the profile
    var look = BB.avatars ? BB.avatars.current().look : null;
    BB.sketch.stickman(ctx, p.x, p.y, {
      t: t, pose: pose || (p.onGround ? "run" : "jump"), scarf: BB.sketch.C.red,
      bag: BB.sketch.C.teal, seed: 21 + Math.floor(t * 7) * 31, flip: flip, look: look
    });
  }

  // ---------- overlay + loop ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // opts.practice: just for fun (button says "Fertig" instead of "Feld einreichen")
  function play(levelId, opts) {
    var def = levels[levelId];
    if (!def) return Promise.resolve(null);
    // make sure the handwriting fonts are ready for canvas text
    var fontsReady = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load("20px 'Patrick Hand'"), document.fonts.load("700 20px Caveat")]).catch(function () {})
      : Promise.resolve();
    return fontsReady.then(function () { return run(levelId, def, opts || {}); });
  }

  function buzz(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

  function run(levelId, def, opts) {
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
      var dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = S * dpr; canvas.height = S * dpr;
      var ctx = canvas.getContext("2d");
      var scale = dpr;
      // Make the drawing buffer exactly as big as the canvas appears on screen, so no browser has
      // to stretch it (Firefox showed it unscaled and cut off). Also keeps the lines sharp.
      function fit() {
        var cssW = canvas.clientWidth;
        if (!cssW) return;
        var ratio = Math.min(3, window.devicePixelRatio || 1);
        var px = Math.round(cssW * ratio);
        if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
        scale = px / S;
      }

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
      var state = null, t = 0, attempts = 0, seed = 0, tap = null, lockUntil = 0, raf = 0, last = 0;
      var preview = def.create(BB.rng.create(1));
      // developer helper: lets an autopilot (demo video, browser checks) read the running game
      BB.jump.current = function () { return { level: levelId, state: state, mode: mode, canvas: canvas }; };
      var input = { down: false, pos: null, pressed: null, released: null, segs: [] };
      function scenePos(e) {
        var r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width * S, y: (e.clientY - r.top) / r.height * S };
      }

      function start() {
        attempts++;
        seed = (Date.now() ^ (attempts * 2654435761)) >>> 0;
        state = def.create(BB.rng.create(seed));
        t = 0;
        tap = null;
        input = { down: false, pos: null, pressed: null, released: null, segs: [] };
        mode = "play";
        status.textContent = def.hint;
        tapHint.textContent = "";
        actions.hidden = true;
      }

      function finish(result) {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
        document.body.classList.remove("no-scroll");
        ov.remove();
        resolve(result);
      }

      function onTap(pos) {
        var now = performance.now();
        if (now < lockUntil) return;
        if (mode === "ready" || mode === "fail") start();
        else if (mode === "play") tap = pos || { x: null, y: null };
      }
      ov.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        e.preventDefault();
        var pos = null;
        if (e.target === canvas) {
          pos = scenePos(e);
          if (mode === "play") {
            input.down = true; input.pos = pos; input.pressed = pos;
            try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
          }
        }
        onTap(pos);
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!input.down) return;
        var p = scenePos(e);
        input.segs.push({ x1: input.pos.x, y1: input.pos.y, x2: p.x, y2: p.y });
        input.pos = p;
      });
      function release(e) {
        if (!input.down) return;
        input.down = false;
        input.released = e && e.clientX != null ? scenePos(e) : input.pos;
      }
      canvas.addEventListener("pointerup", release);
      canvas.addEventListener("pointercancel", release);
      function onKey(e) {
        if (e.key === " " || e.key === "ArrowUp" || e.key === "Enter") { e.preventDefault(); onTap(null); }
        if (e.key === "Escape") finish(null);
      }
      window.addEventListener("keydown", onKey);
      close.addEventListener("click", function () { finish(null); });

      function showWin() {
        var ms = Math.round(t * 1000);
        mode = "win";
        status.textContent = def.winText ? def.winText(state, ms, attempts)
          : "Geschafft in " + (ms / 1000).toFixed(1) + " s" + (attempts > 1 ? " (Versuch " + attempts + ")" : "") + "!";
        tapHint.textContent = "";
        actions.textContent = "";
        var ok = el("button", "btn btn-primary", opts.practice ? "Fertig" : "Feld einreichen");
        ok.type = "button";
        ok.addEventListener("click", function () {
          var result = { level: levelId, ms: ms, attempts: attempts, seed: seed };
          if (def.score) result.score = def.score(state);   // e.g. { taps: 7 }
          finish(result);
        });
        var again = el("button", "btn btn-ghost", "Nochmal für eine bessere Zeit");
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
          var r = def.update(state, dt, tap, t, input);
          tap = null;
          input.pressed = null; input.released = null; input.segs = [];
          if (r && r.fail) {
            buzz(120);
            mode = "fail";
            status.textContent = r.fail;
            tapHint.textContent = "Tippen = sofort nochmal";
            lockUntil = performance.now() + 350;   // avoid an accidental instant retry
          } else if (r && r.win) {
            buzz([40, 60, 40]);
            showWin();
          }
        }
        fit();
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        def.draw(ctx, state || preview, state ? t : now / 1000);
        if (state) hud.textContent = def.hud(state, t) || "";
        if (mode === "fail") {
          ctx.fillStyle = "rgba(228,38,27,0.12)";
          ctx.fillRect(0, 0, S, S);
          BB.sketch.text(ctx, "Mist!", S / 2, 60, { size: 56, title: true, bold: true, color: BB.sketch.C.red, rotate: -0.08 });
        }
        if (mode === "win") {
          BB.sketch.text(ctx, "Geschafft!", S / 2, 60, { size: 56, title: true, bold: true, color: BB.sketch.C.tealDark, rotate: -0.06 });
        }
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
      S: S, GROUND: GROUND, GRAVITY: GRAVITY, JUMP_V: JUMP_V,
      makePlayer: makePlayer, jumpPlayer: jumpPlayer, stepPlayer: stepPlayer,
      playerBox: playerBox, overlap: overlap, drawPlayer: drawPlayer
    }
  };
})();
