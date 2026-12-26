import {readFileSync, mkdirSync, writeFileSync, readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const html=readFileSync('Workshop.html','utf8')
assert.ok(html.includes('data:video/mp4;base64,'+readFileSync('src/break.mp4').toString('base64')), 'Missing or stale cabinet video')
assert.ok(html.includes('id="view"') && html.includes('id="journal"') && !html.includes('/*BUNDLE*/'))
assert.doesNotMatch(html,/<script[^>]+\bsrc\s*=|\?join=[0-9a-f]{36}|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY/i)
mkdirSync('_site',{recursive:true})
assert.ok(readdirSync('_site').every(name=>name==='index.html'), 'Unexpected data in _site')
writeFileSync('_site/index.html',html)
console.log('Pages artifact: _site/index.html')
