// Backend: Supabase login (magic link / code), profile, "Ich steige ein", sync of claims and photos,
// confirmations and comfort reactions from colleagues, "Daten löschen".
// Everything still works offline; this only adds the team part when there is network.

(function () {
  var BB = window.BB;
  var client = null, user = null;
  var listeners = [];

  if (window.supabase && BB.config && BB.config.supabaseUrl) {
    client = window.supabase.createClient(BB.config.supabaseUrl, BB.config.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  function emit() { listeners.forEach(function (fn) { try { fn(user); } catch (e) { console.error(e); } }); }

  function redirectUrl() { return location.origin + location.pathname; }

  // ---------- auth ----------
  function sendLoginLink(email) {
    return client.auth.signInWithOtp({ email: email, options: { emailRedirectTo: redirectUrl(), shouldCreateUser: true } })
      .then(function (r) { if (r.error) throw r.error; });
  }
  // the e-mail may also contain a 6-digit code (useful when the installed app can't open the link)
  function verifyCode(email, code) {
    return client.auth.verifyOtp({ email: email, token: code, type: "email" })
      .then(function (r) { if (r.error) throw r.error; });
  }
  function signOut() { return client.auth.signOut(); }

  // ---------- profile ----------
  function pushProfile() {
    if (!user) return Promise.resolve();
    var p = BB.profile.load();
    if (!p.name) return Promise.resolve();
    return client.from("profiles").upsert({ id: user.id, name: p.name, avatar: p.avatar || "pendlerin" }, { onConflict: "id" })
      .then(function (r) { if (r.error) console.warn("profile", r.error); });
  }
  function setOnTrip(on) {
    if (!user) return Promise.reject(new Error("Nicht angemeldet"));
    return client.from("profiles").update({ on_trip: !!on }).eq("id", user.id)
      .then(function (r) { if (r.error) throw r.error; });
  }
  function myProfile() {
    if (!user) return Promise.resolve(null);
    return client.from("profiles").select("*").eq("id", user.id).maybeSingle().then(function (r) { return r.data; });
  }

  // ---------- sync sender: one queue item = one claim ----------
  function sendClaim(item, extras) {
    if (!user) return Promise.reject(new Error("Nicht angemeldet"));
    var db = BB.db.db;
    return db.claims.get(item.ref).then(function (claim) {
      if (!claim) return null;                                    // withdrawn meanwhile
      var path = user.id + "/" + claim.id + ".jpg";
      var upload = Promise.resolve(null);
      if (claim.photoId) {
        upload = db.photos.get(claim.photoId).then(function (ph) {
          if (!ph) return null;
          return client.storage.from("photos").upload(path, ph.blob, { contentType: "image/jpeg", upsert: false })
            .then(function (r) {
              if (r.error && !/exist|duplicate/i.test(r.error.message || "")) throw r.error;
              return path;
            });
        });
      }
      return upload.then(function (photoPath) {
        return client.from("claims").upsert({
          id: claim.id, user_id: user.id, field_id: claim.fieldId, period: claim.period,
          month: claim.month || BB.board.monthKey(), type: claim.type,
          text_content: claim.text || null, photo_path: photoPath, run: claim.run || null,
          dead_zone_bonus: extras && extras.deadZoneBonus || 0
        }, { onConflict: "id", ignoreDuplicates: true });
      }).then(function (r) {
        // 23505 = this field was already sent from another device: fine
        if (r.error && r.error.code !== "23505") throw r.error;
        return db.claims.update(claim.id, { synced: true, deadZoneBonus: extras && extras.deadZoneBonus || 0 });
      });
    });
  }

  // ---------- my claims: confirmations from colleagues ----------
  function pullMyConfirmations() {
    if (!user) return Promise.resolve();
    return client.from("claims").select("id, confirmations(verdict), reactions(kind)").eq("user_id", user.id)
      .then(function (r) {
        if (r.error) throw r.error;
        var db = BB.db.db;
        return Promise.all((r.data || []).map(function (c) {
          var glaub = (c.confirmations || []).filter(function (x) { return x.verdict === "glaub"; }).length;
          var fake = (c.confirmations || []).filter(function (x) { return x.verdict === "fake"; }).length;
          return db.claims.update(c.id, { confirmed: glaub > 0, glaub: glaub, fake: fake, reactions: (c.reactions || []).length });
        }));
      });
  }

  // ---------- team view ----------
  function teamData() {
    if (!user) return Promise.resolve(null);
    return Promise.all([
      client.from("profiles").select("id, name, avatar, on_trip"),
      client.from("claims").select("id, user_id, field_id, period, month, type, text_content, photo_path, run, confirmations(user_id, verdict), reactions(user_id, kind), comments(user_id, body)")
        .neq("user_id", user.id).order("month", { ascending: false }).limit(40)
    ]).then(function (res) {
      if (res[0].error) throw res[0].error;
      if (res[1].error) throw res[1].error;
      return { me: user.id, profiles: res[0].data || [], claims: res[1].data || [] };
    });
  }
  function photoUrl(path) {
    return client.storage.from("photos").createSignedUrl(path, 3600).then(function (r) { return r.data ? r.data.signedUrl : null; });
  }
  function confirmClaim(claimId, verdict) {
    return client.from("confirmations").upsert({ claim_id: claimId, user_id: user.id, verdict: verdict }, { onConflict: "claim_id,user_id" })
      .then(function (r) { if (r.error) throw r.error; });
  }
  function react(claimId, kind) {
    return client.from("reactions").insert({ claim_id: claimId, user_id: user.id, kind: kind })
      .then(function (r) { if (r.error) throw r.error; });
  }
  function comment(claimId, body) {
    return client.from("comments").insert({ claim_id: claimId, user_id: user.id, body: body })
      .then(function (r) { if (r.error) throw r.error; });
  }

  // ---------- "Daten löschen" ----------
  function deleteMyData() {
    var server = user ? client.rpc("delete_my_data").then(function (r) { if (r.error) throw r.error; }) : Promise.resolve();
    return server.then(function () {
      var db = BB.db.db;
      return Promise.all([db.claims.clear(), db.photos.clear(), db.queue.clear()]);
    }).then(function () {
      try { localStorage.removeItem("bb-profile"); localStorage.removeItem("bb-best"); } catch (e) {}
      return user ? client.auth.signOut() : null;
    });
  }

  // ---------- session handling ----------
  function onUser(u) {
    var was = user && user.id;
    user = u || null;
    if (user) {
      BB.sync.setSender(sendClaim);
      pushProfile();
      pullMyConfirmations().then(function () { BB.uiBoard.reload(); }).catch(function (e) { console.warn(e); });
    } else {
      BB.sync.setSender(null);
    }
    if ((user && user.id) !== was) emit();
  }

  function init() {
    if (!client) return;
    client.auth.getSession().then(function (r) { onUser(r.data.session && r.data.session.user); });
    client.auth.onAuthStateChange(function (_event, session) { onUser(session && session.user); });
    document.addEventListener("bb-profile", pushProfile);
    // look for new confirmations now and then
    setInterval(function () {
      if (user && navigator.onLine) pullMyConfirmations().then(function () { BB.uiBoard.reload(); }).catch(function () {});
    }, 60000);
  }

  BB.backend = {
    available: function () { return !!client; },
    user: function () { return user; },
    onChange: function (fn) { listeners.push(fn); },
    init: init, sendLoginLink: sendLoginLink, verifyCode: verifyCode, signOut: signOut,
    setOnTrip: setOnTrip, myProfile: myProfile, teamData: teamData, photoUrl: photoUrl,
    confirmClaim: confirmClaim, react: react, comment: comment, pullMyConfirmations: pullMyConfirmations,
    deleteMyData: deleteMyData
  };
})();
