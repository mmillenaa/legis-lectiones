import fs from 'fs';
import path from 'path';
import https from 'https';

// Ajuste os caminhos conforme sua estrutura
const PASTA_JSONS = './ctb';          // onde estão os bnq-*.json e lei-*.json
const PASTA_PLACAS = './ctb/placas';  // onde as imagens serão salvas
const MAPA_SAIDA = './ctb/placas-map.json';

// Regex que captura códigos como R-1, R-37, R-24a, R-4b, etc.
const REGEX_CODIGO = /\bR-\d+[a-z]?\b/gi;

function baixarArquivo(url, destino) {
  return new Promise((resolve) => {
    const arquivo = fs.createWriteStream(destino);
    https.get(url, (res) => {
      if (res.statusCode === 200) {
        res.pipe(arquivo);
        arquivo.on('finish', () => {
          arquivo.close();
          resolve(true);
        });
      } else {
        arquivo.close();
        if (fs.existsSync(destino)) fs.unlinkSync(destino);
        resolve(false);
      }
    }).on('error', () => {
      arquivo.close();
      if (fs.existsSync(destino)) fs.unlinkSync(destino);
      resolve(false);
    });
  });
}

(async () => {
  // Cria a pasta de placas, se não existir
  if (!fs.existsSync(PASTA_PLACAS)) {
    fs.mkdirSync(PASTA_PLACAS, { recursive: true });
  }

  // Lê todos os arquivos JSON da pasta
  const arquivos = fs.readdirSync(PASTA_JSONS).filter(f => f.endsWith('.json'));
  const codigos = new Set();

  for (const arquivo of arquivos) {
    const caminho = path.join(PASTA_JSONS, arquivo);
    const conteudo = fs.readFileSync(caminho, 'utf8');
    const matches = conteudo.match(REGEX_CODIGO) || [];
    matches.forEach(m => codigos.add(m.toUpperCase()));
  }

  console.log(`🔎 Encontrados ${codigos.size} códigos de placa nos JSONs.`);

  const mapa = {};
  let baixadas = 0;
  let faltantes = [];

  for (const codigo of codigos) {
    const nomeArquivo = `Brasil_${codigo}.svg`;
    const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(nomeArquivo)}`;
    const destino = path.join(PASTA_PLACAS, `${codigo}.svg`);

    if (fs.existsSync(destino)) {
      mapa[codigo] = `placas/${codigo}.svg`;
      baixadas++;
      console.log(`✓ ${codigo} (já existe)`);
      continue;
    }

    const ok = await baixarArquivo(url, destino);
    if (ok) {
      mapa[codigo] = `placas/${codigo}.svg`;
      baixadas++;
      console.log(`✓ ${codigo} baixada`);
    } else {
      faltantes.push(codigo);
      console.warn(`✗ ${codigo} não encontrada no Wikimedia Commons`);
    }
  }

  // Salva o mapa (apenas para os códigos que tiveram imagem)
  fs.writeFileSync(MAPA_SAIDA, JSON.stringify(mapa, null, 2));

  console.log(`\n✅ ${baixadas} imagens baixadas.`);
  if (faltantes.length) {
    console.warn(`⚠️  ${faltantes.length} códigos sem imagem: ${faltantes.join(', ')}`);
    console.warn(`   Você pode usar um placeholder para eles no front-end.`);
  }
  console.log(`📁 Mapa salvo em: ${MAPA_SAIDA}`);
})();
