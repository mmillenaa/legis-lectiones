import fs from 'fs';
import path from 'path';

const PASTA_JSONS = './ctb';
const PASTA_PLACAS = './ctb/placas';
const MAPA_SAIDA = './ctb/placas-map.json';
const UA = 'legis-lectiones-study-app/1.0 (https://github.com/mmillenaa/legis-lectiones)';
const API = 'https://commons.wikimedia.org/w/api.php';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pausa = ms => new Promise(r => setTimeout(r, ms));
const urlArquivo = nome => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(nome)}`;

async function baixar(url, destino) {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': UA } });
    if (!res.ok) return false;
    const texto = await res.text();
    if (!texto.includes('<svg')) return false;
    fs.writeFileSync(destino, texto);
    return true;
  } catch { return false; }
}

// Plano B: procura o arquivo no Commons pelo código (com limite de palavra: A-1 não casa com A-19)
async function buscarNoCommons(codigo) {
  const params = new URLSearchParams({
    action: 'query', list: 'search', srnamespace: '6', srlimit: '20',
    srsearch: `Brasil ${codigo} svg`, format: 'json'
  });
  try {
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } });
    const json = await res.json();
    const re = new RegExp(`(^|[^A-Za-z0-9])${esc(codigo)}([^A-Za-z0-9]|$)`, 'i');
    const achado = json.query.search
      .map(r => r.title.replace(/^File:/, ''))
      .find(t => t.toLowerCase().endsWith('.svg') && re.test(t));
    return achado || null;
  } catch { return null; }
}

(async () => {
  fs.mkdirSync(PASTA_PLACAS, { recursive: true });

  // Códigos vêm do campo "plate" das questões do BNQ
  const codigos = new Set();
  for (const f of fs.readdirSync(PASTA_JSONS).filter(f => /^bnq-\d+\.json$/.test(f))) {
    const dados = JSON.parse(fs.readFileSync(path.join(PASTA_JSONS, f), 'utf8'));
    for (const q of [dados].flat(2)) if (q && q.plate) codigos.add(String(q.plate).trim().toUpperCase());
  }
  console.log(`🔎 ${codigos.size} códigos de placa encontrados.`);

  const mapa = {};
  const faltantes = [];

  for (const codigo of codigos) {
    const destino = path.join(PASTA_PLACAS, `${codigo}.svg`);
    if (fs.existsSync(destino) && fs.statSync(destino).size > 100) {
      mapa[codigo] = `placas/${codigo}.svg`;
      console.log(`✓ ${codigo} (já existe)`);
      continue;
    }
    let ok = false;
    for (const nome of [`Brasil ${codigo}.svg`, `Placa ${codigo}.svg`]) {
      ok = await baixar(urlArquivo(nome), destino);
      if (ok) break;
    }
    if (!ok) {
      const achado = await buscarNoCommons(codigo);
      if (achado) ok = await baixar(urlArquivo(achado), destino);
    }
    if (ok) { mapa[codigo] = `placas/${codigo}.svg`; console.log(`✓ ${codigo} baixada`); }
    else { faltantes.push(codigo); console.warn(`✗ ${codigo} não encontrada`); }
    await pausa(250);
  }

  fs.writeFileSync(MAPA_SAIDA, JSON.stringify(mapa, null, 2));
  console.log(`\n✅ ${Object.keys(mapa).length} placas no mapa.`);
  if (faltantes.length) console.warn(`⚠️ Sem imagem (${faltantes.length}): ${faltantes.join(', ')}`);
})();
