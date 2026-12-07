// Centro do mapa: Xanxerê - SC
const XANXERE = [-26.8776, -52.4033];

const map = L.map('map', { zoomControl: false }).setView(XANXERE, 13.5);
L.control.zoom({ position: 'bottomright' }).addTo(map);

// Botão "usar minha localização"
const ControleLocalizacao = L.Control.extend({
  options: { position: 'bottomright' },
  onAdd: function () {
    const btn = L.DomUtil.create('button', 'btn-geo');
    btn.type = 'button';
    btn.title = 'Usar minha localização';
    btn.setAttribute('aria-label', 'Usar minha localização');
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
    L.DomEvent.disableClickPropagation(btn);
    btn.addEventListener('click', localizarUsuario);
    return btn;
  }
});
map.addControl(new ControleLocalizacao());

let marcadorUsuario = null;
function localizarUsuario() {
  if (!navigator.geolocation) {
    alert('Seu navegador não suporta geolocalização.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      if (marcadorUsuario) map.removeLayer(marcadorUsuario);
      marcadorUsuario = L.circleMarker([latitude, longitude], {
        radius: 8, color: '#fff', weight: 3, fillColor: '#1A73E8', fillOpacity: 1
      }).addTo(map);
      map.setView([latitude, longitude], 15);
      posUsuario = { lat: latitude, lng: longitude };
      atualizarDistancias();
    },
    () => alert('Não foi possível obter sua localização. Verifique a permissão do navegador.')
  );
}

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
}).addTo(map);

// Cores por tipo de resíduo (mesma saturação/luminosidade, matizes espaçados)
const CORES = {
  pilhas: '#C4533E',
  medicamentos: '#2A8C80',
  oleo: '#B07A1E',
  eletronicos: '#6A5A9E',
  lampadas: '#3A739E'
};

// Ícones em linha (estilo lucide), não emoji — consistentes em qualquer aparelho
const ICONES = {
  pilhas: '<path d="M2 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z"/><path d="M22 11v2"/><path d="M6 10v4"/>',
  medicamentos: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  oleo: '<path d="M12 2.7 17.7 8.4a8 8 0 1 1-11.4 0Z"/>',
  eletronicos: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>',
  lampadas: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a6 6 0 0 0-4 10.5c.7.6 1.2 1.4 1.4 2.5h5.2c.2-1.1.7-1.9 1.4-2.5A6 6 0 0 0 12 2Z"/>'
};

function svgIcone(tipo, tamanho) {
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[tipo]}</svg>`;
}

const NOMES_TIPO = {
  pilhas: 'Pilhas e Baterias',
  medicamentos: 'Medicamentos',
  oleo: 'Óleo de Cozinha Usado',
  eletronicos: 'Resíduos Eletrônicos',
  lampadas: 'Lâmpadas Fluorescentes/Vapor'
};

// ---------- utilidades ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const getCookie = (n) => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';

async function api(url, { method = 'GET', json, form } = {}) {
  const opts = { method, headers: {}, credentials: 'same-origin' };
  if (method !== 'GET') opts.headers['X-CSRFToken'] = getCookie('csrftoken');
  if (json) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(json); }
  if (form) opts.body = form;
  try {
    const r = await fetch(url, opts);
    let data = null;
    try { data = await r.json(); } catch { /* sem corpo */ }
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { erro: 'Sem conexão com o servidor.' } };
  }
}

function dataBR(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

let posUsuario = null;

function distKm(p) {
  if (!posUsuario) return null;
  const R = 6371, rad = (x) => x * Math.PI / 180;
  const dLat = rad(p.lat - posUsuario.lat), dLng = rad(p.lng - posUsuario.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(posUsuario.lat)) * Math.cos(rad(p.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function fmtDist(km) {
  return km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : `${km.toFixed(1).replace('.', ',')} km`;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('visivel');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('visivel'), 3500);
}

// ---------- favoritos (guardados só neste navegador) ----------
const favoritos = new Set((() => {
  try { return JSON.parse(localStorage.getItem('eco-favoritos') || '[]'); } catch { return []; }
})());
function salvarFavoritos() {
  try { localStorage.setItem('eco-favoritos', JSON.stringify([...favoritos])); } catch { /* navegador sem armazenamento */ }
}
const ICO_CORACAO = '<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>';

// ---------- estado ----------
let admin = false;
let tipoAtivo = 'todos';
let statusAtivo = 'todos';
const PONTOS = [];
const registros = []; // { ponto, marker, li }
const camada = L.layerGroup().addTo(map);

const sidebar = document.getElementById('sidebar');
const lista = document.getElementById('lista-pontos');
const campoBusca = document.getElementById('busca');

const STATUS_NOME = { pendente: 'Pendente', aprovado: 'Aprovado', rejeitado: 'Rejeitado' };

// ---------- marcador, popup e item da lista ----------
const NOMES_CURTOS = {
  pilhas: 'Pilhas', medicamentos: 'Remédios', oleo: 'Óleo', eletronicos: 'Eletrônicos', lampadas: 'Lâmpadas'
};

// marcador em "pílula" com ícone + nome curto, no estilo dos preços do Booking
function iconePara(p) {
  const inativo = p.status && p.status !== 'aprovado' ? ' inativo' : '';
  return L.divIcon({
    className: 'pino-wrap',
    html: `<div class="pino${inativo}" style="--cor:${CORES[p.tipo]}">${svgIcone(p.tipo, 13)}${NOMES_CURTOS[p.tipo]}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 7],
    popupAnchor: [0, -34]
  });
}

function midiaHtml(p, classeWrap, classeIcone, classeImg, tam) {
  const cor = CORES[p.tipo];
  const icone = `<div class="${classeIcone}" style="background:${cor}17;color:${cor};">${svgIcone(p.tipo, tam)}</div>`;
  if (!p.imagem) return icone;
  return `<div class="${classeWrap}">${icone}<img class="${classeImg}" src="${esc(p.imagem)}" alt="${esc(p.nome)}" loading="lazy" onerror="this.remove()"></div>`;
}

function popupEl(p) {
  const cor = CORES[p.tipo];
  const rota = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const tel = p.telefone ? `<a href="tel:${esc(p.telefone.replace(/[^\d+]/g, ''))}">${esc(p.telefone)}</a>` : '';
  const linhas = [
    p.endereco && `<li><span>Endereço</span>${esc(p.endereco)}</li>`,
    p.horario && `<li><span>Horário</span>${esc(p.horario)}</li>`,
    tel && `<li><span>Telefone</span>${tel}</li>`,
    p.email && `<li><span>E-mail</span><a href="mailto:${esc(p.email)}">${esc(p.email)}</a></li>`,
    p.aceita && `<li><span>Aceita</span>${esc(p.aceita)}</li>`
  ].filter(Boolean).join('');
  const verificado = p.verificado_em ? `<p class="popup-verificado">Verificado em ${dataBR(p.verificado_em)}</p>` : '';
  const faixa = admin && p.status && p.status !== 'aprovado'
    ? `<div class="faixa-status faixa-${p.status}">${STATUS_NOME[p.status]} — não aparece para o público</div>` : '';
  const dup = admin && p.duplicado_de && p.duplicado_de.length
    ? `<div class="faixa-status faixa-rejeitado">Possível duplicado de: ${esc(p.duplicado_de.join(', '))}</div>` : '';

  const el = document.createElement('div');
  el.className = 'popup-card';
  el.innerHTML = `
    ${faixa}${dup}
    ${midiaHtml(p, 'midia-wrap', 'popup-media-icone', 'popup-media', 30)}
    <div class="popup-body">
      <span class="badge" style="background:${cor}17;color:${cor};">${NOMES_TIPO[p.tipo]}</span>
      <b>${esc(p.nome)}</b>
      <p class="popup-bairro">${esc(p.bairro)} · Xanxerê, SC${distKm(p) != null ? ` · <b class="dist-popup">a ${fmtDist(distKm(p))}</b>` : ''}</p>
      ${linhas ? `<ul class="popup-info">${linhas}</ul>` : ''}
      ${verificado}
      <a class="popup-rota" href="${rota}" target="_blank" rel="noopener">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
        Como chegar
      </a>
      <button type="button" class="popup-compartilhar">Compartilhar este ponto</button>
      <button type="button" class="popup-guia">Como descartar ${esc(NOMES_CURTOS[p.tipo].toLowerCase())}?</button>
      ${admin ? '<button type="button" class="popup-editar">Editar ponto</button>' : '<button type="button" class="popup-corrigir">Algo desatualizado? Sugerir correção</button><button type="button" class="popup-reportar">Reportar problema</button>'}
    </div>`;
  const bt = el.querySelector('.popup-editar');
  if (bt) bt.addEventListener('click', () => abrirEditor(p));
  el.querySelector('.popup-guia').addEventListener('click', () => abrirGuia(p.tipo));
  el.querySelector('.popup-compartilhar').addEventListener('click', () => compartilhar(p));
  const br = el.querySelector('.popup-reportar');
  if (br) br.addEventListener('click', () => abrirRelato(p));
  const bc = el.querySelector('.popup-corrigir');
  if (bc) bc.addEventListener('click', () => abrirCorrecao(p));
  return el;
}

function acaoBtn(classe, titulo, texto, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'acao ' + classe;
  b.title = titulo;
  b.setAttribute('aria-label', titulo);
  b.textContent = texto;
  b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  return b;
}

// foto do card: a do ponto ou, se não houver, a imagem padrão da categoria
const IMAGEM_PADRAO = (tipo) => `/static/mapa/imagens/${tipo}.jpg`;
const ICO_LOCAL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
const ICO_TEL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>';
const ICO_EMAIL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';

function itemListaEl(p, aoClicar) {
  const cor = CORES[p.tipo];
  const li = document.createElement('li');
  li.className = 'card-ponto';
  const foto = p.imagem || IMAGEM_PADRAO(p.tipo);
  const telLimpo = p.telefone ? p.telefone.replace(/[^\d+]/g, '') : '';
  const contatos = [
    p.endereco && `<span class="contato">${ICO_LOCAL}<span>${esc(p.endereco)}</span></span>`,
    p.telefone && `<a class="contato" href="tel:${esc(telLimpo)}">${ICO_TEL}<span>${esc(p.telefone)}</span></a>`,
    p.email && `<a class="contato" href="mailto:${esc(p.email)}">${ICO_EMAIL}<span>${esc(p.email)}</span></a>`,
  ].filter(Boolean).join('');
  li.innerHTML = `<div class="card-foto" style="background:${cor}17;">
      <img src="${esc(foto)}" alt="${esc(p.nome)}" loading="lazy" onerror="this.remove()">
      <button type="button" class="btn-fav${favoritos.has(p.id) ? ' ativo' : ''}" aria-label="Salvar nos favoritos" title="Salvar nos favoritos">${ICO_CORACAO}</button>
    </div>
    <div class="info">
      <b>${esc(p.nome)}</b>
      <span class="local">${esc(p.bairro)} · Xanxerê${distKm(p) != null ? ` · <span class="dist">a ${fmtDist(distKm(p))}</span>` : ''}</span>
      ${contatos ? `<div class="contatos">${contatos}</div>` : ''}
      ${p.aceita ? `<span class="aceita-card">✓ ${esc(p.aceita)}</span>` : ''}
      ${p.verificado_em ? `<span class="selo-verificado">Verificado em ${dataBR(p.verificado_em)}</span>` : ''}
      <span class="badge" style="background:${cor}17;color:${cor};">${NOMES_TIPO[p.tipo]}</span>
      ${admin && p.status !== 'aprovado' ? `<span class="badge-status badge-${p.status}">${STATUS_NOME[p.status]}</span>` : ''}
      ${admin && p.duplicado_de && p.duplicado_de.length ? `<span class="badge-status badge-duplicado" title="Perto de: ${esc(p.duplicado_de.join(', '))}">Possível duplicado</span>` : ''}
      <div class="card-links">
        <button type="button" class="card-link ver-mapa">Mostrar no mapa</button>
        <a class="card-link" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Como chegar</a>
      </div>
    </div>`;
  if (admin) {
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    if (p.status !== 'aprovado') acoes.appendChild(acaoBtn('aprovar', 'Aprovar', '✓', () => mudarStatus(p, 'aprovado')));
    if (p.status === 'pendente') acoes.appendChild(acaoBtn('rejeitar', 'Rejeitar', '✕', () => mudarStatus(p, 'rejeitado')));
    acoes.appendChild(acaoBtn('editar', 'Editar', '✎', () => abrirEditor(p)));
    li.appendChild(acoes);
  }
  li.querySelectorAll('a.contato, a.card-link').forEach(a => a.addEventListener('click', (e) => e.stopPropagation()));
  li.querySelector('.btn-fav').addEventListener('click', (e) => {
    e.stopPropagation();
    const ligado = !favoritos.has(p.id);
    ligado ? favoritos.add(p.id) : favoritos.delete(p.id);
    salvarFavoritos();
    e.currentTarget.classList.toggle('ativo', ligado);
    toast(ligado ? 'Salvo nos seus favoritos.' : 'Removido dos favoritos.');
    aplicarFiltros();
  });
  li.addEventListener('click', aoClicar);
  li.setAttribute('tabindex', '0');
  li.addEventListener('keydown', (e) => { if (e.key === 'Enter') aoClicar(); });
  lista.appendChild(li);
  return li;
}

function registrarPonto(p) {
  const marker = L.marker([p.lat, p.lng], { icon: iconePara(p) });
  marker.bindPopup(() => popupEl(p));
  marker.on('popupopen', (e) => {
    history.replaceState(null, '', `#ponto-${p.id}`);
    // a foto carrega depois e aumenta o popup: reposiciona para ele não ficar cortado
    const ajustar = () => { e.popup.update(); setTimeout(() => e.popup._adjustPan && e.popup._adjustPan(), 300); };
    ajustar();
    e.popup.getElement().querySelectorAll('img').forEach(img => img.addEventListener('load', ajustar, { once: true }));
  });
  marker.on('popupclose', () => history.replaceState(null, '', location.pathname + location.search));

  const li = itemListaEl(p, () => {
    map.setView([p.lat, p.lng], 17);
    marker.openPopup();
    sidebar.classList.remove('aberta');
  });
  const reg = { ponto: p, marker, li };
  registros.push(reg);

  // passar o mouse no card destaca o marcador, e vice-versa
  li.addEventListener('mouseenter', () => destacar(reg, true));
  li.addEventListener('mouseleave', () => destacar(reg, false));
  marker.on('mouseover', () => destacar(reg, true));
  marker.on('mouseout', () => destacar(reg, false));
}

function destacar({ marker, li }, ligado) {
  li.classList.toggle('destacado', ligado);
  const pino = marker.getElement() && marker.getElement().querySelector('.pino');
  if (pino) pino.classList.toggle('ativo', ligado);
  marker.setZIndexOffset(ligado ? 1000 : 0);
}

function limpar() {
  registros.forEach(({ marker, li }) => { camada.removeLayer(marker); li.remove(); });
  registros.length = 0;
  PONTOS.length = 0;
}

// tela de carregamento: depois de 3 s explica que o servidor gratuito está "acordando"
const telaCarregando = document.getElementById('carregando');
const timerDica = setTimeout(() => telaCarregando.classList.add('demorando'), 3000);
function esconderCarregando() {
  clearTimeout(timerDica);
  telaCarregando.classList.add('saindo');
  setTimeout(() => telaCarregando.remove(), 350);
}

async function carregar() {
  const r = await api(admin ? '/api/admin/pontos/' : '/api/pontos/');
  limpar();
  if (!r.ok) {
    mostrarVazio('<b>Não foi possível carregar os pontos.</b><span>Verifique a internet e recarregue a página.</span>');
    return;
  }
  r.data.forEach(p => { PONTOS.push(p); registrarPonto(p); });
  montarFiltros();
  ordenar();
  aplicarFiltros();
  carregarRelatos();
  carregarCorrecoes();
}

function topoDaLista() { sidebar.scrollTop = 0; }

// ---------- quando nenhum ponto aparece ----------
const caixaVazio = document.getElementById('vazio');
const caixaVazioMapa = document.getElementById('vazio-mapa');

function mostrarVazio(html) {
  [caixaVazio, caixaVazioMapa].forEach(el => { el.innerHTML = html; el.hidden = !html; });
}

function atualizarVazio(visiveis, termo) {
  if (visiveis > 0 || admin) { mostrarVazio(''); return; }
  const daCategoria = PONTOS.filter(p => passaStatus(p) && (tipoAtivo === 'todos' || p.tipo === tipoAtivo)).length;
  if (daCategoria === 0) {
    const nome = tipoAtivo === 'todos' ? 'descarte' : NOMES_TIPO[tipoAtivo].toLowerCase();
    mostrarVazio(`<b>Ainda não temos pontos de ${esc(nome)} no mapa.</b>
      <span>Conhece um lugar que recebe? Ajude a completar o mapa.</span>
      <button type="button" class="btn-primario" data-vazio="sugerir">+ Sugerir ponto</button>`);
  } else {
    mostrarVazio(`<b>Nenhum ponto encontrado${termo ? ` para "${esc(termo)}"` : ' com esses filtros'}.</b>
      <button type="button" class="btn-sec" data-vazio="limpar">Limpar busca e filtros</button>`);
  }
}

function limparBuscaEFiltros() {
  campoBusca.value = '';
  filtrosAtivos.clear();
  document.querySelectorAll('#lista-filtros input').forEach(i => { i.checked = false; });
  const c = document.getElementById('contagem-filtros'); c.hidden = true;
  aplicarFiltros();
}

[caixaVazio, caixaVazioMapa].forEach(el => {
  L.DomEvent.disableClickPropagation(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vazio]');
    if (!b) return;
    if (b.dataset.vazio === 'sugerir') iniciarSugestao(); else limparBuscaEFiltros();
  });
});

// ---------- filtros ----------
// filtros extras com checkbox e contagem (como o "Filtrar resultados por" do Booking)
const SEIS_MESES = 183 * 24 * 3600 * 1000;
const FILTROS_EXTRAS = {
  verificado: { nome: 'Verificado nos últimos 6 meses', teste: p => p.verificado_em && (Date.now() - new Date(p.verificado_em)) < SEIS_MESES },
  horario: { nome: 'Com horário informado', teste: p => !!p.horario },
  telefone: { nome: 'Com telefone', teste: p => !!p.telefone },
  endereco: { nome: 'Com endereço', teste: p => !!p.endereco },
  foto: { nome: 'Com foto do local', teste: p => !!p.imagem }
};
const filtrosAtivos = new Set();
FILTROS_EXTRAS.favoritos = { nome: 'Meus favoritos', teste: p => favoritos.has(p.id) };
FILTROS_EXTRAS.area = { nome: 'Só o que aparece no mapa', teste: p => map.getBounds().contains([p.lat, p.lng]) };

function passaExtras(p) {
  return [...filtrosAtivos].every(k => FILTROS_EXTRAS[k].teste(p));
}

function montarFiltros() {
  const box = document.getElementById('lista-filtros');
  if (box.childElementCount) return;
  const GRUPOS = [['Atalhos', ['favoritos', 'area']], ['Informações do ponto', ['verificado', 'horario', 'telefone', 'endereco', 'foto']]];
  GRUPOS.forEach(([titulo, chaves]) => {
    box.insertAdjacentHTML('beforeend', `<p class="titulo-filtros">${titulo}</p>`);
    chaves.forEach(k => criarFiltro(box, k, FILTROS_EXTRAS[k]));
  });
}

function criarFiltro(box, k, fx) {
  {
    const l = document.createElement('label');
    l.className = 'filtro-opcao';
    l.innerHTML = `<input type="checkbox" value="${k}"><span>${fx.nome}</span><span class="n" data-n="${k}">0</span>`;
    l.querySelector('input').addEventListener('change', (e) => {
      e.target.checked ? filtrosAtivos.add(k) : filtrosAtivos.delete(k);
      const c = document.getElementById('contagem-filtros');
      c.textContent = filtrosAtivos.size;
      c.hidden = !filtrosAtivos.size;
      aplicarFiltros();
    });
    box.appendChild(l);
  }
}

// com "Só o que aparece no mapa" ligado, a lista acompanha o mapa ao arrastar/dar zoom (como no Booking)
map.on('moveend', () => { if (filtrosAtivos.has('area')) aplicarFiltros(); else atualizarContadoresExtras(); });

// ---------- compartilhar ponto (link abre o mapa já no ponto) ----------
async function compartilhar(p) {
  const url = `${location.origin}${location.pathname}#ponto-${p.id}`;
  const dados = { title: `${p.nome} · EcoXanxerê`, text: `Ponto de descarte de ${NOMES_TIPO[p.tipo].toLowerCase()}: ${p.nome}`, url };
  if (navigator.share) { try { await navigator.share(dados); } catch { /* cancelado */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link copiado!'); }
  catch { prompt('Copie o link do ponto:', url); }
}

function abrirPontoDoLink() {
  const m = location.hash.match(/^#ponto-(\d+)$/);
  if (!m) return;
  const reg = registros.find(r => r.ponto.id === Number(m[1]));
  if (!reg) return;
  map.setView([reg.ponto.lat, reg.ponto.lng], 17);
  reg.marker.openPopup();
}

function atualizarContadoresExtras() {
  const base = PONTOS.filter(p => passaStatus(p) && (tipoAtivo === 'todos' || p.tipo === tipoAtivo));
  Object.entries(FILTROS_EXTRAS).forEach(([k, fx]) => {
    const n = base.filter(fx.teste).length;
    const el = document.querySelector(`[data-n="${k}"]`);
    if (!el) return;
    el.textContent = n;
    el.parentElement.classList.toggle('vazio', n === 0);
  });
}

function passaStatus(p) {
  return !admin || statusAtivo === 'todos' || p.status === statusAtivo;
}

function atualizarContadoresChips() {
  document.querySelectorAll('.chip').forEach(chip => {
    const tipo = chip.dataset.tipo;
    const n = PONTOS.filter(p => passaStatus(p) && (tipo === 'todos' || p.tipo === tipo)).length;
    const el = chip.querySelector('.chip-contagem');
    if (el) el.textContent = n;
  });
}

function aplicarFiltros() {
  const termo = campoBusca.value.trim().toLowerCase();
  let visiveis = 0;

  registros.forEach(({ ponto, marker, li }) => {
    const mostra = passaStatus(ponto)
      && (tipoAtivo === 'todos' || ponto.tipo === tipoAtivo)
      && passaExtras(ponto)
      && (!termo || ponto.nome.toLowerCase().includes(termo) || ponto.bairro.toLowerCase().includes(termo));
    li.style.display = mostra ? 'flex' : 'none';
    if (mostra) { camada.addLayer(marker); visiveis++; } else { camada.removeLayer(marker); }
  });

  atualizarContadoresChips();
  atualizarContadoresExtras();
  document.getElementById('contagem').textContent = visiveis;
  document.getElementById('resumo-resultados').textContent =
    `${visiveis} ${visiveis === 1 ? 'ponto encontrado' : 'pontos encontrados'}`;
  atualizarVazio(visiveis, termo);
  const pend = PONTOS.filter(p => p.status === 'pendente').length;
  document.getElementById('contagem-pendentes').textContent = pend;
}

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    tipoAtivo = chip.dataset.tipo;
    aplicarFiltros();
  });
});
campoBusca.addEventListener('input', aplicarFiltros);
document.getElementById('filtro-status').addEventListener('change', (e) => {
  statusAtivo = e.target.value;
  aplicarFiltros();
});

// Abrir/fechar lista no celular
document.getElementById('btn-lista').addEventListener('click', () => {
  sidebar.classList.add('aberta');
  campoBusca.focus();
});
document.getElementById('fechar-lista').addEventListener('click', () => sidebar.classList.remove('aberta'));

// ---------- clique no mapa: escolher posição (admin) ou sugerir (público) ----------
let pontoTemp = null;
let marcadorTemp = null;
let escolhendoPosicao = false;

// ---------- foto: reduz no navegador antes de enviar ----------
// Fotos de celular costumam ter 3–10 MB. Reduzir aqui deixa o envio rápido e evita o limite de 5 MB do servidor.
const LADO_MAX_FOTO = 1280;
const LIMITE_FOTO = 5 * 1024 * 1024;

async function prepararFoto(arquivo) {
  if (!arquivo) return null;
  if (!arquivo.type.startsWith('image/')) throw new Error('O arquivo escolhido não é uma imagem.');
  try {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAX_FOTO / Math.max(bmp.width, bmp.height));
    if (escala === 1 && arquivo.size <= 1024 * 1024) { bmp.close(); return arquivo; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';  // fundo branco para PNG transparente
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.85));
    if (blob) return new File([blob], arquivo.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { /* navegador não conseguiu ler (ex.: HEIC): envia o original */ }
  if (arquivo.size > LIMITE_FOTO) throw new Error('A foto tem mais de 5 MB. Escolha uma imagem menor.');
  return arquivo;
}

// ---------- sugerir ponto (público): botão no mapa -> marcar posição -> painel ----------
let sugerindo = false;
const painelSug = document.getElementById('painel-sugestao');
const avisoMarcar = document.getElementById('aviso-marcar');
const ehCelular = () => window.matchMedia('(max-width: 768px)').matches;

const iconeNovo = L.divIcon({
  className: 'pino-wrap',
  html: '<div class="pino pino-novo">+ Novo ponto</div>',
  iconSize: [0, 0], iconAnchor: [0, 7]
});

function minimizarSug(min) {
  painelSug.classList.toggle('minimizado', min);
  document.getElementById('sug-dica').textContent = min
    ? 'Toque no mapa para mudar a posição · toque aqui para continuar'
    : 'Toque no mapa para mudar a posição. Você também pode arrastar o marcador.';
}

function iniciarSugestao() {
  if (admin) return;
  sidebar.classList.remove('aberta');
  fecharGuia();
  map.closePopup();
  sugerindo = true;
  document.body.classList.add('escolhendo');
  if (pontoTemp) { painelSug.hidden = false; minimizarSug(false); return; }
  avisoMarcar.hidden = false;
}

function marcarPosicao(latlng) {
  pontoTemp = latlng;
  if (!marcadorTemp) {
    marcadorTemp = L.marker(latlng, { icon: iconeNovo, draggable: true, zIndexOffset: 2000 }).addTo(map);
    marcadorTemp.on('dragend', () => { pontoTemp = marcadorTemp.getLatLng(); });
  } else {
    marcadorTemp.setLatLng(latlng);
  }
}

function encerrarSugestao() {
  sugerindo = false;
  document.body.classList.remove('escolhendo');
  avisoMarcar.hidden = true;
  painelSug.hidden = true;
  minimizarSug(false);
  if (marcadorTemp) map.removeLayer(marcadorTemp);
  marcadorTemp = null;
  pontoTemp = null;
}

document.querySelectorAll('[data-sugerir]').forEach(b => b.addEventListener('click', iniciarSugestao));
document.getElementById('cancelar-marcar').addEventListener('click', encerrarSugestao);
document.getElementById('sug-fechar').addEventListener('click', (e) => { e.stopPropagation(); encerrarSugestao(); });
document.getElementById('sug-minimizar').addEventListener('click', (e) => {
  e.stopPropagation();
  minimizarSug(!painelSug.classList.contains('minimizado'));
});
// tocar no cabeçalho do painel minimizado abre de novo
document.getElementById('sug-topo').addEventListener('click', () => {
  if (painelSug.classList.contains('minimizado')) minimizarSug(false);
});
// cliques dentro do painel não chegam no mapa
L.DomEvent.disableClickPropagation(painelSug);
L.DomEvent.disableScrollPropagation(painelSug);
L.DomEvent.disableClickPropagation(avisoMarcar);
L.DomEvent.disableClickPropagation(document.querySelector('.acoes-mapa'));

map.on('click', (e) => {
  if (escolhendoPosicao) {
    escolhendoPosicao = false;
    document.body.classList.remove('escolhendo');
    document.getElementById('f-lat').value = e.latlng.lat.toFixed(6);
    document.getElementById('f-lng').value = e.latlng.lng.toFixed(6);
    document.getElementById('modal-ponto').hidden = false;
    return;
  }
  // no celular, tocar no mapa fecha a lista lateral
  if (sidebar.classList.contains('aberta')) { sidebar.classList.remove('aberta'); return; }
  if (!sugerindo) return;

  // painel aberto: tocar no mapa só recolhe o painel para mostrar o mapa
  if (!painelSug.hidden && !painelSug.classList.contains('minimizado')) { minimizarSug(true); return; }

  marcarPosicao(e.latlng);
  avisoMarcar.hidden = true;
  if (painelSug.hidden) {
    painelSug.hidden = false;
    minimizarSug(false);
    if (!ehCelular()) document.getElementById('nome').focus();
  }
});

// ---------- sugestão do público (fica pendente) ----------
document.getElementById('form-ponto').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!pontoTemp) { alert('Toque no mapa para escolher a posição do ponto.'); return; }
  const tipo = document.getElementById('tipo-selecionado').value;
  if (!tipo) { alert('Escolha o tipo de resíduo.'); return; }

  const form = new FormData();
  form.append('nome', document.getElementById('nome').value);
  form.append('bairro', document.getElementById('bairro').value || 'Xanxerê');
  form.append('endereco', document.getElementById('endereco').value);
  form.append('tipo', tipo);
  form.append('lat', pontoTemp.lat);
  form.append('lng', pontoTemp.lng);
  form.append('website', document.getElementById('sug-website').value);
  let foto;
  try { foto = await prepararFoto(document.getElementById('sug-imagem').files[0]); }
  catch (err) { alert(err.message); return; }
  if (foto) form.append('imagem', foto);
  const botao = e.submitter;
  if (botao) botao.disabled = true;
  const r = await api('/api/sugerir/', { method: 'POST', form });
  if (botao) botao.disabled = false;
  if (!r.ok) { alert((r.data && r.data.erro) || 'Não foi possível enviar a sugestão. Tente novamente.'); return; }

  document.getElementById('form-ponto').reset();
  document.querySelectorAll('.tipo-opcao').forEach(b => b.classList.remove('selecionada'));
  document.getElementById('tipo-selecionado').value = '';
  encerrarSugestao();
  toast('Sugestão enviada! Ela aparece no mapa depois de aprovada.');
});

const gradeTipos = document.getElementById('grade-tipos');
Object.keys(CORES).forEach(tipo => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tipo-opcao';
  btn.dataset.tipo = tipo;
  btn.style.setProperty('--cor-tipo', CORES[tipo]);
  btn.innerHTML = `${svgIcone(tipo, 18)}<span>${NOMES_TIPO[tipo]}</span>`;
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tipo-opcao').forEach(b => b.classList.remove('selecionada'));
    btn.classList.add('selecionada');
    document.getElementById('tipo-selecionado').value = tipo;
  });
  gradeTipos.appendChild(btn);
});

// ---------- login / logout ----------
const modalLogin = document.getElementById('modal-login');
const btnLogin = document.getElementById('btn-login');

function atualizarModoAdmin() {
  document.body.classList.toggle('modo-admin', admin);
  document.getElementById('barra-admin').hidden = !admin;
  document.querySelectorAll('[data-sugerir]').forEach(b => { b.hidden = admin; });
  document.getElementById('btn-materiais').hidden = admin;
  if (admin) encerrarSugestao();
  // o botão só existe para sair; para entrar, a equipe acessa /admin
  btnLogin.hidden = !admin;
  if (!admin) { statusAtivo = 'todos'; document.getElementById('filtro-status').value = 'todos'; }
}

function abrirLogin() {
  document.getElementById('login-erro').textContent = '';
  modalLogin.hidden = false;
  document.getElementById('login-usuario').focus();
}

function voltarParaInicio() {
  if (location.pathname.replace(/\/$/, '') === '/admin') history.replaceState(null, '', '/' + location.hash);
}

btnLogin.addEventListener('click', async () => {
  await api('/api/logout/', { method: 'POST' });
  admin = false;
  atualizarModoAdmin();
  await carregar();
  topoDaLista();
  toast('Você saiu da administração.');
});

document.getElementById('login-cancelar').addEventListener('click', () => { modalLogin.hidden = true; voltarParaInicio(); });

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await api('/api/login/', {
    method: 'POST',
    json: { usuario: document.getElementById('login-usuario').value, senha: document.getElementById('login-senha').value }
  });
  if (!r.ok) {
    document.getElementById('login-erro').textContent = (r.data && r.data.erro) || 'Não foi possível entrar.';
    return;
  }
  document.getElementById('form-login').reset();
  modalLogin.hidden = true;
  voltarParaInicio();
  admin = true;
  atualizarModoAdmin();
  sidebar.classList.add('aberta');
  await carregar();
  topoDaLista();
  toast('Modo administrador ativado.');
});

// ---------- editor de ponto (admin) ----------
const modalPonto = document.getElementById('modal-ponto');
const formEditor = document.getElementById('form-editor');
const f = (id) => document.getElementById(id);

Object.entries(NOMES_TIPO).forEach(([v, n]) => f('f-tipo').add(new Option(n, v)));

function abrirEditor(p) {
  const novo = !p;
  formEditor.reset();
  f('editor-erro').textContent = '';
  f('editor-titulo').textContent = novo ? 'Novo ponto' : 'Editar ponto';
  f('f-id').value = novo ? '' : p.id;
  f('f-nome').value = novo ? '' : p.nome;
  f('f-bairro').value = novo ? '' : p.bairro;
  f('f-endereco').value = novo ? '' : (p.endereco || '');
  f('f-email').value = novo ? '' : (p.email || '');
  f('f-tipo').value = novo ? 'pilhas' : p.tipo;
  f('f-horario').value = novo ? '' : p.horario;
  f('f-telefone').value = novo ? '' : p.telefone;
  f('f-aceita').value = novo ? '' : p.aceita;
  f('f-verificado').value = novo ? new Date().toISOString().slice(0, 10) : (p.verificado_em || '');
  f('f-status').value = novo ? 'aprovado' : p.status;
  f('f-lat').value = novo ? '' : p.lat;
  f('f-lng').value = novo ? '' : p.lng;
  f('f-imagem-atual').hidden = novo || !p.imagem;
  f('f-imagem-atual-img').src = (!novo && p.imagem) ? p.imagem : '';
  f('editor-excluir').hidden = novo;
  modalPonto.hidden = false;
  map.closePopup();
}

f('btn-novo-ponto').addEventListener('click', () => { abrirEditor(null); sidebar.classList.remove('aberta'); });
f('editor-cancelar').addEventListener('click', () => { modalPonto.hidden = true; });

f('editor-posicao').addEventListener('click', () => {
  modalPonto.hidden = true;
  escolhendoPosicao = true;
  document.body.classList.add('escolhendo');
  toast('Clique no mapa para marcar a posição do ponto.');
});

formEditor.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!f('f-lat').value || !f('f-lng').value) {
    f('editor-erro').textContent = 'Marque a posição no mapa.';
    return;
  }
  const form = new FormData();
  form.append('id', f('f-id').value);
  form.append('nome', f('f-nome').value);
  form.append('bairro', f('f-bairro').value || 'Xanxerê');
  form.append('endereco', f('f-endereco').value);
  form.append('email', f('f-email').value);
  form.append('tipo', f('f-tipo').value);
  form.append('horario', f('f-horario').value);
  form.append('telefone', f('f-telefone').value);
  form.append('aceita', f('f-aceita').value);
  form.append('verificado_em', f('f-verificado').value);
  form.append('status', f('f-status').value);
  form.append('lat', f('f-lat').value.replace(',', '.'));
  form.append('lng', f('f-lng').value.replace(',', '.'));
  let foto;
  try { foto = await prepararFoto(f('f-imagem').files[0]); }
  catch (err) { f('editor-erro').textContent = err.message; return; }
  if (foto) form.append('imagem', foto);
  if (f('f-remover-imagem').checked) form.append('remover_imagem', '1');

  const r = await api('/api/admin/pontos/salvar/', { method: 'POST', form });
  if (!r.ok) {
    f('editor-erro').textContent = (r.data && r.data.erro) || 'Não foi possível salvar.';
    return;
  }
  modalPonto.hidden = true;
  await carregar();
  const salvo = registros.find(x => x.ponto.id === r.data.id);
  if (salvo) { map.setView([salvo.ponto.lat, salvo.ponto.lng], 17); salvo.marker.openPopup(); }
  toast('Ponto salvo.');
});

f('editor-excluir').addEventListener('click', async () => {
  const id = f('f-id').value;
  if (!id || !confirm('Excluir este ponto definitivamente?')) return;
  const r = await api(`/api/admin/pontos/${id}/excluir/`, { method: 'POST' });
  if (!r.ok) { f('editor-erro').textContent = 'Não foi possível excluir.'; return; }
  modalPonto.hidden = true;
  await carregar();
  toast('Ponto excluído.');
});

async function mudarStatus(p, status) {
  const r = await api(`/api/admin/pontos/${p.id}/status/`, { method: 'POST', json: { status } });
  if (!r.ok) { toast('Não foi possível alterar o status.'); return; }
  await carregar();
  toast(status === 'aprovado' ? 'Ponto aprovado e publicado.' : 'Ponto rejeitado.');
}

// ---------- ordenar (como o "Ordenar por" do Booking) ----------
const campoOrdenar = document.getElementById('ordenar');
const ORDENS = {
  recomendados: (a, b) => (b.verificado_em ? 1 : 0) - (a.verificado_em ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'),
  perto: (a, b) => distKm(a) - distKm(b),
  nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  verificado: (a, b) => (b.verificado_em || '').localeCompare(a.verificado_em || '')
};

function ordenar() {
  const modo = campoOrdenar.value === 'perto' && !posUsuario ? 'recomendados' : campoOrdenar.value;
  registros.sort((a, b) => ORDENS[modo](a.ponto, b.ponto));
  registros.forEach(({ li }) => lista.appendChild(li));
}

function atualizarDistancias() {
  registros.forEach(({ ponto, li }) => {
    const local = li.querySelector('.local');
    if (!local) return;
    let d = local.querySelector('.dist');
    if (!d) { local.append(' · '); d = document.createElement('span'); d.className = 'dist'; local.appendChild(d); }
    d.textContent = `a ${fmtDist(distKm(ponto))}`;
  });
  campoOrdenar.value = 'perto';
  ordenar();
  toast('Lista ordenada do ponto mais perto ao mais longe.');
}

campoOrdenar.addEventListener('change', () => {
  if (campoOrdenar.value === 'perto' && !posUsuario) { localizarUsuario(); return; }
  ordenar();
  topoDaLista();
});

// ---------- recolher a lista (mapa em tela cheia) ----------
document.getElementById('btn-recolher').addEventListener('click', () => {
  const recolhida = document.body.classList.toggle('lista-recolhida');
  const b = document.getElementById('btn-recolher');
  b.title = recolhida ? 'Mostrar lista' : 'Esconder lista';
  b.setAttribute('aria-label', b.title);
  map.invalidateSize();
});

// ---------- "Como descartar" por cima do mapa ----------
const painelGuia = document.getElementById('painel-guia');

function mostrarAbaGuia(tipo) {
  document.querySelectorAll('.guia-aba').forEach(a => {
    const ativa = a.dataset.tipo === tipo;
    a.classList.toggle('ativa', ativa);
    a.setAttribute('aria-selected', ativa);
  });
  document.querySelectorAll('.guia-item').forEach(i => { i.hidden = i.dataset.tipo !== tipo; });
  painelGuia.querySelector('.guia-corpo').scrollTop = 0;
}

function abrirGuia(tipo) {
  const inicial = tipo || (tipoAtivo !== 'todos' ? tipoAtivo : 'pilhas');
  map.closePopup();
  sidebar.classList.remove('aberta');
  if (!painelSug.hidden) minimizarSug(true);
  painelGuia.hidden = false;
  mostrarAbaGuia(inicial);
}

function fecharGuia() { painelGuia.hidden = true; }

document.querySelectorAll('[data-abrir-guia]').forEach(b => b.addEventListener('click', () => abrirGuia()));
document.querySelectorAll('.guia-aba').forEach(a => a.addEventListener('click', () => mostrarAbaGuia(a.dataset.tipo)));
document.getElementById('fechar-guia').addEventListener('click', fecharGuia);
document.querySelectorAll('.guia-ver').forEach(b => b.addEventListener('click', () => {
  const chip = document.querySelector(`.chip[data-tipo="${b.dataset.tipo}"]`);
  if (chip) chip.click();
  fecharGuia();
  const vis = registros.filter(r => camada.hasLayer(r.marker));
  if (vis.length) map.fitBounds(L.latLngBounds(vis.map(r => r.marker.getLatLng())), { padding: [60, 60], maxZoom: 16 });
}));

// ---------- reportar problema (público) ----------
let pontoRelato = null;

function abrirRelato(p) {
  pontoRelato = p;
  f('form-relato').reset();
  f('relato-erro').textContent = '';
  f('relato-ponto').textContent = p.nome;
  f('modal-relato').hidden = false;
  map.closePopup();
}
f('relato-cancelar').addEventListener('click', () => { f('modal-relato').hidden = true; });
f('form-relato').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await api('/api/reportar/', {
    method: 'POST',
    json: { ponto: pontoRelato.id, motivo: f('relato-motivo').value, detalhe: f('relato-detalhe').value, website: f('relato-website').value }
  });
  if (!r.ok) { f('relato-erro').textContent = (r.data && r.data.erro) || 'Não foi possível enviar.'; return; }
  f('modal-relato').hidden = true;
  toast('Obrigado! A administração vai verificar.');
});

// ---------- sugerir correção de um ponto (público) ----------
const CAMPOS_CORRECAO = ['nome', 'bairro', 'endereco', 'horario', 'telefone', 'email', 'aceita'];
let pontoCorrecao = null;

function abrirCorrecao(p) {
  pontoCorrecao = p;
  map.closePopup();
  f('form-correcao').reset();
  f('correcao-erro').textContent = '';
  f('correcao-ponto').textContent = p.nome;
  CAMPOS_CORRECAO.forEach(c => {
    const campo = f(`c-${c}`);
    campo.value = p[c] || '';
    campo.dataset.original = p[c] || '';
    campo.classList.remove('alterado');
  });
  f('modal-correcao').hidden = false;
}

CAMPOS_CORRECAO.forEach(c => f(`c-${c}`).addEventListener('input', (e) => {
  e.target.classList.toggle('alterado', e.target.value.trim() !== e.target.dataset.original);
}));
f('correcao-cancelar').addEventListener('click', () => { f('modal-correcao').hidden = true; });
f('form-correcao').addEventListener('submit', async (e) => {
  e.preventDefault();
  const dados = {};
  CAMPOS_CORRECAO.forEach(c => {
    const v = f(`c-${c}`).value.trim();
    if (v !== (pontoCorrecao[c] || '')) dados[c] = v;
  });
  const observacao = f('c-observacao').value.trim();
  if (!Object.keys(dados).length && !observacao) {
    f('correcao-erro').textContent = 'Mude algum campo ou conte o que está errado.';
    return;
  }
  const botao = e.submitter; if (botao) botao.disabled = true;
  const r = await api('/api/corrigir/', {
    method: 'POST',
    json: { ponto: pontoCorrecao.id, dados, observacao, website: f('correcao-website').value }
  });
  if (botao) botao.disabled = false;
  if (!r.ok) { f('correcao-erro').textContent = (r.data && r.data.erro) || 'Não foi possível enviar.'; return; }
  f('modal-correcao').hidden = true;
  toast('Obrigado! A correção vai para aprovação.');
});

// ---------- correções sugeridas (admin) ----------
let correcoes = [];

async function carregarCorrecoes() {
  if (!admin) return;
  const r = await api('/api/admin/correcoes/');
  correcoes = r.ok ? r.data : [];
  f('contagem-correcoes').textContent = correcoes.length;
}

function renderCorrecoes() {
  const box = f('lista-correcoes');
  box.innerHTML = '';
  if (!correcoes.length) { box.innerHTML = '<p class="estado-vazio">Nenhuma correção esperando aprovação.</p>'; return; }
  correcoes.forEach(c => {
    const item = document.createElement('div');
    item.className = 'relato';
    const linhas = c.mudancas.map(m => `<tr><th>${esc(m.rotulo)}</th>
      <td class="antes">${esc(m.antes) || '<i>vazio</i>'}</td><td class="seta">→</td>
      <td class="depois">${esc(m.depois) || '<i>vazio</i>'}</td></tr>`).join('');
    item.innerHTML = `<div><b>${esc(c.ponto_nome)}</b><span class="local">Enviada em ${esc(c.criado_em)}</span>
      ${linhas ? `<table class="tabela-mudancas">${linhas}</table>` : ''}
      ${c.observacao ? `<p>“${esc(c.observacao)}”</p>` : ''}</div>`;
    const acoes = document.createElement('div');
    acoes.className = 'relato-acoes';
    const botao = (classe, texto, fn) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = classe; b.textContent = texto;
      b.addEventListener('click', fn); acoes.appendChild(b);
    };
    botao('btn-sec', 'Ver ponto', () => {
      const reg = registros.find(x => x.ponto.id === c.ponto_id);
      f('modal-correcoes').hidden = true;
      if (reg) { map.setView([reg.ponto.lat, reg.ponto.lng], 17); reg.marker.openPopup(); }
    });
    const decidir = async (acao) => {
      const r = await api(`/api/admin/correcoes/${c.id}/${acao}/`, { method: 'POST' });
      if (!r.ok) { toast('Não foi possível salvar.'); return; }
      toast(acao === 'aprovar' ? 'Correção aprovada e aplicada no ponto.' : 'Correção rejeitada.');
      if (acao === 'aprovar') await carregar();
      await carregarCorrecoes(); renderCorrecoes();
    };
    botao('btn-sec', 'Rejeitar', () => decidir('rejeitar'));
    botao('btn-primario', 'Aprovar', () => decidir('aprovar'));
    item.appendChild(acoes);
    box.appendChild(item);
  });
}

f('btn-correcoes').addEventListener('click', async () => { await carregarCorrecoes(); renderCorrecoes(); f('modal-correcoes').hidden = false; });
f('correcoes-fechar').addEventListener('click', () => { f('modal-correcoes').hidden = true; });

// ---------- relatos (admin) ----------
let relatos = [];

async function carregarRelatos() {
  if (!admin) return;
  const r = await api('/api/admin/relatos/');
  relatos = r.ok ? r.data : [];
  f('contagem-relatos').textContent = relatos.length;
}

function renderRelatos() {
  const box = f('lista-relatos');
  box.innerHTML = '';
  if (!relatos.length) { box.innerHTML = '<p class="estado-vazio">Nenhum problema reportado.</p>'; return; }
  relatos.forEach(r => {
    const item = document.createElement('div');
    item.className = 'relato';
    item.innerHTML = `<div><b>${esc(r.ponto_nome)}</b>
      <span class="local">${esc(r.motivo_nome)} · ${esc(r.criado_em)}</span>
      ${r.detalhe ? `<p>${esc(r.detalhe)}</p>` : ''}</div>`;
    const acoes = document.createElement('div');
    acoes.className = 'relato-acoes';
    const ver = document.createElement('button'); ver.type = 'button'; ver.className = 'btn-sec'; ver.textContent = 'Ver ponto';
    ver.addEventListener('click', () => {
      const reg = registros.find(x => x.ponto.id === r.ponto_id);
      f('modal-relatos').hidden = true;
      if (reg) { map.setView([reg.ponto.lat, reg.ponto.lng], 17); reg.marker.openPopup(); }
    });
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn-primario'; ok.textContent = 'Resolvido';
    ok.addEventListener('click', async () => {
      await api(`/api/admin/relatos/${r.id}/resolver/`, { method: 'POST' });
      await carregarRelatos(); renderRelatos();
    });
    acoes.append(ver, ok);
    item.appendChild(acoes);
    box.appendChild(item);
  });
}

f('btn-relatos').addEventListener('click', async () => { await carregarRelatos(); renderRelatos(); f('modal-relatos').hidden = false; });
f('relatos-fechar').addEventListener('click', () => { f('modal-relatos').hidden = true; });

// Esc fecha os modais
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  modalLogin.hidden = true;
  modalPonto.hidden = true;
  f('modal-relato').hidden = true;
  f('modal-relatos').hidden = true;
  f('modal-correcao').hidden = true;
  f('modal-correcoes').hidden = true;
  f('modal-instalar').hidden = true;
  fecharGuia();
  if (sugerindo) encerrarSugestao();
  if (escolhendoPosicao) { escolhendoPosicao = false; document.body.classList.remove('escolhendo'); modalPonto.hidden = false; }
});

// ---------- faixas que rolam para o lado: setas + sombra mostram que tem mais ----------
function rolagemLateral(el) {
  const caixa = document.createElement('div');
  caixa.className = 'rolagem';
  el.before(caixa);
  caixa.appendChild(el);
  const seta = (lado, simbolo) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `seta-rolagem seta-${lado}`;
    b.setAttribute('aria-label', lado === 'esq' ? 'Ver anteriores' : 'Ver mais');
    b.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${simbolo}"/></svg>`;
    b.addEventListener('click', () => el.scrollBy({ left: (lado === 'esq' ? -1 : 1) * el.clientWidth * 0.7, behavior: 'smooth' }));
    caixa.appendChild(b);
  };
  seta('esq', 'm15 18-6-6 6-6');
  seta('dir', 'm9 18 6-6-6-6');
  const atualizar = () => {
    caixa.classList.toggle('tem-esq', el.scrollLeft > 4);
    caixa.classList.toggle('tem-dir', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };
  el.addEventListener('scroll', atualizar, { passive: true });
  window.addEventListener('resize', atualizar);
  new ResizeObserver(atualizar).observe(el);
  // no PC, a rodinha do mouse também anda para o lado
  el.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  }, { passive: false });
  atualizar();
  return atualizar;
}

rolagemLateral(document.getElementById('filtros'));

// ---------- início ----------
(async function iniciar() {
  const me = await api('/api/me/');
  admin = !!(me.ok && me.data && me.data.admin);
  atualizarModoAdmin();
  await carregar();
  // a tela inicial não aparece para quem abriu um link de ponto, a administração ou já está logado
  if (!admin && !location.hash.startsWith('#ponto-') && !document.body.hasAttribute('data-abrir-login')) abrirInicio();
  esconderCarregando();
  topoDaLista();
  abrirPontoDoLink();
  if (document.body.hasAttribute('data-abrir-login') && !admin) abrirLogin();
  else voltarParaInicio();
})();
window.addEventListener('hashchange', abrirPontoDoLink);

// ---------- tela inicial: "O que você quer descartar?" ----------
const telaInicio = document.getElementById('inicio');
const opcoesInicio = document.getElementById('inicio-opcoes');
const NOMES_INICIO = {
  pilhas: 'Pilhas e baterias', medicamentos: 'Medicamentos', oleo: 'Óleo de cozinha',
  eletronicos: 'Eletrônicos', lampadas: 'Lâmpadas'
};

function montarInicio() {
  opcoesInicio.innerHTML = '';
  Object.keys(NOMES_INICIO).forEach(tipo => {
    const n = PONTOS.filter(p => p.tipo === tipo && passaStatus(p)).length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'inicio-opcao';
    b.style.setProperty('--cor', CORES[tipo]);
    b.innerHTML = `<span class="inicio-icone">${svgIcone(tipo, 26)}</span>
      <span class="inicio-nome">${NOMES_INICIO[tipo]}</span>
      <span class="inicio-n">${n === 0 ? 'Ainda sem pontos' : `${n} ${n === 1 ? 'ponto' : 'pontos'}`}</span>`;
    b.addEventListener('click', () => escolherMaterial(tipo));
    opcoesInicio.appendChild(b);
  });
}

function abrirInicio() {
  montarInicio();
  telaInicio.hidden = false;
  map.closePopup();
}

function fecharInicio() {
  telaInicio.classList.add('saindo');
  setTimeout(() => { telaInicio.hidden = true; telaInicio.classList.remove('saindo'); map.invalidateSize(); }, 250);
}

function escolherMaterial(tipo) {
  const chip = document.querySelector(`.chip[data-tipo="${tipo}"]`);
  if (chip) chip.click();
  fecharInicio();
  // aproxima o mapa nos pontos daquele material
  const vis = registros.filter(r => camada.hasLayer(r.marker));
  setTimeout(() => {
    if (vis.length) map.fitBounds(L.latLngBounds(vis.map(r => r.marker.getLatLng())), { padding: [60, 60], maxZoom: 16 });
  }, 260);
}

document.getElementById('inicio-mapa').addEventListener('click', () => {
  const todos = document.querySelector('.chip[data-tipo="todos"]');
  if (todos) todos.click();
  fecharInicio();
});
document.getElementById('btn-materiais').addEventListener('click', abrirInicio);
telaInicio.querySelector('[data-abrir-guia]').addEventListener('click', () => fecharInicio());

// ---------- instalar como app (PWA) ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

const btnInstalar = document.getElementById('btn-instalar');
const jaInstalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
let pedidoInstalar = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pedidoInstalar = e;
  btnInstalar.hidden = false;
});
if (ehIOS && !jaInstalado) btnInstalar.hidden = false;

btnInstalar.addEventListener('click', async () => {
  if (pedidoInstalar) {
    pedidoInstalar.prompt();
    const { outcome } = await pedidoInstalar.userChoice;
    pedidoInstalar = null;
    if (outcome === 'accepted') btnInstalar.hidden = true;
  } else if (ehIOS) {
    document.getElementById('modal-instalar').hidden = false;
  }
});
document.getElementById('instalar-fechar').addEventListener('click', () => { document.getElementById('modal-instalar').hidden = true; });
window.addEventListener('appinstalled', () => { btnInstalar.hidden = true; toast('EcoXanxerê instalado!'); });
