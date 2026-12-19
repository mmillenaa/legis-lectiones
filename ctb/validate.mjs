import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const idx=read('lei-indice.json')
const bnq=[1,2,3,4].flatMap(m=>read('bnq-'+m+'.json'))
const legal=Object.keys(idx.chapters).flatMap(c=>read('lei-'+c.replace(' ','-').toLowerCase()+'.json').cards)
const qs=[...bnq,...legal]
assert.equal(bnq.length,1500)
assert.equal(bnq.filter(q=>q.part===1).length,1341)
assert.equal(bnq.filter(q=>q.part===2).length,159)
assert.equal(new Set(qs.map(q=>q.id)).size,qs.length)
assert.equal(idx.articles.length,391)
assert.equal(idx.articles.filter(a=>a.count>0).length,364)
for(const q of qs){
 assert.ok(q.id&&q.question&&q.correct&&q.comment)
 if(q.type!=='recall'){
  assert.equal(q.wrong.length,3,q.id)
  assert.equal(new Set([q.correct,...q.wrong]).size,4,q.id)
 }
}
for(const a of idx.articles.filter(a=>a.count))assert.ok(legal.some(q=>q.article===a.article),a.article)
for(let i=1;i<=341;i++)assert.ok(idx.articles.some(a=>a.article===String(i)),String(i))
assert.equal(legal.length,2205)
assert.equal(legal.filter(q=>q.type==='mc').length,188)
console.log('OK:',bnq.length,'BNQ,',legal.length,'CTB, 391 artigos indexados; 364 com exercícios.')
