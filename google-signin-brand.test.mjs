import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {files} from './bench/runtime.mjs';

test('launcher ships the exact high-density approved Google artwork under its own origin',()=>{
  const path='/assets/icons/google-signin-light.png';
  const image=readFileSync(new URL('.'+path,import.meta.url));
  assert.equal(image.readUInt32BE(16),540);
  assert.equal(image.readUInt32BE(20),120);
  const digest='1785e04475553fcec1b63524af33ebfde36ff422008c371589a014c03bf224a4';
  assert.equal(createHash('sha256').update(image).digest('hex'),digest);
  assert.deepEqual(files.get(path),{size:12370,sha256:digest});
});

test('official sign-in artwork is the accessible name inside the existing optional button',()=>{
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  const main=html.match(/<section id="launcher-account"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(main);
  assert.match(main[0],/^<section[^>]*\bhidden>/);
  assert.match(main[1],/<button type="button" id="launcher-google-sign-in" aria-describedby="launcher-account-hint"><img src="\.\/assets\/icons\/google-signin-light\.png" alt="Sign in with Google" width="540" height="120"[^>]*><\/button>/);
  assert.doesNotMatch(main[1],/(?:src|href)="https?:/);
  assert.match(main[1],/id="launcher-account-hint"[^>]*>Optional\. You can play as a guest\./);
});
