(() => {
"use strict";
const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
const KEY='legis-lectiones:ctb:v1';const MODULES={1:'Placas, cores e caminhos',2:'Escolhas e consequências',3:'Na direção da segurança',4:'Cuidar, agir e preservar'};
const URL_CTB='https://www2.camara.leg.br/legin/fed/lei/1997/lei-9503-23-setembro-1997-372348-normaatualizada-pl.html';
let history={items:{},sims:0}, plateMap={}, questions=[], lawIndex={}, byId=new Map(), mode='bnq',area='all',difficulty='all',part='all',kind='all',article='',search='',amount='30',order='random',session=null,clock=null;
try {const stored=JSON.parse(localStorage.getItem(KEY)||'null');if(stored&&stored.items&&typeof stored.items==='object')history={items:stored.items,sims:Number(stored.sims)||0};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(history))}catch{}};
const num=n=>n.toLocaleString('pt-BR');
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const shuffled=a=>{const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]]}return r};
const load=async path=>{const r=await fetch(path);if(!r.ok)throw new Error(path+' (HTTP '+r.status+')');return r.json()};
const setHidden=(id,v)=>$(id).hidden=v;
const updateDashboard=()=>{
  const all=Object.entries(history.items).filter(([id])=>byId.has(id));
  $('answered').textContent=num(all.length);$('mastered').textContent=num(all.filter(([,x])=>x.last===true).length);$('error-count').textContent=num(all.filter(([,x])=>x.last===false).length);$('sim-count').textContent=num(history.sims);
  $('progress-bar').style.width=(all.length/questions.length*100||0)+'%';
};
const stat=(q,isCorrect)=>{const old=history.items[q.id]||{attempts:0,correct:0};history.items[q.id]={attempts:old.attempts+1,correct:old.correct+Number(isCorrect),last:isCorrect};save();updateDashboard()};
const plateCodes=q=>String(q.plate||'').toUpperCase().match(/[A-Z]{1,3}-\d+[A-Z]?/g)||[];
const plateReady=q=>plateCodes(q).length>0&&plateCodes(q).every(c=>plateMap[c]);
const titleFor=q=>q.source==='bnq'? 'BNQ · Módulo '+q.module+' · Parte '+q.part+' · Q'+q.number : q.ref;
function pool(){
 if(mode==='sim')return questions.filter(q=>q.source==='bnq'&&q.part===1&&(!q.plate||plateReady(q)));
 return questions.filter(q=>{
  if(mode==='errors'&&history.items[q.id]?.last!==false)return false;
  if(mode==='bnq'&&q.source!=='bnq')return false;
  if(mode==='lei'&&q.source!=='lei')return false;
  if(mode==='bnq'&&area!=='all'&&String(q.module)!==area)return false;
  if(mode==='lei'&&area!=='all'&&q.chapter!==area)return false;
  if(mode==='bnq'&&difficulty!=='all'&&q.level!==difficulty)return false;
  if(mode==='bnq'&&part!=='all'&&String(q.part)!==part)return false;
  if(mode==='lei'&&kind!=='all'&&q.type!==kind)return false;
  if(mode==='lei'&&article.trim()){
    const a=normalize(article.trim().replace(/^art\.?\s*/i,'')).replace(/º/g,'');
    if(normalize(q.article)!==a)return false;
  }
  if(search.trim()&&!normalize([q.question,q.context,q.ref,q.plate,q.comment].join(' ')).includes(normalize(search.trim())))return false;
  return true;
 });
}
function refreshCount(){
 const n=pool().length;$('available').textContent=num(n)+' '+(n===1?'questão disponível':'questões disponíveis');
 $('start').disabled=n===0;
}
function filter(id,label,options,value,change,placeholder=''){
 const wrap=el('div','filter');const l=el('label','',label);l.htmlFor=id;wrap.append(l);
 const node=options?el('select'):el('input');node.id=id;
 if(options){for(const [v,t] of options){const opt=el('option','',t);opt.value=v;node.append(opt)}}
 else {node.type='search';node.placeholder=placeholder}
 node.value=value;node.addEventListener(options?'change':'input',()=>{change(node.value);refreshCount()});wrap.append(node);$('filters').append(wrap);
}
function switchMode(next){
 if(session&&!session.finished&&!confirm('Sair da sessão atual? Respostas de treino já corrigidas foram guardadas; o simulado não finalizado será descartado.'))return;
 clearInterval(clock);session=null;mode=next;area='all';difficulty='all';part='all';kind='all';article='';search='';amount='30';order=next==='lei'?'sequence':'random';renderSetup();
}
function renderSetup(){
 setHidden('session',true);setHidden('result',true);setHidden('setup',false);setHidden('loading',true);
 for(const b of document.querySelectorAll('.tabs button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 const modes={
 bnq:['Banco Nacional de Questões','Questões por módulo','Versão 1.0 · Parte 1 (banco) e Parte 2 (teste seus conhecimentos). Feedback imediato por questão.'],
 lei:['Legislação vigente','Revisão por área do CTB','Questões de múltipla escolha e recuperação livre geradas a partir da redação compilada. Escolha um capítulo ou artigo.'],
 sim:['Modelo do exame teórico','Simulado de 30 questões','60 minutos, quatro alternativas e correção ao finalizar. Aproveitamento mínimo de 20 acertos. Sorteio da Parte 1, sem itens de placas que dependem de código. A distribuição de temas é aproximada, não oficial.'],
 errors:['Revisão de erros','Refaça o que errou','Itens que você errou na tentativa mais recente, incluindo as lacunas de lei seca que você marcou para revisar.']
 };
 const [label,heading,description]=modes[mode];$('mode-label').textContent=label;$('mode-title').textContent=heading;$('mode-description').textContent=description;
 $('filters').replaceChildren();$('area-list').replaceChildren();
 setHidden('article-index',mode!=='lei');
 if(mode==='bnq'){
   filter('difficulty','Dificuldade',[['all','Todas'],['Fácil','Fácil'],['Intermediário','Intermediária'],['Difícil','Difícil']],difficulty,v=>difficulty=v);
   filter('part','Origem',[['all','Banco + exercícios'],['1','Parte 1 · Banco'],['2','Parte 2 · Treino']],part,v=>part=v);
 }
 if(mode==='lei'){
   filter('kind','Formato',[['all','Todos'],['mc','Múltipla escolha'],['recall','Recuperação livre']],kind,v=>kind=v);
   filter('article','Artigo',null,article,v=>article=v,'Ex.: 261, 148-A');
 }
 if(mode!=='sim'){
   filter('search','Buscar assunto',null,search,v=>search=v,'Ex.: multa, rotatória');
   filter('amount','Tamanho da sessão',[['10','10 questões'],['20','20 questões'],['30','30 questões'],['50','50 questões'],['100','100 questões'],['all','Todas disponíveis']],amount,v=>amount=v);
   filter('order','Ordem',[['random','Aleatória'],['sequence','Sequencial']],order,v=>order=v);
 }
 const addArea=(id,label,n)=>{
   const b=el('button','area');b.type='button';b.dataset.area=id;b.setAttribute('aria-pressed',String(area===id));b.append(el('strong','',label),el('small','',num(n)+' exercícios'));
   b.addEventListener('click',()=>{area=id;for(const e of $('area-list').querySelectorAll('button'))e.setAttribute('aria-pressed',String(e.dataset.area===area));refreshCount()});$('area-list').append(b)
 };
 if(mode==='bnq'){
   const b=questions.filter(q=>q.source==='bnq');addArea('all','Todos os módulos',b.length);for(const [i,t] of Object.entries(MODULES))addArea(i,t,b.filter(q=>q.module===+i).length);
 }
 if(mode==='lei'){
   const l=questions.filter(q=>q.source==='lei');addArea('all','Todos os capítulos',l.length);
   for(const [k,t] of Object.entries(lawIndex.chapters))addArea(k,k==='Anexo I'?'Anexo I · Conceitos e definições':k+' · '+t.toLocaleLowerCase('pt-BR').replace(/^./,s=>s.toUpperCase()),l.filter(q=>q.chapter===k).length);
   const index=el('div','coverage');
   for(const a of lawIndex.articles){
      const b=el(a.count?'button':'div','coverage-item');b.append(el('strong','','Art. '+a.article),el('span','',a.count?num(a.count)+' trechos':a.status));
      if(a.count)b.addEventListener('click',()=>{area=a.chapter;article=a.article;renderSetup();$('start').scrollIntoView({block:'center'})});
      index.append(b);
   }
   $('article-table').replaceChildren(index);
 }
 $('start').textContent=mode==='sim'?'Iniciar simulado →':'Iniciar estudo →';
 refreshCount();updateDashboard();
}
function begin(list=null,sim=mode==='sim'){
 let chosen=list||pool();if(!chosen.length)return;
 if(!list){
  if(sim){let result=[];const counts=[8,5,12,5];for(let m=1;m<=4;m++)result.push(...shuffled(chosen.filter(q=>q.module===m)).slice(0,counts[m-1]));if(result.length<30)result.push(...shuffled(chosen.filter(q=>!result.includes(q))).slice(0,30-result.length));chosen=shuffled(result).slice(0,30)}
  else {chosen=order==='random'?shuffled(chosen):chosen.slice();if(amount!=='all')chosen=chosen.slice(0,+amount)}
 }
 session={qs:chosen.map(q=>({...q,opts:q.type==='mc'?shuffled([q.correct,...q.wrong]):[]})),i:0,answers:{},revealed:{},typed:{},sim,deadline:sim?Date.now()+3600*1000:null,finished:false};setHidden('setup',true);setHidden('result',true);setHidden('session',false);setHidden('timer',!sim);
 if(sim){tick();clearInterval(clock);clock=setInterval(tick,1000)}renderQuestion(true);
}
function tick(){
 if(!session||session.finished||!session.sim)return;
 const seconds=Math.max(0,Math.ceil((session.deadline-Date.now())/1000));$('timer').textContent=Math.floor(seconds/60).toString().padStart(2,'0')+':'+(seconds%60).toString().padStart(2,'0');
 if(seconds===0)finish(true)
}
function record(q,value,correct){
 if(session.answers[q.id]!==undefined&&!session.sim)return;
 session.answers[q.id]={value,correct};
 if(!session.sim)stat(q,correct);
 renderQuestion();
}
function renderQuestion(focus=false){
 if(!session||session.finished)return;
 const q=session.qs[session.i],answer=session.answers[q.id],shown=session.revealed[q.id]||!!answer;
 $('session-info').textContent='Questão '+(session.i+1)+' / '+num(session.qs.length)+(session.sim?' · Simulado':' · Estudo');
 $('question-source').textContent=titleFor(q);$('question-level').textContent=q.source==='bnq'?q.level:q.type==='recall'?'Recuperação livre':'Múltipla escolha';
 $('stem').textContent=q.question;
 $('context').textContent=q.context||'';setHidden('context',!q.context);
 const pl=$('plate');pl.replaceChildren();
 if(q.plate){
  const codes=plateCodes(q).filter(c=>plateMap[c]);
  for(const c of codes){const img=el('img','plate-img');img.src=plateMap[c];img.alt='Placa de trânsito';pl.append(img)}
  if(!session.sim)pl.append(el('span','plate-code',(codes.length?'Placa ':'Placa ')+q.plate+(codes.length?'':' · imagem indisponível')));
  else if(!codes.length)pl.append(el('span','plate-code','Placa '+q.plate));
 }
 setHidden('plate',!q.plate);
 $('options').replaceChildren();setHidden('recall',q.type!=='recall');setHidden('assessment',q.type!=='recall'||!shown||!!answer);setHidden('feedback',session.sim||!shown);
 if(q.type==='mc'){
   q.opts.forEach((opt,i)=>{
     const b=el('button','option');b.type='button';b.append(el('span','letter','ABCD'[i]),el('span','',opt));b.setAttribute('aria-pressed',String(answer?.value===opt));b.dataset.index=String(i);
     if(answer?.value===opt)b.classList.add('selected');
     if(answer&&!session.sim){if(opt===q.correct)b.classList.add('correct');if(opt===answer.value&&!answer.correct)b.classList.add('incorrect');b.disabled=true}
     b.onclick=()=>record(q,opt,opt===q.correct);$('options').append(b)
   });
 }else{
   $('recall-input').value=session.typed[q.id]||'';$('recall-input').disabled=shown;$('reveal').disabled=shown;
 }
 if(!session.sim&&shown){
   const box=$('feedback');box.replaceChildren();box.className='feedback '+(answer?(answer.correct?'good':'bad'):'');
   box.append(el('h3','',answer?(answer.correct?'Resposta correta':'Vamos revisar'):'Resposta esperada'));
   if(q.type==='recall'||!answer?.correct)box.append(el('p','',q.correct));
   box.append(el('p','',q.source==='bnq'?'Comentário do BNQ: '+q.comment:'Fundamento: '+q.comment));
   if(q.note)box.append(el('p','legal-note',q.note));
   if(q.source==='lei'){const a=el('a','','Consultar CTB atualizado');a.href=URL_CTB;a.target='_blank';a.rel='noopener';box.append(a)}
 }
 $('prev').disabled=session.i===0;
 $('next').textContent=session.i===session.qs.length-1?'Concluir →':'Próxima →';
 setHidden('clear',!session.sim);$('clear').disabled=!answer;
 const count=Object.keys(session.answers).length,correct=Object.values(session.answers).filter(a=>a.correct).length;
 $('session-bar').style.width=(count/session.qs.length*100)+'%';$('session-metrics').textContent=num(count)+' respondidas'+(session.sim?'':' · '+num(correct)+' acertos');
 $('question-map').replaceChildren();
 session.qs.forEach((x,i)=>{const a=session.answers[x.id];const b=el('button',i===session.i?'current':'',String(i+1));if(a)b.classList.add(session.sim?'answered':a.correct?'good':'bad');b.setAttribute('aria-label','Questão '+(i+1)+(a?', respondida':''));if(i===session.i)b.setAttribute('aria-current','step');b.onclick=()=>go(i);$('question-map').append(b)});
 if(focus){$('stem').focus({preventScroll:true});$('session').scrollIntoView({block:'start',behavior:'instant'})}
}
function go(i){if(!session||session.finished)return;if(i<0||i>=session.qs.length)return;session.i=i;renderQuestion(true)}
function finish(timeout=false){
 if(!session||session.finished)return;
 const n=session.qs.length,answered=Object.keys(session.answers).length;
 if(!timeout&&session.sim&&answered<n&&!confirm('Há '+(n-answered)+' questões sem resposta. Finalizar mesmo assim?'))return;
 if(!timeout&&!session.sim&&answered<n&&!confirm('Concluir a sessão com '+(n-answered)+' questões não avaliadas?'))return;
 session.finished=true;clearInterval(clock);if(session.sim){session.qs.forEach(q=>{const a=session.answers[q.id];stat(q,!!a?.correct)});history.sims++;save();updateDashboard()}
 const correct=Object.values(session.answers).filter(a=>a.correct).length,errors=session.qs.filter(q=>!session.answers[q.id]?.correct),denom=session.sim?n:answered;
 setHidden('session',true);setHidden('result',false);
 const result=$('result');result.replaceChildren(el('div','eyebrow',session.sim?'Resultado do simulado':'Sessão concluída'),el('h2','','Seu desempenho'),el('div','result-score',correct+' / '+denom));
 const status=el('p','result-status '+(session.sim?(correct>=20?'success':'error'):''),session.sim?(correct>=20?'Aprovada no simulado':'Abaixo do mínimo de 20 acertos'):(denom?Math.round(correct/denom*100)+'% de aproveitamento':'Nenhuma resposta avaliada'));result.append(status,el('p','muted',answered+' respondidas · '+(answered-correct)+' erros · '+(n-answered)+' em branco'+(timeout?' · Tempo esgotado':'')));
 const actions=el('div','result-actions');let b=el('button','primary','Voltar aos estudos');b.onclick=()=>{session=null;renderSetup()};actions.append(b);
 b=el('button','secondary','Revisar erros e questões em branco');b.disabled=!errors.length;b.onclick=()=>begin(errors.map(q=>byId.get(q.id)),false);actions.append(b);result.append(actions);
 if(errors.length){result.append(el('h3','','Revisão das questões'));for(const q of errors){const d=el('details','review-row');d.append(el('summary','',titleFor(q)+' · '+q.question),el('p','','Sua resposta: '+(session.answers[q.id]?.value||'Não respondida')),el('p','','Gabarito/resposta: '+q.correct),el('p','',q.comment));if(q.note)d.append(el('p','',q.note));result.append(d)}}
 result.scrollIntoView({block:'start'});
}
$('start').onclick=()=>begin();$('open-errors').onclick=()=>switchMode('errors');
for(const b of document.querySelectorAll('.tabs button'))b.onclick=()=>switchMode(b.dataset.mode);
$('quit').onclick=()=>switchMode(mode);$('prev').onclick=()=>go(session.i-1);$('next').onclick=()=>session.i===session.qs.length-1?finish():go(session.i+1);$('finish').onclick=()=>finish();$('clear').onclick=()=>{if(session?.sim){delete session.answers[session.qs[session.i].id];renderQuestion()}};
$('recall-input').oninput=e=>{if(session)session.typed[session.qs[session.i].id]=e.target.value};
$('reveal').onclick=()=>{const q=session.qs[session.i];session.revealed[q.id]=true;renderQuestion()};
$('right').onclick=()=>{const q=session.qs[session.i];record(q,session.typed[q.id]||'Autoavaliação',true)};
$('wrong').onclick=()=>{const q=session.qs[session.i];record(q,session.typed[q.id]||'Autoavaliação',false)};
document.addEventListener('keydown',e=>{
 if(!session||session.finished||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName))return;
 if(/^[1-4]$/.test(e.key)){const b=$('options').querySelector('[data-index="'+(Number(e.key)-1)+'"]');if(b&&!b.disabled){e.preventDefault();b.click()}}
 if(e.key==='ArrowRight'&&session.i+1<session.qs.length){e.preventDefault();go(session.i+1)}
 if(e.key==='ArrowLeft'&&session.i>0){e.preventDefault();go(session.i-1)}
});
(async()=>{
 try{
  lawIndex=await load('lei-indice.json');try{plateMap=await load('placas-map.json')}catch{}const bnqJobs=Object.keys(MODULES).map(m=>load('bnq-'+m+'.json'));const legalJobs=Object.keys(lawIndex.chapters).map(c=>load('lei-'+c.replace(' ','-').toLowerCase()+'.json'));
  const [bnq,legal]=await Promise.all([Promise.all(bnqJobs),Promise.all(legalJobs)]);
  questions=[...bnq.flat().map(q=>({...q,type:'mc',source:'bnq'})),...legal.flatMap(d=>d.cards).map(q=>({...q,source:'lei'}))];byId=new Map(questions.map(q=>[q.id,q]));
  if(byId.size!==questions.length)throw Error('IDs duplicados no banco');
  $('bnq-count').textContent=num(bnq.flat().length);$('ctb-count').textContent=num(legal.reduce((n,d)=>n+d.cards.length,0));$('article-count').textContent=num(lawIndex.articles.filter(a=>a.count).length);
  renderSetup();
 }catch(e){$('loading').textContent='Não foi possível carregar o banco: '+e.message+'. Atualize a página e tente novamente.'}
})();
})();
