import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const idx=read('lei-indice.json')
const bnq=[1,2,3,4].flatMap(m=>read('bnq-'+m+'.json'))
const documents=Object.keys(idx.chapters).map(c=>read('lei-'+c.replace(' ','-').toLowerCase()+'.json'))
const legal=documents.flatMap(d=>d.cards)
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

const study=runInNewContext(readFileSync(new URL('lei-study.js',import.meta.url),'utf8')+'\nCTBStudy')
const revised=study.build(documents)
const cards=new Map(revised.cards.map(q=>[q.id,q]))
assert.equal(cards.size,revised.cards.length)
assert.equal(revised.cards.filter(q=>q.type==='flash').length,2017)
for(const q of legal){
  const card=cards.get(q.id)
  assert.equal(card.correct,q.correct,q.id)
  assert.equal(card.comment,q.comment,q.id)
  if(q.type==='recall'){
    assert.equal(card.type,'flash',q.id)
    assert.ok(card.reading,q.id)
  }
}
for(const a of idx.articles.filter(a=>a.count))assert.ok(revised.cards.some(q=>q.type==='flash'&&q.article===a.article),a.article)
for(const q of revised.cards){
  if(q.type==='keyword'||q.type==='tf')assert.equal(new Set([q.correct,...q.wrong]).size,q.wrong.length+1,q.id)
  if(q.type==='match'){
    assert.ok(q.pairs.length>=2,q.id)
    assert.equal(new Set(q.pairs.map(p=>p.right)).size,q.pairs.length,q.id)
    assert.ok(q.pairs.every(p=>p.left&&p.right&&p.ref&&p.explanation),q.id)
  }
}
for(const type of ['keyword','tf','match','mc'])assert.ok(revised.cards.some(q=>q.type===type),type)
console.log('OK: cartões de leitura, cobertura, formatos interativos e IDs originais preservados.')
