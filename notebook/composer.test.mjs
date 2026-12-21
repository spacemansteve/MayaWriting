import assert from "node:assert/strict";
import { Composer } from "./composer.ts";
import { decode, encode, parseOne, describe, signs } from "./codec.ts";
import { matches } from "./layout.ts";
function type(text) {
  const c = new Composer();
  c.type(text);
  return c;
}
const fixtures = [
  ["ba", "ba", "e001"],
  ["ka", "ka", "15504"],
  ["ka#2", "ka_square", "1564a"],
  ["ba_la", "H(ba,la)", "e001 156f0 e023"],
  ["ba|la", "V(ba,la)", "e001 156f1 e023"],
  ["ba|la_ma", "H(V(ba,la),ma)", "e001 156f1 e023 156f0 15650"],
  ["(ba_la)|ma", "V(H(ba,la),ma)", "156fc e001 156f0 e023 156fd 156f1 15650"],
  ["ba_la|ma", "H(ba,V(la,ma))", "e001 156f0 e023 156f1 15650"],
  ["ba:1_la", "H(ba,la)", "e001 156fe 156f0 e023"],
  ["bu/1", "bu", "15534 156f5"],
  ["bu/m", "bu", "15534 156f8"],
  ["TUUN", "ku", "15559"],
  ["CHIIT", "lo", "15537"],
  ["19", "num19", "1d2f3"],
];
for (const [text, tree, hex] of fixtures) {
  const c = type(text);
  assert.equal(c.winner?.tree, tree, text);
  assert.equal(
    c.raw,
    String.fromCodePoint(...hex.split(" ").map((x) => parseInt(x, 16))),
    text,
  );
  const reopened = new Composer(c.raw);
  assert.equal(reopened.raw, c.raw);
  assert.equal(reopened.winner.raw, c.raw);
  assert.equal(describe(parseOne(decode(c.raw))), tree);
}
for (const s of signs.values())
  assert.equal(new Composer(encode([s.id])).raw, encode([s.id]));
for (const s of [
  "b",
  "ch",
  "tz’",
  "zz",
  "ba|",
  "ba||",
  "(ba",
  "ba:",
  "ba/",
  "ba+",
  "ba@",
  "ba#2",
  "AJAW",
  "ba/2:2_la",
  "(ba)|",
])
  assert.equal(type(s).valid, false, s);
for (const s of ["tz'a", "ch'o", "k'u"])
  assert.equal(type(s).raw, type(s.replace("'", "’")).raw);
const c = type("ba|la_ma");
for (const step of ["ba | la _", "ba | la", "ba |", "ba", ""]) {
  c.back();
  assert.equal(c.notation, step);
}
for (let i = 0; i < 5; i++) c.redo();
assert.equal(c.raw, type("ba|la_ma").raw);
const manual = new Composer();
manual.explicit = true;
manual.type("bala");
assert(!manual.valid);
manual.select(0);
manual.insert("hj");
assert.equal(manual.raw, type("ba_la").raw);
const auto = type("balama");
assert.equal(auto.options.length, 10);
assert.equal(matches(["ba", "la", "ma"])[0].name, "301");
assert.equal(matches(["pa", "pa"])[0].name, "203");
assert.equal(auto.raw, type("ba_la|ma").raw);
assert.equal(type("ba_lama").raw, auto.raw);
assert.equal(type("ba|lama").raw, c.raw);
assert.equal(type("(ba_la)ma").raw, type("(ba_la)|ma").raw);
const pinned = auto.options[1].raw;
auto.pin(1);
assert.equal(auto.raw, pinned);
auto.recompose();
assert.equal(auto.options.length, 10);
const group = type("(bu_ku):2|(tu_pu):1");
assert(group.valid);
const old = new Composer(group.raw);
old.move(1);
old.move(1);
old.type("ka#2");
assert.equal(old.raw, group.raw.replace(encode(["ku"]), encode(["ka_square"])));
const broken = encode(["ba", "hj"]);
assert.equal(new Composer(broken).raw, broken);
for (const text of ["balama", "ba_lama", "ba|lama", "bakamalatu", "ba:1lama"])
  for (const o of type(text).options)
    assert.equal(describe(parseOne(decode(o.raw))), o.tree);
console.log(
  "Composer fixtures, app templates, identities, corrections and constraints passed",
);

const pair = type("bala");
assert.equal(pair.options.length, 6);
assert.equal(pair.winner.name, "Left affix");
for (const [i, pattern] of [
  "ba C1 hj la C2",
  "ba C1 vj la C2",
  "ba C2 hj la C1",
  "ba C2 vj la C1",
  "ba hj la",
  "ba vj la",
].entries()) {
  const session = type("bala");
  session.pin(i);
  assert.equal(session.raw, encode(pattern.split(" ")));
  const reopened = new Composer(session.raw);
  assert.equal(reopened.raw, session.raw);
  assert.equal(reopened.options.length, 6);
}
assert.equal(type("ba:1_la").winner.name, "Custom");
assert(!type("ba_la|").valid);
for (const choice of type("balama").options) {
  const reopened = new Composer(choice.raw);
  assert.equal(reopened.raw, choice.raw);
  assert.equal(reopened.options.length, 10);
  assert.deepEqual(
    parseOne(decode(choice.raw)).signs.map((s) => s.id),
    ["ba", "la", "ma"],
  );
}
