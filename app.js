// =====================================================================
//  app.js — site do cliente, área do barbeiro (#barbeiro) e painel (#admin)   versão 7
// =====================================================================
{
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = U.esc;
  const app = $('#app');
  const modalRoot = $('#modal-root');
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];
  const STATUS = { confirmado: 'Confirmado', concluido: 'Concluído', faltou: 'Faltou', cancelado: 'Cancelado' };

  // ------------------------------------------------------------ comum
  function toast(msg, tipo = '') {
    const t = $('#toast'); t.textContent = msg; t.className = 'show ' + tipo;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ''), 3600);
  }
  function aplicarMarca(c, admin) {
    document.documentElement.style.setProperty('--acc', c.cor || '#c8102e');
    document.title = (c.nome || 'Barbearia') + (admin ? ' · Painel' : ' · Agendamento');
  }
  function poste() {
    const faixas = [];
    for (let i = -4; i <= 12; i++) { const y = i * 6; faixas.push(`<path d="M0 ${y}L40 ${y - 16}V${y - 13}L0 ${y + 3}Z" fill="${i % 2 ? '#1d3c78' : 'var(--acc)'}"/>`); }
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="pc"><rect x="14" y="7" width="12" height="26" rx="6"/></clipPath></defs><rect x="14" y="7" width="12" height="26" rx="6" fill="#fff"/><g clip-path="url(#pc)"><g class="faixas">${faixas.join('')}</g></g><rect x="14" y="7" width="12" height="26" rx="6" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="11" y="3" width="18" height="5" rx="2.5" fill="currentColor"/><rect x="11" y="32" width="18" height="5" rx="2.5" fill="currentColor"/></svg>`;
  }
  function logoHTML(c, cls = 'logo') {
    return c.logo
      ? `<img class="${cls}" src="${esc(c.logo)}" alt="Logo ${esc(c.nome)}">`
      : `<span class="${cls} logo-vazia" role="img" aria-label="Espaço para a logo">${poste()}</span>`;
  }
  function iniciais(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase(); }
  function avatar(b, cls = 'av') {
    if (!b) return `<span class="${cls} av-todos" aria-hidden="true">✶</span>`;
    return b.foto ? `<img class="${cls}" src="${esc(b.foto)}" alt="">` : `<span class="${cls}" aria-hidden="true">${esc(iniciais(b.nome))}</span>`;
  }
  function fmtData(iso) { const d = new Date(iso + 'T12:00:00Z'); return `${DIAS_C[d.getUTCDay()].toLowerCase()}, ${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3)}`; }
  function fmtDataLonga(iso) { const d = new Date(iso + 'T12:00:00Z'); return `${DIAS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; }
  function waLink(num, msg) { const n = U.soDigitos(num); return `https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(msg)}`; }

  function modal({ titulo, corpo, botao = 'Salvar', perigo = false, largo = false, fechar: rotuloFechar = 'Cancelar', aoEnviar, aoAbrir }) {
    const el = document.createElement('div');
    el.className = 'modal-fundo';
    el.innerHTML = `<form class="modal${largo ? ' largo' : ''}" novalidate role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <header><h3>${esc(titulo)}</h3><button type="button" class="x" data-fechar aria-label="Fechar">×</button></header>
      <div class="modal-corpo">${corpo}</div>
      <footer><button type="button" class="btn btn-sec" data-fechar>${esc(rotuloFechar)}</button>${botao ? `<button class="btn${perigo ? ' btn-perigo' : ''}" type="submit">${esc(botao)}</button>` : ''}</footer></form>`;
    modalRoot.appendChild(el);
    document.body.classList.add('sem-rolagem');
    const form = el.querySelector('form');
    const teclas = e => { if (e.key === 'Escape') fechar(); };
    function fechar() { el.remove(); document.removeEventListener('keydown', teclas); if (!modalRoot.children.length) document.body.classList.remove('sem-rolagem'); }
    document.addEventListener('keydown', teclas);
    el.addEventListener('mousedown', e => { if (e.target === el) fechar(); });
    el.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) fechar(); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!aoEnviar) return fechar();
      const b = form.querySelector('[type=submit]'); b.disabled = true;
      try { const r = await aoEnviar(form); if (r !== false) fechar(); }
      catch (err) { toast(err.message, 'erro'); if (err.auth) { fechar(); rota(); } }
      finally { b.disabled = false; }
    });
    if (aoAbrir) aoAbrir(form);
    setTimeout(() => { const f = form.querySelector('.modal-corpo input:not([type=checkbox]):not([type=file]):not([type=hidden]), .modal-corpo select, .modal-corpo textarea'); if (f) f.focus(); }, 30);
    return { el, form, fechar };
  }
  function confirmar(msg, botao = 'Excluir', perigo = true) {
    return new Promise(res => {
      let ok = false;
      const m = modal({ titulo: 'Confirmar', corpo: `<p>${esc(msg)}</p>`, botao, perigo, aoEnviar: () => { ok = true; } });
      const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); res(ok); } });
      obs.observe(modalRoot, { childList: true });
    });
  }
  function lerImagem(file, max) {
    return new Promise((res, rej) => {
      if (!file) return res('');
      if (!/^image\//.test(file.type)) return rej(new Error('Escolha um arquivo de imagem.'));
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          let url = c.toDataURL('image/webp', 0.86);
          if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
          res(url);
        };
        img.onerror = () => rej(new Error('Não foi possível ler essa imagem.'));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function horarioDoDia(lista, dow) {
    const hs = lista.map(b => b.horarios && b.horarios[dow]).filter(h => h && h.aberto);
    if (!hs.length) return null;
    return [Math.min(...hs.map(h => U.toMin(h.inicio))), Math.max(...hs.map(h => U.toMin(h.fim)))];
  }

  // =========================================================== SITE
  let PUB = null;
  const TS_CHAVE = (window.APP_CONFIG || {}).TURNSTILE_SITEKEY || '';
  if (TS_CHAVE) { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true; sc.onload = () => { if ($('#ts-widget')) renderReserva(); }; document.head.appendChild(sc); }
  document.addEventListener('click', e => { if (e.target.closest('[data-recarregar]')) location.reload(); });
  const R = { ts: '', serv: [], barb: '', data: null, ini: null, obs: '', cache: {}, enviando: false, feito: null };
  // login do cliente: e-mail → código de 6 dígitos → (1ª vez) nome e WhatsApp
  const L = { etapa: 'email', email: '', codigo: '', nome: '', tel: '', ocupado: false, demo: '', planos: {} };
  const cliSess = () => Api.sessao('cli');
  const mapaDe = c => c.mapa || (c.endereco ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.endereco) : '');
  function botaoWhats(c) {
    if (!c.whatsapp) return '';
    return `<a class="whats-flutuante" href="${esc(waLink(c.whatsapp, 'Olá! Vim pelo site da ' + c.nome + '.'))}" target="_blank" rel="noopener" aria-label="Conversar no WhatsApp">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7c-2 0-4-.5-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9s1.2 3.4 1.4 3.6c.2.2 2.4 3.7 5.9 5.2 2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg><span>WhatsApp</span></a>`;
  }
  function htmlLogin(ctx) {
    const demo = L.demo ? `<p class="aviso-demo">Demonstração: o código enviado seria <b>${esc(L.demo)}</b></p>` : '';
    if (L.etapa === 'email') return `<div class="login-cli" data-ctx="${ctx}">
      <p class="ajuda">Para agendar, confirme seu e-mail. Mandamos um código de 6 dígitos — sem senha para decorar.</p>
      <div class="linha-in"><label class="grow">Seu e-mail<input name="l_email" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc(L.email)}" placeholder="voce@email.com"></label>
      <button type="button" class="btn" data-l="pedir"${L.ocupado ? ' disabled' : ''}>${L.ocupado ? 'Enviando…' : 'Receber código'}</button></div>
      ${TS_CHAVE ? `<div class="ts">${R.ts ? '<p class="ajuda">Verificação anti-robô concluída ✓</p>' : '<div id="ts-widget"></div>'}</div>` : ''}</div>`;
    if (L.etapa === 'codigo') return `<div class="login-cli" data-ctx="${ctx}">
      <p class="ajuda">Enviamos o código para <b>${esc(L.email)}</b>. Confira também o spam.</p>${demo}
      <div class="linha-in"><label class="grow">Código<input name="l_codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="codigo-in" value="${esc(L.codigo)}" placeholder="000000"></label>
      <button type="button" class="btn" data-l="verificar"${L.ocupado ? ' disabled' : ''}>${L.ocupado ? 'Conferindo…' : 'Entrar'}</button></div>
      <button type="button" class="link" data-l="trocar">Usar outro e-mail</button></div>`;
    return `<div class="login-cli" data-ctx="${ctx}">
      <p class="ajuda">E-mail confirmado. Primeira vez por aqui? Complete seu cadastro:</p>
      <div class="campos"><label>Nome completo<input name="l_nome" autocomplete="name" maxlength="80" value="${esc(L.nome)}"></label>
      <label>WhatsApp<input name="l_tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000" value="${esc(L.tel)}"></label></div>
      <button type="button" class="btn" data-l="cadastrar"${L.ocupado ? ' disabled' : ''}>${L.ocupado ? 'Salvando…' : 'Concluir cadastro'}</button></div>`;
  }
  // trata os botões do login (no agendamento e na página Minha conta)
  async function acaoLogin(acao, raiz, depois) {
    const v = n => { const i = $(`[name=${n}]`, raiz); return i ? i.value.trim() : ''; };
    if (acao === 'trocar') { Object.assign(L, { etapa: 'email', codigo: '', demo: '' }); return depois(); }
    try {
      if (acao === 'pedir') {
        L.email = v('l_email').toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(L.email)) { toast('Digite um e-mail válido.', 'erro'); return; }
        if (TS_CHAVE && !R.ts) { toast('Confirme a verificação anti-robô.', 'erro'); return; }
        L.ocupado = true; depois();
        const r = await Api.cliente.pedirCodigo(L.email, R.ts); R.ts = '';
        Object.assign(L, { etapa: 'codigo', codigo: '', demo: r.demoCodigo || '' });
        toast('Código enviado para ' + L.email);
      } else {
        if (acao === 'verificar') L.codigo = U.soDigitos(v('l_codigo'));
        if (acao === 'cadastrar') {
          L.nome = v('l_nome'); L.tel = U.soDigitos(v('l_tel'));
          if (L.nome.length < 2) { toast('Informe seu nome.', 'erro'); return; }
          if (L.tel.length < 10) { toast('Informe o WhatsApp com DDD.', 'erro'); return; }
        }
        if (L.codigo.length !== 6) { toast('O código tem 6 números.', 'erro'); return; }
        L.ocupado = true; depois();
        const r = await Api.cliente.verificar({ email: L.email, codigo: L.codigo, ...(acao === 'cadastrar' ? { nome: L.nome, telefone: L.tel } : {}) });
        if (r.precisaCadastro) L.etapa = 'cadastro';
        else { Object.assign(L, { etapa: 'email', codigo: '', demo: '', planos: {} }); toast('Olá, ' + r.cliente.nome.split(' ')[0] + '!'); }
      }
    } catch (e) {
      toast(e.message, 'erro');
      if (/novo código|expirou|Peça/.test(e.message)) Object.assign(L, { etapa: 'email', codigo: '' });
    } finally { L.ocupado = false; }
    depois();
  }
  function sairCliente() { Api.sair('cli'); L.planos = {}; toast('Você saiu da sua conta.'); }

  async function abrirSite() {
    app.innerHTML = '<p class="carregando">Carregando…</p>';
    try { PUB = await Api.publico(); document.body.classList.toggle('sem-barbeiro', PUB.modulos && PUB.modulos.barbeiro === false); }
    catch (e) {
      const tit = e.status === 404 ? 'Endereço não encontrado' : e.status === 423 ? 'Barbearia indisponível' : 'Não foi possível carregar';
      app.innerHTML = `<div class="erro-geral"><h1>${tit}</h1><p>${esc(e.message)}</p>${e.status === 404 || e.status === 423 ? `<a class="btn btn-sec" href="${Api.demo ? location.pathname : '/'}">Acessar outra barbearia</a>` : '<button class="btn" type="button" data-recarregar>Tentar de novo</button>'}</div>`;
      return;
    }
    aplicarMarca(PUB.config, false);
    R.cache = {}; R.feito = null;
    app.innerHTML = htmlSite();
    renderReserva();
    app.addEventListener('click', cliqueSite);
  }

  function cliqueSite(e) {
    const ir = e.target.closest('[data-ir]');
    if (ir) { e.preventDefault(); const alvo = document.getElementById(ir.dataset.ir); if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  function htmlSite() {
    const c = PUB.config, bs = PUB.barbeiros;
    const hoje = horarioDoDia(bs, U.diaSemana(U.hojeISO()));
    const agora = U.agoraMin();
    const status = !hoje ? 'Fechado hoje' : agora < hoje[0] ? `Abre hoje às ${U.toHora(hoje[0])}` : agora < hoje[1] ? `Aberto agora · até ${U.toHora(hoje[1])}` : 'Encerrado por hoje';
    const aberto = hoje && agora >= hoje[0] && agora < hoje[1];
    const mapa = mapaDe(c);
    const horarios = ORDEM_SEMANA.map(i => { const h = horarioDoDia(bs, i); return `<tr><th>${DIAS[i]}</th><td>${h ? U.toHora(h[0]) + ' – ' + U.toHora(h[1]) : 'Fechado'}</td></tr>`; }).join('');
    return `
    <header class="topo"><div class="wrap topo-in">
      <a class="marca" href="#inicio" data-ir="topo">${logoHTML(c)}<span>${esc(c.nome)}</span></a>
      <nav class="topo-nav"><a href="#inicio" data-ir="equipe">Equipe</a><a href="#inicio" data-ir="contato">Contato</a><a href="#conta">${cliSess() ? 'Minha conta' : 'Entrar'}</a></nav>
      <a class="btn btn-sm" href="#inicio" data-ir="agendar">Agendar</a>
    </div></header>
    <main id="topo">
      <section class="hero"><div class="wrap hero-in">
        <div class="hero-logo">${logoHTML(c, 'logo-g')}</div>
        <div class="hero-txt">
          <h1>${esc(c.nome)}</h1>
          ${c.slogan ? `<p class="slogan">${esc(c.slogan)}</p>` : ''}
          <p class="estado ${aberto ? 'on' : ''}"><i></i>${status}${c.endereco ? ` <span>· ${esc(c.endereco)}</span>` : ''}</p>
        </div>
      </div><div class="listras" aria-hidden="true"></div></section>
      <div class="wrap grade-site">
        <section id="agendar" class="col-main"><div id="reserva-box"></div></section>
        <aside class="col-side">
          ${bs.length ? `<section class="card" id="equipe"><h2>Equipe</h2><ul class="equipe">${bs.map(b => `<li>${avatar(b, 'av av-g')}<div><strong>${esc(b.nome)}</strong>${b.bio ? `<span>${esc(b.bio)}</span>` : ''}</div></li>`).join('')}</ul></section>` : ''}
          <section class="card" id="contato"><h2>Contato e horários</h2>
            <ul class="contatos">
              ${c.endereco ? `<li><b>Endereço</b><span>${esc(c.endereco)}</span>${mapa ? `<a href="${esc(mapa)}" target="_blank" rel="noopener">Abrir no mapa</a>` : ''}</li>` : ''}
              ${c.whatsapp ? `<li><b>WhatsApp</b><a href="${esc(waLink(c.whatsapp, 'Olá! Vim pelo site.'))}" target="_blank" rel="noopener">${esc(U.fone(c.whatsapp.replace(/^55/, '')))}</a></li>` : ''}
              ${c.telefone ? `<li><b>Telefone</b><span>${esc(c.telefone)}</span></li>` : ''}
              ${c.instagram ? `<li><b>Instagram</b><a href="https://instagram.com/${esc(c.instagram)}" target="_blank" rel="noopener">@${esc(c.instagram)}</a></li>` : ''}
            </ul>
            <table class="horarios-tab"><tbody>${horarios}</tbody></table>
            ${c.sobre ? `<p class="sobre">${esc(c.sobre)}</p>` : ''}
          </section>
        </aside>
      </div>
    </main>
    <footer class="rodape"><div class="wrap">
      <span>© ${new Date().getFullYear()} ${esc(c.nome)}</span>
      <span class="rodape-links"><a href="#conta">Minha conta</a>${(PUB.planos || []).length ? '<a href="#planos">Planos de assinatura</a>' : ''}<a href="#barbeiro" class="so-barbeiro">Área do barbeiro</a><a href="#admin">Administrador</a></span>
    </div></footer>${botaoWhats(c)}`;
  }

  const servSel = () => PUB.servicos.filter(s => R.serv.includes(s.id));
  const durTotal = () => servSel().reduce((a, s) => a + Number(s.duracao), 0);
  const precoTotal = () => servSel().reduce((a, s) => a + Number(s.preco), 0);
  const elegiveis = () => PUB.barbeiros.filter(b => U.fazServicos(b, R.serv));
  const alvo = () => (R.barb ? elegiveis().filter(b => b.id === R.barb) : elegiveis());

  function slotsDoDia(data, oc) {
    const dur = durTotal(), set = new Set();
    for (const b of alvo()) {
      horariosLivres({ barbeiro: b, data, duracao: dur, ocupados: oc.ocupados, bloqueios: oc.bloqueios, config: PUB.config, hoje: U.hojeISO(), agoraMin: U.agoraMin() }).forEach(t => set.add(t));
    }
    return [...set].sort((a, b) => a - b);
  }

  function normalizar() {
    const el = elegiveis();
    if (el.length === 1) R.barb = el[0].id;
    else if (R.barb && !el.some(b => b.id === R.barb)) R.barb = '';
  }

  function renderReserva() {
    const box = $('#reserva-box'); if (!box) return;
    const sc = $('.dias', box), pos = sc ? sc.scrollLeft : 0;
    normalizar();
    box.innerHTML = R.feito ? htmlSucesso() : htmlReserva();
    const sc2 = $('.dias', box); if (sc2) sc2.scrollLeft = pos;
    ligarReserva(box);
    const tw = $('#ts-widget', box);
    if (tw && window.turnstile) window.turnstile.render(tw, { sitekey: TS_CHAVE, language: 'pt-br', callback: t => { R.ts = t; }, 'expired-callback': () => { R.ts = ''; }, 'error-callback': () => { R.ts = ''; } });
    const cs = cliSess();
    if (cs && R.data && R.ini != null && !(R.data in L.planos)) {
      const d = R.data; L.planos[d] = undefined;
      Api.cliente.plano(d).then(p => { L.planos[d] = p || null; if (R.data === d) renderReserva(); })
        .catch(e => { delete L.planos[d]; if (e.auth) renderReserva(); });
    }
    if (R.data && R.serv.length && !R.cache[R.data]) {
      const d = R.data;
      Api.ocupados(d).then(oc => { R.cache[d] = oc; if (R.data === d) renderReserva(); })
        .catch(e => { toast(e.message, 'erro'); });
    }
  }

  function htmlReserva() {
    const S = PUB.servicos, el = elegiveis(), c = PUB.config;
    let h = `<form id="reserva" class="card reserva" novalidate>
      <h2>Agende seu horário</h2>
      <fieldset class="passo"><legend><b>1</b>O que você vai fazer?</legend>
        ${S.length ? `<div class="servs">${S.map(s => `<label class="opt"><input type="checkbox" name="serv" value="${esc(s.id)}"${R.serv.includes(s.id) ? ' checked' : ''}>
          <span class="opt-txt"><strong>${esc(s.nome)}</strong><small>${s.duracao} min${s.descricao ? ' · ' + esc(s.descricao) : ''}</small></span><em>${U.dinheiro(s.preco)}</em></label>`).join('')}</div>`
        : '<p class="vazio">A barbearia ainda não cadastrou serviços.</p>'}
      </fieldset>`;
    if (!R.serv.length) return h + '<p class="dica">Escolha um ou mais serviços para ver os horários livres.</p></form>';

    h += `<fieldset class="passo"><legend><b>2</b>Profissional</legend>`;
    if (!el.length) return h + '<p class="vazio">Nenhum profissional faz essa combinação de serviços. Tente separar os serviços ou fale com a barbearia.</p></fieldset></form>';
    h += `<div class="barbs">${el.length > 1 ? `<label class="pill"><input type="radio" name="barb" value=""${!R.barb ? ' checked' : ''}><span>${avatar(null)}Sem preferência</span></label>` : ''}
      ${el.map(b => `<label class="pill"><input type="radio" name="barb" value="${esc(b.id)}"${R.barb === b.id ? ' checked' : ''}><span>${avatar(b)}${esc(b.nome)}</span></label>`).join('')}</div></fieldset>`;

    const lista = alvo(), dias = [];
    for (let i = 0; i < (Number(c.diasAFrente) || 30); i++) {
      const d = U.addDias(U.hojeISO(), i), dow = U.diaSemana(d);
      dias.push({ d, dow, i, abre: lista.some(b => b.horarios && b.horarios[dow] && b.horarios[dow].aberto) });
    }
    h += `<fieldset class="passo"><legend><b>3</b>Dia</legend><div class="dias scroll">${dias.map(x => {
      const dt = new Date(x.d + 'T12:00:00Z');
      return `<button type="button" class="dia${R.data === x.d ? ' sel' : ''}" data-dia="${x.d}"${x.abre ? '' : ' disabled'} aria-pressed="${R.data === x.d}">
        <small>${x.i === 0 ? 'Hoje' : x.i === 1 ? 'Amanhã' : DIAS_C[x.dow]}</small><b>${dt.getUTCDate()}</b><small>${x.abre ? MESES[dt.getUTCMonth()].slice(0, 3) : 'fechado'}</small></button>`;
    }).join('')}</div></fieldset>`;
    if (!R.data) return h + '<p class="dica">Escolha o dia.</p></form>';

    h += `<fieldset class="passo"><legend><b>4</b>Horário <span class="leg-extra">· duração ${durTotal()} min</span></legend>`;
    const oc = R.cache[R.data];
    if (!oc) return h + '<p class="carregando">Buscando horários livres…</p></fieldset></form>';
    const slots = slotsDoDia(R.data, oc);
    if (!slots.length) return h + '<p class="vazio">Sem horários livres neste dia. Tente outro dia ou outro profissional.</p></fieldset></form>';
    if (R.ini != null && !slots.includes(R.ini)) R.ini = null;
    const grupos = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]];
    h += grupos.map(([n, a, z]) => { const g = slots.filter(t => t >= a && t < z); return g.length ? `<div class="turno"><span>${n}</span><div class="slots">${g.map(t => `<button type="button" class="slot${R.ini === t ? ' sel' : ''}" data-ini="${t}" aria-pressed="${R.ini === t}">${U.toHora(t)}</button>`).join('')}</div></div>` : ''; }).join('');
    h += '</fieldset>';
    if (R.ini == null) return h + '</form>';

    const barbNome = R.barb ? (PUB.barbeiros.find(b => b.id === R.barb) || {}).nome : 'primeiro profissional livre';
    const cs = cliSess();
    h += `<fieldset class="passo"><legend><b>5</b>${cs ? 'Confirmação' : 'Entre para confirmar'}</legend>`;
    if (!cs) return h + htmlLogin('reserva') + '</fieldset></form>';
    const pl = L.planos[R.data];
    const cob = coberturaAtual(pl);
    const total = precoTotal() - servSel().filter(x => cob.cobertos.includes(x.id)).reduce((a, x) => a + Number(x.preco), 0);
    h += `<p class="quem">Agendando como <b>${esc(cs.nome)}</b> · ${esc(U.fone(cs.telefone))} <button type="button" class="link" data-l="sair">Não é você?</button></p>
      ${htmlPlanoReserva(pl, cob)}
      <div class="campos"><label class="full">Observação <i>(opcional)</i><input name="obs" maxlength="300" placeholder="Ex.: quero manter o comprimento em cima" value="${esc(R.obs)}"></label>
        <input class="hp" name="site" tabindex="-1" autocomplete="off" aria-hidden="true"></div></fieldset>
      <div class="resumo">
        <div><strong>${esc(servSel().map(s => s.nome).join(' + '))}</strong>
        <span>${fmtData(R.data)} às ${U.toHora(R.ini)} · ${esc(barbNome)}</span></div>
        <b class="total">${cob.cobertos.length && !total ? 'No plano' : U.dinheiro(total)}</b>
        <button class="btn btn-g" type="submit" id="confirmar"${R.enviando || pl === undefined ? ' disabled' : ''}>${R.enviando ? 'Confirmando…' : 'Confirmar agendamento'}</button>
      </div></form>`;
    return h;
  }

  // créditos do plano para o dia escolhido (o servidor confere de novo ao agendar)
  function coberturaAtual(pl) {
    if (!pl || !pl.ok) return { cobertos: [], consumo: { cabelo: 0, barba: 0 } };
    const cr = { cabelo: pl.limite.cabelo || 0, barba: pl.limite.barba || 0, cabeloIlimitado: pl.limite.cabelo === null, barbaIlimitado: pl.limite.barba === null };
    return U.coberturaPlano({ creditos: cr }, servSel(), pl.usado || {});
  }
  function restam(pl, k) { return pl.limite[k] === null ? 'ilimitado' : Math.max(0, pl.limite[k] - (pl.usado ? pl.usado[k] : 0)) + ' de ' + pl.limite[k]; }
  function htmlPlanoReserva(pl, cob) {
    if (pl === undefined) return '<p class="carregando">Conferindo seu plano…</p>';
    if (!pl) return '';
    if (!pl.ok) return `<div class="plano-box off"><b>${esc(pl.planoNome)}</b><span>${esc(pl.motivo)} Este horário será cobrado normalmente.</span></div>`;
    const nomes = servSel().filter(x => cob.cobertos.includes(x.id)).map(x => x.nome);
    const fora = servSel().filter(x => !cob.cobertos.includes(x.id)).map(x => x.nome);
    return `<div class="plano-box"><b>${esc(pl.planoNome)}</b>
      <span>${nomes.length ? 'Coberto pelo plano: ' + esc(nomes.join(' + ')) + '.' : 'Nenhum serviço escolhido entra no plano.'}${fora.length && nomes.length ? ' Cobrado à parte: ' + esc(fora.join(' + ')) + '.' : ''}</span>
      ${!nomes.length && fora.some(x => U.consumoServico(x).barba) && pl.limite.barba === 0 ? '<span>Seu plano não inclui barba — escolha só o corte para usar o plano.</span>' : ''}
      <span class="creditos">Neste ciclo restam: ${['cabelo', 'barba'].filter(k => pl.limite[k] !== 0).map(k => k + ' ' + restam(pl, k)).join(' · ')}</span></div>`;
  }

  function ligarReserva(box) {
    const f = $('#reserva', box);
    if (!f) {
      const nv = $('[data-novo]', box);
      if (nv) nv.onclick = () => { Object.assign(R, { serv: [], barb: '', data: null, ini: null, feito: null, cache: {} }); renderReserva(); };
      return;
    }
    f.addEventListener('change', e => {
      if (e.target.name === 'serv') { R.serv = $$('input[name=serv]:checked', f).map(i => i.value); R.ini = null; renderReserva(); }
      if (e.target.name === 'barb') { R.barb = e.target.value; R.ini = null; renderReserva(); }
    });
    f.addEventListener('click', e => {
      const d = e.target.closest('[data-dia]');
      if (d && !d.disabled) { R.data = d.dataset.dia; R.ini = null; renderReserva(); return; }
      const s = e.target.closest('[data-ini]');
      if (s) { const primeira = R.ini == null; R.ini = Number(s.dataset.ini); renderReserva(); if (primeira) { const n = $('#reserva .login-cli, #reserva .quem'); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } return; }
      const l = e.target.closest('[data-l]');
      if (l) { if (l.dataset.l === 'sair') { sairCliente(); renderReserva(); } else acaoLogin(l.dataset.l, f, renderReserva); }
    });
    f.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.name || !e.target.name.startsWith('l_')) return;
      e.preventDefault();
      const b = $('.login-cli [data-l]:not(.link)', f); if (b) b.click();
    });
    f.addEventListener('input', e => {
      if (e.target.name === 'l_tel') e.target.value = U.fone(e.target.value);
      if (e.target.name === 'l_codigo') { e.target.value = U.soDigitos(e.target.value).slice(0, 6); L.codigo = e.target.value; if (L.codigo.length === 6 && L.etapa === 'codigo') acaoLogin('verificar', f, renderReserva); }
      if (e.target.name === 'l_email') L.email = e.target.value;
      if (e.target.name === 'obs') R.obs = e.target.value;
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!cliSess()) { const b = $('.login-cli [data-l]:not(.link)', f); if (b) b.click(); return; }
      R.enviando = true; renderReserva();
      try {
        R.feito = await Api.agendar({
          servicoIds: R.serv, barbeiroId: R.barb, data: R.data, inicio: R.ini,
          obs: R.obs.trim(), site: (f.site || {}).value || '',
        });
        L.planos = {};
      } catch (err) { toast(err.message, 'erro'); if (!err.auth) { delete R.cache[R.data]; R.ini = null; } }
      R.enviando = false; renderReserva();
      $('#agendar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function htmlSucesso() {
    const a = R.feito, c = PUB.config;
    const d = a.data.replace(/-/g, ''), i = U.toHora(a.inicio).replace(':', ''), f = U.toHora(a.fim).replace(':', '');
    const gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + '&text=' + encodeURIComponent(`${a.servicosNome} — ${c.nome}`)
      + `&dates=${d}T${i}00/${d}T${f}00&ctz=${encodeURIComponent(c.fuso || 'America/Sao_Paulo')}`
      + '&details=' + encodeURIComponent('Profissional: ' + a.barbeiroNome)
      + (c.endereco ? '&location=' + encodeURIComponent(c.endereco) : '');
    const msg = `Olá! Acabei de agendar pelo site:\n${a.servicosNome}\n${fmtDataLonga(a.data)} às ${U.toHora(a.inicio)}\nCom: ${a.barbeiroNome}\nNome: ${a.clienteNome}`;
    return `<div class="card reserva sucesso">
      <div class="ok-selo" aria-hidden="true">✓</div>
      <h2>Horário confirmado</h2>
      <p class="ok-hora">${fmtDataLonga(a.data)}<b>${U.toHora(a.inicio)}</b></p>
      <dl class="ok-det">
        <dt>Serviço</dt><dd>${esc(a.servicosNome)} · ${a.duracao} min</dd>
        <dt>Profissional</dt><dd>${esc(a.barbeiroNome)}</dd>
        <dt>Valor</dt><dd>${a.plano ? (a.total ? U.dinheiro(a.total) + ' <small>(o resto pelo plano ' + esc(a.plano.planoNome) + ')</small>' : 'Coberto pelo plano <small>(' + esc(a.plano.planoNome) + ')</small>') : U.dinheiro(a.total) + ' <small>(pago na barbearia)</small>'}</dd>
        ${c.endereco ? `<dt>Local</dt><dd>${esc(c.endereco)}${mapaDe(c) ? ` · <a href="${esc(mapaDe(c))}" target="_blank" rel="noopener">abrir no mapa</a>` : ''}</dd>` : ''}
      </dl>
      <div class="ok-acoes">
        <a class="btn btn-sec" href="${esc(gcal)}" target="_blank" rel="noopener">Salvar na agenda do celular</a>
        ${c.whatsapp ? `<a class="btn btn-sec" href="${esc(waLink(c.whatsapp, msg))}" target="_blank" rel="noopener">Falar com a barbearia</a>` : ''}
      </div>
      <p class="ajuda">Você recebe a confirmação no WhatsApp. Para cancelar, use <a href="#conta">Minha conta</a>${c.whatsapp ? ' ou fale com a barbearia' : ''}.</p>
      <button type="button" class="link" data-novo>Fazer outro agendamento</button>
    </div>`;
  }

  // =========================================================== MINHA CONTA (#conta)
  let CONTA = null;
  async function abrirConta() {
    app.innerHTML = '<p class="carregando">Carregando…</p>';
    try { if (!PUB) PUB = await Api.publico(); }
    catch (e) { app.innerHTML = `<div class="erro-geral"><h1>Não foi possível carregar</h1><p>${esc(e.message)}</p><button class="btn" type="button" data-recarregar>Tentar de novo</button></div>`; return; }
    aplicarMarca(PUB.config, false);
    document.title = PUB.config.nome + ' · Minha conta';
    CONTA = null;
    if (cliSess()) { try { CONTA = await Api.cliente.eu(); } catch (e) { if (!e.auth) toast(e.message, 'erro'); } }
    renderConta();
  }
  function renderConta() {
    const c = PUB.config, cs = cliSess();
    let corpo;
    if (!cs || !CONTA) corpo = `<section class="card conta-login"><h2>Entrar</h2>${htmlLogin('conta')}</section>`;
    else {
      const p = CONTA.plano, hojeI = U.hojeISO(), agoraM = U.agoraMin(), lim = CONTA.cancelarAte || 0;
      const prox = CONTA.agendamentos.filter(a => a.status === 'confirmado' && (a.data > hojeI || (a.data === hojeI && a.inicio > agoraM))).sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
      const hist = CONTA.agendamentos.filter(a => !prox.includes(a)).slice(0, 15);
      const podeCancelar = a => { const mins = (new Date(a.data + 'T00:00:00') - new Date(hojeI + 'T00:00:00')) / 60000 + a.inicio - agoraM; return mins >= lim; };
      const barra = k => { if (!p || !p.ok) return ''; const L2 = p.limite[k], u = p.usado[k] || 0; if (L2 === 0) return ''; const pct = L2 === null ? 0 : Math.min(100, u / L2 * 100);
        return `<div class="cred"><span>${k === 'cabelo' ? 'Cortes de cabelo' : 'Barbas'}</span><b>${L2 === null ? 'Ilimitado' : Math.max(0, L2 - u) + ' de ' + L2}</b>${L2 === null ? '' : `<i><em style="width:${100 - pct}%"></em></i>`}</div>`; };
      corpo = `
      <section class="card"><div class="card-topo"><h2>Olá, ${esc(cs.nome.split(' ')[0])}</h2><button type="button" class="btn btn-sec btn-sm" data-c="sair">Sair</button></div>
        <p class="ajuda">${esc(CONTA.cliente.email)} · ${esc(U.fone(CONTA.cliente.telefone))} <button type="button" class="link" data-c="editar">Editar</button></p>
        <a class="btn" href="#">Agendar horário</a></section>
      ${p ? `<section class="card"><h2>Meu plano</h2>
        <p class="plano-nome"><b>${esc(p.planoNome)}</b> · ${U.dinheiro(p.valor)}/mês · ${p.cobranca === 'recorrente' ? 'recorrente' : 'pago mês a mês'}</p>
        ${p.ok ? `<p class="ajuda">Ciclo atual: ${fmtData(p.ciclo.ini)} a ${fmtData(p.ciclo.fim)}</p>${barra('cabelo')}${barra('barba')}` : `<div class="plano-box off"><span>${esc(p.motivo)}</span></div>`}
        ${p.pendentes.length ? `<p class="aviso">Mensalidade em aberto: ${p.pendentes.map(x => fmtData(x.vencimento) + ' · ' + U.dinheiro(x.valor)).join(', ')}. Pague na barbearia.</p>` : ''}
        <p class="ajuda">Mesmo com o plano, é preciso agendar o horário.</p></section>` : ''}
      <section class="card"><h2>Próximos horários</h2>${prox.length ? `<ul class="lista-ag">${prox.map(a => `<li><div><b>${fmtDataLonga(a.data)} · ${U.toHora(a.inicio)}</b><span>${esc(a.servicosNome)} com ${esc(a.barbeiroNome)}${a.plano ? ' · no plano' : ' · ' + U.dinheiro(a.total)}</span></div>
          ${podeCancelar(a) ? `<button type="button" class="btn btn-sec btn-sm" data-cancelar="${esc(a.id)}">Cancelar</button>` : `<small>Para cancelar, fale com a barbearia</small>`}</li>`).join('')}</ul>` : '<p class="vazio">Nenhum horário marcado.</p>'}</section>
      ${hist.length ? `<section class="card"><h2>Histórico</h2><ul class="lista-ag hist">${hist.map(a => `<li><div><b>${fmtData(a.data)} · ${U.toHora(a.inicio)}</b><span>${esc(a.servicosNome)} · ${esc(a.barbeiroNome)}</span></div><span class="chip st-${esc(a.status)}">${STATUS[a.status] || esc(a.status)}</span></li>`).join('')}</ul></section>` : ''}`;
    }
    app.innerHTML = `<header class="topo"><div class="wrap topo-in"><a class="marca" href="#">${logoHTML(c)}<span>${esc(c.nome)}</span></a><a class="btn btn-sm" href="#">Agendar</a></div></header>
      <main class="wrap conta">${corpo}</main>${botaoWhats(c)}`;
    const tw = $('#ts-widget');
    if (tw && window.turnstile) window.turnstile.render(tw, { sitekey: TS_CHAVE, language: 'pt-br', callback: t => { R.ts = t; } });
  }
  app.addEventListener('click', async e => {
    if (!location.hash.startsWith('#conta')) return;
    const raiz = $('.conta'); if (!raiz) return;
    const l = e.target.closest('[data-l]');
    if (l) return acaoLogin(l.dataset.l, raiz, async () => { if (cliSess() && !CONTA) { try { CONTA = await Api.cliente.eu(); } catch (er) { toast(er.message, 'erro'); } } renderConta(); });
    const b = e.target.closest('[data-c], [data-cancelar]');
    if (!b) return;
    if (b.dataset.c === 'sair') { sairCliente(); CONTA = null; renderConta(); return; }
    if (b.dataset.c === 'editar') {
      return modal({ titulo: 'Meus dados', corpo: `<div class="campos"><label>Nome<input name="nome" maxlength="80" value="${esc(CONTA.cliente.nome)}"></label><label>WhatsApp<input name="tel" type="tel" value="${esc(U.fone(CONTA.cliente.telefone))}"></label></div><p class="ajuda">Para trocar o e-mail, fale com a barbearia.</p>`,
        aoAbrir: f => f.tel.addEventListener('input', () => { f.tel.value = U.fone(f.tel.value); }),
        aoEnviar: async f => { CONTA.cliente = await Api.cliente.salvar({ nome: f.nome.value, telefone: U.soDigitos(f.tel.value) }); renderConta(); toast('Dados salvos.'); } });
    }
    if (b.dataset.cancelar) {
      if (!(await confirmar('Cancelar este horário? Se ele estava no plano, o crédito volta para você.', 'Cancelar horário'))) return;
      try { await Api.cliente.cancelar(b.dataset.cancelar); toast('Horário cancelado.'); CONTA = await Api.cliente.eu(); renderConta(); }
      catch (er) { toast(er.message, 'erro'); }
    }
  });
  app.addEventListener('keydown', e => {
    if (!location.hash.startsWith('#conta') || e.key !== 'Enter' || !e.target.name || !e.target.name.startsWith('l_')) return;
    e.preventDefault(); const b = $('.conta .login-cli [data-l]:not(.link)'); if (b) b.click();
  });
  app.addEventListener('input', e => {
    if (!location.hash.startsWith('#conta')) return;
    if (e.target.name === 'l_tel') e.target.value = U.fone(e.target.value);
    if (e.target.name === 'l_email') L.email = e.target.value;
    if (e.target.name === 'l_codigo') { e.target.value = U.soDigitos(e.target.value).slice(0, 6); L.codigo = e.target.value; if (L.codigo.length === 6 && L.etapa === 'codigo') e.target.closest('.login-cli').querySelector('[data-l=verificar]').click(); }
  });

  // =========================================================== PLANOS (#planos) — página discreta, link no rodapé
  async function abrirPlanosSite() {
    app.innerHTML = '<p class="carregando">Carregando…</p>';
    try { if (!PUB) PUB = await Api.publico(); }
    catch (e) { app.innerHTML = `<div class="erro-geral"><h1>Não foi possível carregar</h1><p>${esc(e.message)}</p></div>`; return; }
    const c = PUB.config, pls = PUB.planos || [];
    aplicarMarca(c, false);
    document.title = c.nome + ' · Planos';
    const inc = p => [p.creditos.cabeloIlimitado ? 'Cabelo ilimitado' : p.creditos.cabelo ? `${p.creditos.cabelo} corte${p.creditos.cabelo > 1 ? 's' : ''} de cabelo por mês` : '',
      p.creditos.barbaIlimitado ? 'Barba ilimitada' : p.creditos.barba ? `${p.creditos.barba} barba${p.creditos.barba > 1 ? 's' : ''} por mês` : ''].filter(Boolean);
    const msg = p => `Olá! Tenho interesse no ${p.nome} (${U.dinheiro(p.valor)}/mês) da ${c.nome}. Como faço para assinar?`;
    app.innerHTML = `<header class="topo"><div class="wrap topo-in"><a class="marca" href="#">${logoHTML(c)}<span>${esc(c.nome)}</span></a><a class="btn btn-sm" href="#">Agendar</a></div></header>
      <main class="wrap conta planos-site"><h1>Planos de assinatura</h1>
      ${pls.length ? `<div class="planos-grade">${pls.map(p => `<article class="card plano"><h3>${esc(p.nome)}</h3><p class="preco">${U.dinheiro(p.valor)}<small>/mês</small></p>
          <ul>${inc(p).map(i => `<li>${esc(i)}</li>`).join('')}<li>${p.cobranca === 'recorrente' ? 'Renovação mensal' : 'Pagamento mês a mês'}</li></ul>
          ${p.descricao ? `<p class="ajuda">${esc(p.descricao)}</p>` : ''}
          ${c.whatsapp ? `<a class="btn btn-g" href="${esc(waLink(c.whatsapp, msg(p)))}" target="_blank" rel="noopener">Quero assinar</a>` : '<p class="ajuda">Assine na barbearia.</p>'}</article>`).join('')}</div>
        <section class="card termos"><h2>Como funciona</h2><ul>
          <li>Os cortes e barbas do plano valem por ciclo de 1 mês, contado a partir da assinatura. O que não for usado no mês não acumula.</li>
          <li>Com o plano, você continua agendando normalmente pelo site; o horário aparece como "no plano".</li>
          <li>Se a mensalidade atrasar, o plano fica suspenso até o pagamento — você ainda pode agendar, pagando o serviço.</li>
          <li>Para cancelar ou tirar dúvidas, fale com a barbearia${c.whatsapp ? ' pelo WhatsApp' : ''}.</li></ul></section>`
      : '<p class="vazio">Nenhum plano disponível no momento.</p>'}
      </main>${botaoWhats(c)}`;
  }

  // ===================================================== COMUM PAINÉIS
  const fmtMes = mes => { const [y, m] = mes.split('-').map(Number); const n = MESES[m - 1]; return `${n[0].toUpperCase() + n.slice(1)} de ${y}`; };
  const inicioSemana = iso => U.addDias(iso, -((U.diaSemana(iso) + 6) % 7));
  const fmtCurta = iso => { const d = new Date(iso.slice(0, 10) + 'T12:00:00Z'); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
  const ehHoje = iso => iso === U.hojeISO();
  const ESTADOS = { confirmado: 'Agendado', concluido: 'Finalizado', faltou: 'Faltou', cancelado: 'Cancelado' };
  const ORIGENS = { site: 'Site', balcao: 'Balcão / telefone', barbeiro: 'Pelo barbeiro' };
  const TIPOS_MOV = { entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', venda: 'Venda (comanda)', estorno: 'Devolução' };
  const fmtForma = f => U.FORMAS[f] || (f ? f[0].toUpperCase() + f.slice(1) : '—');

  function chip(a) {
    if (a.status === 'concluido') return (a.conferido ? '<span class="chip ok">Conferido</span>' : '<span class="chip warn">A conferir</span>') + (a.pagamento && a.pagamento.desconto > 0 ? `<span class="chip st-faltou">Desconto ${U.dinheiro(a.pagamento.desconto)}</span>` : '');
    return `<span class="chip st-${a.status}">${ESTADOS[a.status]}</span>`;
  }
  function chipsExtras(a) {
    return (a.plano ? `<span class="chip plano">Plano${a.total ? ' + ' + U.dinheiro(a.total) : ''}</span>` : '')
      + (a.status === 'confirmado' && a.avisadoEm ? `<span class="chip ok" title="${a.avisadoPor === 'automatico' ? 'Enviado automaticamente' : 'Enviado pelo WhatsApp'}">Avisado</span>` : '');
  }
  // botão que abre o WhatsApp com a confirmação pronta (data, hora, serviço, endereço e mapa)
  function btnConfirmarWhats(a, cfg) {
    if (a.status !== 'confirmado' || !a.clienteTelefone) return '';
    const msg = U.montarMensagem(cfg, a, fmtDataLonga(a.data));
    return `<a class="btn ${a.avisadoEm ? 'btn-sec' : 'btn-whats'} btn-sm" data-whats="${esc(a.id)}" href="${esc(waLink(a.clienteTelefone, msg))}" target="_blank" rel="noopener">${a.avisadoEm ? 'Reenviar WhatsApp' : 'Confirmar no WhatsApp'}</a>`;
  }
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-whats]'); if (!w) return;
    const id = w.dataset.whats;
    const marcar = location.hash === '#admin' ? Api.admin.atualizar(id, { avisado: true }) : Api.barb.avisado(id);
    marcar.then(() => { w.textContent = 'Reenviar WhatsApp'; w.classList.remove('btn-whats'); w.classList.add('btn-sec');
      const li = w.closest('li'); const st = li && li.querySelector('strong'); if (st && !st.querySelector('.chip.ok')) st.insertAdjacentHTML('beforeend', '<span class="chip ok">Avisado</span>'); }).catch(() => {});
  });
  function linhaPag(a, b) {
    if (a.status !== 'concluido') return '';
    const p = U.pagDe(a, b);
    const det = p.valorItens ? ` <small>(serviço ${U.dinheiro(p.valorServico)} + comanda ${U.dinheiro(p.valorItens)})</small>` : (p.valor !== a.total ? ` <small>(tabela ${U.dinheiro(a.total)})</small>` : '');
    return `<span class="pag-linha">${p.semRegistro ? 'Sem registro de pagamento' : esc(fmtForma(p.forma))} · <b>${U.dinheiro(p.valor)}</b>${det}${p.obs ? ` · ${esc(p.obs)}` : ''}</span>`;
  }
  function linhaComanda(a) {
    const it = a.itens || [];
    return it.length ? `<span class="comanda-linha">Comanda: ${it.map(i => `${i.qtd > 1 ? i.qtd + '× ' : ''}${esc(i.nome)}`).join(', ')} · ${U.dinheiro(U.totalItens(a))}</span>` : '';
  }
  function barrasHTML(l, fmt = U.dinheiro) {
    const mx = Math.max(1, ...l.map(x => x.v));
    return l.length ? `<ul class="barras">${l.map(x => `<li><span>${esc(x.n)}</span><div><i style="width:${(x.v / mx * 100).toFixed(1)}%"></i></div><b>${fmt(x.v)}</b><small>${x.q != null ? x.q + '×' : ''}</small></li>`).join('')}</ul>` : '<p class="vazio">Sem dados no período.</p>';
  }
  function navMes(id, mes) {
    return `<div class="nav-data" id="${id}"><button class="btn btn-sec btn-ic" data-m="-1" type="button" aria-label="Mês anterior">‹</button><strong class="nav-rotulo">${fmtMes(mes)}</strong><button class="btn btn-sec btn-ic" data-m="1" type="button" aria-label="Próximo mês">›</button></div>`;
  }
  function navPeriodo(id, P) {
    return `<div class="periodo" id="${id}"><button class="btn btn-sec btn-ic" data-pm="-1" type="button" aria-label="Mês anterior">‹</button>
      <label>De<input type="date" data-p="de" value="${P.de}"></label><label>Até<input type="date" data-p="ate" value="${P.ate}"></label>
      <button class="btn btn-sec btn-ic" data-pm="1" type="button" aria-label="Próximo mês">›</button></div>`;
  }
  function ligarPeriodo(id, P, depois) {
    const el = $('#' + id); if (!el) return;
    el.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const mes = U.addMes(P.de.slice(0, 7), Number(b.dataset.pm)); [P.de, P.ate] = U.limitesMes(mes); depois(); });
    el.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { if (!i.value) return; P[i.dataset.p] = i.value; if (P.ate < P.de) P[i.dataset.p === 'de' ? 'ate' : 'de'] = i.value; depois(); });
  }
  const periodoMes = () => { const [de, ate] = U.limitesMes(U.hojeISO().slice(0, 7)); return { de, ate }; };
  function imprimir() { try { window.print(); } catch (e) { toast('Use Ctrl+P para imprimir ou salvar em PDF.'); } }
  function menuMais(botoes) { return botoes.length ? `<details class="mais"><summary class="btn btn-sec btn-sm">Mais</summary><div class="mais-menu">${botoes.join('')}</div></details>` : ''; }
  document.addEventListener('click', e => { $$('details.mais[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }); });

  async function comprimir(file) {
    if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size > 900 * 1024) {
      const url = await lerImagem(file, 1800); const blob = await (await fetch(url)).blob();
      return new File([blob], file.name.replace(/\.\w+$/, '') + (blob.type === 'image/webp' ? '.webp' : '.png'), { type: blob.type });
    }
    return file;
  }
  // lista de arquivos com ver / anexar / excluir
  function painelAnexos(box, o) {
    let lista = o.lista || [];
    const desenhar = () => {
      box.innerHTML = `${lista.length ? `<ul class="anexos">${lista.map(x => `<li><span class="an-ic">${x.tipo === 'application/pdf' ? 'PDF' : 'IMG'}</span><span class="an-nome">${esc(x.nome)}<small>${U.tamanho(x.tamanho)}</small></span>
          <button type="button" class="btn btn-sec btn-sm" data-ver="${esc(x.id)}">Ver</button>${o.editavel ? `<button type="button" class="btn btn-sec btn-sm perigo" data-exc="${esc(x.id)}">Excluir</button>` : ''}</li>`).join('')}</ul>`
        : `<p class="ajuda">${o.vazio || 'Nenhum arquivo anexado.'}</p>`}
        ${o.editavel ? `<label class="btn btn-sec btn-sm anexar">+ Anexar comprovante<input type="file" accept="image/*,application/pdf" hidden></label><p class="ajuda">Foto ou PDF, até 8 MB.</p>` : ''}<div class="visor"></div>`;
    };
    desenhar();
    box.addEventListener('change', async e => {
      if (e.target.type !== 'file') return;
      let f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const lb = box.querySelector('.anexar'); if (lb) { lb.classList.add('ocupado'); lb.firstChild.textContent = 'Enviando…'; }
      try { f = await comprimir(f); const r = await o.anexar(f); lista = r.anexos || []; desenhar(); toast('Arquivo anexado.'); if (o.mudou) o.mudou(r); }
      catch (err) { desenhar(); toast(err.message, 'erro'); }
    });
    box.addEventListener('click', async e => {
      const v = e.target.closest('[data-ver]'), x = e.target.closest('[data-exc]'), visor = box.querySelector('.visor');
      if (v) {
        visor.innerHTML = '<p class="carregando">Abrindo…</p>';
        try {
          const an = lista.find(z => z.id === v.dataset.ver), blob = await o.abrir(an.id), url = URL.createObjectURL(blob);
          visor.innerHTML = (blob.type.startsWith('image/') ? `<img src="${url}" alt="${esc(an.nome)}">` : blob.type === 'application/pdf' ? `<iframe src="${url}" title="${esc(an.nome)}"></iframe>` : '')
            + `<a class="link" href="${url}" download="${esc(an.nome)}" target="_blank" rel="noopener">Baixar ${esc(an.nome)}</a>`;
        } catch (err) { visor.innerHTML = ''; toast(err.message, 'erro'); }
      }
      if (x && await confirmar('Excluir este arquivo?')) {
        try { const r = await o.excluir(x.dataset.exc); lista = r.anexos || []; desenhar(); if (o.mudou) o.mudou(r); } catch (err) { toast(err.message, 'erro'); }
      }
    });
  }
  function modalArquivos(titulo, o, depois) {
    let mudou = false;
    const m = modal({ titulo, corpo: '<div id="pa"></div>', botao: '', fechar: 'Fechar', aoAbrir(f) { painelAnexos($('#pa', f), { ...o, mudou: () => { mudou = true; } }); } });
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (mudou && depois) depois(); } });
    obs.observe(modalRoot, { childList: true });
  }

  function modalFinalizar(a, enviar, aoTerminar, barbeiro = false) {
    const atual = a.pagamento || {};
    const vi = U.totalItens(a);
    const vs0 = atual.valorServico !== undefined ? atual.valorServico : atual.valor !== undefined ? atual.valor : a.total;
    modal({
      titulo: 'Finalizar atendimento', botao: 'Finalizar',
      corpo: `<p class="mf-resumo"><b>${esc(a.clienteNome)}</b><br>${esc(a.servicosNome)} · ${fmtData(a.data)} às ${U.toHora(a.inicio)}</p>
        <fieldset class="formas"><legend>Forma de pagamento</legend>${Object.entries(U.FORMAS).map(([k, n], i) => `<label class="pill"><input type="radio" name="forma" value="${k}"${(atual.forma ? atual.forma === k : i === 0) ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
        <div class="campos">
          <label>Valor do serviço (R$)<input name="valor" type="number" step="0.01" min="0"${barbeiro ? ` max="${a.total}"` : ''} inputmode="decimal" value="${vs0}"></label>
          <label>Observação <i>${barbeiro ? '(obrigatória se der desconto)' : '(opcional)'}</i><input name="obs" maxlength="200" value="${esc(atual.obs || '')}" placeholder="Ex.: desconto de aniversário"></label>
        </div>
        ${a.plano ? `<p class="plano-box"><b>${esc(a.plano.planoNome)}</b><span>Serviço coberto pelo plano do cliente${a.total ? ' — cobrar só ' + U.dinheiro(a.total) + ' do que ficou de fora' : ' — nada a cobrar do serviço'}. A comissão é calculada sobre o valor de tabela (${U.dinheiro(a.plano.valorReferencia)}).</span></p>` : ''}
        ${vi ? `<p class="mf-comanda">Comanda: ${(a.itens || []).map(i => `${i.qtd}× ${esc(i.nome)}`).join(', ')} = <b>${U.dinheiro(vi)}</b></p>` : ''}
        <p class="mf-total">Total a receber: <b id="mf-tot">${U.dinheiro(Number(vs0) + vi)}</b></p>
        <p class="ajuda">Tabela do serviço: ${U.dinheiro(a.total)}. ${barbeiro ? 'Pode dar desconto (com motivo), mas não cobrar acima da tabela — extra vai na comanda.' : 'Ajuste se teve desconto ou serviço extra.'}${vi ? ' Itens da comanda entram automaticamente.' : ''}</p>`,
      aoAbrir(f) { f.valor.oninput = () => { $('#mf-tot', f).textContent = U.dinheiro((Number(f.valor.value) || 0) + vi); }; },
      async aoEnviar(f) {
        const forma = (f.querySelector('input[name=forma]:checked') || {}).value;
        if (!forma) throw new Error('Escolha a forma de pagamento.');
        if (f.valor.value === '' || Number(f.valor.value) < 0) throw new Error('Informe o valor do serviço.');
        if (barbeiro && Number(f.valor.value) > a.total) throw new Error('Valor acima da tabela. Serviço extra vai na comanda.');
        if (barbeiro && Number(f.valor.value) < a.total && f.obs.value.trim().length < 3) throw new Error('Deu desconto? Escreva o motivo na observação.');
        await enviar({ forma, valorServico: Number(f.valor.value), obs: f.obs.value.trim() });
        toast('Atendimento finalizado.');
        if (aoTerminar) aoTerminar();
      },
    });
  }

  // comanda: itens extras (bebidas, produtos) do cliente
  function modalComanda(a0, o, depois) {
    let a = a0, mudou = false;
    const prods = (o.produtos || []).filter(p => p.ativo !== false && (o.admin || p.categoria !== 'insumo'));
    const html = () => {
      const it = a.itens || [];
      return `<p class="mf-resumo"><b>${esc(a.clienteNome)}</b> · ${esc(a.servicosNome)} · ${fmtData(a.data)} ${U.toHora(a.inicio)}</p>
        ${it.length ? `<ul class="comanda">${it.map(i => `<li><span><b>${i.qtd}×</b> ${esc(i.nome)}</span><span class="num">${U.dinheiro(i.preco * i.qtd)}</span><button type="button" class="btn btn-sec btn-sm perigo" data-rem="${esc(i.id)}">Remover</button></li>`).join('')}
          <li class="comanda-tot"><span>Total da comanda</span><b class="num">${U.dinheiro(U.totalItens(a))}</b><span></span></li></ul>` : '<p class="vazio">Comanda vazia.</p>'}
        ${prods.length ? `<div class="comanda-add"><label>Adicionar<select id="c-prod">${Object.entries(U.CATEGORIAS_PRODUTO).map(([k, n]) => { const l = prods.filter(p => (p.categoria || 'outro') === k); return l.length ? `<optgroup label="${n}">${l.map(p => `<option value="${esc(p.id)}">${esc(p.nome)} — ${U.dinheiro(p.preco)}${o.admin && p.controlaEstoque ? ` (estoque ${p.estoque})` : ''}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>
          <label>Qtd.<input id="c-qtd" type="number" min="1" max="99" value="1" inputmode="numeric"></label><button type="button" class="btn" id="c-add">Adicionar</button></div>`
          : `<p class="ajuda">Nenhum produto cadastrado.${o.admin ? ' Cadastre na aba Estoque.' : ' Peça para a gerência cadastrar.'}</p>`}
        ${a.status === 'concluido' ? '<p class="ajuda">Atendimento já finalizado: o total e a comissão são recalculados quando a comanda muda.</p>' : ''}`;
    };
    const m = modal({
      titulo: 'Comanda', botao: '', fechar: 'Fechar', corpo: '<div id="cmd"></div>',
      aoAbrir(f) {
        const box = $('#cmd', f); box.innerHTML = html();
        box.addEventListener('click', async e => {
          const add = e.target.closest('#c-add'), rem = e.target.closest('[data-rem]');
          try {
            if (add) { add.disabled = true; a = await o.add(a.id, { produtoId: $('#c-prod', box).value, qtd: Number($('#c-qtd', box).value) || 1 }); mudou = true; box.innerHTML = html(); toast('Item adicionado.'); }
            if (rem) { rem.disabled = true; a = await o.rem(a.id, rem.dataset.rem); mudou = true; box.innerHTML = html(); toast('Item removido.'); }
          } catch (err) { toast(err.message, 'erro'); if (err.auth) { m.fechar(); rota(); } box.innerHTML = html(); }
        });
      },
    });
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (mudou) depois(); } });
    obs.observe(modalRoot, { childList: true });
  }

  // novo agendamento (admin escolhe o barbeiro; barbeiro marca para si)
  function modalNovoAgendamento({ barbeiros, servicos, config, dataInicial, criar, depois, clientes, cliente }) {
    const bs = barbeiros.filter(b => b.ativo), ss = servicos.filter(s => s.ativo);
    if (!bs.length || !ss.length) return toast('Cadastre ao menos um barbeiro e um serviço ativos.', 'erro');
    const cls = clientes || [];
    const corpo = `<div class="campos">
        ${cls.length ? `<label class="full">Cliente cadastrado <i>(digite para buscar, ou preencha abaixo)</i><input name="busca" list="dl-cli" autocomplete="off" placeholder="Nome ou telefone" value="${cliente ? esc(cliente.nome + ' · ' + U.fone(cliente.telefone)) : ''}"><datalist id="dl-cli">${cls.map(c => `<option value="${esc(c.nome + ' · ' + U.fone(c.telefone))}">${c.plano ? esc(c.plano.planoNome) : ''}</option>`).join('')}</datalist></label>` : ''}
        <label>Nome do cliente<input name="nome" maxlength="80" required autocomplete="off" value="${cliente ? esc(cliente.nome) : ''}"></label>
        <label>Telefone / WhatsApp<input name="tel" type="tel" inputmode="tel" placeholder="(00) 00000-0000" required value="${cliente ? esc(U.fone(cliente.telefone)) : ''}"></label>
        <p class="ajuda full" id="na-plano">${cliente && cliente.plano ? 'Cliente com plano: ' + esc(cliente.plano.planoNome) + '. Os créditos são usados automaticamente.' : 'Se o telefone já for de um cliente com plano, os créditos do plano são usados automaticamente.'}</p>
        <label class="check full"><input type="checkbox" name="usarPlano" checked> Usar créditos do plano (se o cliente tiver)</label>
      </div>
      <h4>Serviços</h4><div class="checks">${ss.filter(s => bs.some(b => U.fazServicos(b, [s.id]))).map(s => `<label class="check"><input type="checkbox" name="serv" value="${esc(s.id)}"> ${esc(s.nome)} <small>${s.duracao} min · ${U.dinheiro(s.preco)}</small></label>`).join('')}</div>
      <div class="campos">
        ${bs.length > 1 ? `<label>Barbeiro<select name="barb">${bs.map(b => `<option value="${esc(b.id)}">${esc(b.nome)}</option>`).join('')}</select></label>` : `<input type="hidden" name="barb" value="${esc(bs[0].id)}">`}
        <label>Data<input type="date" name="data" value="${dataInicial < U.hojeISO() ? U.hojeISO() : dataInicial}" min="${U.hojeISO()}"></label>
        <label>Horário<select name="ini" required><option value="">Escolha os serviços</option></select></label>
        <label>Observação<input name="obs" maxlength="300"></label>
      </div>`;
    modal({
      titulo: 'Novo agendamento', corpo, botao: 'Agendar', largo: true,
      aoAbrir(f) {
        const atualizar = async () => {
          const ids = $$('input[name=serv]:checked', f).map(i => i.value);
          const dur = ss.filter(s => ids.includes(s.id)).reduce((t, s) => t + s.duracao, 0);
          const b = bs.find(x => x.id === f.barb.value);
          if (!dur) { f.ini.innerHTML = '<option value="">Escolha os serviços</option>'; return; }
          if (!U.fazServicos(b, ids)) { f.ini.innerHTML = '<option value="">Esse barbeiro não faz todos esses serviços</option>'; return; }
          f.ini.innerHTML = '<option value="">Carregando…</option>';
          let oc; try { oc = await Api.ocupados(f.data.value); } catch (e) { toast(e.message, 'erro'); return; }
          const sl = horariosLivres({ barbeiro: b, data: f.data.value, duracao: dur, ocupados: oc.ocupados, bloqueios: oc.bloqueios, config, hoje: U.hojeISO(), agoraMin: U.agoraMin(), ignorarAntecedencia: true });
          f.ini.innerHTML = sl.length ? sl.map(t => `<option value="${t}">${U.toHora(t)} – ${U.toHora(t + dur)}</option>`).join('') : '<option value="">Sem horário livre neste dia</option>';
        };
        f.addEventListener('change', e => { if (['serv', 'barb', 'data'].includes(e.target.name)) atualizar(); });
        f.tel.addEventListener('input', () => { f.tel.value = U.fone(f.tel.value); });
        if (f.busca) f.busca.addEventListener('input', () => {
          const c = cls.find(x => x.nome + ' · ' + U.fone(x.telefone) === f.busca.value); if (!c) return;
          f.nome.value = c.nome; f.tel.value = U.fone(c.telefone);
          $('#na-plano', f).textContent = c.plano ? `Cliente com plano: ${c.plano.planoNome}${c.plano.ok ? '' : ' (' + c.plano.motivo + ')'}.` : 'Cliente sem plano.';
        });
      },
      async aoEnviar(f) {
        if (!f.ini.value) throw new Error('Escolha um horário livre.');
        const r = await criar({
          clienteNome: f.nome.value, clienteTelefone: U.soDigitos(f.tel.value), servicoIds: $$('input[name=serv]:checked', f).map(i => i.value),
          barbeiroId: f.barb.value, data: f.data.value, inicio: Number(f.ini.value), obs: f.obs.value, usarPlano: f.usarPlano.checked,
        });
        toast(r.plano ? `Agendado — usando o plano ${r.plano.planoNome}.` : 'Agendamento criado.'); depois(r);
      },
    });
  }

  // pausa rápida (almoço, intervalo): um toque e o horário some do site
  function modalPausa(b, data, depois) {
    const md = modal({
      titulo: 'Pausa — ' + b.nome, botao: '', fechar: 'Cancelar',
      corpo: `<p class="ajuda">${fmtDataLonga(data)}. O horário some do site na hora; os agendamentos já marcados continuam.</p>
        <div class="campos"><label>A partir de<input type="time" name="ini" step="300" value="${horaRedonda(data)}"></label></div>
        <div class="rapidos pausa-rapidos">${[15, 30, 45, 60, 90].map(n => `<button type="button" class="btn btn-sm" data-min="${n}">${n < 60 ? n + ' min' : Math.floor(n / 60) + (n % 60 ? 'h30' : 'h')}</button>`).join('')}</div>`,
    });
    md.el.addEventListener('click', async e => {
      const bt = e.target.closest('[data-min]'); if (!bt) return;
      const ini = U.toMin(md.form.ini.value || horaRedonda(data)), fim = Math.min(1439, ini + Number(bt.dataset.min));
      bt.disabled = true;
      try { await Api.admin.salvarBloqueio({ barbeiroId: b.id, data, dataFim: data, diaInteiro: false, inicio: U.toHora(ini), fim: U.toHora(fim), motivo: 'Pausa' }); toast(`Pausa de ${b.nome}: ${U.toHora(ini)} às ${U.toHora(fim)}.`); md.fechar(); depois(); }
      catch (err) { toast(err.message, 'erro'); bt.disabled = false; }
    });
  }
  // próxima hora "redonda" (de 5 em 5 min) se for hoje; senão 09:00
  function horaRedonda(data) { if (data !== U.hojeISO()) return '09:00'; const m = Math.ceil(U.agoraMin() / 5) * 5; return U.toHora(Math.min(1435, m)); }
  // fechar agenda (admin escolhe quem; barbeiro fecha só a dele) — por minutos ou dia inteiro
  function modalFechar({ b, barbeiros, salvar, depois }) {
    modal({
      titulo: 'Fechar agenda', botao: 'Fechar agenda',
      corpo: `<div class="seg-tipo"><label class="pill"><input type="radio" name="modo" value="min"${b.diaInteiro ? '' : ' checked'}><span>Por minutos</span></label><label class="pill"><input type="radio" name="modo" value="dia"${b.diaInteiro ? ' checked' : ''}><span>Dia inteiro</span></label></div>
        <div class="campos">
        ${barbeiros ? `<label class="full">Quem<select name="barb"><option value="">Barbearia inteira</option>${barbeiros.map(x => `<option value="${esc(x.id)}"${b.barbeiroId === x.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>` : ''}
        <label>De<input type="date" name="data" value="${b.data}" min="${barbeiros ? '' : U.hojeISO()}" required></label>
        <label>Até<input type="date" name="dataFim" value="${b.dataFim || b.data}"></label>
        <label class="so-hora">A partir de<input type="time" name="ini" step="300" value="${b.inicio || horaRedonda(b.data)}"></label>
        <label class="so-hora">Até<input type="time" name="fim" step="300" value="${b.fim || U.toHora(Math.min(1439, U.toMin(b.inicio || horaRedonda(b.data)) + 30))}"></label>
        <div class="so-hora full rapidos"><span>Bloquear por:</span>${[15, 30, 45, 60, 90, 120].map(n => `<button type="button" class="btn btn-sec btn-sm" data-min="${n}">${n < 60 ? n + ' min' : Math.floor(n / 60) + (n % 60 ? 'h30' : 'h')}</button>`).join('')}</div>
        <label class="full">Motivo <i>(opcional)</i><input name="motivo" maxlength="80" placeholder="Ex.: folga, médico, curso"></label></div>
        <p class="ajuda">Bloqueie de 15 minutos a vários dias. O período some do site na hora. Agendamentos já marcados nesse período não são cancelados sozinhos.</p>`,
      aoAbrir(f) {
        const dia = () => f.querySelector('input[name=modo]:checked').value === 'dia';
        const t = () => { $$('.so-hora', f).forEach(l => (l.hidden = dia())); f.dataFim.closest('label').hidden = !dia(); };
        f.addEventListener('change', e => { if (e.target.name === 'modo') t(); });
        $$('[data-min]', f).forEach(bt => bt.onclick = () => { const i = U.toMin(f.ini.value || horaRedonda(f.data.value)); f.fim.value = U.toHora(Math.min(1439, i + Number(bt.dataset.min))); $$('[data-min]', f).forEach(x => x.classList.toggle('sel', x === bt)); });
        t();
      },
      async aoEnviar(f) {
        const diaInteiro = f.querySelector('input[name=modo]:checked').value === 'dia';
        if (!diaInteiro && (!f.ini.value || !f.fim.value || f.fim.value <= f.ini.value)) throw new Error('O fim precisa ser depois do início.');
        const r = await salvar({ barbeiroId: f.barb ? f.barb.value : '', data: f.data.value, dataFim: diaInteiro ? (f.dataFim.value || f.data.value) : f.data.value, diaInteiro, inicio: f.ini.value, fim: f.fim.value, motivo: f.motivo.value.trim() });
        toast(r.conflitos ? `Agenda fechada. Atenção: ${r.conflitos} agendamento(s) já marcados nesse período — avise ou cancele.` : 'Agenda fechada.', r.conflitos ? 'erro' : '');
        depois();
      },
    });
  }

  function htmlExtrato(r, ags, pags, quem) {
    const eu = quem === 'barbeiro';
    if (!r) return '<p class="vazio">Sem movimento neste mês.</p>';
    const conc = ags.filter(a => a.status === 'concluido');
    return `<div class="kpis kpis-6">
        <div><span>Atendimentos</span><b>${r.atendimentos}</b></div>
        <div><span>Produzido</span><b>${U.dinheiro(r.produzido)}</b></div>
        <div><span>Comissão${r.comissaoPct != null ? ' (' + r.comissaoPct + '%)' : ''}</span><b>${U.dinheiro(r.comissao)}</b></div>
        <div><span>Salário e bônus</span><b>${U.dinheiro(r.creditos || 0)}</b></div>
        <div><span>${eu ? 'Recebido / descontado' : 'Pago / descontado'}</span><b>${U.dinheiro(r.pago)}</b></div>
        <div><span>Saldo de meses anteriores</span><b>${U.dinheiro(r.anterior)}</b></div>
        <div class="destaque"><span>${r.aPagar >= 0 ? (eu ? 'A receber' : 'A pagar') : (eu ? 'Recebido a mais' : 'Pago a mais')}</span><b>${U.dinheiro(Math.abs(r.aPagar))}</b></div>
      </div>
      <section class="bloco"><h3>${eu ? 'Pagamentos, vales e descontos' : 'Lançamentos'}</h3>
        ${pags.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Tipo</th><th>Forma</th><th class="num">Valor</th><th>Obs.</th><th>Comprovante</th></tr></thead><tbody>
        ${pags.map(p => `<tr><td>${fmtCurta(p.data)}</td><td>${nomeLanc(p.tipo)}</td><td>${U.sinalLanc(p.tipo) > 0 ? '—' : esc(fmtForma(p.forma))}</td><td class="num">${U.sinalLanc(p.tipo) > 0 ? '+ ' : '− '}${U.dinheiro(p.valor)}</td><td>${esc(p.obs || '—')}</td>
          <td>${(p.anexos || []).length ? `<button type="button" class="link" data-comp="${esc(p.id)}">Ver (${p.anexos.length})</button>` : '—'}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhum pagamento neste mês.</p>'}
      </section>
      <section class="bloco"><h3>Atendimentos finalizados</h3>
        ${conc.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Cliente</th><th>Serviço / comanda</th><th>Pagamento</th><th class="num">Valor</th><th class="num">Comissão</th><th>Conferido</th></tr></thead><tbody>
        ${conc.map(a => { const p = U.pagDe(a); return `<tr><td>${fmtCurta(a.data)} ${U.toHora(a.inicio)}</td><td>${esc(a.clienteNome)}</td><td>${esc(a.servicosNome)}${(a.itens || []).length ? `<br><small>+ ${a.itens.map(i => i.qtd + '× ' + esc(i.nome)).join(', ')}</small>` : ''}</td><td>${p.semRegistro ? '—' : esc(fmtForma(p.forma))}</td><td class="num">${U.dinheiro(p.valor)}</td><td class="num">${U.dinheiro(p.comissaoValor)}</td><td>${a.conferido ? 'Sim' : 'Não'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="vazio">Nenhum atendimento finalizado neste mês.</p>'}
      </section>`;
  }
  const nomeLanc = t => (U.TIPOS_LANC[t] || U.TIPOS_LANC.pagamento)[0];
  function ligarComprovantes(box, pags, abrir) {
    box.addEventListener('click', e => {
      const c = e.target.closest('[data-comp]'); if (!c) return;
      const p = pags.find(x => x.id === c.dataset.comp);
      modalArquivos(`Comprovante — ${fmtCurta(p.data)} · ${U.dinheiro(p.valor)}`, { lista: p.anexos, abrir: an => abrir(p.id, an), editavel: false });
    });
  }

  // ------------------------------------------------ app (instalação)
  let promptInstalar = null;
  const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; $$('.btn-instalar').forEach(b => (b.hidden = false)); });
  window.addEventListener('appinstalled', () => { promptInstalar = null; $$('.btn-instalar').forEach(b => (b.hidden = true)); toast('App instalado.'); });
  function btnInstalar(cls = 'btn btn-sec btn-sm') { return instalado() ? '' : `<button class="${cls} btn-instalar" type="button"${promptInstalar || ehIOS ? '' : ' hidden'}>Instalar app</button>`; }
  document.addEventListener('click', async e => {
    if (!e.target.closest('.btn-instalar')) return;
    if (promptInstalar) { promptInstalar.prompt(); try { await promptInstalar.userChoice; } catch (er) { /* */ } promptInstalar = null; $$('.btn-instalar').forEach(b => (b.hidden = true)); return; }
    modal({ titulo: 'Instalar no iPhone / iPad', botao: '', fechar: 'Entendi', corpo: '<ol class="passos"><li>Abra este site no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (quadrado com seta para cima).</li><li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li></ol>' });
  });
  function trocarManifesto(area) {
    const l = $('link[rel=manifest]'), t = $('meta[name=apple-mobile-web-app-title]');
    if (l) l.href = { admin: '/manifest-admin.webmanifest', barbeiro: '/manifest-barbeiro.webmanifest' }[area] || '/manifest.webmanifest';
    if (t) t.content = { admin: 'Painel', barbeiro: 'Minha agenda' }[area] || 'Agendar';
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !Api.demo) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }

  // =================================================== ÁREA DO BARBEIRO
  const BB = { aba: 'dia', data: U.hojeISO(), sem: inicioSemana(U.hojeISO()), mes: U.hojeISO().slice(0, 7), me: null, cfg: null, servicos: [], produtos: [] };
  const ABAS_B = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['folgas', 'Folgas'], ['ganhos', 'Meus ganhos']];

  async function loginBarbeiro() {
    app.innerHTML = '<p class="carregando">Carregando…</p>';
    let pub = { config: {} };
    try { pub = await Api.publico(); } catch (e) { /* segue com a tela simples */ }
    aplicarMarca(pub.config, true); document.title = 'Área do barbeiro · Entrar';
    app.innerHTML = `<div class="login"><form class="card login-card" id="login" novalidate>
      <div class="login-marca">${logoHTML(pub.config)}</div>
      <h1>Área do barbeiro</h1>
      <label>Usuário<input name="usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="30" required></label>
      <label>Senha<input type="password" name="senha" autocomplete="current-password" maxlength="100" required></label>
      <label class="check"><input type="checkbox" name="lembrar"> Manter conectado por 7 dias <small>(só no seu celular)</small></label>
      <button class="btn btn-g" type="submit">Entrar</button>
      ${Api.demo ? '<p class="ajuda">Demonstração: usuário <b>rafael</b> ou <b>lucas</b>, senha <b>barba1</b>.</p>' : '<p class="ajuda">Esqueceu a senha ou foi bloqueado? Fale com a gerência.</p>'}
      <a class="link" href="#inicio">← Voltar ao site</a></form></div>`;
    const f = $('#login'); f.usuario.focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!f.usuario.value.trim() || !f.senha.value) return toast('Informe usuário e senha.', 'erro');
      const b = f.querySelector('button'); b.disabled = true;
      try { await Api.login({ papel: 'barb', usuario: f.usuario.value, senha: f.senha.value, lembrar: f.lembrar.checked }); abrirBarbeiro(); }
      catch (err) { toast(err.message, 'erro'); f.senha.select(); }
      b.disabled = false;
    });
  }

  async function abrirBarbeiro() {
    if (!Api.sessao('barb')) return loginBarbeiro();
    app.innerHTML = '<p class="carregando">Carregando…</p>';
    try { const r = await Api.barb.inicio(); BB.me = r.barbeiro; BB.cfg = r.config; BB.servicos = r.servicos; BB.produtos = r.produtos || []; aplicarModulos(r.modulos); }
    catch (e) { if (e.auth) return loginBarbeiro(); app.innerHTML = `<div class="erro-geral"><p>${esc(e.message)}</p><button class="btn" type="button" data-recarregar>Tentar de novo</button></div>`; return; }
    aplicarMarca(BB.cfg, true); document.title = BB.me.nome + ' · Agenda';
    app.innerHTML = `<div class="adm"><header class="adm-topo"><div class="wrap topo-in">
        <span class="marca">${avatar(BB.me)}<span>${esc(BB.me.nome)}</span></span>
        <div class="adm-acoes">${btnInstalar()}<button class="btn btn-sec btn-sm" id="sair" type="button">Sair</button></div></div>
        <nav class="wrap abas scroll" id="abas" aria-label="Seções">${ABAS_B.filter(([k]) => k !== 'ganhos' || modOk('financeiro')).map(([k, n]) => `<button type="button" data-aba="${k}">${n}</button>`).join('')}</nav></header>
      ${Api.demo ? '<p class="faixa-demo">Modo demonstração — os dados ficam só neste navegador.</p>' : ''}
      <main class="wrap adm-main" id="adm-main"></main></div>`;
    $('#sair').onclick = () => { Api.sair('barb'); loginBarbeiro(); };
    $('#abas').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) { BB.aba = b.dataset.aba; abaBarb(); window.scrollTo(0, 0); } };
    abaBarb();
  }
  async function seguroB(fn) { try { await fn(); } catch (e) { if (e.auth) return loginBarbeiro(); toast(e.message, 'erro'); } }

  function abaBarb() {
    $$('#abas [data-aba]').forEach(b => b.setAttribute('aria-current', b.dataset.aba === BB.aba ? 'page' : 'false'));
    const m = $('#adm-main'); m.onclick = null;
    ({ dia: bDia, semana: bSemana, mes: bMes, folgas: bFolgas, ganhos: bGanhos })[BB.aba]();
  }

  function itemBarb(a) {
    const msg = `Olá, ${a.clienteNome.split(' ')[0]}! Aqui é o ${BB.me.nome}, da ${BB.cfg.nome}. `;
    const id = esc(a.id), b = [], mais = [];
    if (a.status === 'confirmado') {
      b.push(`<button class="btn btn-sm" data-ac="fin" data-id="${id}" type="button">Finalizar</button>`, `<button class="btn btn-sec btn-sm" data-ac="cmd" data-id="${id}" type="button">Comanda</button>`);
      mais.push(`<button type="button" data-ac="faltou" data-id="${id}">Cliente faltou</button>`, `<button type="button" data-ac="cancelar" data-id="${id}">Cancelar horário</button>`, `<button type="button" class="perigo" data-ac="excluir" data-id="${id}">Excluir</button>`);
    } else if (a.status === 'concluido' && !a.conferido) {
      b.push(`<button class="btn btn-sec btn-sm" data-ac="cmd" data-id="${id}" type="button">Comanda</button>`, `<button class="btn btn-sec btn-sm" data-ac="fin" data-id="${id}" type="button">Corrigir pagamento</button>`);
      mais.push(`<button type="button" data-ac="reabrir" data-id="${id}">Desfazer finalização</button>`);
    } else if (a.status === 'faltou' || a.status === 'cancelado') {
      b.push(`<button class="btn btn-sec btn-sm" data-ac="reabrir" data-id="${id}" type="button">Reabrir</button>`, `<button class="btn btn-sec btn-sm perigo" data-ac="excluir" data-id="${id}" type="button">Excluir</button>`);
    }
    return `<li class="ag st-${a.status}">
      <time>${U.toHora(a.inicio)}<small>${U.toHora(a.fim)}</small></time>
      <div class="ag-info"><strong>${esc(a.clienteNome)} ${chip(a)}${chipsExtras(a)}</strong>
        <span>${esc(a.servicosNome)} · ${a.plano && !a.total ? 'no plano' : U.dinheiro(a.total)}</span>
        <a class="tel" href="${esc(waLink(a.clienteTelefone, msg))}" target="_blank" rel="noopener">${esc(U.fone(a.clienteTelefone))} · WhatsApp</a>
        ${a.obs ? `<em>“${esc(a.obs)}”</em>` : ''}${linhaComanda(a)}${linhaPag(a, BB.me)}</div>
      ${b.length || mais.length ? `<div class="ag-acoes">${b.join('')}${btnConfirmarWhats(a, BB.cfg)}${menuMais(mais)}</div>` : ''}</li>`;
  }
  function ligarItensBarb(box, lista, recarregar) {
    box.onclick = e => {
      const el = e.target.closest('[data-ac]'); if (!el) return;
      const a = lista.find(x => x.id === el.dataset.id); if (!a) return;
      const det = el.closest('details'); if (det) det.open = false;
      const ac = el.dataset.ac;
      if (ac === 'fin') return modalFinalizar(a, d => Api.barb.finalizar(a.id, d), recarregar, true);
      if (ac === 'cmd') return modalComanda(a, { produtos: BB.produtos, add: Api.barb.addItem, rem: Api.barb.remItem }, recarregar);
      const conf = {
        faltou: [`Marcar que ${a.clienteNome} faltou?`, 'Marcar falta', () => Api.barb.status(a.id, 'faltou')],
        cancelar: [`Cancelar o horário de ${a.clienteNome}? O horário volta a ficar livre no site.`, 'Cancelar horário', () => Api.barb.status(a.id, 'cancelado')],
        reabrir: [a.status === 'concluido' ? 'Desfazer a finalização? O pagamento registrado será apagado.' : 'Reabrir este agendamento?', 'Reabrir', () => Api.barb.status(a.id, 'confirmado')],
        excluir: [`Excluir o agendamento de ${a.clienteNome}? Ele some da agenda e do histórico. Para só liberar o horário, use "Cancelar".`, 'Excluir', () => Api.barb.excluir(a.id)],
      }[ac];
      if (conf) confirmar(conf[0], conf[1], ac === 'excluir').then(ok => ok && seguroB(async () => { await conf[2](); toast('Feito.'); recarregar(); }));
    };
  }
  function novoAgBarb(depois) {
    modalNovoAgendamento({ barbeiros: [BB.me], servicos: BB.servicos, config: BB.cfg, dataInicial: BB.data, criar: d => Api.barb.criar(d), depois: r => { BB.data = r.data; BB.aba = 'dia'; abaBarb(); } });
  }
  function fecharBarb(data, depois) {
    modalFechar({ b: { data, dataFim: data, diaInteiro: false }, salvar: d => Api.barb.salvarBloqueio(d), depois });
  }

  function bDia() {
    const m = $('#adm-main');
    m.innerHTML = `<div class="barra"><div class="nav-data" id="nav-d"><button class="btn btn-sec btn-ic" data-d="-1" type="button" aria-label="Dia anterior">‹</button>
      <input type="date" id="d-data" value="${BB.data}" aria-label="Data"><button class="btn btn-sec btn-ic" data-d="1" type="button" aria-label="Próximo dia">›</button>
      <button class="btn btn-sec btn-sm" data-d="0" type="button">Hoje</button></div>
      <div class="barra-acoes"><button class="btn btn-sec" id="b-fechar" type="button">Fechar agenda</button><button class="btn" id="b-novo" type="button">+ Agendamento</button></div></div>
      <h2 class="titulo-data">${fmtDataLonga(BB.data)}${ehHoje(BB.data) ? ' <small>hoje</small>' : ''}</h2><div id="d-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-d [data-d]').forEach(b => b.onclick = () => { const n = Number(b.dataset.d); BB.data = n ? U.addDias(BB.data, n) : U.hojeISO(); bDia(); });
    $('#d-data').onchange = e => { if (e.target.value) { BB.data = e.target.value; bDia(); } };
    $('#b-novo').onclick = () => novoAgBarb();
    $('#b-fechar').onclick = () => fecharBarb(BB.data < U.hojeISO() ? U.hojeISO() : BB.data, bDia);
    seguroB(async () => {
      const [ags, bls] = await Promise.all([Api.barb.agendamentos(BB.data, BB.data), Api.barb.bloqueios()]);
      const conc = ags.filter(a => a.status === 'concluido'), pg = conc.map(a => U.pagDe(a, BB.me));
      const h = (BB.me.horarios || [])[U.diaSemana(BB.data)];
      const blDia = bls.filter(b => b.data <= BB.data && b.dataFim >= BB.data);
      const box = $('#d-cont'); if (!box) return;
      box.innerHTML = `<div class="kpis">
          <div><span>Na agenda</span><b>${ags.filter(a => a.status !== 'cancelado').length}</b></div>
          <div><span>Finalizados</span><b>${conc.length}</b></div>
          <div><span>Produzido</span><b>${U.dinheiro(U.soma(pg.map(p => p.valor)))}</b></div>
          <div><span>Minha comissão</span><b>${U.dinheiro(U.soma(pg.map(p => p.comissaoValor)))}</b></div></div>
        ${blDia.map(b => `<div class="aviso"><b>${b.barbeiroId ? 'Sua agenda' : 'Barbearia'}</b> — ${b.diaInteiro ? 'fechada o dia todo' : `fechada das ${b.inicio} às ${b.fim}`}${b.motivo ? ' · ' + esc(b.motivo) : ''}</div>`).join('')}
        <p class="ajuda">${h && h.aberto ? `Expediente ${h.inicio}–${h.fim}` : 'Folga neste dia da semana.'}</p>
        ${ags.length ? `<ol class="ags">${ags.map(itemBarb).join('')}</ol>` : '<p class="vazio">Nenhum agendamento neste dia.</p>'}`;
      ligarItensBarb(box, ags, bDia);
    });
  }

  function bSemana() {
    const fim = U.addDias(BB.sem, 6);
    $('#adm-main').innerHTML = `<div class="barra"><div class="nav-data" id="nav-s"><button class="btn btn-sec btn-ic" data-s="-7" type="button" aria-label="Semana anterior">‹</button>
      <strong class="nav-rotulo">${fmtCurta(BB.sem)} a ${fmtCurta(fim)}</strong><button class="btn btn-sec btn-ic" data-s="7" type="button" aria-label="Próxima semana">›</button>
      <button class="btn btn-sec btn-sm" data-s="0" type="button">Esta semana</button></div><div class="barra-acoes"><button class="btn" id="b-novo" type="button">+ Agendamento</button></div></div><div id="s-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-s [data-s]').forEach(b => b.onclick = () => { const n = Number(b.dataset.s); BB.sem = n ? U.addDias(BB.sem, n) : inicioSemana(U.hojeISO()); bSemana(); });
    $('#b-novo').onclick = () => novoAgBarb();
    seguroB(async () => {
      const [todos, bls] = await Promise.all([Api.barb.agendamentos(BB.sem, fim), Api.barb.bloqueios()]);
      const ags = todos.filter(a => a.status !== 'cancelado');
      const box = $('#s-cont'); if (!box) return;
      const dias = [0, 1, 2, 3, 4, 5, 6].map(i => U.addDias(BB.sem, i));
      const pg = ags.filter(a => a.status === 'concluido').map(a => U.pagDe(a, BB.me));
      box.innerHTML = `<div class="kpis"><div><span>Na semana</span><b>${ags.length}</b></div><div><span>Finalizados</span><b>${pg.length}</b></div>
        <div><span>Produzido</span><b>${U.dinheiro(U.soma(pg.map(p => p.valor)))}</b></div><div><span>Minha comissão</span><b>${U.dinheiro(U.soma(pg.map(p => p.comissaoValor)))}</b></div></div>
        <div class="semana">${dias.map(d => { const l = ags.filter(a => a.data === d); const fechado = bls.some(b => b.diaInteiro && b.data <= d && b.dataFim >= d) || !(BB.me.horarios[U.diaSemana(d)] || {}).aberto; return `<section class="sem-dia${ehHoje(d) ? ' hoje' : ''}">
          <button type="button" class="sem-cab" data-ir-dia="${d}"><b>${DIAS_C[U.diaSemana(d)]} ${fmtCurta(d)}</b><span>${fechado ? 'fechado' : l.length ? l.length + ' agend.' : 'livre'}</span></button>
          ${l.length ? `<ul>${l.map(a => `<li class="st-${a.status}"><time>${U.toHora(a.inicio)}</time><span>${esc(a.clienteNome)}<small>${esc(a.servicosNome)}</small></span>${a.status !== 'confirmado' ? chip(a) : ''}</li>`).join('')}</ul>` : ''}</section>`; }).join('')}</div>`;
      box.onclick = e => { const d = e.target.closest('[data-ir-dia]'); if (d) { BB.data = d.dataset.irDia; BB.aba = 'dia'; abaBarb(); } };
    });
  }

  function htmlCalendario(mes, ags, b, bls = []) {
    const [ini, fim] = U.limitesMes(mes);
    const off = (U.diaSemana(ini) + 6) % 7, n = Number(fim.slice(8));
    let h = `<div class="cal">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => `<span class="cal-h">${d}</span>`).join('')}`;
    for (let i = 0; i < off; i++) h += '<span class="cal-v"></span>';
    for (let d = 1; d <= n; d++) {
      const iso = mes + '-' + String(d).padStart(2, '0');
      const l = ags.filter(a => a.data === iso && a.status !== 'cancelado');
      const prod = U.soma(l.filter(a => a.status === 'concluido').map(a => U.pagDe(a, b).valor));
      const fechado = bls.some(x => x.diaInteiro && x.data <= iso && x.dataFim >= iso);
      h += `<button type="button" class="cal-d${ehHoje(iso) ? ' hoje' : ''}${l.length ? ' tem' : ''}${fechado ? ' fechado' : ''}" data-ir-dia="${iso}"><b>${d}</b>${l.length ? `<span>${l.length}<i> agend.</i></span>` : fechado ? '<span>fechado</span>' : ''}${prod ? `<small>${U.dinheiro(prod)}</small>` : ''}</button>`;
    }
    return h + '</div>';
  }

  function bMes() {
    $('#adm-main').innerHTML = `<div class="barra">${navMes('nav-m', BB.mes)}</div><div id="m-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-m [data-m]').forEach(b => b.onclick = () => { BB.mes = U.addMes(BB.mes, Number(b.dataset.m)); bMes(); });
    seguroB(async () => {
      const [ini, fim] = U.limitesMes(BB.mes);
      const [ags, bls] = await Promise.all([Api.barb.agendamentos(ini, fim), Api.barb.bloqueios()]);
      const box = $('#m-cont'); if (!box) return;
      const pg = ags.filter(a => a.status === 'concluido').map(a => U.pagDe(a, BB.me));
      box.innerHTML = `<div class="kpis"><div><span>Agendamentos</span><b>${ags.filter(a => a.status !== 'cancelado').length}</b></div><div><span>Finalizados</span><b>${pg.length}</b></div>
        <div><span>Produzido</span><b>${U.dinheiro(U.soma(pg.map(p => p.valor)))}</b></div><div><span>Minha comissão</span><b>${U.dinheiro(U.soma(pg.map(p => p.comissaoValor)))}</b></div></div>
        ${htmlCalendario(BB.mes, ags, BB.me, bls)}<p class="ajuda">Toque em um dia para ver a agenda, finalizar atendimentos ou marcar um horário.</p>`;
      box.onclick = e => { const d = e.target.closest('[data-ir-dia]'); if (d) { BB.data = d.dataset.irDia; BB.aba = 'dia'; abaBarb(); } };
    });
  }

  function bFolgas() {
    $('#adm-main').innerHTML = `<div class="barra"><h2>Minhas folgas e horários fechados</h2><button class="btn" id="b-fechar" type="button">+ Fechar agenda</button></div>
      <p class="ajuda">Feche um dia inteiro, vários dias (férias) ou só um horário (ex.: médico das 14h às 16h). O período sai do site na hora; para uma pausa curta, use "Por minutos".</p><div id="f-cont"><p class="carregando">Carregando…</p></div>`;
    $('#b-fechar').onclick = () => fecharBarb(U.hojeISO(), bFolgas);
    seguroB(async () => {
      const bls = (await Api.barb.bloqueios()).filter(b => b.dataFim >= U.hojeISO());
      const box = $('#f-cont'); if (!box) return;
      box.innerHTML = bls.length ? `<table class="tabela stack"><thead><tr><th>Quando</th><th>Período</th><th>Quem fechou</th><th>Motivo</th><th></th></tr></thead><tbody>
        ${bls.map(b => `<tr><td>${fmtData(b.data)}${b.dataFim !== b.data ? ' até ' + fmtData(b.dataFim) : ''}</td><td>${b.diaInteiro ? 'Dia inteiro' : b.inicio + ' – ' + b.fim}</td><td>${b.barbeiroId ? (b.criadoPor === 'barbeiro' ? 'Você' : 'Gerência') : 'Barbearia inteira'}</td><td>${esc(b.motivo || '—')}</td>
        <td class="acoes">${b.barbeiroId ? `<button class="btn btn-sec btn-sm" data-reabrir="${esc(b.id)}" type="button">Reabrir</button>` : ''}</td></tr>`).join('')}</tbody></table>`
        : '<p class="vazio">Nenhum horário fechado daqui para frente.</p>';
      box.onclick = e => { const r = e.target.closest('[data-reabrir]'); if (r) confirmar('Reabrir esse período para agendamentos?', 'Reabrir', false).then(ok => ok && seguroB(async () => { await Api.barb.excluirBloqueio(r.dataset.reabrir); toast('Agenda reaberta.'); bFolgas(); })); };
    });
  }

  function bGanhos() {
    $('#adm-main').innerHTML = `<div class="barra">${navMes('nav-g', BB.mes)}<button class="btn btn-sec" type="button" id="imp">Imprimir / PDF</button></div>
      <h2 class="print-tit">Extrato de ${esc(BB.me.nome)} — ${fmtMes(BB.mes)}</h2><div id="g-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-g [data-m]').forEach(b => b.onclick = () => { BB.mes = U.addMes(BB.mes, Number(b.dataset.m)); bGanhos(); });
    $('#imp').onclick = imprimir;
    seguroB(async () => {
      const [ini, fim] = U.limitesMes(BB.mes);
      const [f, ags] = await Promise.all([Api.barb.financeiro(BB.mes), Api.barb.agendamentos(ini, fim)]);
      const box = $('#g-cont'); if (!box) return;
      box.innerHTML = htmlExtrato(f.resumo, ags, f.pagamentos, 'barbeiro') + '<p class="ajuda">“A receber” soma a comissão do mês com o saldo dos meses anteriores e desconta o que já foi pago, incluindo vales. Produtos da comanda só geram comissão quando a gerência define um percentual para o produto.</p>';
      ligarComprovantes(box, f.pagamentos, Api.barb.anexoPagamento);
    });
  }

  // ========================================================== ADMIN
  const A = { tab: 'agenda', data: U.hojeISO(), D: null, ags: [], mesFin: U.hojeISO().slice(0, 7), mesRel: U.hojeISO().slice(0, 7), relB: '',
    dp: { ...periodoMes(), cat: '', status: '', busca: '' }, est: { ...periodoMes(), prod: '', tipo: '', busca: '', cat: '', baixo: false } };
  // módulos do pacote da barbearia (o servidor também bloqueia; aqui só some da tela)
  let MODS = {};
  const modOk = k => MODS[k] !== false;
  function aplicarModulos(m) { MODS = m || {}; Object.keys(U.MODULOS).forEach(k => document.body.classList.toggle('sem-' + k, !modOk(k))); }
  const MOD_ABA = { clientes: 'clientes', planos: 'planos', financeiro: 'financeiro', relatorios: 'financeiro', despesas: 'despesas', estoque: 'estoque' };
  const ABAS = [['agenda', 'Agenda'], ['clientes', 'Clientes'], ['planos', 'Planos'], ['financeiro', 'Financeiro'], ['despesas', 'Despesas'], ['estoque', 'Estoque'], ['relatorios', 'Relatórios'], ['barbeiros', 'Barbeiros'], ['servicos', 'Serviços'], ['folgas', 'Folgas'], ['config', 'Configurações']];

  function telaLogin() {
    app.innerHTML = `<div class="login"><form class="card login-card" id="login" novalidate>
      <div class="login-marca"><span class="logo logo-vazia">${poste()}</span></div>
      <h1>Painel da barbearia</h1>
      <label>Usuário<input name="usuario" autocomplete="username" autocapitalize="none" maxlength="30" required></label>
      <label>Senha<input type="password" name="senha" autocomplete="current-password" maxlength="100" required></label>
      <label class="check"><input type="checkbox" name="lembrar"> Manter conectado neste aparelho</label>
      <button class="btn btn-g" type="submit">Entrar</button>
      ${Api.demo ? '<p class="ajuda">Demonstração: usuário <b>admin</b>, senha <b>admin</b>.</p>' : ''}
      <p class="ajuda">Esqueceu o acesso? Fale com o suporte do sistema.</p>
      <p class="ajuda">É barbeiro? <a href="#barbeiro">Entre pela área do barbeiro</a>.</p>
      <a class="link" href="#inicio">← Voltar ao site</a></form></div>`;
    document.title = 'Painel · Entrar';
    const f = $('#login'); f.usuario.focus();
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try { await Api.login({ papel: 'adm', usuario: f.usuario.value, senha: f.senha.value, lembrar: f.lembrar.checked }); abrirAdmin(); } catch (err) { toast(err.message, 'erro'); f.senha.select(); }
      b.disabled = false;
    });
  }

  async function abrirAdmin() {
    if (!Api.sessao('adm')) return telaLogin();
    app.innerHTML = `<div class="adm"><header class="adm-topo"><div class="wrap topo-in">
        <span class="marca" id="adm-marca"></span>
        <div class="adm-acoes">${btnInstalar()}<a class="btn btn-sec btn-sm" href="#inicio">Ver site</a><button class="btn btn-sec btn-sm" id="sair" type="button">Sair</button></div></div>
        <nav class="wrap abas scroll" id="abas" aria-label="Seções do painel"></nav></header>
      ${Api.demo ? '<p class="faixa-demo">Modo demonstração — os dados ficam só neste navegador.</p>' : ''}
      <p class="faixa-demo faixa-alerta" id="aviso-seg" hidden></p>
      <main class="wrap adm-main" id="adm-main"><p class="carregando">Carregando…</p></main></div>`;
    $('#sair').onclick = () => { Api.sair('adm'); telaLogin(); };
    $('#abas').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) { A.tab = b.dataset.aba; renderAba(); window.scrollTo(0, 0); } };
    try { A.D = await Api.admin.dados(); }
    catch (e) { if (e.auth) return telaLogin(); $('#adm-main').innerHTML = `<p class="vazio">${esc(e.message)}</p>`; return; }
    aplicarMarca(A.D.config, true);
    aplicarModulos(A.D.modulos);
    if (MOD_ABA[A.tab] && !modOk(MOD_ABA[A.tab])) A.tab = 'agenda';
    $('#abas').innerHTML = ABAS.filter(([k]) => !MOD_ABA[k] || modOk(MOD_ABA[k])).map(([k, n]) => `<button type="button" data-aba="${k}">${n}</button>`).join('');
    $('#adm-marca').innerHTML = `${logoHTML(A.D.config)}<span>${esc(A.D.config.nome)}</span>`;
    renderAba();
  }
  async function recarregar() { A.D = await Api.admin.dados(); aplicarMarca(A.D.config, true); const mm = $('#adm-marca'); if (mm) mm.innerHTML = `${logoHTML(A.D.config)}<span>${esc(A.D.config.nome)}</span>`; }
  async function seguro(fn) { try { await fn(); } catch (e) { if (e.auth) return telaLogin(); toast(e.message, 'erro'); } }
  const barbDe = id => A.D.barbeiros.find(b => b.id === id);

  function renderAba() {
    $$('#abas [data-aba]').forEach(b => b.setAttribute('aria-current', b.dataset.aba === A.tab ? 'page' : 'false'));
    const ativa = $('#abas [aria-current=page]'); if (ativa) ativa.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('#adm-main').onclick = null; $('#adm-main').onchange = null; $('#adm-main').oninput = null;
    ({ agenda: abaAgenda, clientes: abaClientes, planos: abaPlanos, financeiro: abaFinanceiro, despesas: abaDespesas, estoque: abaEstoque, relatorios: abaRelatorios, barbeiros: abaBarbeiros, servicos: abaServicos, folgas: abaFolgas, config: abaConfig })[A.tab]();
  }

  // ---------------------------------------------------------- agenda
  function abaAgenda() {
    const m = $('#adm-main');
    m.innerHTML = `<div class="barra">
        <div class="nav-data"><button class="btn btn-sec btn-ic" data-d="-1" type="button" aria-label="Dia anterior">‹</button>
        <input type="date" id="ag-data" value="${A.data}" aria-label="Data">
        <button class="btn btn-sec btn-ic" data-d="1" type="button" aria-label="Próximo dia">›</button>
        <button class="btn btn-sec btn-sm" data-d="0" type="button">Hoje</button></div>
        <div class="barra-acoes"><button class="btn btn-sec" id="fechar-dia" type="button">Fechar agenda</button><button class="btn" id="novo-ag" type="button">+ Agendamento</button></div>
      </div>
      <h2 class="titulo-data">${fmtDataLonga(A.data)}${ehHoje(A.data) ? ' <small>hoje</small>' : ''}</h2>
      <div id="ag-conteudo"><p class="carregando">Carregando…</p></div>`;
    m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const n = Number(b.dataset.d); A.data = n ? U.addDias(A.data, n) : U.hojeISO(); abaAgenda(); });
    $('#ag-data').onchange = e => { if (e.target.value) { A.data = e.target.value; abaAgenda(); } };
    $('#novo-ag').onclick = () => novoAgAdmin({ dataInicial: A.data });
    $('#fechar-dia').onclick = () => modalFechar({ b: { data: A.data, dataFim: A.data, diaInteiro: true, barbeiroId: '' }, barbeiros: A.D.barbeiros, salvar: d => Api.admin.salvarBloqueio(d), depois: async () => { await recarregar(); renderAba(); } });
    seguro(atualizarAgenda);
  }
  async function novoAgAdmin({ dataInicial, cliente } = {}) {
    let cls = [];
    try { cls = await Api.admin.clientes(); } catch (e) { if (e.auth) return telaLogin(); }
    modalNovoAgendamento({ barbeiros: A.D.barbeiros, servicos: A.D.servicos, config: A.D.config, dataInicial: dataInicial || U.hojeISO(), clientes: cls, cliente, criar: d => Api.admin.balcao(d), depois: r => { A.data = r.data; A.tab = 'agenda'; renderAba(); window.scrollTo(0, 0); } });
  }
  async function atualizarAgenda() { A.ags = await Api.admin.agendamentos(A.data, A.data); desenharAgenda(); }

  function desenharAgenda() {
    const box = $('#ag-conteudo'); if (!box) return;
    const D = A.D, dow = U.diaSemana(A.data);
    const validos = A.ags.filter(a => a.status !== 'cancelado');
    const concl = A.ags.filter(a => a.status === 'concluido');
    const bls = D.bloqueios.filter(b => b.data <= A.data && b.dataFim >= A.data);
    const ids = new Set(D.barbeiros.filter(b => b.ativo).map(b => b.id)); A.ags.forEach(a => ids.add(a.barbeiroId));
    const cols = [...ids].map(id => barbDe(id) || { id, nome: ((A.ags.find(a => a.barbeiroId === id) || {}).barbeiroNome || '') + ' (excluído)', horarios: [] });
    const nomeB = id => id ? ((barbDe(id) || {}).nome || '—') : 'Barbearia inteira';
    box.innerHTML = `
      <div class="kpis">
        <div><span>Na agenda</span><b>${validos.length}</b></div>
        <div><span>Finalizados</span><b>${concl.length}</b></div>
        <div><span>Previsto</span><b>${U.dinheiro(U.soma(validos.filter(a => a.status !== 'faltou').map(a => a.status === 'concluido' ? U.pagDe(a, barbDe(a.barbeiroId)).valor : a.total + U.totalItens(a))))}</b></div>
        <div><span>Recebido</span><b>${U.dinheiro(U.soma(concl.map(a => U.pagDe(a, barbDe(a.barbeiroId)).valor)))}</b></div>
      </div>
      ${bls.map(b => `<div class="aviso"><b>${esc(nomeB(b.barbeiroId))}</b> — ${b.diaInteiro ? 'agenda fechada o dia todo' : `fechado das ${b.inicio} às ${b.fim}`}${b.motivo ? ' · ' + esc(b.motivo) : ''}<button class="link" data-rem-bl="${esc(b.id)}" type="button">Reabrir</button></div>`).join('')}
      ${cols.length ? `<div class="colunas">${cols.map(b => {
        const h = (b.horarios || [])[dow];
        const lista = A.ags.filter(a => a.barbeiroId === b.id).sort((x, y) => x.inicio - y.inicio);
        return `<section class="coluna"><header>${avatar(b)}<div><strong>${esc(b.nome)}</strong><span>${h && h.aberto ? `${h.inicio}–${h.fim}` : 'Folga neste dia'}</span></div>${h && h.aberto ? `<button type="button" class="btn btn-sec btn-sm pausa-btn" data-pausa="${esc(b.id)}">Pausa</button>` : ''}</header>
          ${lista.length ? `<ol class="ags">${lista.map(itemAg).join('')}</ol>` : '<p class="vazio">Nenhum agendamento.</p>'}</section>`;
      }).join('')}</div>` : '<p class="vazio">Cadastre um barbeiro na aba Barbeiros para começar.</p>'}`;
    box.onclick = e => {
      const pz = e.target.closest('[data-pausa]');
      if (pz) return modalPausa(barbDe(pz.dataset.pausa), A.data, async () => { await recarregar(); renderAba(); });
      const r = e.target.closest('[data-rem-bl]');
      if (r) return seguro(async () => { await Api.admin.excluirBloqueio(r.dataset.remBl); await recarregar(); toast('Agenda reaberta.'); desenharAgenda(); });
      acaoAg(e, A.ags, () => seguro(atualizarAgenda));
    };
  }

  function acaoAg(e, lista, depois) {
    const el = e.target.closest('[data-acao]'); if (!el) return;
    const a = lista.find(x => x.id === el.dataset.id); if (!a) return;
    const det = el.closest('details'); if (det) det.open = false;
    const ac = el.dataset.acao;
    if (ac === 'fin') return modalFinalizar(a, d => Api.admin.finalizar(a.id, d), depois);
    if (ac === 'det') return modalDetalhes(a, depois);
    if (ac === 'cmd') return modalComanda(a, { admin: true, produtos: A.D.produtos, add: Api.admin.addItem, rem: Api.admin.remItem }, async () => { await recarregar(); depois(); });
    const conf = {
      faltou: [`Marcar que ${a.clienteNome} faltou?${(a.itens || []).length ? ' Os itens da comanda voltam para o estoque.' : ''}`, 'Marcar falta', false, () => Api.admin.atualizar(a.id, { status: 'faltou' })],
      cancelar: [`Cancelar o horário de ${a.clienteNome}? O horário volta a ficar livre no site.`, 'Cancelar horário', true, () => Api.admin.atualizar(a.id, { status: 'cancelado' })],
      reabrir: [a.status === 'concluido' ? 'Desfazer a finalização? O pagamento registrado será apagado e o atendimento volta para "Agendado".' : 'Reabrir este agendamento?', 'Reabrir', false, () => Api.admin.atualizar(a.id, { status: 'confirmado' })],
      excluir: [`Excluir o agendamento de ${a.clienteNome}?${a.status === 'concluido' ? ' ATENÇÃO: ele já foi finalizado — o valor sai do faturamento e da comissão do barbeiro.' : ''} Os anexos também são apagados. Para só liberar o horário, use "Cancelar".`, 'Excluir', true, () => Api.admin.excluir(a.id)],
    }[ac];
    if (conf) confirmar(conf[0], conf[1], conf[2]).then(ok => ok && seguro(async () => { await conf[3](); toast('Feito.'); depois(); }));
  }

  function itemAg(a) {
    const id = esc(a.id), b = [], mais = [];
    if (a.status === 'confirmado') {
      b.push(`<button class="btn btn-sm" data-acao="fin" data-id="${id}" type="button">Finalizar</button>`, `<button class="btn btn-sec btn-sm" data-acao="cmd" data-id="${id}" type="button">Comanda</button>`);
      mais.push(`<button type="button" data-acao="det" data-id="${id}">Detalhes e anexos</button>`, `<button type="button" data-acao="faltou" data-id="${id}">Cliente faltou</button>`, `<button type="button" data-acao="cancelar" data-id="${id}">Cancelar horário</button>`, `<button type="button" class="perigo" data-acao="excluir" data-id="${id}">Excluir</button>`);
    } else if (a.status === 'concluido') {
      b.push(`<button class="btn ${a.conferido ? 'btn-sec' : ''} btn-sm" data-acao="det" data-id="${id}" type="button">${a.conferido ? 'Ver' : 'Conferir'}</button>`, `<button class="btn btn-sec btn-sm" data-acao="cmd" data-id="${id}" type="button">Comanda</button>`);
      mais.push(`<button type="button" data-acao="fin" data-id="${id}">Corrigir pagamento</button>`, `<button type="button" data-acao="reabrir" data-id="${id}">Desfazer finalização</button>`, `<button type="button" class="perigo" data-acao="excluir" data-id="${id}">Excluir</button>`);
    } else {
      b.push(`<button class="btn btn-sec btn-sm" data-acao="reabrir" data-id="${id}" type="button">Reabrir</button>`);
      mais.push(`<button type="button" data-acao="det" data-id="${id}">Detalhes e anexos</button>`, `<button type="button" class="perigo" data-acao="excluir" data-id="${id}">Excluir</button>`);
    }
    return `<li class="ag st-${a.status}">
      <time>${U.toHora(a.inicio)}<small>${U.toHora(a.fim)}</small></time>
      <div class="ag-info"><strong>${esc(a.clienteNome)} ${chip(a)}${chipsExtras(a)}</strong>
        <span>${esc(a.servicosNome)} · ${a.plano && !a.total ? 'no plano' : U.dinheiro(a.total)}</span>
        <span class="tel">${esc(U.fone(a.clienteTelefone))} · ${ORIGENS[a.origem] || 'Site'}${(a.anexos || []).length ? ` · ${a.anexos.length} anexo(s)` : ''}</span>
        ${a.obs ? `<em>“${esc(a.obs)}”</em>` : ''}${linhaComanda(a)}${linhaPag(a, barbDe(a.barbeiroId))}</div>
      <div class="ag-acoes">${b.join('')}${btnConfirmarWhats(a, A.D.config)}${menuMais(mais)}</div></li>`;
  }

  function modalDetalhes(a, depois) {
    const b = barbDe(a.barbeiroId), p = a.status === 'concluido' ? U.pagDe(a, b) : null;
    const msg = `Olá, ${a.clienteNome.split(' ')[0]}! Aqui é da ${A.D.config.nome}. `;
    let alterou = false;
    const m = modal({
      titulo: 'Atendimento', botao: 'Salvar', largo: true,
      corpo: `<div class="det-topo"><div><h4>${esc(a.clienteNome)}</h4><a href="${esc(waLink(a.clienteTelefone, msg))}" target="_blank" rel="noopener">${esc(U.fone(a.clienteTelefone))} · WhatsApp</a></div>${chip(a)}</div>
        <dl class="ok-det det">
          <dt>Quando</dt><dd>${fmtDataLonga(a.data)}, ${U.toHora(a.inicio)}–${U.toHora(a.fim)}</dd>
          <dt>Barbeiro</dt><dd>${esc(a.barbeiroNome)}</dd>
          <dt>Serviço</dt><dd>${esc(a.servicosNome)} · ${a.plano ? `plano ${esc(a.plano.planoNome)} (tabela ${U.dinheiro(a.plano.valorReferencia)})${a.total ? ' + ' + U.dinheiro(a.total) : ''}` : 'tabela ' + U.dinheiro(a.total)}</dd>
          ${a.avisadoEm ? `<dt>WhatsApp</dt><dd>Confirmação enviada ${a.avisadoPor === 'automatico' ? 'automaticamente ' : ''}em ${fmtCurta(a.avisadoEm)}</dd>` : ''}
          ${(a.itens || []).length ? `<dt>Comanda</dt><dd>${a.itens.map(i => `${i.qtd}× ${esc(i.nome)} (${U.dinheiro(i.preco * i.qtd)})`).join('<br>')}</dd>` : ''}
          <dt>Origem</dt><dd>${ORIGENS[a.origem] || 'Site'}</dd>
          ${a.obs ? `<dt>Obs. do cliente</dt><dd>${esc(a.obs)}</dd>` : ''}
        </dl>
        ${p ? `<h4>Pagamento</h4><dl class="ok-det det">
          <dt>Forma</dt><dd>${p.semRegistro ? 'Não registrada (finalizado na versão anterior)' : esc(fmtForma(p.forma))}</dd>
          <dt>Total cobrado</dt><dd>${U.dinheiro(p.valor)}${p.valorItens ? ` <small>(serviço ${U.dinheiro(p.valorServico)} + comanda ${U.dinheiro(p.valorItens)})</small>` : ''}</dd>
          <dt>Comissão</dt><dd>${U.dinheiro(p.comissaoValor)} (${p.comissaoPct}% do serviço${p.comissaoItens ? ` + ${U.dinheiro(p.comissaoItens)} de produtos` : ''}) · fica na casa ${U.dinheiro(p.valor - p.comissaoValor)}</dd>
          ${p.obs ? `<dt>Obs.</dt><dd>${esc(p.obs)}</dd>` : ''}
          ${p.finalizadoEm ? `<dt>Finalizado</dt><dd>${p.finalizadoPor === 'admin' ? 'pela gerência' : 'pelo barbeiro'} em ${fmtCurta(p.finalizadoEm)} ${new Date(p.finalizadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</dd>` : ''}
        </dl>
        <label class="check confere"><input type="checkbox" name="conferido"${a.conferido ? ' checked' : ''}> <b>Conferido</b> — valor e forma de pagamento batem com o caixa</label>`
        : `<p class="aviso-leve">${a.status === 'confirmado' ? 'Ainda não finalizado. Finalize para registrar o pagamento e liberar a conferência.' : 'Atendimento ' + ESTADOS[a.status].toLowerCase() + '.'}</p>`}
        <h4>Comprovantes e arquivos</h4>
        <div id="anexos"></div>
        <label>Observação interna <i>(o barbeiro não vê)</i><textarea name="obsInterna" maxlength="500" rows="2">${esc(a.obsInterna || '')}</textarea></label>`,
      aoAbrir(f) {
        painelAnexos($('#anexos', f), { lista: a.anexos, editavel: true, anexar: file => Api.admin.anexar('agendamentos', a.id, file), abrir: an => Api.admin.anexo('agendamentos', a.id, an), excluir: an => Api.admin.excluirAnexo('agendamentos', a.id, an), mudou: () => { alterou = true; } });
        const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (alterou) depois(); } });
        obs.observe(modalRoot, { childList: true });
      },
      async aoEnviar(f) {
        const d = { obsInterna: f.obsInterna.value.trim() };
        if (f.conferido) d.conferido = f.conferido.checked;
        await Api.admin.atualizar(a.id, d); alterou = true; toast(d.conferido ? 'Atendimento conferido.' : 'Salvo.');
      },
    });
  }

  // ------------------------------------------------------- financeiro
  function abaFinanceiro() {
    const m = $('#adm-main');
    m.innerHTML = `<div class="barra">${navMes('nav-f', A.mesFin)}<button class="btn" id="novo-pg" type="button">+ Lançamento ao barbeiro</button></div><div id="f-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-f [data-m]').forEach(b => b.onclick = () => { A.mesFin = U.addMes(A.mesFin, Number(b.dataset.m)); abaFinanceiro(); });
    let F = null, ags = [];
    $('#novo-pg').onclick = () => modalPagamento({}, F, abaFinanceiro);
    seguro(async () => {
      const [ini, fim] = U.limitesMes(A.mesFin);
      let desp, cobs;
      [F, ags, desp, cobs] = await Promise.all([Api.admin.financeiro(A.mesFin), Api.admin.agendamentos(ini, fim), Api.admin.despesas(ini, fim), Api.admin.cobrancas(ini, fim)]);
      const planosPagos = cobs.filter(c => c.status === 'paga' && c.pagoEm >= ini && c.pagoEm <= fim);
      const recPlanos = U.soma(planosPagos.map(c => c.valor));
      const cobsPend = cobs.filter(c => c.status === 'pendente');
      const box = $('#f-cont'); if (!box) return;
      const R = F.resumo, tot = k => U.soma(R.map(r => r[k]));
      const aConferir = ags.filter(a => a.status === 'concluido' && !a.conferido);
      const totDesp = U.soma(desp.map(d => d.valor)), fat = tot('produzido'), com = tot('comissao'), sal = tot('creditos');
      box.innerHTML = `<section class="bloco resultado"><h3>Resultado do mês</h3><div class="kpis kpis-6">
          <div><span>Atendimentos e comanda</span><b>${U.dinheiro(fat)}</b></div>
          <div><span>Mensalidades recebidas</span><b>${U.dinheiro(recPlanos)}</b></div>
          <div><span>Comissões${sal ? ' + salários' : ''}</span><b>− ${U.dinheiro(com + sal)}</b></div>
          <div><span>Despesas</span><b>− ${U.dinheiro(totDesp)}</b></div>
          <div class="destaque"><span>Lucro estimado</span><b>${U.dinheiro(fat + recPlanos - com - sal - totDesp)}</b></div>
          <div><span>Falta pagar aos barbeiros</span><b>${U.dinheiro(U.soma(R.filter(r => r.aPagar > 0).map(r => r.aPagar)))}</b></div>
          <div><span>A conferir</span><b>${aConferir.length}</b></div></div></section>
        <section class="bloco"><h3>Mensalidades dos planos <small>${cobsPend.length ? cobsPend.length + ' em aberto' : ''}</small></h3>
        ${cobs.length ? `<table class="tabela stack"><thead><tr><th>Vencimento</th><th>Cliente</th><th>Plano</th><th class="num">Valor</th><th>Situação</th><th>Comprovante</th><th></th></tr></thead><tbody>
          ${cobs.map(c => `<tr><td>${fmtCurta(c.vencimento)}</td><td>${esc(c.clienteNome)}</td><td>${esc(c.planoNome)}</td><td class="num">${U.dinheiro(c.valor)}</td><td>${chipCobranca(c)}</td>
          <td>${c.status === 'paga' ? `<button class="link" type="button" data-arq-cb="${esc(c.id)}">${(c.anexos || []).length ? `Ver (${c.anexos.length})` : '+ Anexar'}</button>` : '—'}</td>
          <td class="acoes">${c.status === 'pendente' ? `<button class="btn btn-sm" type="button" data-pagar-cb="${esc(c.id)}">Receber</button>` : c.status === 'paga' ? `<button class="btn btn-sec btn-sm" type="button" data-estornar-cb="${esc(c.id)}">Desfazer</button>` : ''}</td></tr>`).join('')}
          </tbody></table>` : '<p class="vazio">Nenhuma mensalidade neste mês. Cadastre planos e assine clientes nas abas Planos e Clientes.</p>'}</section>
        <section class="bloco"><h3>Barbeiros: comissão, salário e descontos</h3>
        ${R.length ? `<table class="tabela stack"><thead><tr><th>Barbeiro</th><th class="num">Atend.</th><th class="num">Produzido</th><th class="num">Comissão</th><th class="num">Salário / bônus</th><th class="num">Saldo anterior</th><th class="num">Pago / descontado</th><th class="num">A pagar</th><th></th></tr></thead><tbody>
          ${R.map(r => `<tr><td><strong>${esc(r.nome)}</strong>${r.comissaoPct != null ? ` <small>${r.comissaoPct}%</small>` : ''}${r.salarioFixo ? `<br><small>salário ${U.dinheiro(r.salarioFixo)}/mês</small>` : ''}</td><td class="num">${r.atendimentos}</td><td class="num">${U.dinheiro(r.produzido)}</td><td class="num">${U.dinheiro(r.comissao)}</td><td class="num">${U.dinheiro(r.creditos || 0)}</td><td class="num">${U.dinheiro(r.anterior)}</td><td class="num">${U.dinheiro(r.pago)}</td><td class="num"><b class="${r.aPagar > 0 ? 'deve' : ''}">${U.dinheiro(r.aPagar)}</b></td>
          <td class="acoes"><button class="btn btn-sm" data-pagar="${esc(r.barbeiroId)}" type="button">Lançar</button><button class="btn btn-sec btn-sm" data-extrato="${esc(r.barbeiroId)}" type="button">Extrato</button></td></tr>`).join('')}
          </tbody></table>` : '<p class="vazio">Sem movimento neste mês.</p>'}</section>
        <section class="bloco"><h3>Lançamentos do mês <small>pagamentos, vales, descontos, salário e bônus</small></h3>
        ${F.pagamentos.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Barbeiro</th><th>Tipo</th><th>Forma</th><th class="num">Valor</th><th>Obs.</th><th>Comprovante</th><th></th></tr></thead><tbody>
          ${F.pagamentos.map(p => `<tr><td>${fmtCurta(p.data)}</td><td>${esc(p.barbeiroNome)}</td><td>${nomeLanc(p.tipo)}</td><td>${U.sinalLanc(p.tipo) > 0 ? '—' : esc(fmtForma(p.forma))}</td><td class="num">${U.sinalLanc(p.tipo) > 0 ? '+ ' : '− '}${U.dinheiro(p.valor)}</td><td>${esc(p.obs || '—')}</td>
          <td><button class="link" type="button" data-arq-pg="${esc(p.id)}">${(p.anexos || []).length ? `Ver (${p.anexos.length})` : '+ Anexar'}</button></td>
          <td class="acoes"><button class="btn btn-sec btn-sm perigo" data-exc-pg="${esc(p.id)}" type="button">Excluir</button></td></tr>`).join('')}
          </tbody></table>` : '<p class="vazio">Nenhum pagamento registrado neste mês.</p>'}</section>
        <section class="bloco"><h3>Atendimentos a conferir <small>${aConferir.length}</small></h3>
        ${aConferir.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Barbeiro</th><th>Cliente</th><th>Pagamento</th><th class="num">Valor</th><th></th></tr></thead><tbody>
          ${aConferir.map(a => { const p = U.pagDe(a, barbDe(a.barbeiroId)); return `<tr><td>${fmtCurta(a.data)} ${U.toHora(a.inicio)}</td><td>${esc(a.barbeiroNome)}</td><td>${esc(a.clienteNome)}<br><small>${esc(a.servicosNome)}${(a.itens || []).length ? ' + comanda' : ''}</small>${p.desconto > 0 ? `<br><span class="chip st-faltou">Desconto ${U.dinheiro(p.desconto)}${p.obs ? ': ' + esc(p.obs) : ''}</span>` : ''}</td><td>${p.semRegistro ? '—' : esc(fmtForma(p.forma))}</td><td class="num">${U.dinheiro(p.valor)}</td><td class="acoes"><button class="btn btn-sm" data-acao="det" data-id="${esc(a.id)}" type="button">Conferir</button></td></tr>`; }).join('')}
          </tbody></table>` : '<p class="vazio">Tudo conferido neste mês.</p>'}</section>
        <p class="ajuda">Lucro estimado = atendimentos e comanda + mensalidades recebidas − comissões e salários − despesas do mês. A pagar ao barbeiro = saldo anterior + comissão + salário + bônus − pagamentos − vales − descontos. Serviço feito pelo plano gera comissão sobre o valor de tabela.</p>`;
      box.onclick = e => {
        const pcb = e.target.closest('[data-pagar-cb]'), ecb = e.target.closest('[data-estornar-cb]'), acb = e.target.closest('[data-arq-cb]');
        if (pcb) return modalReceber(cobs.find(c => c.id === pcb.dataset.pagarCb), abaFinanceiro);
        if (ecb) return confirmar('Desfazer o recebimento desta mensalidade? Ela volta a ficar em aberto.', 'Desfazer', false).then(ok => ok && seguro(async () => { await Api.admin.estornarCobranca(ecb.dataset.estornarCb); toast('Mensalidade em aberto de novo.'); abaFinanceiro(); }));
        if (acb) { const c = cobs.find(x => x.id === acb.dataset.arqCb); return modalArquivos(`Comprovante — ${c.clienteNome}, ${c.planoNome}`, { lista: c.anexos, editavel: true, anexar: f => Api.admin.anexar('cobrancas', c.id, f), abrir: an => Api.admin.anexo('cobrancas', c.id, an), excluir: an => Api.admin.excluirAnexo('cobrancas', c.id, an) }, abaFinanceiro); }
        const pg = e.target.closest('[data-pagar]'), ex = e.target.closest('[data-extrato]'), del = e.target.closest('[data-exc-pg]'), arq = e.target.closest('[data-arq-pg]');
        if (pg) return modalPagamento({ barbeiroId: pg.dataset.pagar }, F, abaFinanceiro);
        if (ex) { A.relB = ex.dataset.extrato; A.mesRel = A.mesFin; A.tab = 'relatorios'; return renderAba(); }
        if (arq) { const p = F.pagamentos.find(x => x.id === arq.dataset.arqPg); return modalArquivos(`Comprovante — pagamento de ${p.barbeiroNome}`, { lista: p.anexos, editavel: true, anexar: f => Api.admin.anexar('pagamentos', p.id, f), abrir: an => Api.admin.anexo('pagamentos', p.id, an), excluir: an => Api.admin.excluirAnexo('pagamentos', p.id, an) }, abaFinanceiro); }
        if (del) return confirmar('Excluir este lançamento? O saldo do barbeiro é recalculado e o comprovante é apagado.').then(ok => ok && seguro(async () => { await Api.admin.excluirPagamento(del.dataset.excPg); toast('Pagamento excluído.'); abaFinanceiro(); }));
        acaoAg(e, ags, abaFinanceiro);
      };
    });
  }

  function modalPagamento(p, F, depois) {
    const bs = A.D.barbeiros;
    const saldo = id => { const r = F && F.resumo.find(x => x.barbeiroId === id); return r ? Math.max(0, r.aPagar) : 0; };
    const id0 = p.barbeiroId || (bs[0] || {}).id;
    const hoje = U.hojeISO(), [ini, fim] = U.limitesMes(A.mesFin);
    const dataPad = hoje >= ini && hoje <= fim ? hoje : fim < hoje ? fim : ini;
    modal({
      titulo: 'Lançamento ao barbeiro', botao: 'Registrar',
      corpo: `<div class="campos">
        <label class="full">Barbeiro<select name="barb">${bs.map(b => `<option value="${esc(b.id)}"${b.id === id0 ? ' selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></label>
        <label>Tipo<select name="tipo">${Object.entries(U.TIPOS_LANC).map(([k, [n, sn]]) => `<option value="${k}"${(p.tipo || 'pagamento') === k ? ' selected' : ''}>${n} (${sn > 0 ? 'soma' : 'desconta'})</option>`).join('')}</select></label>
        <label>Data<input type="date" name="data" value="${dataPad}" required></label>
        <label>Valor (R$)<input type="number" name="valor" step="0.01" min="0.01" inputmode="decimal" value="${saldo(id0) || ''}" required></label>
        <label class="so-saida">Forma<select name="forma"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="outro">Transferência / outro</option></select></label>
        <label class="full">Observação <i>(opcional)</i><input name="obs" maxlength="200" placeholder="Ex.: fechamento da quinzena, falta sem aviso, meta batida"></label>
        <label class="full so-saida">Comprovante <i>(opcional — foto ou PDF)</i><input type="file" name="arq" accept="image/*,application/pdf" multiple></label></div>
        <p class="ajuda" id="pg-tipo"></p><p class="ajuda" id="pg-saldo"></p>`,
      aoAbrir(f) {
        const AJ = { pagamento: 'Dinheiro que você pagou ao barbeiro. Abate do saldo.', vale: 'Adiantamento. Abate do saldo do mês.', desconto: 'Cobrança do barbeiro (ex.: produto que ele pegou, multa, falta). Diminui o que ele tem a receber.', salario: 'Salário fixo do mês. Soma ao que ele tem a receber (além da comissão).', bonus: 'Prêmio ou meta. Soma ao que ele tem a receber.' };
        const salarioDe = id => Number((bs.find(b => b.id === id) || {}).salarioFixo) || 0;
        const ajusta = () => {
          const t = f.tipo.value, saida = t === 'pagamento' || t === 'vale';
          $$('.so-saida', f).forEach(l => (l.hidden = !saida));
          $('#pg-tipo', f).textContent = AJ[t] || '';
          if (t === 'pagamento') f.valor.value = saldo(f.barb.value) || ''; else if (t === 'salario') f.valor.value = salarioDe(f.barb.value) || ''; else f.valor.value = '';
        };
        const mostra = () => { $('#pg-saldo', f).textContent = F ? `Saldo a pagar de ${(bs.find(b => b.id === f.barb.value) || {}).nome || ''} em ${fmtMes(A.mesFin)}: ${U.dinheiro(saldo(f.barb.value))}` : ''; };
        f.barb.onchange = () => { ajusta(); mostra(); }; f.tipo.onchange = ajusta; ajusta(); mostra();
      },
      async aoEnviar(f) {
        if (!(Number(f.valor.value) > 0)) throw new Error('Informe o valor.');
        const pg = await Api.admin.salvarPagamento({ barbeiroId: f.barb.value, tipo: f.tipo.value, data: f.data.value, valor: Number(f.valor.value), forma: f.forma.value, obs: f.obs.value.trim() });
        let falhou = 0;
        for (const arq of f.arq.files) { try { await Api.admin.anexar('pagamentos', pg.id, await comprimir(arq)); } catch (e) { falhou++; toast(e.message, 'erro'); } }
        if (!falhou) toast(nomeLanc(f.tipo.value) + ' registrado.');
        depois();
      },
    });
  }

  // ---------------------------------------------------------- despesas
  function abaDespesas() {
    const P = A.dp;
    $('#adm-main').innerHTML = `<div class="barra">${navPeriodo('dp-per', P)}<div class="barra-acoes"><button class="btn btn-sec" id="imp" type="button">Imprimir / PDF</button><button class="btn" id="nova-dp" type="button">+ Nova despesa</button></div></div>
      <div class="filtros"><label>Categoria<select id="dp-cat"><option value="">Todas</option>${U.CATEGORIAS_DESPESA.map(c => `<option${P.cat === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Situação<select id="dp-st"><option value="">Todas</option><option value="pago"${P.status === 'pago' ? ' selected' : ''}>Pagas</option><option value="pendente"${P.status === 'pendente' ? ' selected' : ''}>A pagar</option></select></label>
        <label class="busca">Buscar<input id="dp-busca" type="search" value="${esc(P.busca)}" placeholder="Descrição ou fornecedor"></label></div>
      <h2 class="print-tit">${esc(A.D.config.nome)} — Extrato de despesas — ${fmtCurta(P.de)}/${P.de.slice(0, 4)} a ${fmtCurta(P.ate)}/${P.ate.slice(0, 4)}</h2>
      <div id="dp-cont"><p class="carregando">Carregando…</p></div>`;
    ligarPeriodo('dp-per', P, abaDespesas);
    $('#imp').onclick = imprimir;
    $('#nova-dp').onclick = () => modalDespesa(null, abaDespesas);
    $('#dp-cat').onchange = e => { P.cat = e.target.value; desenhar(); };
    $('#dp-st').onchange = e => { P.status = e.target.value; desenhar(); };
    $('#dp-busca').oninput = e => { P.busca = e.target.value; desenhar(); };
    let todas = [];
    function desenhar() {
      const box = $('#dp-cont'); if (!box) return;
      const b = P.busca.trim().toLowerCase();
      const l = todas.filter(d => (!P.cat || d.categoria === P.cat) && (!P.status || d.status === P.status) && (!b || (d.descricao + ' ' + (d.fornecedor || '') + ' ' + (d.obs || '')).toLowerCase().includes(b)));
      const tot = U.soma(l.map(d => d.valor)), pend = U.soma(l.filter(d => d.status === 'pendente').map(d => d.valor));
      const porCat = {}; l.forEach(d => { porCat[d.categoria] = porCat[d.categoria] || { n: d.categoria, q: 0, v: 0 }; porCat[d.categoria].q++; porCat[d.categoria].v += d.valor; });
      box.innerHTML = `<div class="kpis"><div><span>Total no período</span><b>${U.dinheiro(tot)}</b></div><div><span>Pagas</span><b>${U.dinheiro(tot - pend)}</b></div>
          <div class="${pend ? 'destaque' : ''}"><span>A pagar</span><b>${U.dinheiro(pend)}</b></div><div><span>Lançamentos</span><b>${l.length}</b></div></div>
        <section class="bloco"><h3>Por categoria</h3>${barrasHTML(Object.values(porCat).sort((x, y) => y.v - x.v))}</section>
        <section class="bloco"><h3>Lançamentos</h3>
        ${l.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Categoria</th><th>Descrição</th><th>Forma</th><th>Situação</th><th class="num">Valor</th><th>Comprovante</th><th></th></tr></thead><tbody>
          ${l.map(d => `<tr><td>${fmtCurta(d.data)}</td><td>${esc(d.categoria)}</td><td>${esc(d.descricao)}${d.fornecedor ? `<br><small>${esc(d.fornecedor)}</small>` : ''}</td><td>${esc(fmtForma(d.forma))}</td>
            <td>${d.status === 'pendente' ? '<span class="chip warn">A pagar</span>' : '<span class="chip ok">Paga</span>'}</td><td class="num">${U.dinheiro(d.valor)}</td>
            <td><button class="link" type="button" data-arq="${esc(d.id)}">${(d.anexos || []).length ? `Ver (${d.anexos.length})` : '+ Anexar'}</button></td>
            <td class="acoes">${d.status === 'pendente' ? `<button class="btn btn-sm" data-pagar="${esc(d.id)}" type="button">Marcar paga</button>` : `<button class="btn btn-sec btn-sm" data-ed="${esc(d.id)}" type="button">Editar</button>`}${menuMais([...(d.status === 'pendente' ? [`<button type="button" data-ed="${esc(d.id)}">Editar</button>`] : []), `<button type="button" class="perigo" data-ex="${esc(d.id)}">Excluir</button>`])}</td></tr>`).join('')}
          <tr class="linha-total"><td colspan="5"><b>Total</b></td><td class="num"><b>${U.dinheiro(tot)}</b></td><td></td><td></td></tr></tbody></table>`
          : '<p class="vazio">Nenhuma despesa com esses filtros.</p>'}</section>`;
    }
    $('#adm-main').onclick = e => {
      const ed = e.target.closest('[data-ed]'), ex = e.target.closest('[data-ex]'), arq = e.target.closest('[data-arq]'), pg = e.target.closest('[data-pagar]');
      const det = e.target.closest('details'); if (det && (ed || ex)) det.open = false;
      if (ed) modalDespesa(todas.find(d => d.id === ed.dataset.ed), abaDespesas);
      if (arq) { const d = todas.find(x => x.id === arq.dataset.arq); modalArquivos(`Comprovante — ${d.descricao}`, { lista: d.anexos, editavel: true, anexar: f => Api.admin.anexar('despesas', d.id, f), abrir: an => Api.admin.anexo('despesas', d.id, an), excluir: an => Api.admin.excluirAnexo('despesas', d.id, an) }, abaDespesas); }
      if (pg) { const d = todas.find(x => x.id === pg.dataset.pagar); seguro(async () => { await Api.admin.salvarDespesa({ ...d, status: 'pago' }); toast('Despesa marcada como paga.'); abaDespesas(); }); }
      if (ex) { const d = todas.find(x => x.id === ex.dataset.ex); confirmar(`Excluir "${d.descricao}" (${U.dinheiro(d.valor)})? O comprovante também é apagado.`).then(ok => ok && seguro(async () => { await Api.admin.excluirDespesa(d.id); toast('Despesa excluída.'); abaDespesas(); })); }
    };
    seguro(async () => { todas = await Api.admin.despesas(P.de, P.ate); desenhar(); });
  }

  function modalDespesa(d0, depois) {
    const d = d0 || { data: U.hojeISO(), categoria: 'Outros', descricao: '', valor: '', forma: 'pix', status: 'pago', fornecedor: '', obs: '' };
    modal({
      titulo: d0 ? 'Editar despesa' : 'Nova despesa', botao: 'Salvar', largo: true,
      corpo: `<div class="campos">
        <label class="full">Descrição<input name="descricao" maxlength="120" value="${esc(d.descricao)}" placeholder="Ex.: Conta de luz de novembro" required></label>
        <label>Categoria<select name="categoria">${U.CATEGORIAS_DESPESA.map(c => `<option${d.categoria === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Valor (R$)<input name="valor" type="number" step="0.01" min="0.01" inputmode="decimal" value="${d.valor}" required></label>
        <label>Data<input name="data" type="date" value="${d.data}" required></label>
        <label>Situação<select name="status"><option value="pago"${d.status === 'pago' ? ' selected' : ''}>Paga</option><option value="pendente"${d.status === 'pendente' ? ' selected' : ''}>A pagar</option></select></label>
        <label>Forma de pagamento<select name="forma">${Object.entries({ pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito', credito: 'Cartão de crédito', boleto: 'Boleto', outro: 'Outro' }).map(([k, n]) => `<option value="${k}"${d.forma === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Fornecedor <i>(opcional)</i><input name="fornecedor" maxlength="80" value="${esc(d.fornecedor || '')}"></label>
        <label class="full">Observação <i>(opcional)</i><input name="obs" maxlength="300" value="${esc(d.obs || '')}"></label>
        ${d0 ? '' : '<label class="full">Comprovante / nota <i>(opcional — foto ou PDF)</i><input type="file" name="arq" accept="image/*,application/pdf" multiple></label>'}</div>
        ${d0 ? '<h4>Comprovantes</h4><div id="dp-arq"></div>' : ''}`,
      aoAbrir(f) { if (d0) painelAnexos($('#dp-arq', f), { lista: d0.anexos, editavel: true, anexar: file => Api.admin.anexar('despesas', d0.id, file), abrir: an => Api.admin.anexo('despesas', d0.id, an), excluir: an => Api.admin.excluirAnexo('despesas', d0.id, an) }); },
      async aoEnviar(f) {
        if (!f.descricao.value.trim()) throw new Error('Descreva a despesa.');
        if (!(Number(f.valor.value) > 0)) throw new Error('Informe o valor.');
        const x = await Api.admin.salvarDespesa({ id: d0 ? d0.id : '', descricao: f.descricao.value.trim(), categoria: f.categoria.value, valor: Number(f.valor.value), data: f.data.value, status: f.status.value, forma: f.forma.value, fornecedor: f.fornecedor.value.trim(), obs: f.obs.value.trim() });
        if (f.arq) for (const arq of f.arq.files) { try { await Api.admin.anexar('despesas', x.id, await comprimir(arq)); } catch (e) { toast(e.message, 'erro'); } }
        toast('Despesa salva.'); depois();
      },
    });
  }

  // ----------------------------------------------------------- estoque
  function abaEstoque() {
    const E = A.est, prods = A.D.produtos;
    const valorEstoque = U.soma(prods.filter(p => p.controlaEstoque).map(p => Math.max(0, p.estoque) * p.custo));
    const baixos = prods.filter(p => p.ativo && p.controlaEstoque && p.estoque <= p.estoqueMinimo);
    const b = E.busca.trim().toLowerCase();
    const lista = prods.filter(p => (!E.cat || p.categoria === E.cat) && (!b || p.nome.toLowerCase().includes(b)) && (!E.baixo || (p.controlaEstoque && p.estoque <= p.estoqueMinimo)));
    $('#adm-main').innerHTML = `<div class="barra"><h2>Estoque</h2><button class="btn" id="novo-pr" type="button">+ Novo produto</button></div>
      <div class="kpis"><div><span>Produtos</span><b>${prods.filter(p => p.ativo).length}</b></div><div class="${baixos.length ? 'destaque' : ''}"><span>Abaixo do mínimo</span><b>${baixos.length}</b></div>
        <div><span>Valor em estoque (custo)</span><b>${U.dinheiro(valorEstoque)}</b></div><div><span>Unidades</span><b>${prods.filter(p => p.controlaEstoque).reduce((t, p) => t + Math.max(0, p.estoque), 0)}</b></div></div>
      ${baixos.length ? `<div class="aviso"><b>Repor:</b> ${baixos.map(p => `${esc(p.nome)} (${p.estoque})`).join(', ')}</div>` : ''}
      <div class="filtros"><label>Categoria<select id="es-cat"><option value="">Todas</option>${Object.entries(U.CATEGORIAS_PRODUTO).map(([k, n]) => `<option value="${k}"${E.cat === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="busca">Buscar<input id="es-busca" type="search" value="${esc(E.busca)}" placeholder="Nome do produto"></label>
        <label class="check"><input type="checkbox" id="es-baixo"${E.baixo ? ' checked' : ''}> Só abaixo do mínimo</label></div>
      ${lista.length ? `<table class="tabela stack"><thead><tr><th>Produto</th><th>Categoria</th><th class="num">Venda</th><th class="num">Custo</th><th class="num">Margem</th><th class="num">Estoque</th><th></th></tr></thead><tbody>
        ${lista.map(p => `<tr class="${p.ativo ? '' : 'inativo'}"><td><strong>${esc(p.nome)}</strong>${U.geraComissao(p) && p.comissao ? `<br><small>comissão ${p.comissao}% ao barbeiro</small>` : '<br><small>sem comissão</small>'}</td><td>${esc(U.CATEGORIAS_PRODUTO[p.categoria] || p.categoria)}</td>
          <td class="num">${p.preco ? U.dinheiro(p.preco) : '—'}</td><td class="num">${U.dinheiro(p.custo)}</td><td class="num">${p.preco ? pct(p.preco - p.custo, p.preco) : '—'}</td>
          <td class="num">${p.controlaEstoque ? `<b class="${p.estoque <= p.estoqueMinimo ? 'deve' : ''}">${p.estoque}</b> <small>${esc(p.unidade || 'un.')}${p.estoqueMinimo ? ' · mín. ' + p.estoqueMinimo : ''}</small>` : '<small>não controla</small>'}</td>
          <td class="acoes">${p.controlaEstoque ? `<button class="btn btn-sm" data-mov="entrada" data-id="${esc(p.id)}" type="button">Entrada</button>` : ''}${menuMais([
            ...(p.controlaEstoque ? [`<button type="button" data-mov="saida" data-id="${esc(p.id)}">Saída (uso, perda)</button>`, `<button type="button" data-mov="ajuste" data-id="${esc(p.id)}">Ajustar contagem</button>`, `<button type="button" data-extr="${esc(p.id)}">Ver extrato</button>`] : []),
            `<button type="button" data-ed="${esc(p.id)}">Editar</button>`, `<button type="button" class="perigo" data-ex="${esc(p.id)}">Excluir</button>`])}</td></tr>`).join('')}
        </tbody></table>` : `<p class="vazio">${prods.length ? 'Nenhum produto com esses filtros.' : 'Cadastre bebidas, produtos de venda e insumos para controlar o estoque e lançar na comanda.'}</p>`}
      <section class="bloco" id="extrato-est"><div class="barra"><h3>Extrato de movimentações</h3>${navPeriodo('es-per', E)}</div>
        <div class="filtros"><label>Produto<select id="es-prod"><option value="">Todos</option>${prods.map(p => `<option value="${esc(p.id)}"${E.prod === p.id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>
          <label>Tipo<select id="es-tipo"><option value="">Todos</option>${Object.entries(TIPOS_MOV).map(([k, n]) => `<option value="${k}"${E.tipo === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
          <button class="btn btn-sec" id="imp" type="button">Imprimir / PDF</button></div>
        <h2 class="print-tit">${esc(A.D.config.nome)} — Extrato de estoque — ${fmtCurta(E.de)} a ${fmtCurta(E.ate)}</h2>
        <div id="es-mov"><p class="carregando">Carregando…</p></div></section>`;
    $('#novo-pr').onclick = () => modalProduto(null);
    $('#es-cat').onchange = e => { E.cat = e.target.value; abaEstoque(); };
    $('#es-busca').onchange = e => { E.busca = e.target.value; abaEstoque(); };
    $('#es-baixo').onchange = e => { E.baixo = e.target.checked; abaEstoque(); };
    $('#es-prod').onchange = e => { E.prod = e.target.value; carregarMov(); };
    $('#es-tipo').onchange = e => { E.tipo = e.target.value; carregarMov(); };
    $('#imp').onclick = () => { document.body.classList.add('imprimir-extrato'); imprimir(); setTimeout(() => document.body.classList.remove('imprimir-extrato'), 500); };
    ligarPeriodo('es-per', E, carregarMov);
    $('#adm-main').onclick = e => {
      const mv = e.target.closest('[data-mov]'), ed = e.target.closest('[data-ed]'), ex = e.target.closest('[data-ex]'), xt = e.target.closest('[data-extr]');
      const det = e.target.closest('details'); if (det && (mv || ed || ex || xt)) det.open = false;
      if (mv) modalMovimento(prods.find(p => p.id === mv.dataset.id), mv.dataset.mov);
      if (ed) modalProduto(prods.find(p => p.id === ed.dataset.ed));
      if (xt) { E.prod = xt.dataset.extr; $('#es-prod').value = E.prod; carregarMov(); $('#extrato-est').scrollIntoView({ behavior: 'smooth' }); }
      if (ex) { const p = prods.find(x => x.id === ex.dataset.ex); confirmar(`Excluir "${p.nome}"? O histórico de movimentações continua no extrato. Se só parou de vender, prefira desmarcar "Ativo".`).then(ok => ok && seguro(async () => { await Api.admin.excluirProduto(p.id); await recarregar(); abaEstoque(); toast('Produto excluído.'); })); }
    };
    function carregarMov() {
      const perEl = $('#es-per'); if (perEl) { perEl.querySelector('[data-p=de]').value = E.de; perEl.querySelector('[data-p=ate]').value = E.ate; }
      seguro(async () => {
        const l = (await Api.admin.movimentos(E.de, E.ate, E.prod)).filter(m => !E.tipo || m.tipo === E.tipo);
        const box = $('#es-mov'); if (!box) return;
        const vendas = l.filter(m => m.tipo === 'venda'), devol = l.filter(m => m.tipo === 'estorno'), entradas = l.filter(m => m.tipo === 'entrada');
        const qVend = vendas.reduce((t, m) => t - m.qtd, 0) - devol.reduce((t, m) => t + m.qtd, 0);
        const receita = U.soma(vendas.map(m => -m.qtd * m.valorUnit)) - U.soma(devol.map(m => m.qtd * m.valorUnit));
        box.innerHTML = `<div class="kpis"><div><span>Vendidos (líquido)</span><b>${qVend}</b></div><div><span>Receita com produtos</span><b>${U.dinheiro(receita)}</b></div>
            <div><span>Entradas</span><b>${entradas.reduce((t, m) => t + m.qtd, 0)}</b></div><div><span>Custo das entradas</span><b>${U.dinheiro(U.soma(entradas.map(m => m.qtd * m.custoUnit)))}</b></div></div>
          ${l.length ? `<table class="tabela stack"><thead><tr><th>Data</th><th>Produto</th><th>Tipo</th><th class="num">Qtd.</th><th class="num">Valor</th><th>Detalhe</th></tr></thead><tbody>
          ${l.map(m => `<tr><td>${fmtCurta(m.data)}</td><td>${esc(m.produtoNome)}</td><td>${TIPOS_MOV[m.tipo] || m.tipo}</td><td class="num"><b class="${m.qtd < 0 ? 'deve' : 'mais-qtd'}">${m.qtd > 0 ? '+' : ''}${m.qtd}</b></td>
            <td class="num">${m.tipo === 'venda' || m.tipo === 'estorno' ? U.dinheiro(Math.abs(m.qtd) * m.valorUnit) : m.tipo === 'entrada' ? U.dinheiro(m.qtd * m.custoUnit) : '—'}</td><td>${esc(m.obs || '—')}${m.por === 'barbeiro' ? ' <small>(barbeiro)</small>' : ''}</td></tr>`).join('')}</tbody></table>`
            : '<p class="vazio">Nenhuma movimentação no período.</p>'}`;
      });
    }
    carregarMov();
  }

  function modalProduto(p0) {
    const p = p0 || { nome: '', categoria: 'bebida', preco: '', custo: '', comissao: 10, geraComissao: false, controlaEstoque: true, estoqueMinimo: 0, unidade: 'un.', ativo: true };
    const gera = U.geraComissao(p);
    modal({
      titulo: p0 ? 'Editar produto' : 'Novo produto', largo: true,
      corpo: `<div class="campos">
        <label class="full">Nome<input name="nome" maxlength="60" value="${esc(p.nome)}" placeholder="Ex.: Cerveja long neck" required></label>
        <label>Categoria<select name="categoria">${Object.entries(U.CATEGORIAS_PRODUTO).map(([k, n]) => `<option value="${k}"${p.categoria === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Unidade<input name="unidade" maxlength="12" value="${esc(p.unidade || 'un.')}" placeholder="un., cx, ml"></label>
        <label>Preço de venda (R$)<input name="preco" type="number" step="0.01" min="0" inputmode="decimal" value="${p.preco}"></label>
        <label>Custo (R$)<input name="custo" type="number" step="0.01" min="0" inputmode="decimal" value="${p.custo}"></label>
        <label class="check full"><input type="checkbox" name="gera"${gera ? ' checked' : ''}> <b>Gera comissão</b> para o barbeiro quando vendido na comanda <i>(ex.: pomada sim; água e refrigerante não)</i></label>
        <label>Comissão do barbeiro (%)<input name="comissao" type="number" step="0.5" min="0" max="100" value="${p.comissao || 0}"></label>
        <label>Estoque mínimo<input name="minimo" type="number" min="0" value="${p.estoqueMinimo || 0}"></label>
        ${p0 ? '' : '<label>Estoque inicial<input name="inicial" type="number" min="0" value="0"></label>'}
        <label class="check full"><input type="checkbox" name="controla"${p.controlaEstoque ? ' checked' : ''}> Controlar estoque (dá baixa quando vai para a comanda)</label>
        <label class="check full"><input type="checkbox" name="ativo"${p.ativo ? ' checked' : ''}> Ativo — aparece na comanda</label></div>
        <p class="ajuda">“Insumo” é material de uso interno (lâmina, toalha, produto de lavatório): controla estoque mas não aparece na comanda do barbeiro. A quantidade em estoque muda pelos botões Entrada / Saída / Ajuste.</p>`,
      async aoEnviar(f) {
        if (!f.nome.value.trim()) throw new Error('Informe o nome.');
        await Api.admin.salvarProduto({ ...(p0 || {}), nome: f.nome.value.trim(), categoria: f.categoria.value, unidade: f.unidade.value.trim(), preco: Number(f.preco.value) || 0, custo: Number(f.custo.value) || 0, comissao: Number(f.comissao.value) || 0, geraComissao: f.gera.checked, estoqueMinimo: Number(f.minimo.value) || 0, estoqueInicial: f.inicial ? Number(f.inicial.value) || 0 : 0, controlaEstoque: f.controla.checked, ativo: f.ativo.checked, ordem: p0 ? p0.ordem : A.D.produtos.length });
        await recarregar(); abaEstoque(); toast('Produto salvo.');
      },
    });
  }

  function modalMovimento(p, tipo) {
    const t = { entrada: 'Entrada de estoque (compra / reposição)', saida: 'Saída de estoque', ajuste: 'Ajustar contagem' }[tipo];
    modal({
      titulo: t, botao: 'Registrar',
      corpo: `<p class="mf-resumo"><b>${esc(p.nome)}</b> · estoque atual: <b>${p.estoque} ${esc(p.unidade || 'un.')}</b></p><div class="campos">
        <label>${tipo === 'ajuste' ? 'Quantidade contada agora' : 'Quantidade'}<input name="qtd" type="number" min="${tipo === 'ajuste' ? 0 : 1}" value="${tipo === 'ajuste' ? p.estoque : ''}" inputmode="numeric" required></label>
        <label>Data<input name="data" type="date" value="${U.hojeISO()}"></label>
        ${tipo === 'entrada' ? `<label>Custo por unidade (R$)<input name="custo" type="number" step="0.01" min="0" inputmode="decimal" value="${p.custo}"></label>
          <label>Fornecedor <i>(opcional)</i><input name="fornecedor" maxlength="80"></label>
          <label class="check full"><input type="checkbox" name="despesa" checked> Lançar a compra em Despesas (categoria Produtos e estoque)</label>
          <label>Pago com<select name="forma"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="debito">Débito</option><option value="credito">Crédito</option><option value="boleto">Boleto</option></select></label>` : ''}
        ${tipo === 'saida' ? '<label>Motivo<select name="motivo"><option>Uso interno</option><option>Perda / quebra</option><option>Vencido</option><option>Consumo da equipe</option><option>Outro</option></select></label>' : ''}
        <label class="full">Observação <i>(opcional)</i><input name="obs" maxlength="120"></label></div>
        ${tipo === 'entrada' ? '<p class="ajuda" id="mv-tot"></p>' : ''}`,
      aoAbrir(f) { if (tipo === 'entrada') { const at = () => { $('#mv-tot', f).textContent = `Total da compra: ${U.dinheiro((Number(f.qtd.value) || 0) * (Number(f.custo.value) || 0))}`; }; f.qtd.oninput = at; f.custo.oninput = at; at(); } },
      async aoEnviar(f) {
        const qtd = parseInt(f.qtd.value, 10);
        if (!(qtd >= (tipo === 'ajuste' ? 0 : 1))) throw new Error('Informe a quantidade.');
        const obs = [f.motivo ? f.motivo.value : '', f.obs.value.trim()].filter(Boolean).join(' — ');
        const r = await Api.admin.movimentar({ produtoId: p.id, tipo, qtd, data: f.data.value, obs, custoUnit: f.custo ? f.custo.value : undefined, gerarDespesa: f.despesa ? f.despesa.checked : false, forma: f.forma ? f.forma.value : '', fornecedor: f.fornecedor ? f.fornecedor.value : '' });
        await recarregar(); abaEstoque(); toast(`Estoque de ${p.nome}: ${r.produto.estoque}.${r.despesa ? ' Compra lançada em Despesas.' : ''}`);
      },
    });
  }

  // ------------------------------------------------------- relatórios
  function abaRelatorios() {
    const m = $('#adm-main');
    m.innerHTML = `<div class="barra">${navMes('nav-r', A.mesRel)}
      <div class="barra-acoes"><select id="rel-b" aria-label="Relatório de"><option value="">Barbearia (geral)</option><option value="clientes"${A.relB === 'clientes' ? ' selected' : ''}>Clientes</option>
        <optgroup label="Extrato do barbeiro">${A.D.barbeiros.map(b => `<option value="${esc(b.id)}"${A.relB === b.id ? ' selected' : ''}>${esc(b.nome)}</option>`).join('')}</optgroup></select>
      <button class="btn btn-sec" id="imp" type="button">Imprimir / PDF</button></div></div>
      <h2 class="print-tit">${esc(A.D.config.nome)} — ${A.relB === 'clientes' ? 'Relatório de clientes' : A.relB ? 'Extrato de ' + esc((barbDe(A.relB) || {}).nome || '') : 'Relatório geral'} — ${fmtMes(A.mesRel)}</h2>
      <div id="r-cont"><p class="carregando">Carregando…</p></div>`;
    $$('#nav-r [data-m]').forEach(b => b.onclick = () => { A.mesRel = U.addMes(A.mesRel, Number(b.dataset.m)); abaRelatorios(); });
    $('#rel-b').onchange = e => { A.relB = e.target.value; abaRelatorios(); };
    $('#imp').onclick = imprimir;
    seguro(async () => {
      const [ini, fim] = U.limitesMes(A.mesRel);
      const [F, todos, desp] = await Promise.all([Api.admin.financeiro(A.mesRel), Api.admin.agendamentos(ini, fim), Api.admin.despesas(ini, fim)]);
      const box = $('#r-cont'); if (!box) return;
      if (A.relB === 'clientes') { box.innerHTML = htmlRelClientes(todos); ligarBuscaClientes(box); return; }
      if (A.relB) {
        const r = F.resumo.find(x => x.barbeiroId === A.relB), pags = F.pagamentos.filter(p => p.barbeiroId === A.relB);
        box.innerHTML = htmlExtrato(r, todos.filter(a => a.barbeiroId === A.relB), pags, 'admin');
        ligarComprovantes(box, pags, (pg, an) => Api.admin.anexo('pagamentos', pg, an));
        return;
      }
      box.innerHTML = htmlRelBarbearia(todos, F, desp);
    });
  }

  function htmlRelBarbearia(todos, F, desp) {
    const conc = todos.filter(a => a.status === 'concluido');
    const pg = conc.map(a => ({ a, p: U.pagDe(a, barbDe(a.barbeiroId)) }));
    const fat = U.soma(pg.map(x => x.p.valor)), com = U.soma(pg.map(x => x.p.comissaoValor));
    const fatServ = U.soma(pg.map(x => x.p.valorServico !== undefined ? x.p.valorServico : x.p.valor)), fatProd = r2(fat - fatServ);
    const totDesp = U.soma(desp.map(d => d.valor));
    const faltas = todos.filter(a => a.status === 'faltou').length, canc = todos.filter(a => a.status === 'cancelado').length;
    const agendaram = todos.filter(a => a.status !== 'cancelado');
    const pessoas = new Set(agendaram.map(a => a.clienteTelefone)).size;
    const agrupa = (lista, fk, fv) => { const m = {}; lista.forEach(x => { const k = fk(x); m[k] = m[k] || { n: k, q: 0, v: 0 }; m[k].q++; m[k].v += fv(x); }); return Object.values(m).sort((a, b) => b.v - a.v); };
    const porForma = agrupa(pg, x => x.p.semRegistro ? 'Não registrada' : fmtForma(x.p.forma), x => x.p.valor);
    const porServ = agrupa(pg, x => x.a.servicosNome, x => x.p.valorServico !== undefined ? x.p.valorServico : x.p.valor);
    const itens = []; conc.forEach(a => (a.itens || []).forEach(i => itens.push(i)));
    const porProd = (() => { const mm = {}; itens.forEach(i => { mm[i.nome] = mm[i.nome] || { n: i.nome, q: 0, v: 0 }; mm[i.nome].q += i.qtd; mm[i.nome].v += i.qtd * i.preco; }); return Object.values(mm).sort((a, b) => b.v - a.v); })();
    const porDow = [1, 2, 3, 4, 5, 6, 0].map(i => { const l = pg.filter(x => U.diaSemana(x.a.data) === i); return { n: DIAS[i], q: l.length, v: U.soma(l.map(x => x.p.valor)) }; });
    const porOrigem = agrupa(agendaram, a => ORIGENS[a.origem] || 'Site', () => 1);
    const nd = Number(U.limitesMes(A.mesRel)[1].slice(8));
    const porDia = Array.from({ length: nd }, (_, i) => { const d = A.mesRel + '-' + String(i + 1).padStart(2, '0'); return { d, v: U.soma(pg.filter(x => x.a.data === d).map(x => x.p.valor)) }; });
    const mxD = Math.max(1, ...porDia.map(x => x.v));
    return `<div class="kpis kpis-6">
        <div><span>Pessoas que agendaram</span><b>${pessoas}</b></div>
        <div><span>Agendamentos</span><b>${agendaram.length}</b></div>
        <div><span>Atendidos</span><b>${conc.length}</b></div>
        <div><span>Faltas · cancelados</span><b>${faltas} · ${canc} <small>${pct(faltas, conc.length + faltas)} falta</small></b></div>
        <div><span>Ticket médio</span><b>${U.dinheiro(conc.length ? fat / conc.length : 0)}</b></div>
        <div><span>Gasto médio por cliente</span><b>${U.dinheiro(pessoas ? fat / pessoas : 0)}</b></div></div>
      <div class="kpis kpis-6">
        <div><span>Faturamento</span><b>${U.dinheiro(fat)}</b></div>
        <div><span>Serviços</span><b>${U.dinheiro(fatServ)}</b></div>
        <div><span>Comanda (produtos)</span><b>${U.dinheiro(fatProd)}</b></div>
        <div><span>Comissões</span><b>− ${U.dinheiro(com)}</b></div>
        <div><span>Despesas</span><b>− ${U.dinheiro(totDesp)}</b></div>
        <div class="destaque"><span>Lucro estimado</span><b>${U.dinheiro(fat - com - totDesp)}</b></div></div>
      <section class="bloco"><h3>Faturamento por dia</h3>
        <div class="colunas-dia" role="img" aria-label="Faturamento diário do mês">${porDia.map(x => `<div title="${fmtCurta(x.d)}: ${U.dinheiro(x.v)}"><i style="height:${(x.v / mxD * 100).toFixed(1)}%"></i><small>${Number(x.d.slice(8))}</small></div>`).join('')}</div></section>
      <section class="bloco"><h3>Por barbeiro</h3>
        ${F.resumo.length ? `<table class="tabela stack"><thead><tr><th>Barbeiro</th><th class="num">Atend.</th><th class="num">Faturamento</th><th class="num">Ticket médio</th><th class="num">Comissão</th><th class="num">Fica na casa</th><th class="num">Faltas</th></tr></thead><tbody>
        ${F.resumo.map(r => `<tr><td><strong>${esc(r.nome)}</strong></td><td class="num">${r.atendimentos}</td><td class="num">${U.dinheiro(r.produzido)}</td><td class="num">${U.dinheiro(r.atendimentos ? r.produzido / r.atendimentos : 0)}</td><td class="num">${U.dinheiro(r.comissao)}</td><td class="num">${U.dinheiro(r.casa)}</td><td class="num">${r.faltas}</td></tr>`).join('')}
        </tbody></table>` : '<p class="vazio">Sem dados.</p>'}</section>
      <div class="duas"><section class="card"><h3>Forma de pagamento</h3>${barrasHTML(porForma)}</section>
        <section class="card"><h3>Dia da semana</h3>${barrasHTML(porDow.filter(x => x.q))}</section></div>
      <div class="duas"><section class="card"><h3>Serviços</h3>${barrasHTML(porServ)}</section>
        <section class="card"><h3>Produtos da comanda</h3>${barrasHTML(porProd)}</section></div>
      <section class="bloco"><h3>Como agendaram</h3>${barrasHTML(porOrigem, v => v + ' agend.')}</section>
      <p class="ajuda">Faturamento conta só atendimentos finalizados (serviço + comanda). Despesas são as lançadas no mês na aba Despesas. Veja quem são os clientes em “Relatório de: Clientes”.</p>`;
  }
  const r2 = U.r2;

  function htmlRelClientes(todos) {
    const m = {};
    todos.forEach(a => {
      const k = a.clienteTelefone;
      const c = m[k] = m[k] || { nome: a.clienteNome, tel: k, ag: 0, at: 0, falt: 0, canc: 0, gasto: 0, ultima: '' };
      c.nome = a.clienteNome;
      if (a.status === 'cancelado') c.canc++; else c.ag++;
      if (a.status === 'faltou') c.falt++;
      if (a.status === 'concluido') { c.at++; c.gasto += U.pagDe(a, barbDe(a.barbeiroId)).valor; if (a.data > c.ultima) c.ultima = a.data; }
    });
    const l = Object.values(m).sort((x, y) => y.gasto - x.gasto || y.ag - x.ag);
    const gasto = U.soma(l.map(c => c.gasto)), ativos = l.filter(c => c.ag);
    return `<div class="kpis kpis-6">
        <div><span>Pessoas que agendaram</span><b>${ativos.length}</b></div>
        <div><span>Agendamentos</span><b>${U.soma(l.map(c => c.ag))}</b></div>
        <div><span>Compareceram</span><b>${l.filter(c => c.at).length}</b></div>
        <div><span>Voltaram 2+ vezes</span><b>${l.filter(c => c.at >= 2).length}</b></div>
        <div><span>Faltaram</span><b>${l.filter(c => c.falt).length}</b></div>
        <div class="destaque"><span>Valor gasto pelos clientes</span><b>${U.dinheiro(gasto)}</b></div></div>
      <div class="filtros"><label class="busca">Buscar cliente<input id="cl-busca" type="search" placeholder="Nome ou telefone"></label></div>
      ${l.length ? `<table class="tabela stack" id="cl-tab"><thead><tr><th>Cliente</th><th>Telefone</th><th class="num">Agendou</th><th class="num">Veio</th><th class="num">Faltou</th><th class="num">Cancelou</th><th class="num">Gastou</th><th>Última visita</th></tr></thead><tbody>
        ${l.map(c => `<tr data-busca="${esc((c.nome + ' ' + c.tel).toLowerCase())}"><td><strong>${esc(c.nome)}</strong></td><td><a href="${esc(waLink(c.tel, `Olá, ${c.nome.split(' ')[0]}! `))}" target="_blank" rel="noopener">${esc(U.fone(c.tel))}</a></td><td class="num">${c.ag}</td><td class="num">${c.at}</td><td class="num">${c.falt}</td><td class="num">${c.canc}</td><td class="num">${U.dinheiro(c.gasto)}</td><td>${c.ultima ? fmtCurta(c.ultima) : '—'}</td></tr>`).join('')}
      </tbody></table>` : '<p class="vazio">Ninguém agendou neste mês.</p>'}
      <p class="ajuda">Clientes são identificados pelo telefone. “Gastou” soma serviço + comanda dos atendimentos finalizados no mês.</p>`;
  }
  function ligarBuscaClientes(box) {
    const i = $('#cl-busca', box); if (!i) return;
    i.oninput = () => { const t = i.value.trim().toLowerCase(), d = U.soDigitos(t); $$('#cl-tab tbody tr', box).forEach(tr => { tr.hidden = !!t && !tr.dataset.busca.includes(t) && !(d && tr.dataset.busca.includes(d)); }); };
  }

  // -------------------------------------------------------- barbeiros
  function abaBarbeiros() {
    const bs = A.D.barbeiros;
    $('#adm-main').innerHTML = `<div class="barra"><h2>Barbeiros</h2><button class="btn" id="novo-b" type="button">+ Novo barbeiro</button></div>
      ${bs.length ? `<div class="cards">${bs.map(b => `<article class="card cb${b.ativo ? '' : ' inativo'}">
        ${avatar(b, 'av av-g')}<div><h3>${esc(b.nome)}</h3>${b.bio ? `<p>${esc(b.bio)}</p>` : ''}
        <p class="mini">${ORDEM_SEMANA.filter(i => b.horarios[i] && b.horarios[i].aberto).map(i => DIAS_C[i]).join(' · ') || 'Sem dias de atendimento'}</p>
        <p class="mini">Comissão ${U.pctComissao(b)}% · ${b.usuario && b.temAcesso ? `usuário <b>${esc(b.usuario)}</b>` : '<b>Sem usuário/senha de acesso</b>'}${b.ativo ? '' : ' · <b>inativo</b>'}</p>
        ${b.bloqueadoAte ? `<p class="mini bloq">Bloqueado por senha errada até ${new Date(b.bloqueadoAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} <button class="link" type="button" data-desb="${esc(b.id)}">Desbloquear</button></p>` : ''}</div>
        <div class="cb-acoes"><button class="btn btn-sec btn-sm" data-ed="${esc(b.id)}" type="button">Editar</button><button class="btn btn-sec btn-sm perigo" data-ex="${esc(b.id)}" type="button">Excluir</button></div></article>`).join('')}</div>`
        : '<p class="vazio">Nenhum barbeiro cadastrado.</p>'}
      <p class="ajuda">Cada barbeiro entra em <b>${esc(location.href.split('#')[0])}#barbeiro</b> com o usuário e a senha definidos aqui. Depois de 5 senhas erradas o acesso dele fica bloqueado (15 min, depois 1 h, depois 24 h); você pode desbloquear por aqui.</p>`;
    $('#novo-b').onclick = () => modalBarbeiro();
    $('#adm-main').onclick = e => {
      const ed = e.target.closest('[data-ed]'), ex = e.target.closest('[data-ex]'), db = e.target.closest('[data-desb]');
      if (db) return seguro(async () => { await Api.admin.desbloquear(db.dataset.desb); await recarregar(); abaBarbeiros(); toast('Acesso desbloqueado.'); });
      if (ed) modalBarbeiro(bs.find(b => b.id === ed.dataset.ed));
      if (ex) {
        const b = bs.find(x => x.id === ex.dataset.ex);
        confirmar(`Excluir ${b.nome}? Os agendamentos futuros dele serão cancelados (o histórico e o financeiro ficam). Se for só uma pausa, prefira desmarcar "Ativo".`).then(ok => ok && seguro(async () => {
          const r = await Api.admin.excluirBarbeiro(b.id); await recarregar(); abaBarbeiros();
          toast(r.cancelados ? `Excluído. ${r.cancelados} agendamento(s) cancelado(s) — avise os clientes.` : 'Barbeiro excluído.');
        }));
      }
    };
  }

  function modalBarbeiro(b0) {
    const padrao = [0, 1, 2, 3, 4, 5, 6].map(i => ({ aberto: i !== 0, inicio: '09:00', fim: i === 6 ? '17:00' : '19:00' }));
    const b = b0 ? JSON.parse(JSON.stringify(b0)) : { id: '', nome: '', bio: '', foto: '', ativo: true, comissao: 50, servicos: [], horarios: padrao, ordem: A.D.barbeiros.length };
    const corpo = `<div class="foto-campo"><div id="b-prev">${avatar(b, 'av av-xg')}</div>
        <div><label class="btn btn-sec btn-sm">Escolher foto<input type="file" accept="image/*" id="b-foto" hidden></label>
        <button type="button" class="link" id="b-rem">Remover foto</button></div></div>
      <div class="campos">
        <label>Nome<input name="nome" maxlength="60" required value="${esc(b.nome)}"></label>
        <label>Descrição curta<input name="bio" maxlength="140" placeholder="Ex.: especialista em degradê" value="${esc(b.bio)}"></label>
        <label>Comissão sobre serviços (%)<input name="comissao" type="number" min="0" max="100" step="0.5" value="${U.pctComissao(b)}" required></label>
        <label>Salário fixo mensal (R$) <i>(opcional)</i><input name="salario" type="number" min="0" step="0.01" inputmode="decimal" value="${b.salarioFixo || ''}" placeholder="0,00"></label>
        <label class="check"><input type="checkbox" name="ativo"${b.ativo ? ' checked' : ''}> Ativo — aparece no site e recebe agendamentos</label>
      </div>
      <h4>Acesso à área do barbeiro</h4>
      <div class="campos">
        <label>Usuário <i>(login)</i><input name="usuario" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(b.usuario || '')}" placeholder="Ex.: rafael"></label>
        <label>${b.temAcesso ? 'Nova senha <i>(em branco = manter)</i>' : 'Senha <i>(mín. 6 caracteres)</i>'}<input name="senha" type="text" autocomplete="new-password" maxlength="100" placeholder="${b.temAcesso ? '••••••' : 'Mín. 6 caracteres'}"></label>
        ${b.temAcesso ? '<label class="check full"><input type="checkbox" name="remover"> Remover acesso (ele não consegue mais entrar)</label>' : '<p class="ajuda full">Sem usuário e senha, ele não entra na área do barbeiro.</p>'}
        ${b.ultimoAcesso ? `<p class="ajuda full">Último acesso: ${fmtCurta(b.ultimoAcesso)} às ${new Date(b.ultimoAcesso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Trocar a senha desconecta ele de todos os aparelhos.</p>` : ''}
      </div>
      <h4>Serviços que realiza</h4><p class="ajuda">Nenhum marcado = faz todos.</p>
      <div class="checks">${A.D.servicos.map(s => `<label class="check"><input type="checkbox" name="bs" value="${esc(s.id)}"${b.servicos.includes(s.id) ? ' checked' : ''}> ${esc(s.nome)}</label>`).join('') || '<p class="vazio">Cadastre serviços primeiro.</p>'}</div>
      <h4>Horário de atendimento</h4>
      <div class="horarios">${ORDEM_SEMANA.map(i => { const h = b.horarios[i] || padrao[i]; return `<div class="hr-linha">
        <label class="check"><input type="checkbox" name="ab${i}"${h.aberto ? ' checked' : ''}> ${DIAS_C[i]}</label>
        <input type="time" name="in${i}" value="${h.inicio}" aria-label="${DIAS[i]} início"><span>às</span><input type="time" name="fi${i}" value="${h.fim}" aria-label="${DIAS[i]} fim"></div>`; }).join('')}</div>
      <p class="ajuda">Sem horário de almoço fixo: para pausar, use "Fechar agenda → Por minutos" no dia (15 min, 1h…).</p>
      <button type="button" class="link" id="copiar-seg">Copiar horário de segunda para terça a sexta</button>`;
    modal({
      titulo: b0 ? 'Editar barbeiro' : 'Novo barbeiro', corpo, largo: true,
      aoAbrir(f) {
        $('#b-foto', f).onchange = async e => { try { b.foto = await lerImagem(e.target.files[0], 240); $('#b-prev', f).innerHTML = avatar(b, 'av av-xg'); } catch (err) { toast(err.message, 'erro'); } };
        $('#b-rem', f).onclick = () => { b.foto = ''; $('#b-prev', f).innerHTML = avatar({ ...b, nome: f.nome.value || b.nome }, 'av av-xg'); };
        f.nome.addEventListener('input', () => { if (!b0 || !b0.usuario) f.usuario.value = U.limparUsuario(f.nome.value.split(' ')[0]); });
        f.usuario.addEventListener('input', () => { const v = U.limparUsuario(f.usuario.value); if (v !== f.usuario.value) f.usuario.value = v; });
        $('#copiar-seg', f).onclick = () => { [2, 3, 4, 5].forEach(i => { ['ab', 'in', 'fi'].forEach(k => { const o = f[k + '1'], d = f[k + i]; if (k === 'ab') d.checked = o.checked; else d.value = o.value; }); }); toast('Copiado para terça a sexta.'); };
      },
      async aoEnviar(f) {
        if (!f.nome.value.trim()) throw new Error('Informe o nome.');
        const c = Number(f.comissao.value);
        if (!(c >= 0 && c <= 100)) throw new Error('Comissão entre 0 e 100%.');
        const senha = f.senha.value;
        const usuario = U.limparUsuario(f.usuario.value);
        if (senha) { const fraca = U.senhaFraca(senha); if (fraca) throw new Error(fraca); if (usuario.length < 3) throw new Error('Defina um usuário com pelo menos 3 letras ou números.'); }
        const horarios = [0, 1, 2, 3, 4, 5, 6].map(i => ({ aberto: f['ab' + i].checked, inicio: f['in' + i].value || '09:00', fim: f['fi' + i].value || '18:00' }));
        if (horarios.find(h => h.aberto && h.fim <= h.inicio)) throw new Error('Em algum dia o fim está antes do início.');
        const { temAcesso, bloqueadoAte, ultimoAcesso, ...base } = b;
        await Api.admin.salvarBarbeiro({ ...base, usuario, nome: f.nome.value.trim(), bio: f.bio.value.trim(), ativo: f.ativo.checked, comissao: c, salarioFixo: Math.max(0, Number(f.salario.value) || 0), servicos: $$('input[name=bs]:checked', f).map(i => i.value), horarios, novaSenha: senha || undefined, removerAcesso: f.remover ? f.remover.checked : false });
        await recarregar(); abaBarbeiros(); toast(senha ? `Salvo. Passe para ele: usuário ${usuario} e a senha que você digitou.` : 'Barbeiro salvo.');
      },
    });
  }

  // --------------------------------------------------------- serviços
  function abaServicos() {
    const ss = A.D.servicos;
    $('#adm-main').innerHTML = `<div class="barra"><h2>Serviços</h2><button class="btn" id="novo-s" type="button">+ Novo serviço</button></div>
      <p class="ajuda">A duração define quanto tempo o serviço ocupa na agenda. Para combos (ex.: corte + barba em 1h), cadastre como um serviço próprio — o cliente também pode marcar vários e as durações se somam. Bebidas e produtos ficam na aba Estoque.</p>
      ${ss.length ? `<table class="tabela stack"><thead><tr><th>Serviço</th><th>Duração</th><th class="num">Preço</th><th>Status</th><th></th></tr></thead><tbody>
      ${ss.map(s => `<tr class="${s.ativo ? '' : 'inativo'}"><td><strong>${esc(s.nome)}</strong>${s.descricao ? `<br><small>${esc(s.descricao)}</small>` : ''}</td><td>${s.duracao} min</td><td class="num">${U.dinheiro(s.preco)}</td><td>${s.ativo ? 'Ativo' : 'Oculto'}</td>
        <td class="acoes"><button class="btn btn-sec btn-sm" data-ed="${esc(s.id)}" type="button">Editar</button><button class="btn btn-sec btn-sm perigo" data-ex="${esc(s.id)}" type="button">Excluir</button></td></tr>`).join('')}
      </tbody></table>` : '<p class="vazio">Nenhum serviço cadastrado.</p>'}`;
    $('#novo-s').onclick = () => modalServico();
    $('#adm-main').onclick = e => {
      const ed = e.target.closest('[data-ed]'), ex = e.target.closest('[data-ex]');
      if (ed) modalServico(ss.find(s => s.id === ed.dataset.ed));
      if (ex) {
        const s = ss.find(x => x.id === ex.dataset.ex);
        confirmar(`Excluir "${s.nome}"? Agendamentos já feitos continuam na agenda.`).then(ok => ok && seguro(async () => { await Api.admin.excluirServico(s.id); await recarregar(); abaServicos(); toast('Serviço excluído.'); }));
      }
    };
  }
  function modalServico(s0) {
    const s = s0 || { id: '', nome: '', descricao: '', duracao: 30, preco: 0, ativo: true, ordem: A.D.servicos.length };
    modal({
      titulo: s0 ? 'Editar serviço' : 'Novo serviço',
      corpo: `<div class="campos">
        <label class="full">Nome<input name="nome" maxlength="60" required value="${esc(s.nome)}" placeholder="Ex.: Corte + barba"></label>
        <label class="full">Descrição <i>(opcional)</i><input name="descricao" maxlength="140" value="${esc(s.descricao)}" placeholder="Ex.: toalha quente e navalha"></label>
        <label>Duração (minutos)<input name="duracao" type="number" min="5" max="480" step="5" value="${s.duracao}" required></label>
        <label>Preço (R$)<input name="preco" type="number" min="0" step="0.01" value="${s.preco}" inputmode="decimal"></label>
        <label class="full">Conta no plano como<select name="categoria">${Object.entries(U.CATEGORIAS_SERVICO).map(([k, n]) => `<option value="${k}"${U.categoriaServico(s) === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="check full"><input type="checkbox" name="ativo"${s.ativo ? ' checked' : ''}> Ativo — aparece para o cliente</label></div>`,
      async aoEnviar(f) {
        if (!f.nome.value.trim()) throw new Error('Informe o nome.');
        const dur = parseInt(f.duracao.value, 10);
        if (!(dur >= 5 && dur <= 480)) throw new Error('Duração entre 5 e 480 minutos.');
        await Api.admin.salvarServico({ ...s, nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), duracao: dur, preco: Math.max(0, Number(f.preco.value) || 0), categoria: f.categoria.value, ativo: f.ativo.checked });
        await recarregar(); abaServicos(); toast('Serviço salvo.');
      },
    });
  }

  // ----------------------------------------------------------- folgas
  function abaFolgas() {
    const hoje = U.hojeISO();
    const bl = A.D.bloqueios.filter(b => b.dataFim >= hoje).sort((a, b) => a.data < b.data ? -1 : 1);
    const nomeB = id => id ? ((barbDe(id) || {}).nome || 'Barbeiro excluído') : 'Barbearia inteira';
    $('#adm-main').innerHTML = `<div class="barra"><h2>Folgas e fechamentos</h2><button class="btn" id="novo-bl" type="button">+ Fechar agenda</button></div>
      <p class="ajuda">Feriados, folgas, férias ou um horário específico. Os barbeiros também podem fechar a própria agenda pela área deles — aparece aqui como “pelo barbeiro”.</p>
      ${bl.length ? `<table class="tabela stack"><thead><tr><th>Quando</th><th>Quem</th><th>Período</th><th>Motivo</th><th></th></tr></thead><tbody>
      ${bl.map(b => `<tr><td>${fmtData(b.data)}${b.dataFim !== b.data ? ' até ' + fmtData(b.dataFim) : ''}</td><td>${esc(nomeB(b.barbeiroId))}${b.criadoPor === 'barbeiro' ? ' <small>(pelo barbeiro)</small>' : ''}</td><td>${b.diaInteiro ? 'Dia inteiro' : b.inicio + ' – ' + b.fim}</td><td>${esc(b.motivo || '—')}</td>
      <td class="acoes"><button class="btn btn-sec btn-sm perigo" data-ex="${esc(b.id)}" type="button">Reabrir</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="vazio">Nenhum fechamento programado.</p>'}`;
    $('#novo-bl').onclick = () => modalFechar({ b: { data: hoje, dataFim: hoje, diaInteiro: true, barbeiroId: '' }, barbeiros: A.D.barbeiros, salvar: d => Api.admin.salvarBloqueio(d), depois: async () => { await recarregar(); renderAba(); } });
    $('#adm-main').onclick = e => { const ex = e.target.closest('[data-ex]'); if (ex) seguro(async () => { await Api.admin.excluirBloqueio(ex.dataset.ex); await recarregar(); abaFolgas(); toast('Agenda reaberta.'); }); };
  }

  // ---------------------------------------------------- configurações
  function abaConfig() {
    const c = { ...A.D.config };
    const fusos = [['America/Sao_Paulo', 'Brasília (SP, PR, RJ, MG…)'], ['America/Manaus', 'Manaus (AM)'], ['America/Cuiaba', 'Cuiabá (MT, MS)'], ['America/Belem', 'Belém (PA, AP)'], ['America/Fortaleza', 'Fortaleza (CE, Nordeste)'], ['America/Rio_Branco', 'Rio Branco (AC)'], ['America/Noronha', 'Fernando de Noronha']];
    $('#adm-main').innerHTML = `<form id="cfg" class="cfg" novalidate>
      <section class="card"><h3>Identidade</h3>
        <div class="foto-campo"><div id="c-prev">${logoHTML(c, 'logo-g')}</div>
          <div><label class="btn btn-sec btn-sm">Enviar logo<input type="file" accept="image/*" id="c-logo" hidden></label>
          <button type="button" class="link" id="c-rem">Remover</button><p class="ajuda">PNG com fundo transparente, de preferência quadrada.</p></div></div>
        <div class="campos">
          <label>Nome da barbearia<input name="nome" maxlength="60" value="${esc(c.nome)}" required></label>
          <label>Cor principal<input name="cor" type="color" value="${esc(c.cor || '#c8102e')}"></label>
          <label class="full">Frase de destaque<input name="slogan" maxlength="120" value="${esc(c.slogan)}"></label>
        </div></section>
      <section class="card"><h3>Contato</h3><div class="campos">
        <label>WhatsApp (com DDD)<input name="whatsapp" type="tel" inputmode="tel" value="${esc(U.fone(c.whatsapp || ''))}" placeholder="(00) 00000-0000"></label>
        <label>Telefone fixo<input name="telefone" maxlength="30" value="${esc(c.telefone)}"></label>
        <label class="full">Endereço<input name="endereco" maxlength="160" value="${esc(c.endereco)}"></label>
        <label>Link do Google Maps <i>(opcional)</i><input name="mapa" type="url" value="${esc(c.mapa)}" placeholder="https://maps.app.goo.gl/…"></label>
        <label>Instagram<input name="instagram" maxlength="40" value="${esc(c.instagram)}" placeholder="seuperfil"></label>
        <label class="full">Sobre / comodidades<textarea name="sobre" maxlength="600" rows="3" placeholder="Ex.: Wi-Fi, café, estacionamento, formas de pagamento">${esc(c.sobre)}</textarea></label>
      </div></section>
      <section class="card"><h3>Regras da agenda</h3><div class="campos">
        <label>Intervalo entre horários<select name="grade">${[5, 10, 15, 20, 30].map(v => `<option value="${v}"${Number(c.grade) === v ? ' selected' : ''}>A cada ${v} min</option>`).join('')}</select></label>
        <label>Antecedência mínima<select name="antecedencia">${[[0, 'Sem mínimo'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [180, '3 horas'], [720, '12 horas'], [1440, '1 dia']].map(([v, n]) => `<option value="${v}"${Number(c.antecedencia) === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Agenda aberta para os próximos<select name="diasAFrente">${[7, 14, 21, 30, 45, 60, 90].map(v => `<option value="${v}"${Number(c.diasAFrente) === v ? ' selected' : ''}>${v} dias</option>`).join('')}</select></label>
        <label>Fuso horário<select name="fuso">${fusos.map(([v, n]) => `<option value="${v}"${c.fuso === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      </div><p class="ajuda">O horário de funcionamento é o de cada barbeiro (aba Barbeiros). A senha do painel fica no Cloudflare, no secret ADMIN_PASSWORD.</p></section>
      <section class="card"><h3>Clientes e planos</h3><div class="campos">
        <label>Cliente pode cancelar pelo site até<select name="cancelarAte">${[[0, 'A qualquer momento'], [60, '1 hora antes'], [120, '2 horas antes'], [240, '4 horas antes'], [720, '12 horas antes'], [1440, '1 dia antes'], [2880, '2 dias antes']].map(([v, n]) => `<option value="${v}"${Number(c.cancelarAte) === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Tolerância de atraso da mensalidade<select name="toleranciaDias">${[0, 3, 5, 7, 10, 15].map(v => `<option value="${v}"${Number(c.toleranciaDias) === v ? ' selected' : ''}>${v ? v + ' dias' : 'Nenhuma'}</option>`).join('')}</select></label>
        <label class="check full"><input type="checkbox" name="faltaConsome"${c.faltaConsome !== false ? ' checked' : ''}> Falta sem aviso gasta o crédito do plano</label>
        <label class="check full so-planos"><input type="checkbox" name="mostrarPlanos"${c.mostrarPlanos !== false ? ' checked' : ''}> Mostrar os planos no site (link discreto no rodapé: "Planos de assinatura")</label>
      </div><p class="ajuda">Passou da tolerância, o plano fica suspenso: o cliente ainda agenda, mas pagando o serviço, até a mensalidade ser recebida.</p>
      <p class="ajuda">Código de acesso por e-mail: <b>${A.D.emailConfigurado ? 'configurado' : 'não configurado'}</b>${A.D.emailConfigurado ? '' : ' — sem ele, clientes não conseguem entrar no site para agendar (veja o passo a passo do Resend)'}.</p></section>
      <section class="card"><h3>Mensagem de confirmação no WhatsApp</h3>
        <p class="ajuda">WhatsApp automático: <b>${A.D.whatsAutomatico ? 'ligado (API oficial da Meta)' : 'desligado'}</b>. ${A.D.whatsAutomatico ? 'A mensagem automática usa o modelo aprovado na Meta; este texto vale para o botão manual.' : 'Na agenda, o botão "Confirmar no WhatsApp" abre a conversa com esta mensagem pronta — é só tocar em enviar.'}</p>
        <label>Texto<textarea name="msgConfirmacao" rows="7" maxlength="1000" placeholder="${esc(U.MSG_PADRAO)}">${esc(c.msgConfirmacao || '')}</textarea></label>
        <p class="ajuda">Em branco = texto padrão. Use: {nome} {barbearia} {data} {hora} {servico} {barbeiro} {endereco} {mapa}</p></section>
      <div class="salvar"><button class="btn btn-g" type="submit">Salvar configurações</button>
      ${Api.demo ? '<button class="btn btn-sec" type="button" id="reset">Restaurar dados de exemplo</button>' : ''}</div></form>`;
    const f = $('#cfg');
    $('#c-logo').onchange = async e => { try { c.logo = await lerImagem(e.target.files[0], 400); $('#c-prev').innerHTML = logoHTML(c, 'logo-g'); } catch (err) { toast(err.message, 'erro'); } };
    $('#c-rem').onclick = () => { c.logo = ''; $('#c-prev').innerHTML = logoHTML(c, 'logo-g'); };
    f.whatsapp.oninput = () => { f.whatsapp.value = U.fone(f.whatsapp.value); };
    f.cor.oninput = () => document.documentElement.style.setProperty('--acc', f.cor.value);
    if ($('#reset')) $('#reset').onclick = () => confirmar('Apagar tudo da demonstração e voltar aos dados de exemplo?', 'Restaurar').then(ok => { if (ok) Api.admin.resetarDemo(); });
    f.onsubmit = e => {
      e.preventDefault();
      if (!f.nome.value.trim()) return toast('Informe o nome da barbearia.', 'erro');
      const w = U.soDigitos(f.whatsapp.value);
      seguro(async () => {
        await Api.admin.salvarConfig({ ...c, nome: f.nome.value.trim(), cor: f.cor.value, slogan: f.slogan.value.trim(), whatsapp: w ? (w.length <= 11 ? '55' + w : w) : '', telefone: f.telefone.value.trim(), endereco: f.endereco.value.trim(), mapa: f.mapa.value.trim(), instagram: f.instagram.value.trim().replace(/^@/, ''), sobre: f.sobre.value.trim(), grade: Number(f.grade.value), antecedencia: Number(f.antecedencia.value), diasAFrente: Number(f.diasAFrente.value), fuso: f.fuso.value, cancelarAte: Number(f.cancelarAte.value), toleranciaDias: Number(f.toleranciaDias.value), faltaConsome: f.faltaConsome.checked, mostrarPlanos: f.mostrarPlanos.checked, msgConfirmacao: f.msgConfirmacao.value.trim() });
        await recarregar(); toast('Configurações salvas.');
      });
    };
  }

  // ---------------------------------------------------------- clientes
  const COB = { recorrente: 'Recorrente', mensal: 'Mensal (renova ao pagar)' };
  function chipCobranca(c) {
    if (c.status === 'paga') return `<span class="chip ok">Paga${c.pagoEm ? ' ' + fmtCurta(c.pagoEm) : ''}</span>`;
    if (c.status === 'cancelada') return '<span class="chip st-cancelado">Cancelada</span>';
    const atr = c.vencimento < U.hojeISO();
    return `<span class="chip ${atr ? 'st-faltou' : 'warn'}">${atr ? 'Atrasada' : 'A vencer'}</span>`;
  }
  function modalReceber(c, depois) {
    modal({
      titulo: 'Receber mensalidade', botao: 'Confirmar recebimento',
      corpo: `<p class="mf-resumo"><b>${esc(c.clienteNome)}</b><br>${esc(c.planoNome)} · vencimento ${fmtCurta(c.vencimento)} · <b>${U.dinheiro(c.valor)}</b></p>
        <div class="campos"><label>Forma<select name="forma">${Object.entries(U.FORMAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label>Data do pagamento<input type="date" name="data" value="${U.hojeISO()}"></label>
        <label class="full">Comprovante <i>(opcional)</i><input type="file" name="arq" accept="image/*,application/pdf"></label></div>`,
      async aoEnviar(f) {
        const cb = await Api.admin.pagarCobranca(c.id, { forma: f.forma.value, data: f.data.value });
        if (f.arq.files[0]) { try { await Api.admin.anexar('cobrancas', cb.id, await comprimir(f.arq.files[0])); } catch (e) { toast(e.message, 'erro'); } }
        toast('Mensalidade recebida.'); depois();
      },
    });
  }
  function abaClientes() {
    const m = $('#adm-main');
    A.cf = A.cf || { busca: '', filtro: '' };
    m.innerHTML = `<div class="barra"><h2>Clientes</h2><div class="barra-acoes"><button class="btn" id="novo-cli" type="button">+ Cliente</button></div></div>
      <div class="filtros"><input type="search" id="cli-busca" placeholder="Buscar por nome, telefone ou e-mail" value="${esc(A.cf.busca)}" aria-label="Buscar cliente">
      <select id="cli-filtro" aria-label="Filtro"><option value="">Todos</option><option value="plano"${A.cf.filtro === 'plano' ? ' selected' : ''}>Com plano</option><option value="problema"${A.cf.filtro === 'problema' ? ' selected' : ''}>Plano suspenso / atrasado</option><option value="sem"${A.cf.filtro === 'sem' ? ' selected' : ''}>Sem plano</option></select></div>
      <div id="cli-cont"><p class="carregando">Carregando…</p></div>`;
    let L = [];
    const desenha = () => {
      const box = $('#cli-cont'); if (!box) return;
      const q = A.cf.busca.toLowerCase().trim(), qd = U.soDigitos(q);
      const l = L.filter(c => (!q || c.nome.toLowerCase().includes(q) || (c.email || '').includes(q) || (qd.length >= 3 && c.telefone.includes(qd)))
        && (!A.cf.filtro || (A.cf.filtro === 'plano' ? c.plano : A.cf.filtro === 'sem' ? !c.plano : c.plano && !c.plano.ok)));
      const comPlano = L.filter(c => c.plano).length, prob = L.filter(c => c.plano && !c.plano.ok).length;
      box.innerHTML = `<div class="kpis"><div><span>Clientes</span><b>${L.length}</b></div><div><span>Com plano</span><b>${comPlano}</b></div><div><span>Plano com pendência</span><b class="${prob ? 'deve' : ''}">${prob}</b></div><div><span>Cadastrados pelo site</span><b>${L.filter(c => c.origem === 'site').length}</b></div></div>
        ${l.length ? `<table class="tabela stack"><thead><tr><th>Cliente</th><th>WhatsApp</th><th>Plano</th><th class="num">Agend.</th><th class="num">Faltas</th><th class="num">Gasto</th><th>Última visita</th><th></th></tr></thead><tbody>
        ${l.map(c => `<tr class="${c.ativo ? '' : 'inativo'}"><td><strong>${esc(c.nome)}</strong>${c.email ? `<br><small>${esc(c.email)}</small>` : ''}</td><td><a href="${esc(waLink(c.telefone, `Olá, ${c.nome.split(' ')[0]}! `))}" target="_blank" rel="noopener">${esc(U.fone(c.telefone))}</a></td>
          <td>${c.plano ? `${esc(c.plano.planoNome)}${c.plano.ok ? '' : `<br><span class="chip st-faltou">${esc(c.plano.motivo)}</span>`}` : '—'}</td><td class="num">${c.agendamentos}</td><td class="num">${c.faltas}</td><td class="num">${U.dinheiro(c.gasto)}</td><td>${c.ultima ? fmtCurta(c.ultima) : '—'}</td>
          <td class="acoes"><button class="btn btn-sm" type="button" data-ver="${esc(c.id)}">Abrir</button></td></tr>`).join('')}</tbody></table>`
        : `<p class="vazio">${L.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda. Eles aparecem aqui quando se cadastram no site ou quando você agenda pelo balcão.'}</p>`}`;
    };
    const carregar = () => seguro(async () => { L = await Api.admin.clientes(); desenha(); });
    $('#cli-busca').oninput = e => { A.cf.busca = e.target.value; desenha(); };
    $('#cli-filtro').onchange = e => { A.cf.filtro = e.target.value; desenha(); };
    $('#novo-cli').onclick = () => modalEditarCliente(null, carregar);
    m.onclick = e => { const v = e.target.closest('[data-ver]'); if (v) modalCliente(v.dataset.ver, carregar); };
    carregar();
  }
  function modalEditarCliente(c, depois) {
    modal({
      titulo: c ? 'Editar cliente' : 'Novo cliente',
      corpo: `<div class="campos"><label>Nome<input name="nome" maxlength="80" value="${esc(c ? c.nome : '')}" required></label>
        <label>WhatsApp<input name="tel" type="tel" inputmode="tel" value="${esc(c ? U.fone(c.telefone) : '')}" placeholder="(00) 00000-0000" required></label>
        <label class="full">E-mail <i>(é com ele que o cliente entra no site)</i><input name="email" type="email" maxlength="120" value="${esc(c ? c.email : '')}"></label>
        <label class="full">Observação interna<input name="obs" maxlength="300" value="${esc(c ? c.obs || '' : '')}" placeholder="Ex.: prefere máquina 2 nas laterais"></label>
        ${c ? `<label class="check full"><input type="checkbox" name="ativo"${c.ativo ? ' checked' : ''}> Ativo — pode entrar no site e agendar</label>` : ''}</div>`,
      aoAbrir: f => f.tel.addEventListener('input', () => { f.tel.value = U.fone(f.tel.value); }),
      async aoEnviar(f) {
        const r = await Api.admin.salvarCliente({ id: c ? c.id : undefined, nome: f.nome.value, telefone: U.soDigitos(f.tel.value), email: f.email.value.trim(), obs: f.obs.value, ativo: f.ativo ? f.ativo.checked : true });
        toast('Cliente salvo.'); depois(r);
      },
    });
  }
  async function modalCliente(id, depois) {
    let D;
    try { D = await Api.admin.cliente(id); } catch (e) { if (e.auth) return telaLogin(); return toast(e.message, 'erro'); }
    const c = D.cliente, s = D.situacao, as = D.assinaturas.find(x => x.status === 'ativa');
    const barra = k => { if (!s || !s.ok || s.limite[k] === 0) return ''; const lim = s.limite[k], u = s.usado[k] || 0; return `<div class="cred"><span>${k === 'cabelo' ? 'Cabelo' : 'Barba'}</span><b>${lim === null ? `${u} usado(s) · ilimitado` : `${Math.max(0, lim - u)} de ${lim} restantes`}</b>${lim === null ? '' : `<i><em style="width:${Math.max(0, 100 - u / lim * 100)}%"></em></i>`}</div>`; };
    const proximos = D.agendamentos.filter(a => a.status === 'confirmado' && a.data >= U.hojeISO()).reverse();
    const hist = D.agendamentos.filter(a => !proximos.includes(a)).slice(0, 12);
    const md = modal({
      titulo: 'Cliente', botao: '', fechar: 'Fechar', largo: true,
      corpo: `<div class="det-topo"><div><h4>${esc(c.nome)}${c.ativo ? '' : ' <span class="chip st-cancelado">Inativo</span>'}</h4>
          <a href="${esc(waLink(c.telefone, `Olá, ${c.nome.split(' ')[0]}! `))}" target="_blank" rel="noopener">${esc(U.fone(c.telefone))} · WhatsApp</a>${c.email ? ` · ${esc(c.email)}` : ''}
          <p class="ajuda">Cliente desde ${c.criadoEm ? fmtCurta(c.criadoEm.slice(0, 10)) : '—'} · ${c.origem === 'site' ? 'cadastro pelo site' : 'cadastro no balcão'}${c.obs ? ' · ' + esc(c.obs) : ''}</p></div>
          <div class="det-acoes"><button type="button" class="btn btn-sm" data-c="agendar">Agendar</button><button type="button" class="btn btn-sec btn-sm" data-c="editar">Editar</button></div></div>
        <h4>Plano</h4>
        ${as ? `<div class="plano-card"><div><b>${esc(as.planoNome)}</b> · ${U.dinheiro(as.valor)}/mês · ${COB[as.cobranca]}<br><small>desde ${fmtCurta(as.inicio)}${as.cobranca === 'mensal' ? ' · pago até ' + fmtCurta(as.pagoAte) : ''}</small></div>
            ${s && s.ok ? `<p class="ajuda">Ciclo ${fmtCurta(s.ciclo.ini)} a ${fmtCurta(s.ciclo.fim)}</p>${barra('cabelo')}${barra('barba')}` : `<div class="plano-box off"><span>${esc(s ? s.motivo : '')}</span></div>`}
            <div class="det-acoes">${as.cobranca === 'mensal' ? '<button type="button" class="btn btn-sm" data-c="renovar">Receber e renovar mês</button>' : ''}<button type="button" class="btn btn-sec btn-sm" data-c="trocar">Trocar plano</button><button type="button" class="btn btn-sec btn-sm perigo" data-c="cancelar">Cancelar plano</button></div></div>`
          : `<p class="vazio">Sem plano. <button type="button" class="btn btn-sm" data-c="assinar">Colocar em um plano</button></p>`}
        ${D.cobrancas.length ? `<h4>Mensalidades</h4><table class="tabela stack"><thead><tr><th>Vencimento</th><th>Plano</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
          ${D.cobrancas.slice(0, 12).map(x => `<tr><td>${fmtCurta(x.vencimento)}</td><td>${esc(x.planoNome)}</td><td class="num">${U.dinheiro(x.valor)}</td><td>${chipCobranca(x)}</td><td class="acoes">${x.status === 'pendente' ? `<button type="button" class="btn btn-sm" data-receber="${esc(x.id)}">Receber</button>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
        <h4>Próximos horários</h4>${proximos.length ? `<ul class="lista-ag">${proximos.map(a => `<li><div><b>${fmtCurta(a.data)} · ${U.toHora(a.inicio)}</b><span>${esc(a.servicosNome)} com ${esc(a.barbeiroNome)}${a.plano ? ' · plano' : ''}</span></div></li>`).join('')}</ul>` : '<p class="vazio">Nenhum.</p>'}
        ${hist.length ? `<h4>Histórico</h4><ul class="lista-ag hist">${hist.map(a => `<li><div><b>${fmtCurta(a.data)} · ${U.toHora(a.inicio)}</b><span>${esc(a.servicosNome)} · ${esc(a.barbeiroNome)}</span></div>${chip(a)}</li>`).join('')}</ul>` : ''}
        <p><button type="button" class="link perigo" data-c="excluir">Excluir cliente</button></p>`,
    });
    const reabrir = () => { md.fechar(); depois(); modalCliente(id, depois); };
    md.el.addEventListener('click', e => {
      const r = e.target.closest('[data-receber]');
      if (r) return modalReceber(D.cobrancas.find(x => x.id === r.dataset.receber), reabrir);
      const b = e.target.closest('[data-c]'); if (!b) return;
      const ac = b.dataset.c;
      if (ac === 'editar') return modalEditarCliente(c, reabrir);
      if (ac === 'agendar') { md.fechar(); return novoAgAdmin({ cliente: { ...c, plano: as ? { planoNome: as.planoNome } : null } }); }
      if (ac === 'assinar' || ac === 'trocar') return modalAssinar(c, as, reabrir);
      if (ac === 'renovar') return modalRenovar(as, reabrir);
      if (ac === 'cancelar') return confirmar(`Cancelar o plano ${as.planoNome} de ${c.nome}? Mensalidades em aberto também são canceladas. Horários já marcados continuam.`, 'Cancelar plano').then(ok => ok && seguro(async () => { await Api.admin.cancelarAssinatura(as.id); toast('Plano cancelado.'); reabrir(); }));
      if (ac === 'excluir') return confirmar(`Excluir ${c.nome}? O plano é cancelado; o histórico de atendimentos continua no financeiro.`).then(ok => ok && seguro(async () => { await Api.admin.excluirCliente(c.id); toast('Cliente excluído.'); md.fechar(); depois(); }));
    });
  }
  function descPlano(p) {
    const cr = p.creditos;
    return [cr.cabeloIlimitado ? 'cabelo ilimitado' : cr.cabelo ? cr.cabelo + ' corte(s)' : '', cr.barbaIlimitado ? 'barba ilimitada' : cr.barba ? cr.barba + ' barba(s)' : ''].filter(Boolean).join(' + ');
  }
  function modalAssinar(c, atual, depois) {
    const pls = A.D.planos.filter(p => p.ativo);
    if (!pls.length) return toast('Cadastre um plano na aba Planos primeiro.', 'erro');
    modal({
      titulo: atual ? 'Trocar plano' : 'Colocar no plano', botao: atual ? 'Trocar' : 'Assinar',
      corpo: `<p class="mf-resumo"><b>${esc(c.nome)}</b>${atual ? `<br>Plano atual: ${esc(atual.planoNome)} (será cancelado)` : ''}</p>
        <div class="campos"><label class="full">Plano<select name="plano">${pls.map(p => `<option value="${esc(p.id)}">${esc(p.nome)} · ${U.dinheiro(p.valor)}/mês</option>`).join('')}</select></label>
        <label>Começa em<input type="date" name="inicio" value="${U.hojeISO()}"></label>
        <label>1ª mensalidade<select name="pago"><option value="1">Já recebida</option><option value="">Em aberto</option></select></label>
        <label class="so-pago">Forma<select name="forma">${Object.entries(U.FORMAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label></div>
        <p class="ajuda" id="as-desc"></p>`,
      aoAbrir(f) {
        const d = () => { const p = pls.find(x => x.id === f.plano.value); $('#as-desc', f).textContent = `Inclui por mês: ${descPlano(p)}. ${p.cobranca === 'recorrente' ? 'Recorrente: a mensalidade é gerada todo mês no mesmo dia.' : 'Mensal: vale 1 mês; para continuar, use "Receber e renovar mês".'}`; $$('.so-pago', f).forEach(l => (l.hidden = !f.pago.value)); };
        f.addEventListener('change', d); d();
      },
      async aoEnviar(f) { await Api.admin.assinar({ clienteId: c.id, planoId: f.plano.value, inicio: f.inicio.value, pago: !!f.pago.value, forma: f.forma.value }); toast('Plano ativado.'); depois(); },
    });
  }
  function modalRenovar(as, depois) {
    modal({
      titulo: 'Receber e renovar', botao: 'Confirmar',
      corpo: `<p class="mf-resumo"><b>${esc(as.clienteNome)}</b><br>${esc(as.planoNome)} · ${U.dinheiro(as.valor)}</p>
        <div class="campos"><label>Forma<select name="forma">${Object.entries(U.FORMAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label></div>
        <p class="ajuda">Se ainda está no prazo, o novo mês começa logo depois do atual (pago até ${fmtCurta(as.pagoAte)}). Se já venceu, começa hoje.</p>`,
      async aoEnviar(f) { const r = await Api.admin.renovar(as.id, { forma: f.forma.value }); toast('Renovado até ' + fmtCurta(r.assinatura.pagoAte) + '.'); depois(); },
    });
  }

  // ------------------------------------------------------------ planos
  function abaPlanos() {
    const m = $('#adm-main');
    m.innerHTML = `<div class="barra"><h2>Planos de assinatura</h2><button class="btn" id="novo-pl" type="button">+ Novo plano</button></div>
      <p class="ajuda"><b>Recorrente:</b> a mensalidade é gerada sozinha todo mês; se atrasar além da tolerância, o plano fica suspenso até receber. <b>Mensal:</b> vale um mês por vez — o cliente paga e você renova. Nos dois, o cliente sempre agenda e cada horário desconta os créditos (cortes e barbas). Para colocar alguém num plano, vá em Clientes → Abrir.</p>
      <div id="pl-cont"><p class="carregando">Carregando…</p></div>`;
    $('#novo-pl').onclick = () => modalPlano(null);
    seguro(async () => {
      const cls = await Api.admin.clientes();
      const box = $('#pl-cont'); if (!box) return;
      const n = id => cls.filter(c => c.plano && c.plano.planoId === id).length;
      const pls = A.D.planos;
      box.innerHTML = pls.length ? `<div class="planos-grade">${pls.map(p => { const cr = p.creditos; return `<article class="card plano${p.ativo ? '' : ' inativo'}">
          <h3>${esc(p.nome)}</h3><p class="preco">${U.dinheiro(p.valor)}<small>/mês</small></p>
          <ul><li>${cr.cabeloIlimitado ? 'Cabelo ilimitado' : cr.cabelo ? cr.cabelo + ' corte(s) de cabelo' : 'Sem cabelo'}</li><li>${cr.barbaIlimitado ? 'Barba ilimitada' : cr.barba ? cr.barba + ' barba(s)' : 'Sem barba'}</li><li>${COB[p.cobranca]}</li></ul>
          ${p.descricao ? `<p class="ajuda">${esc(p.descricao)}</p>` : ''}
          <p class="assin"><b>${n(p.id)}</b> assinante(s)${p.ativo ? '' : ' · desativado'}</p>
          <div class="det-acoes"><button class="btn btn-sec btn-sm" data-ed="${esc(p.id)}" type="button">Editar</button><button class="btn btn-sec btn-sm perigo" data-ex="${esc(p.id)}" type="button">Excluir</button></div></article>`; }).join('')}</div>`
        : '<p class="vazio">Nenhum plano ainda. Exemplos: "Plano Corte" — R$ 99/mês, 4 cortes; "Plano Completo" — R$ 179/mês, 4 cortes + 4 barbas.</p>';
    });
    m.onclick = e => {
      const ed = e.target.closest('[data-ed]'), ex = e.target.closest('[data-ex]');
      if (ed) modalPlano(A.D.planos.find(p => p.id === ed.dataset.ed));
      if (ex) confirmar('Excluir este plano?').then(ok => ok && seguro(async () => { await Api.admin.excluirPlano(ex.dataset.ex); await recarregar(); toast('Plano excluído.'); abaPlanos(); }));
    };
  }
  function modalPlano(p0) {
    const p = p0 || { nome: '', descricao: '', valor: '', cobranca: 'recorrente', creditos: { cabelo: 4, barba: 0 }, ativo: true };
    const cr = p.creditos;
    modal({
      titulo: p0 ? 'Editar plano' : 'Novo plano',
      corpo: `<div class="campos"><label>Nome<input name="nome" maxlength="60" value="${esc(p.nome)}" required placeholder="Ex.: Plano Completo"></label>
        <label>Valor mensal (R$)<input name="valor" type="number" min="1" step="0.01" inputmode="decimal" value="${p.valor}" required></label>
        <label class="full">Cobrança<select name="cobranca"><option value="recorrente"${p.cobranca === 'recorrente' ? ' selected' : ''}>Recorrente — gera mensalidade todo mês</option><option value="mensal"${p.cobranca === 'mensal' ? ' selected' : ''}>Mensal — vale 1 mês, renova quando pagar</option></select></label>
        <label>Cortes de cabelo por mês<input name="cabelo" type="number" min="0" max="99" value="${cr.cabelo || 0}"></label>
        <label class="check"><input type="checkbox" name="cabeloIl"${cr.cabeloIlimitado ? ' checked' : ''}> Cabelo ilimitado</label>
        <label>Barbas por mês<input name="barba" type="number" min="0" max="99" value="${cr.barba || 0}"></label>
        <label class="check"><input type="checkbox" name="barbaIl"${cr.barbaIlimitado ? ' checked' : ''}> Barba ilimitada</label>
        <label class="full">Descrição <i>(opcional)</i><input name="descricao" maxlength="200" value="${esc(p.descricao || '')}"></label>
        <label class="check full"><input type="checkbox" name="ativo"${p.ativo ? ' checked' : ''}> Ativo — disponível para novos assinantes</label></div>
        <p class="ajuda">"Corte + barba" gasta 1 de cada. Quais serviços contam como cabelo ou barba você define na aba Serviços. Mudar o plano vale para novos assinantes; quem já assina mantém as condições de quando entrou.</p>`,
      async aoEnviar(f) {
        await Api.admin.salvarPlano({ id: p0 ? p0.id : undefined, ordem: p0 ? p0.ordem : A.D.planos.length, nome: f.nome.value, valor: Number(f.valor.value), cobranca: f.cobranca.value, descricao: f.descricao.value, ativo: f.ativo.checked,
          creditos: { cabelo: Number(f.cabelo.value) || 0, barba: Number(f.barba.value) || 0, cabeloIlimitado: f.cabeloIl.checked, barbaIlimitado: f.barbaIl.checked } });
        await recarregar(); toast('Plano salvo.'); abaPlanos();
      },
    });
  }

  // =================================================== PÁGINA INICIAL (sem barbearia no endereço)
  function telaInicial() {
    const ult = Api.ultimaLoja();
    // aberto como app instalado: volta direto para a última barbearia usada
    if (ult && window.matchMedia && matchMedia('(display-mode: standalone)').matches) { location.replace(Api.linkLoja(ult, location.hash)); return; }
    document.title = 'Acessar barbearia';
    app.innerHTML = `<div class="login"><form class="card login-card" id="acesso" novalidate>
      <div class="login-marca"><span class="logo logo-vazia">${poste()}</span></div>
      <h1>Acessar barbearia</h1>
      <label>Código da barbearia<input name="codigo" autocapitalize="none" autocomplete="organization" maxlength="40" placeholder="ex.: barbearia-do-ze" value="${esc(ult)}" required></label>
      <div class="seg-tipo"><label class="pill"><input type="radio" name="area" value="" checked><span>Site / agendar</span></label><label class="pill"><input type="radio" name="area" value="#admin"><span>Administrador</span></label><label class="pill"><input type="radio" name="area" value="#barbeiro"><span>Barbeiro</span></label></div>
      <button class="btn btn-g" type="submit">Continuar</button>
      <p class="ajuda">O código é o final do link da barbearia. Ex.: em <b>${esc(location.host || 'site')}/barbearia-do-ze</b>, o código é <b>barbearia-do-ze</b>.</p></form></div>`;
    const f = $('#acesso');
    f.addEventListener('submit', e => {
      e.preventDefault();
      const c = f.codigo.value.trim().toLowerCase().replace(/^.*\//, '');
      if (!/^[a-z0-9-]{3,40}$/.test(c)) { toast('Digite o código da barbearia.', 'erro'); return; }
      location.href = Api.linkLoja(c, f.querySelector('input[name=area]:checked').value);
    });
  }

  // =================================================== PAINEL DO DONO (/dono)
  const DN = { lojas: [], busca: '', filtro: '' };
  function abrirDono() {
    document.title = 'Painel do dono';
    document.body.classList.remove(...Object.keys(U.MODULOS).map(k => 'sem-' + k));
    if (!Api.dono.sessao()) return loginDono();
    app.innerHTML = `<div class="adm"><header class="adm-topo"><div class="wrap topo-in">
        <span class="marca"><span class="logo logo-vazia">${poste()}</span><span>Painel do dono</span></span>
        <div class="adm-acoes"><button class="btn btn-sec btn-sm" id="dn-sair" type="button">Sair</button></div></div></header>
      ${Api.demo ? '<p class="faixa-demo">Modo demonstração — os dados ficam só neste navegador.</p>' : ''}
      <p class="faixa-demo faixa-alerta" id="dn-aviso" hidden></p>
      <main class="wrap adm-main" id="dn-main"><p class="carregando">Carregando…</p></main></div>`;
    $('#dn-sair').onclick = () => { Api.dono.sair(); loginDono(); };
    if (DN.aviso && !Api.demo) { const a = $('#dn-aviso'); a.hidden = false; a.textContent = 'Segurança: a senha do painel do dono (ADMIN_PASSWORD) é fraca ou curta. Troque no Cloudflare por uma com 12+ caracteres, misturando letras, números e símbolos.'; }
    carregarDono();
  }
  function loginDono() {
    app.innerHTML = `<div class="login"><form class="card login-card" id="dn-login" novalidate>
      <div class="login-marca"><span class="logo logo-vazia">${poste()}</span></div>
      <h1>Painel do dono</h1>
      <label>Senha<input type="password" name="senha" autocomplete="current-password" maxlength="100" required></label>
      <button class="btn btn-g" type="submit">Entrar</button>
      ${Api.demo ? '<p class="ajuda">Demonstração: a senha é <b>admin</b>.</p>' : '<p class="ajuda">É a senha do secret ADMIN_PASSWORD no Worker.</p>'}</form></div>`;
    const f = $('#dn-login'); f.senha.focus();
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try { const r = await Api.dono.login(f.senha.value); DN.aviso = r.aviso; abrirDono(); } catch (err) { toast(err.message, 'erro'); f.senha.select(); }
      b.disabled = false;
    });
  }
  async function carregarDono() {
    try { DN.lojas = await Api.dono.lojas(); }
    catch (e) { if (e.auth) return loginDono(); $('#dn-main').innerHTML = `<p class="vazio">${esc(e.message)}</p>`; return; }
    renderDono();
  }
  const nomePacote = k => (U.PACOTES[k] || { nome: 'Personalizado' }).nome;
  function renderDono() {
    const m = $('#dn-main'); if (!m) return;
    const L = DN.lojas, q = DN.busca.toLowerCase().trim();
    const l = L.filter(x => (!q || x.nome.toLowerCase().includes(q) || x.slug.includes(q) || (x.responsavel || '').toLowerCase().includes(q) || (x.cidade || '').toLowerCase().includes(q)) && (!DN.filtro || x.status === DN.filtro));
    const ativas = L.filter(x => x.status === 'ativa');
    m.innerHTML = `<div class="barra"><h2>Barbearias</h2><button class="btn" id="dn-nova" type="button">+ Nova barbearia</button></div>
      <div class="kpis"><div><span>Barbearias ativas</span><b>${ativas.length}</b></div><div><span>Bloqueadas</span><b class="${L.length - ativas.length ? 'deve' : ''}">${L.length - ativas.length}</b></div>
        <div><span>Mensalidades (ativas)</span><b>${U.dinheiro(U.soma(ativas.map(x => x.mensalidade || 0)))}</b></div><div><span>Agendamentos em 30 dias</span><b>${U.soma(L.map(x => x.uso.agendamentos30))}</b></div></div>
      <div class="filtros"><input type="search" id="dn-busca" placeholder="Buscar por nome, código, responsável ou cidade" value="${esc(DN.busca)}" aria-label="Buscar">
        <select id="dn-filtro" aria-label="Situação"><option value="">Todas</option><option value="ativa"${DN.filtro === 'ativa' ? ' selected' : ''}>Ativas</option><option value="bloqueada"${DN.filtro === 'bloqueada' ? ' selected' : ''}>Bloqueadas</option></select></div>
      ${l.length ? `<div class="lojas-grade">${l.map(x => `<article class="card loja${x.status === 'bloqueada' ? ' bloqueada' : ''}">
          <div class="loja-topo"><div><h3>${esc(x.nome)}</h3><a class="loja-link" href="${esc(Api.linkLoja(x.slug))}" target="_blank" rel="noopener">/${esc(x.slug)}</a></div>
            <span class="chip ${x.status === 'ativa' ? 'ok' : 'st-faltou'}">${x.status === 'ativa' ? 'Ativa' : 'Bloqueada'}</span></div>
          ${x.status === 'bloqueada' && x.motivoBloqueio ? `<p class="aviso">${esc(x.motivoBloqueio)}</p>` : ''}
          <p class="ajuda">Pacote <b>${esc(nomePacote(x.pacote))}</b>${x.mensalidade ? ` · ${U.dinheiro(x.mensalidade)}/mês${x.vencimentoDia ? ' (dia ' + x.vencimentoDia + ')' : ''}` : ''}${x.responsavel ? ` · ${esc(x.responsavel)}` : ''}${x.cidade ? ` · ${esc(x.cidade)}` : ''}</p>
          <div class="mods">${Object.entries(U.MODULOS).map(([k, n]) => `<span class="mod ${x.modulos[k] ? 'on' : 'off'}" title="${esc(n)}">${x.modulos[k] ? '✓' : '✕'} ${esc(n.split(' (')[0].split(',')[0])}</span>`).join('')}</div>
          <p class="uso">${x.uso.agendamentos30} agend. em 30 dias · ${x.uso.barbeiros} barbeiro(s) · ${x.uso.clientes} cliente(s)${x.uso.ultimoAgendamento ? ' · último ' + fmtCurta(x.uso.ultimoAgendamento.slice(0, 10)) : ''}</p>
          <div class="det-acoes"><button class="btn btn-sm" type="button" data-dn="editar" data-id="${esc(x.id)}">Editar</button>
            <button class="btn btn-sec btn-sm" type="button" data-dn="suporte" data-id="${esc(x.id)}">Suporte</button>
            <button class="btn btn-sec btn-sm" type="button" data-dn="acesso" data-id="${esc(x.id)}">Acesso do admin</button>
            <button class="btn btn-sec btn-sm" type="button" data-dn="copiar" data-id="${esc(x.id)}">Copiar link</button></div></article>`).join('')}</div>`
      : `<p class="vazio">${L.length ? 'Nenhuma barbearia encontrada.' : 'Nenhuma barbearia ainda.'}</p>`}
      <p class="ajuda">Aqui você vê só gestão e uso. Os dados dos clientes de cada barbearia (nomes, telefones, valores) ficam só no painel dela.</p>`;
    $('#dn-busca').oninput = e => { DN.busca = e.target.value; const pos = e.target.selectionStart; renderDono(); const i = $('#dn-busca'); i.focus(); i.setSelectionRange(pos, pos); };
    $('#dn-filtro').onchange = e => { DN.filtro = e.target.value; renderDono(); };
    $('#dn-nova').onclick = () => modalLoja(null);
    m.onclick = e => {
      const b = e.target.closest('[data-dn]'); if (!b) return;
      const x = DN.lojas.find(y => y.id === b.dataset.id);
      if (b.dataset.dn === 'editar') modalLoja(x);
      if (b.dataset.dn === 'suporte') modalSuporte(x);
      if (b.dataset.dn === 'acesso') modalAcessoLoja(x);
      if (b.dataset.dn === 'copiar') { const link = Api.linkLoja(x.slug); (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copiado: ' + link), () => toast(link)); }
    };
  }
  const slugDe = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  function modalLoja(x) {
    const l = x || { nome: '', slug: '', pacote: 'completo', modulos: Object.fromEntries(U.PACOTES.completo.modulos.map(k => [k, true])), status: 'ativa', responsavel: '', telefone: '', email: '', cidade: '', mensalidade: '', vencimentoDia: '', obs: '' };
    modal({
      titulo: x ? 'Editar barbearia' : 'Nova barbearia', largo: true, botao: x ? 'Salvar' : 'Cadastrar',
      corpo: `<div class="campos">
        <label>Nome da barbearia<input name="nome" maxlength="80" value="${esc(l.nome)}" required></label>
        <label>Código / link<input name="slug" maxlength="40" autocapitalize="none" value="${esc(l.slug)}" placeholder="barbearia-do-ze" required></label>
        <p class="ajuda full" id="lj-link"></p>
        <label class="full">Pacote<select name="pacote">${Object.entries(U.PACOTES).map(([k, p]) => `<option value="${k}"${l.pacote === k ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}<option value="personalizado"${!U.PACOTES[l.pacote] ? ' selected' : ''}>Personalizado</option></select></label>
        <fieldset class="full mods-edit"><legend>Módulos liberados <i>(agenda, serviços, barbeiros e site sempre fazem parte)</i></legend>
          ${Object.entries(U.MODULOS).map(([k, n]) => `<label class="check"><input type="checkbox" name="mod_${k}"${l.modulos[k] ? ' checked' : ''}> ${esc(n)}</label>`).join('')}</fieldset>
        <label>Situação<select name="status"><option value="ativa"${l.status === 'ativa' ? ' selected' : ''}>Ativa</option><option value="bloqueada"${l.status === 'bloqueada' ? ' selected' : ''}>Bloqueada (site e painel fora do ar)</option></select></label>
        <label class="so-bloq">Motivo do bloqueio<input name="motivo" maxlength="200" value="${esc(l.motivoBloqueio || '')}" placeholder="Ex.: mensalidade atrasada"></label>
        <label>Responsável<input name="responsavel" maxlength="80" value="${esc(l.responsavel)}"></label>
        <label>WhatsApp do responsável<input name="telefone" type="tel" value="${esc(U.fone(l.telefone || ''))}"></label>
        <label>E-mail<input name="email" type="email" maxlength="120" value="${esc(l.email)}"></label>
        <label>Cidade<input name="cidade" maxlength="60" value="${esc(l.cidade || '')}"></label>
        <label>Mensalidade que ela paga (R$)<input name="mensalidade" type="number" min="0" step="0.01" inputmode="decimal" value="${l.mensalidade || ''}"></label>
        <label>Dia do vencimento<input name="venc" type="number" min="1" max="28" value="${l.vencimentoDia || ''}"></label>
        <label class="full">Observações internas<textarea name="obs" rows="3" maxlength="1000">${esc(l.obs || '')}</textarea></label>
        ${x ? '' : `<fieldset class="full"><legend>Acesso do administrador da barbearia</legend><div class="campos">
          <label>Usuário<input name="usuario" maxlength="30" autocapitalize="none" autocomplete="off" required></label>
          <label>Senha inicial<input name="senha" type="text" minlength="8" maxlength="100" autocomplete="off" required></label></div>
          <p class="ajuda">Mande para o dono da barbearia por um canal seguro. Ele entra em <b>/código#admin</b>.</p></fieldset>`}
      </div>`,
      aoAbrir(f) {
        let slugManual = !!x;
        const link = () => { $('#lj-link', f).textContent = f.slug.value ? 'Link: ' + Api.linkLoja(f.slug.value) : ''; };
        f.nome.addEventListener('input', () => { if (!slugManual) { f.slug.value = slugDe(f.nome.value); link(); } });
        f.slug.addEventListener('input', () => { slugManual = true; f.slug.value = slugDe(f.slug.value) || f.slug.value.toLowerCase(); link(); });
        f.pacote.addEventListener('change', () => { const p = U.PACOTES[f.pacote.value]; if (p) Object.keys(U.MODULOS).forEach(k => { f['mod_' + k].checked = p.modulos.includes(k); }); });
        f.addEventListener('change', e => { if (e.target.name && e.target.name.startsWith('mod_')) { const sel = Object.keys(U.MODULOS).filter(k => f['mod_' + k].checked); const ig = Object.entries(U.PACOTES).find(([, p]) => p.modulos.length === sel.length && p.modulos.every(k => sel.includes(k))); f.pacote.value = ig ? ig[0] : 'personalizado'; } });
        const bq = () => { $$('.so-bloq', f).forEach(el => (el.hidden = f.status.value !== 'bloqueada')); };
        f.status.addEventListener('change', bq); bq();
        f.telefone.addEventListener('input', () => { f.telefone.value = U.fone(f.telefone.value); });
        link();
      },
      async aoEnviar(f) {
        if (x && x.slug !== f.slug.value && !(await confirmar(`Mudar o link de /${x.slug} para /${f.slug.value}? O link antigo para de funcionar e quem salvou o site como app precisa abrir o novo.`, 'Mudar link', false))) return false;
        const r = await Api.dono.salvar({
          id: x ? x.id : undefined, nome: f.nome.value, slug: f.slug.value, pacote: f.pacote.value, status: f.status.value, motivoBloqueio: f.motivo.value,
          modulos: Object.fromEntries(Object.keys(U.MODULOS).map(k => [k, f['mod_' + k].checked])),
          responsavel: f.responsavel.value, telefone: U.soDigitos(f.telefone.value), email: f.email.value, cidade: f.cidade.value,
          mensalidade: Number(f.mensalidade.value) || 0, vencimentoDia: Number(f.venc.value) || 0, obs: f.obs.value,
          ...(x ? {} : { usuario: f.usuario.value, senha: f.senha.value }),
        });
        toast(x ? 'Barbearia salva.' : `Barbearia cadastrada: ${Api.linkLoja(r.slug)}`);
        carregarDono();
      },
    });
  }
  function modalAcessoLoja(x) {
    modal({
      titulo: 'Acesso do administrador', botao: 'Redefinir acesso',
      corpo: `<p class="mf-resumo"><b>${esc(x.nome)}</b><br>Usuário atual: <b>${esc(x.adminUsuario || '—')}</b></p>
        <div class="campos"><label>Usuário<input name="usuario" maxlength="30" autocapitalize="none" autocomplete="off" value="${esc(x.adminUsuario || '')}" required></label>
        <label>Nova senha<input name="senha" type="text" minlength="8" maxlength="100" autocomplete="off" required></label></div>
        <p class="ajuda">Quem estiver conectado no painel dessa barbearia é desconectado. Fica registrado no histórico de suporte.</p>`,
      async aoEnviar(f) { await Api.dono.acesso(x.id, { usuario: f.usuario.value, senha: f.senha.value }); toast('Acesso redefinido.'); carregarDono(); },
    });
  }
  async function modalSuporte(x) {
    let lista = [];
    try { lista = await Api.dono.suporte(x.id); } catch (e) { if (e.auth) return loginDono(); return toast(e.message, 'erro'); }
    const TIPOS = { duvida: 'Dúvida', problema: 'Problema', pedido: 'Pedido', cobranca: 'Cobrança', outro: 'Outro', sistema: 'Sistema' };
    modal({
      titulo: 'Suporte — ' + x.nome, largo: true, botao: 'Registrar',
      corpo: `<div class="campos"><label>Tipo<select name="tipo">${Object.entries(TIPOS).filter(([k]) => k !== 'sistema').map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="full">O que aconteceu / o que foi feito<textarea name="texto" rows="3" maxlength="2000" required></textarea></label></div>
        <h4>Histórico</h4>${lista.length ? `<ul class="lista-ag hist">${lista.map(s => `<li><div><b>${fmtCurta(s.criadoEm.slice(0, 10))} · ${TIPOS[s.tipo] || esc(s.tipo)}</b><span>${esc(s.texto)}</span></div></li>`).join('')}</ul>` : '<p class="vazio">Nada registrado ainda.</p>'}`,
      async aoEnviar(f) { await Api.dono.registrar(x.id, { tipo: f.tipo.value, texto: f.texto.value }); toast('Registrado.'); modalSuporte(x); },
    });
  }

  // ------------------------------------------------------------ rotas
  function rota() {
    app.removeEventListener('click', cliqueSite);
    $$('.modal-fundo').forEach(m => m.remove()); document.body.classList.remove('sem-rolagem');
    window.scrollTo(0, 0);
    if (Api.ehDono) return abrirDono();
    if (!Api.loja) return telaInicial();
    if (location.hash === '#planos') { trocarManifesto('site'); return abrirPlanosSite(); }
    if (location.hash === '#admin') { trocarManifesto('admin'); abrirAdmin(); }
    else if (location.hash === '#conta') { trocarManifesto('site'); abrirConta(); }
    else if (location.hash === '#barbeiro') { trocarManifesto('barbeiro'); abrirBarbeiro(); }
    else { trocarManifesto('site'); abrirSite(); }
  }

  // rótulos das tabelas no celular
  const rotulos = new MutationObserver(() => {
    for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
      let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      const t = c.closest('table'); c.dataset.l = (t.tHead && t.tHead.rows[0].cells[i] ? t.tHead.rows[0].cells[i].textContent : '');
    }
  });
  rotulos.observe(document.body, { childList: true, subtree: true });

  window.addEventListener('hashchange', rota);
  rota();
}
