// =====================================================================
//  api.js — conversa com o Worker (backend).   versão 7
//  O endereço do Worker fica no config.js (API_URL).
// =====================================================================
(function () {
  'use strict';
  const CFG = window.APP_CONFIG || {};
  const API = String(CFG.API_URL || (CFG.TRANSPORTE ? 'https://demo.local' : '')).replace(/\/+$/, '');
  const transporte = CFG.TRANSPORTE || ((url, init) => fetch(url, init));

  // ---- qual barbearia? endereço /nome-da-barbearia (ou ?b=nome na prévia) ----
  const RESERVADOS = ['dono', 'entrar'];
  const seg = CFG.DEMO ? '' : (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
  const qB = (new URLSearchParams(location.search).get('b') || '').toLowerCase();
  const ehDono = seg === 'dono' || location.hash === '#dono';
  let LOJA = /^[a-z0-9-]{3,40}$/.test(qB) ? qB : (/^[a-z0-9-]{3,40}$/.test(seg) && !RESERVADOS.includes(seg) ? seg : (CFG.DEMO && !ehDono ? (CFG.LOJA_PADRAO || 'demo') : ''));
  if (CFG.DEMO && !qB && ehDono) LOJA = '';
  try { if (LOJA) localStorage.setItem('barb_ultima_loja', LOJA); } catch (e) { /* sem storage */ }

  // ===== REGRAS COMPARTILHADAS — idênticas no site (api.js) e no Worker =====
const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito', credito: 'Cartão de crédito', outro: 'Outro' };
const CATEGORIAS_DESPESA = ['Aluguel', 'Energia', 'Água', 'Internet e telefone', 'Produtos e estoque', 'Manutenção', 'Limpeza', 'Marketing', 'Impostos e taxas', 'Taxas de cartão', 'Salários e pró-labore', 'Equipamentos', 'Outros'];
const CATEGORIAS_PRODUTO = { bebida: 'Bebida', produto: 'Produto de venda', insumo: 'Insumo (uso interno)', outro: 'Outro' };
// módulos que o dono libera ou bloqueia por barbearia (agenda, serviços, barbeiros e site são sempre liberados)
const MODULOS = { barbeiro: 'Área do barbeiro', clientes: 'Clientes (cadastro e histórico)', planos: 'Planos e mensalidades', estoque: 'Estoque e comanda', financeiro: 'Financeiro, comissões e relatórios', despesas: 'Despesas' };
const PACOTES = {
  basico: { nome: 'Básico', modulos: ['clientes'] },
  profissional: { nome: 'Profissional', modulos: ['barbeiro', 'clientes', 'financeiro', 'despesas'] },
  completo: { nome: 'Completo', modulos: ['barbeiro', 'clientes', 'planos', 'estoque', 'financeiro', 'despesas'] },
};
const CATEGORIAS_SERVICO = { cabelo: 'Cabelo', barba: 'Barba', cabelo_barba: 'Cabelo + barba', outro: 'Outro (não entra no plano)' };
// lançamentos do barbeiro: crédito (+) aumenta o que ele tem a receber; débito (−) diminui
const TIPOS_LANC = { pagamento: ['Pagamento', -1], vale: ['Vale / adiantamento', -1], desconto: ['Desconto / cobrança', -1], salario: ['Salário', 1], bonus: ['Bônus', 1] };
const sinalLanc = t => (TIPOS_LANC[t] || TIPOS_LANC.pagamento)[1];
function toMin(h) { if (!h) return 0; const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); }
function soDigitos(s) { return String(s || '').replace(/\D/g, ''); }
function ehData(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function ehMes(s) { return typeof s === 'string' && /^\d{4}-\d{2}$/.test(s); }
function somarDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function limitesMes(mes) { const [y, m] = mes.split('-').map(Number); const fim = new Date(Date.UTC(y, m, 0)).getUTCDate(); return [mes + '-01', mes + '-' + String(fim).padStart(2, '0')]; }
function novoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function fazServicos(b, ids) { return !b.servicos || !b.servicos.length || ids.every(i => b.servicos.includes(i)); }
function r2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
function soma(l) { return r2(l.reduce((a, v) => a + (Number(v) || 0), 0)); }

function horariosLivres(o) {
  const { barbeiro: b, data, duracao, ocupados = [], bloqueios = [], config = {}, hoje, agoraMin, ignorarAntecedencia } = o;
  if (!b || !b.ativo || !duracao || data < hoje) return [];
  const h = (b.horarios || [])[new Date(data + 'T12:00:00Z').getUTCDay()];
  if (!h || !h.aberto) return [];
  const doBarb = bloqueios.filter(x => (!x.barbeiroId || x.barbeiroId === b.id) && x.data <= data && (x.dataFim || x.data) >= data);
  if (doBarb.some(x => x.diaInteiro)) return [];
  const ocup = [];
  doBarb.forEach(x => ocup.push([toMin(x.inicio), toMin(x.fim)]));
  ocupados.filter(x => x.barbeiroId === b.id).forEach(x => ocup.push([x.inicio, x.fim]));
  const passo = Number(config.grade) || 15;
  const minimo = data === hoje ? agoraMin + (ignorarAntecedencia ? 0 : Number(config.antecedencia) || 0) : -1;
  const out = [];
  for (let t = toMin(h.inicio); t + duracao <= toMin(h.fim); t += passo) {
    if (t < minimo) continue;
    if (ocup.some(([a, z]) => t < z && t + duracao > a)) continue;
    out.push(t);
  }
  return out;
}

function montarAgendamento(D, d, admin, hoje, agoraMin) {
  const nome = String(D.cliente ? D.cliente.nome : d.clienteNome || '').trim().slice(0, 80);
  const tel = soDigitos(D.cliente ? D.cliente.telefone : d.clienteTelefone).slice(0, 13);
  if (nome.length < 2) throw new Error('Informe o nome do cliente.');
  if (tel.length < 10) throw new Error('Informe um telefone com DDD.');
  if (!ehData(d.data)) throw new Error('Data inválida.');
  const ids = Array.isArray(d.servicoIds) ? d.servicoIds.map(String) : [];
  const servs = ids.map(id => D.servicos.find(s => s.id === id && s.ativo)).filter(Boolean);
  if (!servs.length || servs.length !== ids.length) throw new Error('Serviço indisponível. Atualize a página.');
  const dur = servs.reduce((a, s) => a + Number(s.duracao), 0);
  const cob = D.cobertura || { cobertos: [] };
  const total = soma(servs.filter(s => !cob.cobertos.includes(s.id)).map(s => s.preco));
  const valorRef = soma(servs.filter(s => cob.cobertos.includes(s.id)).map(s => s.preco));
  const inicio = Number(d.inicio);
  if (!Number.isInteger(inicio)) throw new Error('Horário inválido.');
  if (!admin && d.data > somarDias(hoje, (Number(D.config.diasAFrente) || 30) - 1)) throw new Error('Data fora do período de agendamento.');
  if (!admin && D.futurosDoTelefone >= 3) throw new Error('Você já tem 3 horários marcados. Fale com a barbearia para marcar mais.');
  const cand = D.barbeiros.filter(b => b.ativo && fazServicos(b, ids) && (!d.barbeiroId || b.id === d.barbeiroId));
  const livres = cand.filter(b => horariosLivres({
    barbeiro: b, data: d.data, duracao: dur, ocupados: D.ocupados, bloqueios: D.bloqueios,
    config: D.config, hoje, agoraMin, ignorarAntecedencia: admin,
  }).includes(inicio));
  if (!livres.length) throw new Error('Esse horário não está mais disponível. Escolha outro.');
  const carga = id => D.ocupados.filter(o => o.barbeiroId === id).length;
  livres.sort((a, b) => carga(a.id) - carga(b.id));
  const b = livres[0];
  return {
    id: novoId(), barbeiroId: b.id, barbeiroNome: b.nome, servicoIds: ids,
    servicosNome: servs.map(s => s.nome).join(' + '), data: d.data, inicio, fim: inicio + dur,
    duracao: dur, total, clienteNome: nome, clienteTelefone: tel,
    obs: String(d.obs || '').trim().slice(0, 300), status: 'confirmado',
    origem: admin ? 'balcao' : 'site', criadoEm: new Date().toISOString(),
    conferido: false, anexos: [], obsInterna: '', itens: [],
    clienteId: D.cliente ? D.cliente.id : '',
    plano: cob.cobertos.length ? { assinaturaId: cob.assinaturaId, planoNome: cob.planoNome, cobertos: cob.cobertos, consumo: cob.consumo, valorReferencia: valorRef } : null,
  };
}

// --- finalização e comissão ---
function pctComissao(b) {
  const v = b && b.comissao !== undefined && b.comissao !== null && b.comissao !== '' ? Number(b.comissao) : 50;
  return Math.max(0, Math.min(100, isNaN(v) ? 50 : v));
}
function checarFinalizar(a, por, hoje) {
  if (a.status === 'cancelado') throw new Error('Agendamento cancelado. Reabra antes de finalizar.');
  if (por === 'barbeiro' && a.conferido) throw new Error('Esse atendimento já foi conferido pela gerência.');
  if (por === 'barbeiro' && a.data > hoje) throw new Error('Só dá para finalizar atendimentos de hoje ou de dias anteriores.');
}
function totalItens(a) { return soma((a.itens || []).map(i => i.preco * i.qtd)); }
function calcPagamento(a, pct, valorServico, forma, obs, por, quando) {
  const vs = Math.max(0, r2(valorServico)), vi = totalItens(a);
  const ref = a.plano ? r2(a.plano.valorReferencia) : 0; // serviço coberto pelo plano: comissão sobre o valor de tabela
  const cs = r2((vs + ref) * pct / 100), ci = soma((a.itens || []).map(i => i.preco * i.qtd * (Number(i.comissao) || 0) / 100));
  return { forma, valorServico: vs, valorItens: vi, valor: r2(vs + vi), valorPlano: ref, desconto: Math.max(0, r2(Number(a.total) - vs)), comissaoPct: pct, comissaoServico: cs, comissaoItens: ci, comissaoValor: r2(cs + ci), obs, finalizadoEm: quando, finalizadoPor: por };
}
// barbeiro não pode cobrar acima da tabela (inflaria a comissão) e desconto exige motivo
function checarValorBarbeiro(a, d) {
  const bruto = d.valorServico !== undefined ? d.valorServico : d.valor;
  if (bruto === '' || bruto === undefined || bruto === null) return;
  const v = r2(bruto), t = r2(a.total);
  if (!(v >= 0)) throw new Error('Valor inválido.');
  if (v > t) throw new Error('Valor acima da tabela (R$ ' + t.toFixed(2).replace('.', ',') + '). Serviço extra vai na comanda; outros acertos, peça à gerência.');
  if (v < t && String(d.obs || '').trim().length < 3) throw new Error('Deu desconto? Escreva o motivo na observação.');
}
function aplicarFinalizacao(a, b, d, por) {
  const bruto = d.valorServico !== undefined ? d.valorServico : d.valor;
  const vs = bruto === '' || bruto === undefined || bruto === null ? a.total : bruto;
  return {
    ...a, status: 'concluido', conferido: false,
    pagamento: calcPagamento(a, pctComissao(b), vs, FORMAS[d.forma] ? d.forma : 'outro', String(d.obs || '').trim().slice(0, 200), por, new Date().toISOString()),
  };
}
function recalcularPagamento(a) {
  if (!a.pagamento) return a;
  const p = a.pagamento, vs = p.valorServico !== undefined ? p.valorServico : p.valor;
  return { ...a, pagamento: calcPagamento(a, p.comissaoPct, vs, p.forma, p.obs || '', p.finalizadoPor, p.finalizadoEm) };
}
function checarStatus(a, status, por) {
  if (!['confirmado', 'faltou', 'cancelado'].includes(status)) throw new Error('Status inválido.');
  if (por === 'barbeiro' && a.conferido) throw new Error('Esse atendimento já foi conferido pela gerência.');
}
function checarComanda(a, por) {
  if (a.status === 'cancelado' || a.status === 'faltou') throw new Error('Comanda fechada: o agendamento foi cancelado ou o cliente faltou.');
  if (por === 'barbeiro' && a.conferido) throw new Error('Esse atendimento já foi conferido pela gerência.');
}
function checarExcluir(a, por) {
  if (por === 'barbeiro' && a.status === 'concluido') throw new Error('Atendimento finalizado não pode ser excluído pelo barbeiro. Reabra antes ou peça à gerência.');
  if (por === 'barbeiro' && a.conferido) throw new Error('Esse atendimento já foi conferido pela gerência.');
}
function mudarStatus(a, status) {
  const n = { ...a, status };
  if (status !== 'concluido') { delete n.pagamento; n.conferido = false; }
  return n;
}
function geraComissao(p) { return p.geraComissao === undefined ? Number(p.comissao) > 0 : !!p.geraComissao; }
function novoItem(p, qtd) {
  const q = Math.max(1, Math.min(99, parseInt(qtd, 10) || 1));
  return { id: novoId(), produtoId: p.id, nome: p.nome, categoria: p.categoria || 'outro', qtd: q, preco: r2(p.preco), custo: r2(p.custo || 0), comissao: geraComissao(p) ? Math.max(0, Math.min(100, Number(p.comissao) || 0)) : 0 };
}
// pagamento do atendimento (atendimentos antigos, concluídos sem pagamento, usam o valor de tabela)
function pagDe(a, b) {
  if (a.pagamento) return a.pagamento;
  const pct = pctComissao(b);
  return { forma: 'outro', valor: r2(a.total), comissaoPct: pct, comissaoValor: r2(a.total * pct / 100), obs: '', semRegistro: true };
}
// linhas: [{barbeiroId, comissaoValor|null, total}] concluídos ANTES do mês; pags: [{barbeiroId, valor, tipo}] lançados ANTES do mês
function acumularAnteriores(linhas, pags, barbeiros) {
  const m = {};
  const pega = id => (m[id] = m[id] || { comissoes: 0, pagos: 0 });
  linhas.forEach(l => {
    const b = barbeiros.find(x => x.id === l.barbeiroId);
    const c = l.comissaoValor === null || l.comissaoValor === undefined ? r2(Number(l.total) * pctComissao(b) / 100) : Number(l.comissaoValor);
    pega(l.barbeiroId).comissoes += c;
  });
  pags.forEach(p => { pega(p.barbeiroId).pagos -= sinalLanc(p.tipo) * (Number(p.valor) || 0); }); // salário/bônus entram como crédito
  return m;
}
function resumoFinanceiro(barbeiros, ags, pags, ant) {
  const conc = ags.filter(a => a.status === 'concluido');
  const ids = new Set([...barbeiros.filter(b => b.ativo).map(b => b.id), ...conc.map(a => a.barbeiroId), ...pags.map(p => p.barbeiroId), ...Object.keys(ant)]);
  return [...ids].map(id => {
    const b = barbeiros.find(x => x.id === id);
    const meus = conc.filter(a => a.barbeiroId === id);
    const pg = meus.map(a => pagDe(a, b));
    const produzido = soma(pg.map(p => p.valor));
    const comissao = soma(pg.map(p => p.comissaoValor));
    const meusL = pags.filter(p => p.barbeiroId === id);
    const pago = soma(meusL.filter(p => sinalLanc(p.tipo) < 0).map(p => p.valor));
    const creditos = soma(meusL.filter(p => sinalLanc(p.tipo) > 0).map(p => p.valor));
    const anterior = r2(((ant[id] || {}).comissoes || 0) - ((ant[id] || {}).pagos || 0));
    const nome = b ? b.nome : ((meus[0] || {}).barbeiroNome || (pags.find(p => p.barbeiroId === id) || {}).barbeiroNome || 'Barbeiro excluído');
    return {
      barbeiroId: id, nome, comissaoPct: b ? pctComissao(b) : null, atendimentos: meus.length,
      faltas: ags.filter(a => a.barbeiroId === id && a.status === 'faltou').length,
      salarioFixo: b ? r2(b.salarioFixo || 0) : 0,
      produzido, comissao, casa: r2(produzido - comissao), pago, creditos, anterior, aPagar: r2(anterior + comissao + creditos - pago),
    };
  }).filter(r => r.atendimentos || r.pago || r.creditos || r.anterior || barbeiros.some(b => b.id === r.barbeiroId && b.ativo))
    .sort((x, y) => y.produzido - x.produzido);
}
// --- segurança de login: bloqueio progressivo por tentativas erradas ---
const NIVEIS_BLOQUEIO = [15, 60, 1440]; // minutos: 1º bloqueio 15 min, 2º 1 h, 3º em diante 24 h
const JANELA_TENTATIVAS = 15 * 60000;
function avaliarFalha(t, agora, limite) {
  t = t ? { ...t } : { falhas: 0, janela: agora, nivel: 0, bloqueadoAte: 0, ultima: 0 };
  if (agora - (t.ultima || 0) > 86400000) t.nivel = 0;
  if (agora - t.janela > JANELA_TENTATIVAS) { t.falhas = 0; t.janela = agora; }
  t.falhas++; t.ultima = agora;
  let restantes = limite - t.falhas;
  if (t.falhas >= limite) {
    t.bloqueadoAte = agora + NIVEIS_BLOQUEIO[Math.min(t.nivel, NIVEIS_BLOQUEIO.length - 1)] * 60000;
    t.nivel++; t.falhas = 0; t.janela = agora; restantes = 0;
  }
  return { t, restantes };
}
function msgBloqueio(ate, agora) {
  const min = Math.max(1, Math.ceil((ate - agora) / 60000));
  return 'Muitas tentativas erradas. Acesso bloqueado por ' + (min > 90 ? Math.ceil(min / 60) + ' horas' : min + ' minuto(s)') + '.';
}
function limparUsuario(u) { return String(u || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '').slice(0, 30); }
function senhaFraca(s) {
  s = String(s || '');
  if (s.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/^(\d)\1+$/.test(s) || ['123456', '1234567', '12345678', '654321', '000000', '111111', 'senha123', 'abc123', 'qwerty'].includes(s.toLowerCase())) return 'Senha fácil demais. Evite sequências e números repetidos.';
  return '';
}
// --- planos / mensalidades ---
function categoriaServico(s) {
  if (s && CATEGORIAS_SERVICO[s.categoria]) return s.categoria;
  const n = String((s && s.nome) || '').toLowerCase(), b = /barba/.test(n), c = /(corte|cabelo)/.test(n);
  return b && c ? 'cabelo_barba' : b ? 'barba' : c ? 'cabelo' : 'outro';
}
function consumoServico(s) { const c = categoriaServico(s); return { cabelo: c === 'cabelo' || c === 'cabelo_barba' ? 1 : 0, barba: c === 'barba' || c === 'cabelo_barba' ? 1 : 0 }; }
function addMeses(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const alvo = new Date(Date.UTC(y, m - 1 + n, 1)), ult = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  return `${alvo.getUTCFullYear()}-${String(alvo.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, ult)).padStart(2, '0')}`;
}
// ciclo mensal (contado a partir do dia de início do plano) que contém a data
function cicloDe(inicio, data) {
  if (!ehData(inicio) || !ehData(data) || data < inicio) return null;
  const [y0, m0] = inicio.split('-').map(Number), [y1, m1] = data.split('-').map(Number);
  let k = Math.max(0, (y1 - y0) * 12 + (m1 - m0) - 1);
  while (addMeses(inicio, k + 1) <= data) k++;
  return { n: k, ini: addMeses(inicio, k), fim: somarDias(addMeses(inicio, k + 1), -1) };
}
function limitePlano(plano, k) { const c = (plano && plano.creditos) || {}; return c[k + 'Ilimitado'] ? Infinity : Math.max(0, parseInt(c[k], 10) || 0); }
// quais serviços o plano cobre, dado o que já foi usado no ciclo ({cabelo, barba})
function coberturaPlano(plano, servicos, usado) {
  const resta = { cabelo: limitePlano(plano, 'cabelo') - (usado.cabelo || 0), barba: limitePlano(plano, 'barba') - (usado.barba || 0) };
  const cobertos = [], consumo = { cabelo: 0, barba: 0 };
  for (const s of servicos) {
    const c = consumoServico(s);
    if (!c.cabelo && !c.barba) continue;
    if (c.cabelo <= resta.cabelo && c.barba <= resta.barba) {
      cobertos.push(s.id); resta.cabelo -= c.cabelo; resta.barba -= c.barba; consumo.cabelo += c.cabelo; consumo.barba += c.barba;
    }
  }
  return { cobertos, consumo, resta };
}
// o plano vale para essa data? (cancelado, mensal não renovado ou mensalidade atrasada não valem)
function situacaoAssinatura(as, data, hoje, cobrancas, tolerancia) {
  if (!as || as.status !== 'ativa') return { ok: false, motivo: 'Plano cancelado.' };
  const c = cicloDe(as.inicio, data);
  if (!c) return { ok: false, motivo: 'O plano começa em ' + as.inicio.split('-').reverse().join('/') + '.' };
  if (as.cobranca === 'mensal' && data > (as.pagoAte || '')) return { ok: false, motivo: 'A mensalidade desse período ainda não foi paga.' };
  const atraso = (cobrancas || []).find(x => x.assinaturaId === as.id && x.status === 'pendente' && somarDias(x.vencimento, Number(tolerancia) || 0) < hoje);
  if (atraso) return { ok: false, motivo: 'Mensalidade em atraso desde ' + atraso.vencimento.split('-').reverse().join('/') + '.' };
  return { ok: true, ciclo: c };
}
const MSG_PADRAO = 'Olá, {nome}! Seu horário na {barbearia} está confirmado.\n\n📅 {data} às {hora}\n✂️ {servico} com {barbeiro}\n📍 {endereco}\n{mapa}\n\nSe precisar remarcar, é só responder esta mensagem.';
function montarMensagem(cfg, a, dataLonga) {
  const mapa = cfg.mapa || (cfg.endereco ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(cfg.endereco) : '');
  const hh = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const vals = { nome: String(a.clienteNome || '').split(' ')[0], barbearia: cfg.nome || '', data: dataLonga || a.data.split('-').reverse().join('/'), hora: hh(a.inicio), servico: a.servicosNome, barbeiro: a.barbeiroNome, endereco: cfg.endereco || '', mapa };
  return String(cfg.msgConfirmacao || MSG_PADRAO).replace(/\{(\w+)\}/g, (x, k) => (k in vals ? vals[k] : x)).replace(/\n{3,}/g, '\n\n').trim();
}
// ===== fim das regras compartilhadas =====


  // ------------------------------------------------------- utilidades
  const U = {
    toMin, soDigitos, fazServicos, limparUsuario, senhaFraca, somarDias, limitesMes, r2, soma,
    FORMAS, CATEGORIAS_DESPESA, CATEGORIAS_PRODUTO, CATEGORIAS_SERVICO, TIPOS_LANC, sinalLanc, pagDe, pctComissao, totalItens,
    categoriaServico, consumoServico, coberturaPlano, limitePlano, cicloDe, addMeses, montarMensagem, MSG_PADRAO, geraComissao, MODULOS, PACOTES,
    toHora(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); },
    iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    hojeISO() { return U.iso(new Date()); },
    agoraMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); },
    addDias: somarDias,
    addMes(mes, n) { const [y, m] = mes.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); },
    diaSemana(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); },
    id: novoId,
    dinheiro(v) { return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); },
    esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    fone(s) {
      const d = soDigitos(s).replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
      if (d.length <= 2) return d;
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    },
    tamanho(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; },
  };

  // ------------------------------------------------------- sessões
  // cada barbearia guarda os próprios logins (um login de uma não serve na outra)
  const chaveSess = p => p === 'dono' ? 'barb_sess_dono' : `barb_sess_${p}:${LOJA}`;
  const memSess = {};
  function lerSess(p) { const k = chaveSess(p); try { const s = sessionStorage.getItem(k) || localStorage.getItem(k); if (s) return JSON.parse(s); } catch (e) { /* sem storage */ } return memSess[k] || null; }
  function gravarSess(p, v, lembrar) {
    const k = chaveSess(p);
    memSess[k] = v;
    try {
      sessionStorage.removeItem(k); localStorage.removeItem(k);
      if (v) (lembrar ? localStorage : sessionStorage).setItem(k, JSON.stringify(v));
    } catch (e) { /* sem storage */ }
  }

  async function req(metodo, caminho, corpo, papel, extra = {}) {
    if (!API) throw new Error('Site sem servidor configurado: preencha API_URL no config.js.');
    const h = {};
    if (LOJA && papel !== 'dono') h['X-Barbearia'] = LOJA;
    if (papel) { const s = lerSess(papel); h.Authorization = 'Bearer ' + (s ? s.token : ''); }
    let body;
    if (extra.arquivo) { body = extra.arquivo; h['Content-Type'] = extra.arquivo.type || 'application/octet-stream'; h['X-Nome-Arquivo'] = encodeURIComponent(extra.arquivo.name || 'arquivo'); }
    else if (corpo) { body = JSON.stringify(corpo); h['Content-Type'] = 'application/json'; }
    let r;
    try { r = await transporte(API + caminho, { method: metodo, headers: h, body }); }
    catch (e) { throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); }
    if (extra.blob && r.ok) return r.blob();
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && papel) { gravarSess(papel, null); const e = new Error(j.erro || 'Sessão expirada.'); e.auth = true; throw e; }
    if (!r.ok) { const e = new Error(j.erro || 'Erro ' + r.status); e.status = r.status; throw e; }
    return j;
  }
  const adm = (m, c, b, x) => req(m, c, b, 'adm', x);
  const brb = (m, c, b, x) => req(m, c, b, 'barb', x);
  const cli = (m, c, b, x) => req(m, c, b, 'cli', x);
  const qs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');

  window.U = U;
  window.horariosLivres = horariosLivres;
  window.Api = {
    demo: !!CFG.DEMO,
    loja: LOJA,
    get ehDono() { return seg === 'dono' || location.hash === '#dono'; },
    linkLoja: (slug, hash = '') => CFG.DEMO ? location.pathname + '?b=' + encodeURIComponent(slug) + hash : location.origin + '/' + slug + hash,
    ultimaLoja() { try { return localStorage.getItem('barb_ultima_loja') || ''; } catch (e) { return ''; } },
    dono: {
      async login(senha) { const r = await req('POST', '/api/dono/login', { senha }); gravarSess('dono', { token: r.token }, false); return r; },
      sessao: () => lerSess('dono'),
      sair: () => gravarSess('dono', null),
      lojas: () => req('GET', '/api/dono/lojas', null, 'dono'),
      salvar: l => req('POST', '/api/dono/lojas', l, 'dono'),
      acesso: (id, d) => req('POST', `/api/dono/lojas/${encodeURIComponent(id)}/acesso`, d, 'dono'),
      suporte: id => req('GET', `/api/dono/lojas/${encodeURIComponent(id)}/suporte`, null, 'dono'),
      registrar: (id, d) => req('POST', `/api/dono/lojas/${encodeURIComponent(id)}/suporte`, d, 'dono'),
    },
    publico: () => req('GET', '/api/publico'),
    ocupados: data => req('GET', '/api/ocupados?data=' + encodeURIComponent(data)),
    agendar: d => req('POST', '/api/agendamentos', d, lerSess('cli') ? 'cli' : null),

    // ---------- cliente (entra com código no e-mail) ----------
    cliente: {
      pedirCodigo: (email, turnstile) => req('POST', '/api/cliente/codigo', { email, turnstile }),
      async verificar(d) {
        const r = await req('POST', '/api/cliente/verificar', d);
        if (r.token) gravarSess('cli', { token: r.token, id: r.cliente.id, nome: r.cliente.nome, email: r.cliente.email, telefone: r.cliente.telefone }, true);
        return r;
      },
      eu: () => cli('GET', '/api/cliente/eu'),
      salvar: d => cli('PATCH', '/api/cliente/eu', d).then(c => { const s = lerSess('cli'); if (s) gravarSess('cli', { ...s, nome: c.nome, telefone: c.telefone }, true); return c; }),
      plano: data => cli('GET', '/api/cliente/plano?data=' + encodeURIComponent(data)),
      cancelar: id => cli('POST', `/api/cliente/agendamentos/${id}/cancelar`),
    },

    sessao: p => lerSess(p),
    sair: p => gravarSess(p, null),
    async login(d) {
      const papel = d.papel === 'barb' ? 'barb' : 'adm';
      const r = await req('POST', '/api/login', { papel, senha: d.senha, usuario: d.usuario, lembrar: !!d.lembrar });
      gravarSess(papel, { token: r.token, id: r.id, nome: r.nome }, d.lembrar);
    },

    // ---------- área do barbeiro ----------
    barb: {
      inicio: () => brb('GET', '/api/barbeiro/inicio'),
      agendamentos: (de, ate) => brb('GET', `/api/barbeiro/agendamentos?${qs({ de, ate: ate || de })}`),
      criar: d => brb('POST', '/api/barbeiro/agendamentos', d),
      finalizar: (id, d) => brb('POST', `/api/barbeiro/agendamentos/${id}/finalizar`, d),
      status: (id, status) => brb('PATCH', `/api/barbeiro/agendamentos/${id}`, { status }),
      avisado: id => brb('PATCH', `/api/barbeiro/agendamentos/${id}`, { avisado: true }),
      excluir: id => brb('DELETE', `/api/barbeiro/agendamentos/${id}`),
      addItem: (id, d) => brb('POST', `/api/barbeiro/agendamentos/${id}/itens`, d),
      remItem: (id, itemId) => brb('DELETE', `/api/barbeiro/agendamentos/${id}/itens/${itemId}`),
      bloqueios: () => brb('GET', '/api/barbeiro/bloqueios'),
      salvarBloqueio: b => brb('POST', '/api/barbeiro/bloqueios', b),
      excluirBloqueio: id => brb('DELETE', '/api/barbeiro/bloqueios/' + id),
      financeiro: mes => brb('GET', `/api/barbeiro/financeiro?mes=${mes}`),
      anexoPagamento: (pgId, anId) => brb('GET', `/api/barbeiro/pagamentos/${pgId}/anexos/${anId}`, null, { blob: true }),
    },

    // ---------- administrador ----------
    admin: {
      dados: () => adm('GET', '/api/admin/dados'),
      agendamentos: (de, ate) => adm('GET', `/api/admin/agendamentos?${qs({ de, ate: ate || de })}`),
      balcao: d => adm('POST', '/api/admin/agendamentos', d),
      finalizar: (id, d) => adm('POST', `/api/admin/agendamentos/${id}/finalizar`, d),
      atualizar: (id, d) => adm('PATCH', `/api/admin/agendamentos/${id}`, d),
      excluir: id => adm('DELETE', `/api/admin/agendamentos/${id}`),
      addItem: (id, d) => adm('POST', `/api/admin/agendamentos/${id}/itens`, d),
      remItem: (id, itemId) => adm('DELETE', `/api/admin/agendamentos/${id}/itens/${itemId}`),
      // anexos: tipo = 'agendamentos' | 'pagamentos' | 'despesas'
      anexar: (tipo, id, arquivo) => adm('POST', `/api/admin/${tipo}/${id}/anexos`, null, { arquivo }),
      anexo: (tipo, id, anId) => adm('GET', `/api/admin/${tipo}/${id}/anexos/${anId}`, null, { blob: true }),
      excluirAnexo: (tipo, id, anId) => adm('DELETE', `/api/admin/${tipo}/${id}/anexos/${anId}`),
      financeiro: mes => adm('GET', `/api/admin/financeiro?mes=${mes}`),
      salvarPagamento: p => adm('POST', '/api/admin/pagamentos', p),
      excluirPagamento: id => adm('DELETE', '/api/admin/pagamentos/' + id),
      despesas: (de, ate) => adm('GET', `/api/admin/despesas?${qs({ de, ate })}`),
      salvarDespesa: d => adm('POST', '/api/admin/despesas', d),
      excluirDespesa: id => adm('DELETE', '/api/admin/despesas/' + id),
      salvarProduto: p => adm('POST', '/api/admin/produtos', p),
      excluirProduto: id => adm('DELETE', '/api/admin/produtos/' + id),
      movimentos: (de, ate, produto) => adm('GET', `/api/admin/estoque/movimentos?${qs({ de, ate, produto })}`),
      movimentar: d => adm('POST', '/api/admin/estoque/movimentos', d),
      salvarConfig: c => adm('PUT', '/api/admin/config', c),
      salvarServico: s => adm('POST', '/api/admin/servicos', s),
      excluirServico: id => adm('DELETE', '/api/admin/servicos/' + id),
      salvarBarbeiro: b => adm('POST', '/api/admin/barbeiros', b),
      desbloquear: id => adm('POST', `/api/admin/barbeiros/${id}/desbloquear`),
      excluirBarbeiro: id => adm('DELETE', '/api/admin/barbeiros/' + id),
      salvarBloqueio: b => adm('POST', '/api/admin/bloqueios', b),
      excluirBloqueio: id => adm('DELETE', '/api/admin/bloqueios/' + id),
      clientes: () => adm('GET', '/api/admin/clientes'),
      cliente: id => adm('GET', '/api/admin/clientes/' + encodeURIComponent(id)),
      salvarCliente: c => adm('POST', '/api/admin/clientes', c),
      excluirCliente: id => adm('DELETE', '/api/admin/clientes/' + encodeURIComponent(id)),
      salvarPlano: p => adm('POST', '/api/admin/planos', p),
      excluirPlano: id => adm('DELETE', '/api/admin/planos/' + id),
      assinar: d => adm('POST', '/api/admin/assinaturas', d),
      cancelarAssinatura: id => adm('POST', `/api/admin/assinaturas/${id}/cancelar`),
      renovar: (id, d) => adm('POST', `/api/admin/assinaturas/${id}/renovar`, d),
      cobrancas: (de, ate) => adm('GET', `/api/admin/cobrancas?${qs({ de, ate })}`),
      pagarCobranca: (id, d) => adm('POST', `/api/admin/cobrancas/${encodeURIComponent(id)}/pagar`, d),
      estornarCobranca: id => adm('POST', `/api/admin/cobrancas/${encodeURIComponent(id)}/estornar`),
      resetarDemo: () => { if (CFG.resetarDemo) CFG.resetarDemo(); },
    },
  };
})();
