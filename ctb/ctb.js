(() => {
"use strict";
const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
const KEY='legis-lectiones:ctb:v1';const MODULES={1:'Placas, cores e caminhos',2:'Escolhas e consequências',3:'Na direção da segurança',4:'Cuidar, agir e preservar'};
const URL_CTB='https://www2.camara.leg.br/legin/fed/lei/1997/lei-9503-23-setembro-1997-372348-normaatualizada-pl.html';
let history={items:{},sims:0,simAttempts:[]}, plateMap={}, questions=[], lawIndex={}, byId=new Map(), mode='bnq',area='all',difficulty='all',part='all',kind='all',article='',search='',amount='all',order='sequence',session=null,clock=null;
try {const stored=JSON.parse(localStorage.getItem(KEY)||'null');if(stored&&stored.items&&typeof stored.items==='object')history={items:stored.items,sims:Number(stored.sims)||0,simAttempts:Array.isArray(stored.simAttempts)?stored.simAttempts.filter(a=>a&&Number.isInteger(a.total)&&a.total>0&&Number.isInteger(a.correct)&&a.correct>=0&&a.correct<=a.total):[]};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(history))}catch{}};
const num=n=>n.toLocaleString('pt-BR');
const MEDALS=[
 {key:'titanium',name:'Titanium',range:'100%',color:'#9ec5ec'},
 {key:'diamante',name:'Diamante',range:'Acima de 95% e abaixo de 100%',color:'#c4d9ed'},
 {key:'ouro',name:'Ouro',range:'85–90%',color:'#e6bf78'},
 {key:'prata',name:'Prata',range:'75–85%',color:'#b4c2ce'},
 {key:'rubi',name:'Rubi',range:'65–75%',color:'#ed6b86'},
 {key:'esmeralda',name:'Esmeralda',range:'40–50%',color:'#67ccaa'},
 {key:'bronze',name:'Bronze',range:'20–30%',color:'#c68558'}
];
function medalFor(correct,total){
 if(!total)return null;
 const n=100*correct;
 const key=correct===total?'titanium':n>95*total?'diamante':n>=85*total&&n<=90*total?'ouro':n>=75*total&&n<=85*total?'prata':n>=65*total&&n<=75*total?'rubi':n>=40*total&&n<=50*total?'esmeralda':n>=20*total&&n<=30*total?'bronze':null;
 return MEDALS.find(m=>m.key===key)||null;
}
const attemptPercent=a=>formatPercent(a.correct,a.total);
function durationLabel(seconds){
 if(!Number.isFinite(seconds)||seconds<0)return '—';
 const s=Math.floor(seconds);return Math.floor(s/60)+'min '+String(s%60).padStart(2,'0')+'s';
}
function medalArt(m,small=false){
 const wrap=el('span','medal-art'+(small?' medal-art-small':''));
 if(!m){wrap.classList.add('medal-empty');wrap.textContent='—';return wrap}
 wrap.style.setProperty('--medal-color',m.color);
 const img=el('img');img.src='badges/badge_'+m.key+'.webp';img.alt='';img.width=512;img.height=512;img.loading='lazy';wrap.append(img);return wrap;
}
function makeAttempt(sim,timeout,now=Date.now()){
 const total=sim.qs.length,answered=sim.qs.filter(q=>sim.answers[q.id]).length,correct=sim.qs.filter(q=>sim.answers[q.id]?.correct===true).length;
 const started=Number.isFinite(sim.startedAt)?sim.startedAt:now;
 const modules=Object.entries(MODULES).map(([id,name])=>{const items=sim.qs.filter(q=>String(q.module)===id),good=items.filter(q=>sim.answers[q.id]?.correct===true).length,bad=items.filter(q=>sim.answers[q.id]?.correct===false).length;return {id,name,total:items.length,correct:good,errors:bad,blank:items.length-good-bad}}).filter(m=>m.total);
 return {number:history.sims+1,finishedAt:new Date(now).toISOString(),total,correct,errors:answered-correct,blank:total-answered,modules,seconds:Math.max(0,Math.min(3600,Math.round((now-started)/1000))),timeout:!!timeout};
}
function renderAchievements(){
 const section=$('achievements'),list=$('achievement-list');
 section.hidden=mode!=='bnq';list.replaceChildren();
 if(mode!=='bnq')return;
 for(const m of MEDALS){
   const count=history.simAttempts.filter(a=>medalFor(a.correct,a.total)?.key===m.key).length;
   if(!count)continue;
   const item=el('span','achievement-item');item.title=m.name+' · '+num(count)+'x';item.setAttribute('aria-label',m.name+', '+num(count)+' conquistas');
   item.append(medalArt(m,true),el('span','achievement-count',num(count)+'x'));list.append(item);
 }
}

function renderMedalPanel(){
 const attempts=history.simAttempts;
 const best=attempts.reduce((top,a)=>!top||a.correct*top.total>top.correct*a.total?a:top,null);
 $('medal-count').textContent=num(attempts.filter(a=>medalFor(a.correct,a.total)).length);
 $('medal-best').textContent=best?attemptPercent(best):'—';
 $('medal-attempt-count').textContent=num(history.sims);
 const grid=$('medal-grid');grid.replaceChildren();
 for(const m of MEDALS){
   const count=attempts.filter(a=>medalFor(a.correct,a.total)?.key===m.key).length;
   const card=el('article','medal-card'+(count?' earned':' locked'));card.style.setProperty('--medal-color',m.color);
   card.append(medalArt(m),el('span','medal-quantity','×'+num(count)),el('h3','',m.name),el('p','medal-range',m.range));grid.append(card);
 }
 const log=$('attempt-list');log.replaceChildren();
 $('attempt-empty').hidden=attempts.length>0;
 const legacy=Math.max(0,history.sims-attempts.length);
 $('attempt-legacy').hidden=!legacy;
 $('attempt-legacy').textContent=legacy?num(legacy)+' '+(legacy===1?'simulado anterior sem resultado detalhado.':'simulados anteriores sem resultados detalhados.')+' O histórico de notas começa nesta atualização.':'';
 for(const a of attempts.slice().reverse()){
   const m=medalFor(a.correct,a.total),row=el('article','attempt-row');
   if(m)row.style.setProperty('--medal-color',m.color);
   const details=el('div','attempt-details'),validDate=new Date(a.finishedAt);
   const date=Number.isNaN(validDate.getTime())?'':new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(validDate);
   details.append(el('strong','attempt-name',m?m.name:'Sem medalha'),el('span','muted attempt-date','Tentativa '+num(a.number||0)+(date?' · '+date:'')));
   details.append(el('span','attempt-stats',num(a.correct)+' acertos · '+num(a.errors||0)+' erros · '+num(a.blank||0)+' em branco · '+durationLabel(a.seconds)+(a.timeout?' · Tempo esgotado':'')));
   const score=el('div','attempt-score');score.append(el('strong','',attemptPercent(a)),el('span',a.correct>=20?'success':'error',a.correct>=20?'Aprovado':'Não aprovado'));
   row.append(medalArt(m,true),details,score);
   if(Array.isArray(a.modules)&&a.modules.length){
     const breakdown=el('details','attempt-modules');breakdown.append(el('summary','','Desempenho por módulo'));
     for(const item of a.modules){const line=el('div','attempt-module');line.append(el('span','',item.name),el('strong','',num(item.correct)+'/'+num(item.total)+' · '+formatPercent(item.correct,item.total)));breakdown.append(line)}
     row.append(breakdown);
   }
   log.append(row);
 }
}
function resultMedal(attempt){
 const m=medalFor(attempt.correct,attempt.total),card=el('div','result-medal'+(m?' earned':''));
 if(m)card.style.setProperty('--medal-color',m.color);
 const details=el('div','result-medal-text');
 details.append(el('h3','',m?'Medalha conquistada: '+m.name:'Tentativa registrada'),el('p','muted',attemptPercent(attempt)+' · '+durationLabel(attempt.seconds)));
 if(!m)details.append(el('p','muted','Resultado fora das faixas de medalha.'));
 card.append(medalArt(m),details);return card;
}

const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const shuffled=a=>{const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]]}return r};
const load=async path=>{const r=await fetch(path);if(!r.ok)throw new Error(path+' (HTTP '+r.status+')');return r.json()};
const setHidden=(id,v)=>$(id).hidden=v;
const bankQuestions=source=>questions.filter(q=>q.source===source&&q.type!=='flash');
function bankProgress(items, records){
 const correct=items.filter(q=>records[q.id]?.last===true).length;
 const errors=items.filter(q=>records[q.id]?.last===false).length;
 return {total:items.length,correct,errors,unseen:items.length-correct-errors};
}
function pendingQuestions(source, review=false){
 const items=bankQuestions(source).filter(q=>review?history.items[q.id]?.last===false:typeof history.items[q.id]?.last!=='boolean');
 if(source==='lei'){
   return legalSequence(items);
 }
 return items;
}
// Domínio global: questões acertadas na tentativa mais recente / total do banco.
const DOMAIN_LEVELS=[
 {key:'unknown',label:'Indeterminado',range:'Nenhuma questão respondida'},
 {key:'terrible',label:'Péssimo',range:'0% a 20%'},
 {key:'poor',label:'Ruim',range:'Acima de 20% a 50%'},
 {key:'regular',label:'Regular',range:'Acima de 50% e abaixo de 70%'},
 {key:'good',label:'Bom',range:'70% a menos de 90%'},
 {key:'great',label:'Ótimo',range:'90% a 95%'},
 {key:'excellent',label:'Excelente',range:'Acima de 95% e abaixo de 100%'},
 {key:'perfect',label:'Gabaritável',range:'100%'}
];
function domainLevel({total,correct,errors}){
 if(!total||correct+errors===0)return DOMAIN_LEVELS[0];
 const score=correct*100;
 return DOMAIN_LEVELS[correct===total?7:score>95*total?6:score>=90*total?5:score>=70*total?4:score>50*total?3:score>20*total?2:1];
}
function percentageOf(value,total){return total?100*value/total:0}
function formatPercent(value,total){return percentageOf(value,total).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%'}
function appendProgress(card){
 const line=el('span','module-domain-label');
 const status=el('span','','');status.setAttribute('data-domain-status','');
 const pct=el('strong','','—');pct.setAttribute('data-domain-percent','');line.append(status,pct);
 const bar=el('span','module-meter domain-meter');bar.setAttribute('aria-hidden','true');
 bar.append(el('span','module-fill'));
 card.append(line,bar);
}
function updateDomain(card,progress,reading=false){
 const {total,correct}=progress;
 const level=domainLevel(progress);
 card.dataset.level=level.key;
 card.querySelector('[data-domain-status]').textContent=reading?(correct===0?'Não iniciada':correct===total?'Leitura concluída':'Leitura em andamento'):level.label;
 card.querySelector('[data-domain-percent]').textContent=reading||level.key!=='unknown'?formatPercent(correct,total):'—';
 card.querySelector('.module-meter').style.setProperty('--domain-width',percentageOf(correct,total)+'%');
}
function combinedProgress(exercises,readings){
 return {total:exercises.total+readings.total,correct:exercises.correct+readings.correct,errors:exercises.errors,unseen:exercises.unseen+readings.unseen};
}
const updateDashboard=()=>{
 for(const card of document.querySelectorAll('.bank-progress[data-bank]')){
   const source=card.dataset.bank;
   const progress=bankProgress(bankQuestions(source),history.items);
   const {total,correct,errors,unseen}=progress;
   card.hidden=mode==='lei'||(mode==='bnq'&&source!=='bnq');
   const percentage=n=>total?100*n/total:0;
   const show=(key,value)=>{card.querySelector('[data-count="'+key+'"]').textContent=value};
   show('total',num(total)+' questões');
   show('correct',num(correct));show('errors',num(errors));show('unseen',num(unseen));
   show('percent',percentage(correct).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%');
   const ring=card.querySelector('.progress-ring');
   ring.style.setProperty('--correct-end',percentage(correct)+'%');
   ring.style.setProperty('--error-end',percentage(correct+errors)+'%');
   const next=pendingQuestions(source)[0];
   card.querySelector('[data-next]').textContent=next?'Próxima pendente: '+titleFor(next):'Todas as questões já foram respondidas.';
   card.querySelector('[data-resume]').disabled=!unseen;
   card.querySelector('[data-review]').disabled=!errors;
 }
 for(const card of $('area-list').querySelectorAll('[data-domain-module]')){
   const items=bankQuestions('bnq').filter(q=>card.dataset.domainModule==='all'||String(q.module)===card.dataset.domainModule);
   updateDomain(card,bankProgress(items,history.items));
 }
 const readings=readingCards(),read=readings.filter(q=>isRead(q)).length,total=readings.length;
 const readingProgress={total,correct:read,errors:0,unseen:total-read};
 const lawProgress=bankProgress(bankQuestions('lei'),history.items);
 updateDomain($('law-practice-card'),lawProgress);
 updateDomain($('law-reading-card'),readingProgress,true);
 $('law-practice-total').textContent=num(lawProgress.total)+' questões';
 $('law-reading-total').textContent=num(total)+' cartões de leitura';
 const overall=combinedProgress(lawProgress,readingProgress);
 $('ctb-overall').hidden=mode!=='lei';
 $('ctb-overall-total').textContent=num(overall.total)+' atividades';
 $('ctb-overall-percent').textContent=formatPercent(overall.correct,overall.total);
 $('ctb-overall-done').textContent=num(overall.correct);
 $('ctb-overall-errors').textContent=num(overall.errors);
 $('ctb-overall-pending').textContent=num(overall.unseen);
 $('ctb-overall-breakdown').textContent=num(lawProgress.correct)+' questões acertadas + '+num(read)+' cartões lidos';
 $('ctb-overall-ring').style.setProperty('--correct-end',percentageOf(overall.correct,overall.total)+'%');
 $('ctb-overall-ring').style.setProperty('--error-end',percentageOf(overall.correct+overall.errors,overall.total)+'%');
 $('ctb-overall-ring').setAttribute('aria-label',num(overall.correct)+' de '+num(overall.total)+' atividades concluídas');
 $('ctb-resume-practice').disabled=!lawProgress.unseen;
 $('ctb-review-practice').disabled=!lawProgress.errors;
 const nextReading=readings.find(q=>!isRead(q));
 $('reading-next').textContent=nextReading?'Próximo cartão: '+titleFor(nextReading):'Leitura concluída.';
 $('resume-reading').textContent=nextReading?'Retomar leitura':'Reler do início';
 $('resume-reading').disabled=!total;
 $('sim-count').textContent=num(history.sims);
 renderAchievements();
 document.querySelector('.progress-card').dataset.mode=mode;
};
const isRead=q=>history.items[q.id]?.last===true;
const readingCards=()=>legalSequence(questions.filter(q=>q.source==='lei'&&q.type==='flash'));
function legalSequence(items){
 const chapters=new Map(Object.keys(lawIndex.chapters||{}).map((c,i)=>[c,i]));
 const articles=new Map((lawIndex.articles||[]).map((a,i)=>[a.article,i]));
 return items.slice().sort((a,b)=>(chapters.get(a.chapter)??Infinity)-(chapters.get(b.chapter)??Infinity)||(articles.get(a.article)??Infinity)-(articles.get(b.article)??Infinity));
}
function chapterReading(chapter){
 const cards=readingCards().filter(q=>q.chapter===chapter);
 return {total:cards.length,read:cards.filter(isRead).length};
}
function chapterLabel(chapter){return chapter==='Anexo I'?'Anexo I — Conceitos e definições':'Capítulo '+chapter+' — '+(lawIndex.chapters[chapter]||'').toLocaleLowerCase('pt-BR').replace(/^./,v=>v.toUpperCase())}
function questionMastery(record){
 const attempts=record?.attempts||0, correct=record?.correct||0;
 if(!attempts)return {className:'history-unseen',detail:'Ainda não respondida'};
 const ratio=correct*2===attempts?'history-half':correct*2>attempts?'history-mastered':'history-low';
 const percentage=(100*correct/attempts).toLocaleString('pt-BR',{maximumFractionDigits:1});
 return {className:ratio,detail:num(correct)+' de '+num(attempts)+' acertos ('+percentage+'%)'};
}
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
  if(mode==='lei'&&kind==='practice'&&q.type==='flash')return false;
  if(mode==='lei'&&!['all','practice'].includes(kind)&&q.type!==kind)return false;
  if(mode==='lei'&&article.trim()){
    const a=normalize(article.trim().replace(/^art\.?\s*/i,'')).replace(/º/g,'');
    if(![q.article,...(q.articleRefs||[])].some(ref=>normalize(ref)===a))return false;
  }
  if(search.trim()&&!normalize([q.question,q.context,q.ref,q.plate,q.comment,q.reading].join(' ')).includes(normalize(search.trim())))return false;
  return true;
 });
}
function refreshCount(){
 if(mode==='lei'){
   const legal=questions.filter(q=>q.source==='lei'&&(kind==='all'||(kind==='practice'?q.type!=='flash':q.type===kind)));
   for(const b of $('area-list').querySelectorAll('button')){
     const n=b.dataset.area==='all'?legal.length:legal.filter(q=>q.chapter===b.dataset.area).length;
     b.querySelector('small').textContent=num(n)+(kind==='flash'?' cartões':' itens');
   }
 }
 const n=pool().length;const item=mode==='lei'&&kind==='flash'?'cartão':mode==='lei'&&kind==='all'?'item':'questão';$('available').textContent=num(n)+' '+(n===1?item+' disponível':(item==='cartão'?'cartões':item==='questão'?'questões':'itens')+' disponíveis');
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
 if(session?.reader&&!session.finished&&readerPlayback.playing)pauseReaderPlayback();
 if(session&&!session.finished&&!confirm(session.sim?'Sair do simulado atual? As respostas deste simulado não serão salvas, pois ele ainda não foi finalizado.':session.reader?'Sair da sessão atual? Os cartões já lidos ficam salvos. Você poderá continuar a leitura quando voltar.':'Sair da sessão atual? As respostas de treino já corrigidas ficam salvas. As questões não resolvidas ficam disponíveis para você continuar quando voltar.'))return;
 clearInterval(clock);clearCelebration();session=null;mode=next;area='all';difficulty='all';part='all';kind=next==='lei'?'practice':'all';article='';search='';amount='all';order='sequence';renderSetup();
}
function renderSetup(){
 resetReaderPlayback();
 setHidden('session',true);setHidden('result',true);setHidden('setup',false);setHidden('loading',true);
 $('setup').classList.toggle('sim-setup',mode==='sim');setHidden('medal-panel',mode!=='sim');
 if(mode==='sim')renderMedalPanel();
 for(const b of document.querySelectorAll('.tabs button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 const modes={
 bnq:['Banco Nacional de Questões','Questões por módulo','Versão 1.0 · Parte 1 (banco) e Parte 2 (teste seus conhecimentos). Feedback imediato por questão.'],
 lei:['Legislação vigente','Revisão por área do CTB','Escolha entre a resolução sequencial de questões e a leitura dos dispositivos da lei.'],
 sim:['Modelo do exame teórico','Simulado de 30 questões','60 minutos, quatro alternativas e correção ao finalizar. Aproveitamento mínimo de 20 acertos. Sorteio da Parte 1, sem itens de placas que dependem de código. A distribuição de temas é aproximada, não oficial.'],
 errors:['Revisão de erros','Refaça o que errou','Itens que você errou na tentativa mais recente, incluindo os cartões que você marcou para revisar.']
 };
 const [label,heading,description]=modes[mode];$('mode-label').textContent=label;$('mode-title').textContent=heading;$('mode-description').textContent=description;
 $('filters').replaceChildren();$('area-list').replaceChildren();
 setHidden('article-index',mode!=='lei'||kind!=='flash');
 setHidden('domain-legend',mode!=='bnq'&&mode!=='lei');
 setHidden('law-paths',mode!=='lei');
 for(const b of $('law-paths').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
 if(mode==='bnq'){
   filter('difficulty','Dificuldade',[['all','Todas'],['Fácil','Fácil'],['Intermediário','Intermediária'],['Difícil','Difícil']],difficulty,v=>difficulty=v);
   filter('part','Origem',[['all','Banco + exercícios'],['1','Parte 1 · Banco'],['2','Parte 2 · Treino']],part,v=>part=v);
 }
 if(mode==='lei'){
   const items=questions.filter(q=>q.source==='lei'&&(kind==='flash'?q.type==='flash':q.type!=='flash'));
   const chapters=Object.keys(lawIndex.chapters).filter(k=>items.some(q=>q.chapter===k));
   filter('chapter','Capítulo',[['all','Todos os capítulos'],...chapters.map(k=>[k,chapterLabel(k)])],area,v=>{area=v;article=''});
   if(kind==='flash')filter('article','Artigo (opcional)',null,article,v=>article=v,'Ex.: 261, 148-A');
 }
 if(mode!=='sim'&&mode!=='lei'){
   filter('search','Buscar assunto',null,search,v=>search=v,'Ex.: multa, rotatória');
   filter('amount','Tamanho da sessão',[['all','Todos disponíveis'],['10','10 itens'],['20','20 itens'],['30','30 itens'],['50','50 itens'],['100','100 itens']],amount,v=>amount=v);
   filter('order','Ordem',[['sequence','Sequencial'],['random','Aleatória']],order,v=>order=v);
 }
 const addArea=(id,label,n)=>{
   const b=el('button','area');b.type='button';b.dataset.area=id;b.setAttribute('aria-pressed',String(area===id));b.append(el('strong','',label),el('small','',num(n)+(mode==='lei'?' itens':' exercícios')));
   if(mode==='bnq'){
     b.dataset.domainModule=id;
     appendProgress(b);
   }
   b.addEventListener('click',()=>{area=id;for(const e of $('area-list').querySelectorAll('button'))e.setAttribute('aria-pressed',String(e.dataset.area===area));refreshCount()});$('area-list').append(b)
 };
 if(mode==='bnq'){
   const b=questions.filter(q=>q.source==='bnq');addArea('all','Todos os módulos',b.length);for(const [i,t] of Object.entries(MODULES))addArea(i,t,b.filter(q=>q.module===+i).length);
 }
 if(mode==='lei'){

   const index=el('div','coverage');
   for(const a of lawIndex.articles){
      const b=el(a.count?'button':'div','coverage-item');b.append(el('strong','','Art. '+a.article),el('span','',a.count?num(a.count)+' cartões':a.status));
      if(a.count)b.addEventListener('click',()=>{area=a.chapter;article=a.article;kind='flash';renderSetup();$('start').scrollIntoView({block:'center'})});
      index.append(b);
   }
   $('article-table').replaceChildren(index);
 }
 $('start').textContent=mode==='sim'?'Iniciar simulado':mode==='lei'?(kind==='flash'?'Iniciar leitura':'Resolver questões'):'Iniciar estudo';
 refreshCount();updateDashboard();
}
function begin(list=null,sim=mode==='sim',continueReading=false){
 let chosen=list||pool();if(!chosen.length)return;
 if(!list){
  if(sim){let result=[];const counts=[8,5,12,5];for(let m=1;m<=4;m++)result.push(...shuffled(chosen.filter(q=>q.module===m)).slice(0,counts[m-1]));if(result.length<30)result.push(...shuffled(chosen.filter(q=>!result.includes(q))).slice(0,30-result.length));chosen=shuffled(result).slice(0,30)}
  else {
   chosen=order==='random'?shuffled(chosen):chosen.slice();
   if(mode==='lei'&&kind==='practice'&&order==='random'){
     const groups=['keyword','tf','match','mc'].map(t=>chosen.filter(q=>q.type===t));
     chosen=[];let i=0;
     while(groups.some(g=>i<g.length)){for(const g of groups)if(i<g.length)chosen.push(g[i]);i++}
   }
   if(mode==='lei'&&order==='sequence')chosen=legalSequence(chosen);
   if(amount!=='all')chosen=chosen.slice(0,+amount);
  }
 }
 resetReaderPlayback();readerPlayback.playing=continueReading;
 session={qs:chosen.map(q=>({...q,opts:q.type==='tf'?['Verdadeiro','Falso']:q.type==='match'?shuffled(q.pairs.map(p=>p.right)):['mc','keyword'].includes(q.type)?shuffled([q.correct,...q.wrong]):[]})),i:0,answers:{},matches:{},selected:{},sim,startedAt:Date.now(),deadline:sim?Date.now()+3600*1000:null,finished:false};session.reader=!sim&&session.qs.every(q=>q.type==='flash');
 if(session.reader){
   for(const q of session.qs)if(isRead(q))session.answers[q.id]={value:'Lido',correct:true};
   const first=session.qs.findIndex(q=>!isRead(q));if(first>=0)session.i=first;
 }
 setHidden('setup',true);setHidden('result',true);setHidden('session',false);setHidden('timer',!sim);clearCelebration();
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
function renderMatching(q, answer) {
 const box=$('options'), state=session.matches[q.id]||(session.matches[q.id]={});
 const selected=session.selected[q.id];
 box.replaceChildren();
 box.append(el('p','match-instructions muted','Arraste uma opção para seu destino ou toque na opção e depois no destino.'));
 const bank=el('div','match-bank');
 q.opts.forEach(value=>{
   const used=Object.values(state).includes(value);
   const b=el('button','match-chip',value);b.type='button';
   b.disabled=!!answer||used;b.draggable=!answer&&!used;
   b.setAttribute('aria-pressed',String(selected===value));
   b.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',value);e.dataTransfer.effectAllowed='move'});
   b.onclick=()=>{session.selected[q.id]=value;renderMatching(q);box.querySelector('.match-target:not(:disabled)')?.focus()};
   bank.append(b);
 });
 box.append(bank);
 const rows=el('div','match-rows');
 function assign(index,value){
   if(answer||!q.opts.includes(value))return;
   for(const key of Object.keys(state))if(state[key]===value)delete state[key];
   state[index]=value;delete session.selected[q.id];renderMatching(q);
   (box.querySelector('.match-chip:not(:disabled)')||box.querySelector('.match-submit'))?.focus();
 }
 q.pairs.forEach((pair,i)=>{
   const row=el('div','match-row');row.append(el('div','match-prompt',pair.left));
   const target=el('button','match-target',state[i]||'Associe aqui');target.type='button';target.disabled=!!answer;
   target.setAttribute('aria-label',pair.left+'. '+(state[i]||'Escolher resposta'));
   if(answer)target.classList.add(state[i]===pair.right?'correct':'incorrect');
   target.onclick=()=>{if(session.selected[q.id])assign(i,session.selected[q.id]);else if(state[i]){delete state[i];renderMatching(q);box.querySelector('.match-chip:not(:disabled)')?.focus()}};
   target.ondragover=e=>{if(!answer)e.preventDefault()};
   target.ondrop=e=>{e.preventDefault();assign(i,e.dataTransfer.getData('text/plain'))};
   row.append(target);rows.append(row);
 });
 box.append(rows);
 if(!answer){
   const controls=el('div','match-controls');
   const reset=el('button','secondary','Limpar associações');reset.type='button';reset.onclick=()=>{session.matches[q.id]={};delete session.selected[q.id];renderMatching(q)};
   const check=el('button','primary match-submit','Conferir associações');check.type='button';check.disabled=q.pairs.some((_,i)=>!state[i]);
   check.onclick=()=>record(q,q.pairs.map((p,i)=>p.left+': '+state[i]).join('\n'),q.pairs.every((p,i)=>state[i]===p.right));
   controls.append(reset,check);box.append(controls);
 }
}
// Leitura automática: ritmo conservador de 13 caracteres por segundo, mais 2 s de acomodação.
const readerPlayback={playing:false,timer:null,deadline:0,remaining:0,total:0,card:null};
function readingDuration(q){
 const text=[q.question,q.context,q.reading].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
 return Math.max(5000,Math.ceil((2+Array.from(text).length/13)*1000));
}
function resetReaderPlayback(){
 clearInterval(readerPlayback.timer);
 Object.assign(readerPlayback,{playing:false,timer:null,deadline:0,remaining:0,total:0,card:null});
}
function updateReaderPlayback(){
 const p=readerPlayback,button=$('reader-play');
 button.setAttribute('aria-label',p.playing?'Pausar leitura automática':'Reproduzir leitura automática');
 button.title=p.playing?'Pausar leitura automática':'Reproduzir leitura automática';
 $('reader-play-icon').textContent=p.playing?'Ⅱ':'▶';
 const seconds=Math.ceil(p.remaining/1000);
 $('reader-time').textContent=seconds>=60?Math.floor(seconds/60)+'min '+String(seconds%60).padStart(2,'0')+'s':seconds+'s';
 $('reader-time-fill').style.width=(p.total?100*(1-p.remaining/p.total):0)+'%';
}
function pauseReaderPlayback(){
 const p=readerPlayback;
 if(p.timer!==null){p.remaining=Math.max(0,p.deadline-performance.now());clearInterval(p.timer);p.timer=null}
 p.playing=false;updateReaderPlayback();
}
function startReaderPlayback(){
 const p=readerPlayback;
 if(!session?.reader||session.finished||document.hidden||p.timer!==null)return;
 if(p.remaining<=0)p.remaining=p.total;
 p.playing=true;p.deadline=performance.now()+p.remaining;updateReaderPlayback();
 const activeSession=session,card=p.card;
 p.timer=setInterval(()=>{
   if(session!==activeSession||session.finished||session.qs[session.i]!==card||document.hidden){pauseReaderPlayback();return}
   p.remaining=Math.max(0,p.deadline-performance.now());updateReaderPlayback();
   if(p.remaining===0){clearInterval(p.timer);p.timer=null;advance()}
 },100);
}
function prepareReaderPlayback(q){
 setHidden('reader-playback',!session.reader);
 if(!session.reader){resetReaderPlayback();return}
 const p=readerPlayback;
 // Uma navegação manual ou automática inicia o tempo integral do novo cartão.
 if(p.card!==q){
   clearInterval(p.timer);p.timer=null;p.card=q;p.total=readingDuration(q);p.remaining=p.total;
 }
 updateReaderPlayback();if(p.playing)startReaderPlayback();
}
function renderQuestion(focus=false){
 if(!session||session.finished)return;
 const q=session.qs[session.i],answer=session.answers[q.id],flash=q.type==='flash',shown=!!answer;
 $('session-info').textContent=(flash?'Cartão ':'Questão ')+(session.i+1)+' / '+num(session.qs.length)+(session.sim?' · Simulado':' · Estudo');
 $('question-source').textContent=flash?(q.chapter==='Anexo I'?'Anexo I':'Capítulo '+q.chapter):titleFor(q);$('question-level').textContent=q.source==='bnq'?q.level:CTBStudy.formats[q.type];
 $('stem').textContent=q.question;
 $('context').textContent=q.context||'';setHidden('context',!q.context);
 $('reading').textContent=flash?q.reading:'';setHidden('reading',!flash);
 $('session').classList.toggle('reader-session',!!session.reader);
 setHidden('reader-progress',!session.reader);
 if(session.reader)renderChapterProgress(q.chapter);
 const pl=$('plate');pl.replaceChildren();
 if(q.plate){
  const codes=plateCodes(q).filter(c=>plateMap[c]);
  for(const c of codes){const img=el('img','plate-img');img.src=plateMap[c];img.alt='Placa de trânsito';pl.append(img)}
  if(!session.sim)pl.append(el('span','plate-code',(codes.length?'Placa ':'Placa ')+q.plate+(codes.length?'':' · imagem indisponível')));
  else if(!codes.length)pl.append(el('span','plate-code','Placa '+q.plate));
 }
 setHidden('plate',!q.plate);
 $('options').replaceChildren();setHidden('assessment',!flash||!!answer||session.reader);setHidden('feedback',session.sim||!shown||flash);
 setHidden('reading-status',!flash||!answer);
 $('reading-status').textContent=flash&&answer?(answer.correct?'Cartão lido':'Marcado para revisar'):'';
 if(q.type==='match')renderMatching(q,answer);
 else if(!flash){
   q.opts.forEach((opt,i)=>{
     const b=el('button','option');b.type='button';b.append(el('span','letter','ABCD'[i]),el('span','',opt));b.setAttribute('aria-pressed',String(answer?.value===opt));b.dataset.index=String(i);
     if(answer?.value===opt)b.classList.add('selected');
     if(answer&&!session.sim){if(opt===q.correct)b.classList.add('correct');if(opt===answer.value&&!answer.correct)b.classList.add('incorrect');b.disabled=true}
     b.onclick=()=>record(q,opt,opt===q.correct);$('options').append(b)
   });
 }
 if(!session.sim&&shown&&!flash){
   const box=$('feedback');box.replaceChildren();box.className='feedback '+(answer?(answer.correct?'good':'bad'):'');
   box.append(el('h3','',answer?(answer.correct?'Resposta correta':'Vamos revisar'):'Resposta esperada'));
   if(!answer?.correct)box.append(el('p','',q.type==='match'?q.pairs.map(p=>p.left+': '+p.right).join('\n'):q.correct));
   box.append(el('p','',q.source==='bnq'?'Comentário do BNQ: '+q.comment:'Fundamento: '+q.comment));
   if(q.note)box.append(el('p','legal-note',q.note));
   if(q.source==='lei'){const a=el('a','','Consultar CTB atualizado');a.href=URL_CTB;a.target='_blank';a.rel='noopener';box.append(a)}
 }
 $('prev').disabled=session.i===0;
 $('prev').textContent=session.reader?'‹':'Anterior';
 $('next').textContent=session.reader?'›':flash&&!answer?(session.i===session.qs.length-1?'Lido · Concluir':'Lido · Próximo'):(session.i===session.qs.length-1?'Concluir':'Próxima');
 $('prev').setAttribute('aria-label',session.reader?'Cartão anterior':'Anterior');
 $('next').setAttribute('aria-label',session.reader?'Marcar como lido e avançar':$('next').textContent);
 $('next').title=session.reader?'Marcar como lido e avançar':'';
 if(session.reader){$('reading-status').hidden=true;}
 setHidden('clear',!session.sim);$('clear').disabled=!answer;
 const count=Object.keys(session.answers).length, measured=session.qs.filter(x=>x.type!=='flash'&&session.answers[x.id]), correct=measured.filter(x=>session.answers[x.id].correct).length;
 const read=session.qs.filter(x=>x.type==='flash'&&session.answers[x.id]?.correct).length;
 $('session-bar').style.width=(count/session.qs.length*100)+'%';
 $('session-metrics').textContent=(session.qs.some(x=>x.type==='flash')?num(read)+' cartões lidos · ':'')+num(measured.length)+' questões respondidas'+(session.sim?'':' · '+num(correct)+' acertos');
 $('question-map').replaceChildren();
 setHidden('mastery-legend',session.sim||!session.qs.some(x=>x.type!=='flash'));
 if(!session.reader)session.qs.forEach((x,i)=>{
   const a=session.answers[x.id],b=el('button',i===session.i?'current':'',String(i+1));
   let detail=a?', revisado':'';
   if(session.sim||x.type==='flash'){
     if(a)b.classList.add(session.sim?'answered':a.correct?'good':'bad');
   }else{
     const mastery=questionMastery(history.items[x.id]);
     b.classList.add(mastery.className);
     detail=' · '+mastery.detail+(a?' · '+(a.correct?'Acerto nesta sessão':'Erro nesta sessão'):'');
     b.title=titleFor(x)+' · '+mastery.detail;
   }
   b.setAttribute('aria-label',(x.type==='flash'?'Cartão ':'Questão ')+(i+1)+detail);
   if(i===session.i)b.setAttribute('aria-current','step');
   b.onclick=()=>go(i);$('question-map').append(b);
 });
 if(focus){$('stem').focus({preventScroll:true});$('session').scrollIntoView({block:'start',behavior:'instant'})}
 prepareReaderPlayback(q);
}
function renderChapterProgress(chapter){
 const {total,read}=chapterReading(chapter),percent=total?100*read/total:0;
 $('chapter-name').textContent=chapterLabel(chapter);
 $('chapter-count').textContent=num(read)+' / '+num(total)+' lidos · '+percent.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
 $('chapter-fill').style.width=percent+'%';
 $('chapter-track').setAttribute('aria-valuenow',String(percent));
 $('chapter-track').setAttribute('aria-valuetext',num(read)+' de '+num(total)+' cartões lidos');
}
let celebrationTimer=null;
function clearCelebration(){clearTimeout(celebrationTimer);$('chapter-celebration').hidden=true;$('chapter-confetti').hidden=true;$('chapter-confetti').replaceChildren()}
function celebrateChapter(chapter){
 clearCelebration();$('chapter-celebration').textContent=chapterLabel(chapter)+' concluído!';$('chapter-celebration').hidden=false;
 if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const confetti=$('chapter-confetti');confetti.hidden=false;
   for(let i=0;i<32;i++){const piece=el('i','confetti-piece');piece.style.setProperty('--x',((i*47)%100)+'%');piece.style.setProperty('--delay',((i%8)*.06)+'s');piece.style.setProperty('--spin',((i%2?1:-1)*(180+i*13))+'deg');piece.style.setProperty('--confetti-color',['#e6bf78','#54c98b','#c6a7fa','#94b6ff','#f0ab87'][i%5]);confetti.append(piece)}
 }
 celebrationTimer=setTimeout(clearCelebration,4200);
}
function advance(){
 if(!session||session.finished)return;
 const q=session.qs[session.i];
 let completed=false;
 if(q.type==='flash'){
   const before=chapterReading(q.chapter);
   session.answers[q.id]={value:'Lido',correct:true};
   if(!isRead(q))stat(q,true);
   const after=chapterReading(q.chapter);completed=before.read<before.total&&after.total>0&&after.read===after.total;
 }
 if(session.i<session.qs.length-1){go(session.i+1);if(completed&&session.reader)celebrateChapter(q.chapter);return}
 if(session.reader&&mode==='lei'&&!article.trim()){
   const chapters=Object.keys(lawIndex.chapters),nextChapter=chapters.slice(chapters.indexOf(q.chapter)+1).find(k=>readingCards().some(x=>x.chapter===k));
   if(nextChapter&&area!=='all'){
     area=nextChapter;begin(readingCards().filter(x=>x.chapter===nextChapter),false,readerPlayback.playing);
     if(completed)celebrateChapter(q.chapter);return;
   }
 }
 if(session.reader)renderChapterProgress(q.chapter);
 finish();
 if(completed&&session.reader){const result=$('result');if(!result.hidden){const notice=el('p','chapter-result-notice',chapterLabel(q.chapter)+' concluído!');result.prepend(notice);celebrateChapter(q.chapter)}}
}
function go(i){if(!session||session.finished)return;if(i<0||i>=session.qs.length)return;session.i=i;renderQuestion(true)}
function finish(timeout=false){
 if(!session||session.finished)return;
 if(session.reader)pauseReaderPlayback();
 const n=session.qs.length,answered=Object.keys(session.answers).length;
 if(!timeout&&session.sim&&answered<n&&!confirm('Há '+(n-answered)+' questões sem resposta. Finalizar mesmo assim?'))return;
 if(!timeout&&!session.sim&&answered<n&&!confirm('Concluir a sessão com '+(n-answered)+' itens pendentes?'))return;
 const attempt=session.sim?makeAttempt(session,timeout):null;
 session.finished=true;clearInterval(clock);resetReaderPlayback();
 if(session.sim){
   session.qs.forEach(q=>{const a=session.answers[q.id];if(a){const old=history.items[q.id]||{attempts:0,correct:0};history.items[q.id]={attempts:old.attempts+1,correct:old.correct+Number(a.correct),last:a.correct}}});
   history.sims++;history.simAttempts.push(attempt);save();updateDashboard();renderMedalPanel();
 }
 const exercises=session.qs.filter(q=>q.type!=='flash'), marked=exercises.filter(q=>session.answers[q.id]), correct=marked.filter(q=>session.answers[q.id].correct).length;
 const flashes=session.qs.filter(q=>q.type==='flash'), read=flashes.filter(q=>session.answers[q.id]?.correct).length;
 const errors=session.qs.filter(q=>!session.answers[q.id]?.correct),denom=session.sim?n:marked.length;
 setHidden('session',true);setHidden('result',false);
 const result=$('result');result.replaceChildren(el('div','eyebrow',session.sim?'Resultado do simulado':'Sessão concluída'),el('h2','',exercises.length?'Seu desempenho':'Leitura concluída'),el('div','result-score',exercises.length?correct+' / '+denom:read+' / '+flashes.length));
 const status=el('p','result-status '+(session.sim?(correct>=20?'success':'error'):''),session.sim?(correct>=20?'Aprovada no simulado':'Abaixo do mínimo de 20 acertos'):(exercises.length?(denom?Math.round(correct/denom*100)+'% de aproveitamento':'Nenhuma questão respondida'):'Cartões lidos'));
 result.append(status);if(attempt)result.append(resultMedal(attempt));
 if(flashes.length)result.append(el('p','muted',read+' de '+flashes.length+' cartões lidos · '+(flashes.length-read)+' para revisar'));
 if(exercises.length)result.append(el('p','muted',marked.length+' respondidas · '+(marked.length-correct)+' erros · '+(exercises.length-marked.length)+' em branco'+(timeout?' · Tempo esgotado':'')));
 const actions=el('div','result-actions');let b=el('button','primary',session.sim?'Ver painel de medalhas':'Voltar aos estudos');b.onclick=()=>{session=null;renderSetup()};actions.append(b);
 b=el('button','secondary','Revisar itens pendentes');b.disabled=!errors.length;b.onclick=()=>begin(errors.map(q=>byId.get(q.id)),false);actions.append(b);result.append(actions);
 if(errors.length){result.append(el('h3','','Revisão dos itens'));for(const q of errors){const d=el('details','review-row');d.append(el('summary','',titleFor(q)+(q.type==='flash'?'':' · '+q.question)),el('p','',q.type==='flash'?q.reading:'Sua resposta: '+(session.answers[q.id]?.value||'Não respondida')));if(q.type!=='flash')d.append(el('p','','Gabarito/resposta: '+(q.type==='match'?q.pairs.map(p=>p.left+': '+p.right).join('\n'):q.correct)),el('p','',q.comment));if(q.note)d.append(el('p','',q.note));result.append(d)}}
 result.scrollIntoView({block:'start'});
}
function resumeBank(source, review=false){
 const items=pendingQuestions(source,review);
 if(!items.length)return;
 const limit=amount==='all'?items.length:Number(amount);
 switchMode(source==='bnq'?'bnq':'lei');
 if(source==='lei')kind='practice';
 order='sequence';renderSetup();
 begin(items.slice(0,limit),false);
}
appendProgress($('law-practice-card'));
appendProgress($('law-reading-card'));
for(const level of DOMAIN_LEVELS){
 const item=el('li','domain-key');item.dataset.level=level.key;
 item.append(el('i','domain-dot'),el('span','',level.label),el('small','',level.range));$('domain-legend').append(item);
}
for(const b of $('law-paths').querySelectorAll('button'))b.onclick=()=>{kind=b.dataset.kind;area='all';article='';search='';amount='all';order='sequence';renderSetup()};
$('resume-reading').onclick=()=>{switchMode('lei');kind='flash';renderSetup();begin(readingCards(),false)};
$('start').onclick=()=>begin();$('open-errors').onclick=()=>switchMode('errors');
for(const b of document.querySelectorAll('[data-resume]'))b.onclick=()=>resumeBank(b.dataset.resume);
for(const b of document.querySelectorAll('[data-review]'))b.onclick=()=>resumeBank(b.dataset.review,true);
for(const b of document.querySelectorAll('.tabs button'))b.onclick=()=>switchMode(b.dataset.mode);
$('achievement-link').onclick=()=>switchMode('sim');
$('reader-play').onclick=()=>readerPlayback.playing?pauseReaderPlayback():startReaderPlayback();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&readerPlayback.playing)pauseReaderPlayback()});
$('quit').onclick=()=>switchMode(mode);$('prev').onclick=()=>go(session.i-1);$('next').onclick=advance;$('finish').onclick=()=>finish();$('clear').onclick=()=>{if(session?.sim){delete session.answers[session.qs[session.i].id];renderQuestion()}};
$('right').onclick=()=>{const q=session.qs[session.i];record(q,'Lido',true)};
$('wrong').onclick=()=>{const q=session.qs[session.i];record(q,'Revisar depois',false)};
document.addEventListener('keydown',e=>{
 if(!session||session.finished||e.altKey||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||(!session.reader&&e.target.tagName==='BUTTON'))return;
 if(/^[1-4]$/.test(e.key)){const b=$('options').querySelector('[data-index="'+(Number(e.key)-1)+'"]');if(b&&!b.disabled){e.preventDefault();b.click()}}
 if(e.key==='ArrowRight'&&(session.reader||session.i+1<session.qs.length)){e.preventDefault();if(session.reader)advance();else go(session.i+1)}
 if(e.key==='ArrowLeft'&&session.i>0){e.preventDefault();go(session.i-1)}
});
(async()=>{
 try{
  lawIndex=await load('lei-indice.json');try{plateMap=await load('placas-map.json')}catch{}const bnqJobs=Object.keys(MODULES).map(m=>load('bnq-'+m+'.json'));const legalJobs=Object.keys(lawIndex.chapters).map(c=>load('lei-'+c.replace(' ','-').toLowerCase()+'.json'));
  const [bnq,legal]=await Promise.all([Promise.all(bnqJobs),Promise.all(legalJobs)]);
  const study=CTBStudy.build(legal);
  questions=[...bnq.flat().map(q=>({...q,type:'mc',source:'bnq'})),...study.cards.map(q=>({...q,source:'lei'}))];byId=new Map(questions.map(q=>[q.id,q]));
  if(byId.size!==questions.length)throw Error('IDs duplicados no banco');
  $('bnq-count').textContent=num(bnq.flat().length);$('ctb-count').textContent=num(study.cards.filter(q=>q.type==='flash').length);$('article-count').textContent=num(lawIndex.articles.filter(a=>a.count).length);
  renderSetup();
 }catch(e){$('loading').textContent='Não foi possível carregar o banco: '+e.message+'. Atualize a página e tente novamente.'}
})();
})();
