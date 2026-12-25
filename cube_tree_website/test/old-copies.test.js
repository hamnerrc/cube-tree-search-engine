// Links, files and codes made before the larger store: read as they were, with it and without it:  node test/old-copies.test.js
'use strict';
const assert = require('assert'), path = require('path'), J = f => require(path.join(__dirname, '../js', f));
const { fakeIDB, fakeStorage } = require('./fake-idb.js'), { createProfileStore } = J('profile.js'), { Records } = J('records.js'), { ProfileCopy } = J('profile-copy.js');
const LINK = '#profile=1nVRLbtswEL2KMRtvCIdyUifhLmiQVYAWKbKp6QUtjSXCFKmQlJ1C0Il6jF6sGEr-JE02FSCIHL3P8IlUBzsQGYOgdliAyK6_cLqyjHPOoPFuow2C6KDVBQho6vVriPiy5zyLL8DAqhpBwE_35zcwCKh8XqEHwRnkHlXE4i6eZP' +
  'k8yTq7dsoXZBh9iwyUDXv0gXxCg6mRjEHujGupuoR9pSPCqqeWcJOAscJkbXRZRSANXf8YyQzKyoV4kK8xep2DgBBrYNConIhub6nlqPNt8oY2tMrQe6OoCgLWRuVb6BkoUybTWmkLousZbC3xRQfOmItscOoZGFTealsOoAb9nRnHA7wnsU' +
  'g8ZUoxco_xXHLOCVGoqAiTt2uMHnFW6RCd_wUClp2EKM84C4pUQsi9qtcGJQgJj5N7CUxCxNeYCvfTyeM0lSpli1SaVxJ69l7t6gO1p8nzW7Xn6eRpOrm4mOTehfCvLJMUeeWGyteHb98Hvo6j4kb7EFPNY2gNqd7Obq77FbDTmktn6TN1Eh' +
  '7OO7ymjM5xhdfGDMAdAZNqEySI5fLIuhnWlQJPxmOfIfeIVgLjsxuWza4Y0Z_SfE73ip00bk8a80R2n2jwTzXoWP1fHysCRRVpXd1Ao-coREMrQcyZBIM7NGMQRYun7BYH97XKt5LOKH2TGlNU2WzBstmCbNx2qLCMZsqUwy6Q0Pfjog_O85' +
  'NzdubM3zsfsxudF-fOZ5b8I0PjHHE6Gqt2I4dTJKHWr1gcXqTfwtBN7lpLO-oyxeqaYcvV2iIJQt__BQ';
const CODE = 'eyJ2IjoxLCJzYXZlZCI6MTc1MDAwMDAxMTAwMCwicHJvZmlsZSI6eyJ1aWQiOiJwbWJ4c3RlcXcwMDF0cSIsIm5hbWUiOiJab8OrIiwic2VhcmNoZXIiOjAsImNyZWF0ZWRBdCI6MTc1MDAwMDAwMjAwMCwib25ib2FyZGVkIjp0cnVlLCJh' +
  'bnN3ZXJzIjp7InNwZWVkIjoxMSwiY29sb3VycyI6WyJ3aGl0ZSJdfSwicHJlZnMiOnsidGhlbWUiOiJsaWdodCIsImFuaW1TcGVlZCI6MSwiZ2hvc3QiOnRydWUsIm1ldHJpYyI6InN0bSIsInBhY2UiOiJvd24iLCJzdGlja2VycyI6InVz' +
  'dWFsIiwicGxhc3RpYyI6ImJsYWNrIn0sImFsZ3MiOnsibWFpbiI6e30sImtub3duIjp7Im9sbC8xIjp0cnVlfSwibGVhcm5pbmciOnt9LCJwZXJBbGciOnt9LCJvd24iOnt9fSwiYXQiOnsiYWxnOm9sbC8xIjoxNzUwMDAwMDAzMDAwfX0s' +
  'ImRhdGEiOnsiY3ViZXRyZWUuaGlzdG9yeSI6Ilt7XCJ0XCI6MTc1MDAwMDAwNjAwMCxcInNjcmFtYmxlXCI6XCJMIERcIixcInRleHRcIjpcIkQnIEwnXCIsXCJoYW5kXCI6XCIyaFwifSx7XCJ0XCI6MTc1MDAwMDAwNDAwMCxcInNjcmFt' +
  'YmxlXCI6XCJSIFVcIixcInRleHRcIjpcIlUnIFInIC8vIGNyb3NzXCIsXCJoYW5kXCI6XCIyaFwiLFwibWV0aG9kXCI6XCJDRk9QXCIsXCJ0aXRsZVwiOlwiZmlyc3RcIixcInJlc3VsdFwiOjkuODd9XSIsImN1YmV0cmVlLmdvbmUiOiJ7' +
  'XCJGXCI6MTc1MDAwMDAwNzAwMH0iLCJjdWJldHJlZS5kcmlsbCI6IntcInZcIjoxLFwicmVwc1wiOltbMTc1MDAwMDAwODAwMCxcIm9sbC8xXCIsXCIyaFwiLFwic2NyZWVuXCIsMC44LDEuNCwxLFwiUlwiLDAuMiwwLjJdLFsxNzUwMDAw' +
  'MDA5MDAwLFwib2xsLzJcIixcIm9oXCIsXCJzY3JlZW5cIiwwLjgsMS40LDAsXCJSXCIsMC4yLDAuMl0sWzE3NTAwMDAwMTAwMDAsXCJvbGwvMVwiLFwiMmhcIixcInNjcmVlblwiLDAuOCwxLjQsMSxcIlJcIiwwLjIsMC4yXV0sXCJzdGF0' +
  'c1wiOntcIjJoXCI6e1wib2xsLzFcIjp7XCJuXCI6MixcImxldmVsXCI6MSxcImR1ZVwiOjE3NTAwMDA2MTAwMDAsXCJiYWNrXCI6MCxcInRpbWVzXCI6WzEuNiwxLjZdLFwib2tzXCI6WzEsMV0sXCJhbGdcIjpcIlJcIn19LFwib2hcIjp7' +
  'XCJvbGwvMlwiOntcIm5cIjoxLFwibGV2ZWxcIjowLFwiZHVlXCI6MTc1MDAwMDAwOTAwMCxcImJhY2tcIjo2LFwidGltZXNcIjpbXSxcIm9rc1wiOlswXSxcImFsZ1wiOlwiUlwifX0sXCJsb29rXCI6e30sXCJhdWZcIjp7fX0sXCJtaXhl' +
  'ZFwiOnt9LFwicHJlZnNcIjp7XCJjb3VudFwiOjMsXCJzY29wZVwiOlwibWluZVwifX0ifX0=';
const DATA = {"cubetree.history":[{t: 1750000006000,scramble: "L D",text: "D' L'",hand: "2h"},{t: 1750000004000,scramble: "R U",text: "U' R' // cross",hand: "2h",method: "CFOP",title: "first",result: 9.87}],"cubetree.gone":{F: 1750000007000},"cubetree.drill":{v: 1,reps: [[1750000008000,"oll/1","2h","screen",0.8,1.4,1,"R",0.2,0.2],[1750000009000,"oll/2","oh","screen",0.8,1.4,0,"R",0.2,0.2],[1750000010000,"oll/1","2h","screen",0.8,1.4,1,"R",0.2,0.2]],stats: {"2h":{"oll/1":{n: 2,level: 1,due: 1750000610000,back: 0,times: [1.6,1.6],oks: [1,1],alg: "R"}},oh: {"oll/2":{n: 1,level: 0,due: 1750000009000,back: 6,times: [],oks: [0],alg: "R"}},look: {},auf: {}},mixed: {},prefs: {count: 3,scope: "mine"}}};
(async () => {
  for (const text of [LINK, `https://site.test/index.html${LINK}`, `${LINK.slice(0, 60)}\n${LINK.slice(60)}\n`, CODE]) for (const F of [null, fakeIDB()]) {
    const b = await ProfileCopy.unpack(text), small = fakeStorage().tab(() => null), profiles = createProfileStore(small), r = Records.create({ small, idb: F && F.idb, Range: F && F.Range, profiles, patience: 1e8 });
    assert.ok(b && b.profile, 'read'); const p = await r.restore(b); assert.strictEqual(await r.start(), F ? 'big' : 'old');
    const back = await r.bundle(p.id); assert.strictEqual(back.profile.name, 'Zoë'); assert.deepStrictEqual(back.profile.algs.known, { 'oll/1': true });
    for (const [k, v] of Object.entries(DATA)) assert.deepStrictEqual(JSON.parse(back.data[k]), v, k);
    // merged into itself: nothing new
    assert.ok(Object.values(ProfileCopy.merge(back, b).changes).every(n => !n));
  }
  console.log('old links, files and codes are read as before');
  process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
