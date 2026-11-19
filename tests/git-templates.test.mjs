import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ROOT,readJSON,walk} from '../scripts/lib/source.mjs';
import {render} from '../scripts/lib/render.mjs';
import {checkCommitMessage} from '../scripts/check-commit-message.mjs';

test('CLI render ships shared Git templates unchanged for both hosts',()=>{
  for(const host of ['codex','claude']) {
    const {files}=render(['core'],[host]);
    for(const name of ['pull_request_template.md','gitmessage']) {
      assert.deepEqual(files.get(`.fridaynight/templates/git/${name}`).data,fs.readFileSync(path.join(ROOT,'templates/git',name)));
    }
  }
});

test('commit template contains only comments and has no commit header',()=>{
  const message=fs.readFileSync(path.join(ROOT,'templates/git/gitmessage'),'utf8');
  for(const line of message.split(/\r?\n/))if(line.trim())assert.ok(line.startsWith('#'),line);
  assert.deepEqual(checkCommitMessage(message),['Use type(scope): subject or type: subject.']);
});

test('commit template types match the configured conventional commit types',()=>{
  const message=fs.readFileSync(path.join(ROOT,'templates/git/gitmessage'),'utf8');
  const types=message.match(/^# Types: (.+)$/m);
  assert.ok(types,'commit template must list supported types');
  assert.deepEqual(new Set(types[1].split(/\s+/)),new Set(readJSON(path.join(ROOT,'.commitlintrc.json')).rules['type-enum'][2]));
});

test('shared Git templates contain no agent attribution',()=>{
  for(const file of walk(path.join(ROOT,'templates/git'))) {
    assert.doesNotMatch(fs.readFileSync(file,'utf8'),/Co-Authored-By|Generated with/i,file);
  }
});
