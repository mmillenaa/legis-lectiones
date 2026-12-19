import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Rode da RAIZ do repositório:  node ctb/build-placas.mjs
const PASTA_JSONS = './ctb';
const PASTA_PLACAS = './ctb/placas';
const MAPA_SAIDA = './ctb/placas-map.json';
const CATALOGO_SAIDA = './ctb/placas-catalogo.txt';
const PASTA_MANUAL = './ctb/placas-manual'; // coloque aqui imagens avulsas, nomeadas pelo código (ex.: R-44.png)
const UA = 'legis-lectiones-study-app/1.0 (https://github.com/mmillenaa/legis-lectiones)';
const API = 'https://commons.wikimedia.org/w/api.php';

// Códigos das questões que não batem com o Manual -> código real da placa
// (formato: 'CÓDIGO NA QUESTÃO': 'CÓDIGO REAL'). Confira e ajuste se precisar.
const ALIASES = {
  'R-35': 'R-36B',   // "pedestres à esquerda e ciclistas à direita" = R-36b no Manual
};

const pausa = ms => new Promise(r => setTimeout(r, ms));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// O Commons usa sufixo minúsculo: Brasil_R-4a.svg, Brasil_R-6b.svg...
const nomesPossiveis = c => {
  const m = c.match(/^([A-Z]+-\d+)([A-Z]?)$/);
  const baixo = m ? m[1] + m[2].toLowerCase() : c;
  return [...new Set([`Brasil_${baixo}.svg`, `Brasil_${c}.svg`, `Placa_${baixo}.svg`])];
};

// URL direta do arquivo: o caminho vem das 2 primeiras letras do MD5 do nome
// ex.: Brasil_R-4a.svg -> .../commons/3/38/Brasil_R-4a.svg
const urlDireta = nome => {
  const h = crypto.createHash('md5').update(nome).digest('hex');
  return `https://upload.wikimedia.org/wikipedia/commons/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(nome)}`;
};

let ultimoErro = '';

// Baixa um SVG (com novas tentativas se o Wikimedia pedir para esperar)
async function baixar(url, destino, tentativas = 3) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA } });
      if (res.status === 429 || res.status >= 500) { ultimoErro = `HTTP ${res.status}`; await pausa(1500 * (i + 1)); continue; }
      if (!res.ok) { ultimoErro = `HTTP ${res.status}`; return false; }
      const texto = await res.text();
      if (!/<(\w+:)?svg[\s>]/i.test(texto)) { ultimoErro = 'conteúdo não parece SVG'; return false; }
      fs.writeFileSync(destino, texto);
      return true;
    } catch (e) { ultimoErro = e.message; await pausa(800); }
  }
  return false;
}

// Lista TODOS os arquivos do Commons que começam com Brasil_R-, Brasil_A-, Brasil_SAU- etc.
async function carregarCatalogo(grupos) {
  const catalogo = new Map(); // nome do arquivo -> url
  for (const g of grupos) {
    let cont = null;
    do {
      const params = new URLSearchParams({
        action: 'query', list: 'allimages', aiprefix: `Brasil_${g}-`, ailimit: '500', format: 'json'
      });
      if (cont) params.set('aicontinue', cont);
      try {
        const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } });
        const json = await res.json();
        for (const im of json.query?.allimages || []) catalogo.set(im.name, im.url);
        cont = json.continue?.aicontinue || null;
      } catch { cont = null; }
      await pausa(200);
    } while (cont);
  }
  return catalogo;
}

(async () => {
  fs.mkdirSync(PASTA_PLACAS, { recursive: true });
  fs.mkdirSync(PASTA_MANUAL, { recursive: true });

  // Códigos do campo "plate" (aceita campos com 2 códigos, ex.: "A-32a e A-32b")
  const codigos = new Set();
  for (const f of fs.readdirSync(PASTA_JSONS).filter(f => /^bnq-\d+\.json$/.test(f))) {
    const dados = JSON.parse(fs.readFileSync(path.join(PASTA_JSONS, f), 'utf8'));
    for (const q of [dados].flat(2)) {
      for (const c of String(q?.plate || '').toUpperCase().match(/[A-Z]{1,3}-\d+[A-Z]?/g) || []) codigos.add(c);
    }
  }
  console.log(`🔎 ${codigos.size} códigos de placa encontrados.`);

  const mapa = {};
  let pendentes = [];

  // Fase 1: tentativa direta pelo padrão de nome (rápida)
  for (const codigo of codigos) {
    const real = ALIASES[codigo] || codigo;
    const destino = path.join(PASTA_PLACAS, `${real}.svg`);
    if (fs.existsSync(destino) && fs.statSync(destino).size > 100) {
      mapa[codigo] = `placas/${real}.svg`;
      console.log(`✓ ${codigo} (já existe)`);
      continue;
    }
    let ok = false;
    for (const nome of nomesPossiveis(real)) {
      ok = await baixar(urlDireta(nome), destino);
      if (ok) break;
    }
    if (ok) { mapa[codigo] = `placas/${real}.svg`; console.log(`✓ ${codigo} baixada`); }
    else pendentes.push(codigo);
    await pausa(150);
  }

  // Fase 2: para as que faltam, consulta o catálogo do Commons (e salva a lista para você inspecionar)
  let faltantes = [];
  if (pendentes.length) {
    console.log(`\n🔍 ${pendentes.length} pendentes — consultando o catálogo do Commons...`);
    const grupos = [...new Set(pendentes.map(c => (ALIASES[c] || c).split('-')[0]))];
    const catalogo = await carregarCatalogo(grupos);
    fs.writeFileSync(CATALOGO_SAIDA, [...catalogo.keys()].sort().join('\n'));
    console.log(`📄 ${catalogo.size} arquivos listados em ${CATALOGO_SAIDA}`);

    for (const codigo of pendentes) {
      const real = ALIASES[codigo] || codigo;
      const destino = path.join(PASTA_PLACAS, `${real}.svg`);
      const re = new RegExp(`^(Brasil|Placa)_${esc(real)}([^A-Za-z0-9]|\\.)`, 'i');
      const achado = [...catalogo.entries()].find(([nome]) => nome.toLowerCase().endsWith('.svg') && re.test(nome));
      if (achado && await baixar(achado[1], destino)) {
        mapa[codigo] = `placas/${real}.svg`;
        console.log(`✓ ${codigo} baixada (catálogo: ${achado[0]})`);
      } else {
        faltantes.push(codigo);
        if (achado) console.warn(`   ↳ ${codigo}: achei "${achado[0]}" no catálogo, mas o download falhou (${ultimoErro}) — ${achado[1]}`);
        const base = real.match(/^[A-Z]+-\d+/)?.[0] || real;
        const parecidos = [...catalogo.keys()].filter(n => n.toLowerCase().includes(base.toLowerCase())).slice(0, 5);
        console.warn(`✗ ${codigo} não encontrada` + (parecidos.length ? ` — parecidos no Commons: ${parecidos.join(', ')}` : ''));
      }
    }
  }

  // Imagens colocadas à mão em ctb/placas-manual/ (R-44.png, SAU-10.jpg...) têm prioridade
  for (const f of fs.readdirSync(PASTA_MANUAL)) {
    const m = f.match(/^(.+)\.(svg|png|jpe?g|webp)$/i);
    if (!m) continue;
    const codigo = m[1].toUpperCase();
    mapa[codigo] = `placas-manual/${f}`;
    faltantes = faltantes.filter(c => c !== codigo);
    console.log(`✓ ${codigo} (manual: ${f})`);
  }

  fs.writeFileSync(MAPA_SAIDA, JSON.stringify(mapa, null, 2));
  console.log(`\n✅ ${Object.keys(mapa).length} placas no mapa.`);
  if (faltantes.length) console.warn(`⚠️ Sem imagem (${faltantes.length}): ${faltantes.join(', ')}`);
})();