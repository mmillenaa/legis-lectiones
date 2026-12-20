/* Formatos de estudo da lei seca; a redação-base e os IDs originais
 * permanecem nos bancos JSON. Exercícios novos têm IDs próprios. */
const CTBStudy = (() => {
  const formats = {
    flash: 'Cartão de leitura',
    keyword: 'Palavra-chave',
    tf: 'Verdadeiro ou falso',
    match: 'Arrastar e associar',
    mc: 'Múltipla escolha'
  };

  // Lacunas pontuais: apenas termos jurídicos, direção, prazos e valores.
  // Cada trecho e alternativa correta são conferidos contra a redação-base.
  const keywords = [
    ['CTB-1-4', 'objetivamente', ['subjetivamente', 'solidariamente', 'subsidiariamente']],
    ['CTB-29-2', 'lado direito', ['lado esquerdo', 'centro da via', 'acostamento']],
    ['CTB-29-7', 'direita', ['esquerda', 'retaguarda', 'faixa central']],
    ['CTB-29-19', 'pela esquerda', ['pela direita', 'pelo acostamento', 'pela contramão']],
    ['CTB-40-5', 'luz alta', ['luz de posição', 'luz de placa', 'pisca-alerta']],
    ['CTB-58-1', 'mesmo sentido', ['sentido contrário', 'sentido transversal', 'sentido alternado']],
    ['CTB-61-4', 'oitenta', ['sessenta', 'quarenta', 'trinta']],
    ['CTB-61-5', 'sessenta', ['oitenta', 'quarenta', 'trinta']],
    ['CTB-61-6', 'quarenta', ['oitenta', 'sessenta', 'trinta']],
    ['CTB-61-7', 'trinta', ['oitenta', 'sessenta', 'quarenta']],
    ['CTB-64-1', 'bancos traseiros', ['bancos dianteiros', 'compartimentos de carga', 'assentos externos']],
    ['CTB-68-2', 'pedestre', ['motociclista', 'motorista profissional', 'condutor de ciclomotor']],
    ['CTB-69-1', 'cinqüenta metros', ['dez metros', 'vinte metros', 'cem metros']],
    ['CTB-80-4', 'proprietário', ['condutor', 'passageiro', 'fabricante do veículo']],
    ['CTB-89-2', 'agente de trânsito', ['proprietário do veículo', 'pedestre', 'condutor']],
    ['CTB-140-5', 'RENACH', ['RENAVAM', 'RENAINF', 'Registro Civil']],
    ['CTB-148-3', 'um ano', ['seis meses', 'dois anos', 'cinco anos']],
    ['CTB-259-2', 'sete pontos', ['cinco pontos', 'quatro pontos', 'três pontos']],
    ['CTB-259-3', 'cinco pontos', ['sete pontos', 'quatro pontos', 'três pontos']],
    ['CTB-259-4', 'quatro pontos', ['sete pontos', 'cinco pontos', 'três pontos']],
    ['CTB-259-5', 'três pontos', ['sete pontos', 'cinco pontos', 'quatro pontos']],
    ['CTB-261-3', '20 (vinte) pontos', ['30 (trinta) pontos', '40 (quarenta) pontos', '10 (dez) pontos']],
    ['CTB-261-4', '30 (trinta) pontos', ['20 (vinte) pontos', '40 (quarenta) pontos', '10 (dez) pontos']],
    ['CTB-261-5', '40 (quarenta) pontos', ['20 (vinte) pontos', '30 (trinta) pontos', '10 (dez) pontos']],
    ['CTB-281-A-1', '30 (trinta) dias', ['15 (quinze) dias', '60 (sessenta) dias', '90 (noventa) dias']]
  ];

  // Afirmações autorais curtas, com fundamento no dispositivo correspondente.
  const statements = [
    ['CTB-1-3', 'O trânsito em condições seguras é um direito de todos e um dever dos órgãos e entidades do Sistema Nacional de Trânsito.', true],
    ['CTB-29-6', 'Em uma rotatória sem sinalização, a preferência é de quem pretende entrar nela.', false],
    ['CTB-29-7', 'Nos demais cruzamentos sem sinalização (fora das hipóteses de rodovia e rotatória), tem preferência quem vem pela direita.', true],
    ['CTB-29-19', 'A ultrapassagem deve sempre ser feita pela direita.', false],
    ['CTB-40-5', 'Em via não iluminada, deve-se usar luz alta, exceto ao cruzar com outro veículo ou ao segui-lo.', true],
    ['CTB-58-1', 'Em via urbana sem ciclovia, ciclofaixa ou acostamento, o ciclista deve circular no sentido contrário ao fluxo.', false],
    ['CTB-65-1', 'O cinto de segurança é obrigatório para condutor e passageiros, ressalvadas as situações regulamentadas pelo CONTRAN.', true],
    ['CTB-68-2', 'O ciclista desmontado que empurra a bicicleta equipara-se ao pedestre em direitos e deveres.', true],
    ['CTB-68-4', 'Em via rural sem acostamento utilizável, a regra é o pedestre caminhar no mesmo sentido dos veículos.', false],
    ['CTB-80-4', 'A sinalização em vias internas de condomínios e estacionamentos privados de uso coletivo é responsabilidade do proprietário.', true],
    ['CTB-89-2', 'As ordens do agente de trânsito prevalecem sobre as normas de circulação e os outros sinais.', true],
    ['CTB-89-3', 'Os demais sinais de trânsito prevalecem sobre as indicações do semáforo.', false],
    ['CTB-140-3', 'Saber ler e escrever é um requisito para a habilitação.', true],
    ['CTB-148-3', 'A Permissão para Dirigir tem validade de cinco anos.', false],
    ['CTB-259-2', 'Uma infração gravíssima computa sete pontos, ressalvadas as hipóteses legais de não atribuição de pontuação.', true],
    ['CTB-259-5', 'Uma infração leve computa cinco pontos.', false],
    ['CTB-261-3', 'Na regra geral de suspensão por pontos, o limite é de 20 pontos em 12 meses quando há duas ou mais infrações gravíssimas.', true],
    ['CTB-281-A-1', 'O prazo de defesa prévia indicado na notificação pode ser inferior a 30 dias.', false]
  ];

  function build(documents) {
    const original = documents.flatMap(d => d.cards);
    const byId = new Map(original.map(q => [q.id, q]));
    const articles = Object.fromEntries(documents.flatMap(d => d.articles).map(a => [a.article, a.text]));
    const base = (id, suffix, type) => {
      const q = byId.get(id);
      if (!q) throw Error('Dispositivo ausente: ' + id);
      return {id: id + '-' + suffix, type, chapter: q.chapter, article: q.article, ref: q.ref, context: q.context, comment: q.comment};
    };
    const cards = original.map(q => q.type === 'recall'
      ? {...q, type: 'flash', question: q.chapter === 'Anexo I' ? q.correct : q.ref,
          reading: q.chapter === 'Anexo I' ? q.context : q.comment,
          context: q.chapter === 'Anexo I' ? '' : q.context}
      : q);

    const practice = keywords.map(([id, term, wrong]) => {
      const q = base(id, 'palavra', 'keyword');
      if (!q.comment.includes(term)) throw Error('Palavra não encontrada: ' + id);
      return {...q, question: q.comment.replace(term, '_____'), correct: term, wrong};
    });
    for (const [id, statement, truth] of statements) {
      practice.push({...base(id, 'vf', 'tf'), question: statement, context: '', correct: truth ? 'Verdadeiro' : 'Falso', wrong: [truth ? 'Falso' : 'Verdadeiro']});
    }
    // Reaproveita classificações já existentes sem modificar seus gabaritos.
    const classifications = original.filter(q => q.type === 'mc' && q.id.includes('-class-') && q.context);
    classifications.filter((_, i) => i % 5 === 0).forEach((q, i) => {
      const truth = i % 2 === 0;
      const nature = truth ? q.correct : q.wrong[0];
      practice.push({...base(q.id, 'vf', 'tf'), question: 'A infração descrita é de natureza ' + nature.toLowerCase() + '.', correct: truth ? 'Verdadeiro' : 'Falso', wrong: [truth ? 'Falso' : 'Verdadeiro']});
    });

    function group(id, title, pairs) {
      const items = pairs.map(([key, left, right]) => {
        const q = byId.get(key);
        if (!q) throw Error('Associação sem fonte: ' + key);
        return {left, right, ref: q.ref, explanation: q.comment};
      });
      const q = base(pairs[0][0], id, 'match');
      practice.push({...q, question: title, context: '', pairs: items,
        articleRefs: [...new Set(pairs.map(([key]) => byId.get(key).article))],
        ref: [...new Set(items.map(p => p.ref))].join(' / '),
        correct: items.map(p => p.left + ' → ' + p.right).join('\n'),
        comment: items.map(p => p.ref + ': ' + p.explanation).join('\n')});
    }
    group('velocidades', 'Associe a via urbana à velocidade máxima quando não houver sinalização regulamentadora.', [
      ['CTB-61-4','Via de trânsito rápido','80 km/h'], ['CTB-61-5','Via arterial','60 km/h'],
      ['CTB-61-6','Via coletora','40 km/h'], ['CTB-61-7','Via local','30 km/h']
    ]);
    group('pontos', 'Associe a natureza da infração à respectiva pontuação prevista no art. 259.', [
      ['CTB-259-2','Gravíssima','7 pontos'], ['CTB-259-3','Grave','5 pontos'],
      ['CTB-259-4','Média','4 pontos'], ['CTB-259-5','Leve','3 pontos']
    ]);
    group('suspensao', 'Associe a quantidade de infrações gravíssimas ao limite geral de pontos em 12 meses.', [
      ['CTB-261-3','Duas ou mais gravíssimas','20 pontos'],
      ['CTB-261-4','Uma gravíssima','30 pontos'], ['CTB-261-5','Nenhuma gravíssima','40 pontos']
    ]);
    group('sinalizacao', 'Associe cada elemento àquilo sobre o qual prevalece (art. 89).', [
      ['CTB-89-2','Ordens do agente','Normas de circulação e outros sinais'],
      ['CTB-89-3','Indicações do semáforo','Demais sinais'],
      ['CTB-89-4','Indicações dos sinais','Demais normas de trânsito']
    ]);
    group('preferencias', 'Associe cada situação de cruzamento sem sinalização à preferência correspondente.', [
      ['CTB-29-5','Apenas um fluxo vem de rodovia','Quem circula na rodovia'],
      ['CTB-29-6','Rotatória','Quem já circula na rotatória'],
      ['CTB-29-7','Demais cruzamentos','Quem vem pela direita']
    ]);
    const definitions = [
      ['espacos', [1,13,73]], ['imobilizacao', [33,68]],
      ['vias-rurais', [34,91]], ['veiculos', [9,27,61,62]],
      ['vias-urbanas', [116,117,118,119]]
    ];
    for (const [id, keys] of definitions) {
      group(id, 'Associe cada definição ao conceito correspondente do Anexo I.', keys.map(n => {
        const key = 'CTB-ANEXO-I-' + n, q = byId.get(key);
        return [key, q.context, q.correct];
      }));
    }
    return {cards: [...cards, ...practice], articles};
  }
  return {build, formats};
})();
