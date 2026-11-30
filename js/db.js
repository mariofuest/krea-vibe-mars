// Local database on the device (IndexedDB via Dexie). Works fully offline.
//   claims: own claims   { id, month, fieldId, cell, type, text, photoId, createdAt, synced, confirmed }
//   photos: compressed photo blobs { id, blob }
//   queue:  sync queue items (see js/queue.js)
// Keep the schema open for later features (duo trips, ghost runs…): add new tables in a new db.version().

(function () {
  var BB = window.BB;
  var db = new Dexie("bahn-bingo");
  db.version(1).stores({
    claims: "id, month, fieldId",
    photos: "id",
    queue: "id, queuedAt"
  });
  // v2: the board runs per year ("period"); older claims get their year from the month
  db.version(2).stores({
    claims: "id, month, period, fieldId",
    photos: "id",
    queue: "id, queuedAt"
  }).upgrade(function (tx) {
    return tx.table("claims").toCollection().modify(function (c) {
      if (!c.period && c.month) c.period = String(c.month).slice(0, 4);
    });
  });

  // Ask the browser not to clear our data when space runs low (important on iOS)
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(function () {});
  }

  BB.db = {
    db: db,
    queueStore: {
      put: function (item) { return db.queue.put(item); },
      all: function () { return db.queue.toArray(); },
      remove: function (id) { return db.queue.delete(id); }
    }
  };
})();
