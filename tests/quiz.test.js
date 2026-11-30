var test = require("node:test");
var assert = require("node:assert");
var quiz = require("../js/quiz-data.js");

test("quiz has 40 questions", function () {
  assert.strictEqual(quiz.length, 40);
});

test("every question: 4 different options, a valid answer, an explanation", function () {
  quiz.forEach(function (q, i) {
    var tag = "#" + (i + 1) + " " + q.q;
    assert.ok(q.kind === "schaetzen" || q.kind === "wissen", tag);
    assert.strictEqual(q.options.length, 4, tag);
    assert.strictEqual(new Set(q.options).size, 4, "duplicate options: " + tag);
    assert.ok(q.answer >= 0 && q.answer < 4, tag);
    assert.ok(q.explain && q.explain.length > 10, "explanation missing: " + tag);
    assert.ok(q.q.slice(-1) === "?", "question should end with ?: " + tag);
  });
});

test("questions stand alone (4 random ones per round)", function () {
  quiz.forEach(function (q) {
    assert.ok(!/\b(dieser|diese|diesen|vorige|oben)\b/i.test(q.q.replace(/dieser kurzen/, "")), "refers to another question: " + q.q);
  });
  assert.strictEqual(new Set(quiz.map(function (q) { return q.q; })).size, quiz.length, "duplicate questions");
});
