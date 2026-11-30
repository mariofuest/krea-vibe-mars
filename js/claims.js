// Own claims: save locally, put into the sync queue, withdraw before sync.

(function () {
  var BB = window.BB;
  var db = BB.db.db;
  var queue = BB.queue.createQueue(BB.db.queueStore);

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  // data: { period, month, fieldId, cell, type, text?, photoBlob?, run? }
  function submit(data) {
    var claim = {
      id: newId(),
      period: data.period,
      month: data.month,
      fieldId: data.fieldId,
      cell: data.cell,
      type: data.type,
      text: data.text || null,
      photoId: null,
      run: data.run || null,
      createdAt: Date.now(),
      synced: false,
      confirmed: false
    };
    // Order matters: photo and claim are stored before the queue item points at them.
    var savePhoto = Promise.resolve();
    if (data.photoBlob) {
      claim.photoId = newId();
      savePhoto = db.photos.put({ id: claim.photoId, blob: data.photoBlob });
    }
    return savePhoto.then(function () {
      return db.claims.put(claim);
    }).then(function () {
      return queue.enqueue("claim", claim.id);
    }).then(function () {
      BB.sync && BB.sync.kick();
      return claim;
    });
  }

  // all own claims of a board period (a year)
  function forPeriod(period) {
    return db.claims.where("period").equals(period).toArray();
  }

  // Only possible while it hasn't been synced yet
  function withdraw(claim) {
    if (claim.synced) return Promise.reject(new Error("Schon synchronisiert"));
    // Queue first, so a half-finished withdraw never sends a deleted claim
    return queue.removeRef(claim.id).then(function () {
      return claim.photoId ? db.photos.delete(claim.photoId) : null;
    }).then(function () {
      return db.claims.delete(claim.id);
    });
  }

  function photoUrl(photoId) {
    return db.photos.get(photoId).then(function (p) { return p ? URL.createObjectURL(p.blob) : null; });
  }

  // TEST ONLY until Phase 5 (real confirmations by colleagues)
  function simulateConfirm(claim) {
    return db.claims.update(claim.id, { confirmed: true });
  }

  BB.claims = { submit: submit, forPeriod: forPeriod, withdraw: withdraw, photoUrl: photoUrl,
    simulateConfirm: simulateConfirm, queue: queue };
})();
