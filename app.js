const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
const tela = $('#tela');
const TAMANHOS = ['0-3 meses','3-6 meses','6-9 meses','9-12 meses','2 anos','3 anos'];
let papel, fotos = [];

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lista = t => [...new Set(t.split(',').map(x => x.trim()).filter(Boolean))];
function aviso(t) {
  $('#aviso').innerHTML = `<span>${esc(t)}</span>`;
  setTimeout(() => $('#aviso').innerHTML = '', 4000);
}
const zap = (nome, id) => `https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(
  `Oi, Davi! É sobre o produto "${nome || '(sem nome)'}"${id ? `, ficha nº ${id}` : ''}: `);

async function iniciar() {
  const { data: { session } } = await db.auth.getSession();
  $('#sair').hidden = !session;
  $('#sair').onclick = async () => { await db.auth.signOut(); iniciar(); };
  if (!session) return login();
  const { data } = await db.from('perfis').select('papel').eq('id', session.user.id).single();
  if (!data) return tela.textContent = 'Este login não tem acesso. Fale com o Davi.';
  papel = data.papel;
  papel === 'davi' ? painel() : inicio();
}

function login() {
  tela.innerHTML = `<section><h2>Que bom te ver</h2><p>Entre com o seu e-mail e senha.</p><form id="f"><label>E-mail<input id="email" type="email" required></label>
  <label>Senha<input id="senha" type="password" required></label><button class="grande">Entrar</button></form></section>`;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: $('#email').value, password: $('#senha').value });
    error ? aviso('E-mail ou senha incorretos.') : iniciar();
  };
}

async function inicio() {
  const { data = [] } = await db.from('fichas').select('*').order('id', { ascending: false });
  tela.innerHTML = `<button class="grande" id="novo">Publicar produto novo<small>Um produto que ainda não está na loja</small></button>
  <button class="grande sec" id="alt">Alterar produto já publicado<small>Mudar ou adicionar fotos, preço, estoque e mais</small></button>
  <h2>Seus envios</h2>` + (data?.length ? '' : '<section>Nada enviado ainda. Escolha uma opção acima para começar.</section>') + (data || []).map(f => `<div class="ficha"><b>Nº ${f.id} ${esc(f.dados.nome)}</b><br><span class="status" data-s="${esc(f.status)}">${esc(f.status)}</span><br>
  <a class="btn sec" target="_blank" href="${zap(f.dados.nome, f.id)}">Pedido especial no WhatsApp</a></div>`).join('');
  $('#novo').onclick = () => formulario('novo', data);
  $('#alt').onclick = () => formulario('alteracao', data);
}

function formulario(tipo, antigas) {
  fotos = [];
  const novo = tipo === 'novo';
  tela.innerHTML = `<button class="sec" id="voltar">Voltar</button><form id="f">
  <section><h2>${novo ? '1. Sobre o produto' : '1. O que vai mudar'}</h2>
  ${novo ? '' : '<p>Preencha só o que muda.</p>'}
  <label>Nome do produto (até 120)<input id="nome" maxlength="120" list="produtos" required></label><small id="cont">0/120</small>
  <datalist id="produtos">${(antigas || []).map(f => `<option value="${esc(f.dados.nome)}">`).join('')}</datalist>
  ${novo ? '' : '<label>Link na Shopee<input id="link" type="url"></label><label>O que mudar?<textarea id="mudanca" required></textarea></label>'}
  <label>Fotos (até 9, a primeira é a capa)<input id="inFotos" type="file" accept="image/*" multiple></label><div class="fotos" id="prev"></div>
  <label>Preço (R$)<input id="preco" type="number" min="0" step="0.01"></label>
  <label>Idade recomendada<input id="idade" placeholder="Ex.: 0 a 12 meses"></label>
  <label>Observações do produto: o que o cliente recebe?<textarea id="obs" rows="4" placeholder="Ex.: chega só o vestido, sem calcinha e sem laço"></textarea></label></section>
  <section><h2>2. Cores, tamanhos e estoque</h2>
  <label>Cores (separe por vírgula)<input id="cores" placeholder="Vermelho, Rosa Bebê, Branco"></label>
  <label>Tamanhos</label>${TAMANHOS.map(t => `<label class="tam"><input type="checkbox" value="${t}">${t}</label>`).join('')}
  <label>Outros tamanhos (vírgula)<input id="outros"></label>
  <h3>Tabela de medidas e preço</h3><p>Preço vazio = preço geral.</p><div class="rolar" id="medidas"></div>
  <label>Ou imagem da tabela<input id="imgTabela" type="file" accept="image/*"></label>
  <h3>Estoque</h3><div class="rolar" id="estoque"></div></section>
  <section><h2>3. Vídeos e envio</h2><label>Vídeos MP4 (até 50 MB cada)<input id="videos" type="file" accept="video/mp4" multiple></label>
  <label>Observação sobre os vídeos<textarea id="obsVideo" placeholder="Davi, junte esses vídeos…"></textarea></label>
  <button class="grande" id="enviar">Revisar e enviar</button>
  <a class="btn sec" id="zap" target="_blank" href="${zap('')}">Pedido especial no WhatsApp</a></section></form>`;
  $('#voltar').onclick = inicio;
  $('#nome').oninput = e => { $('#cont').textContent = e.target.value.length + '/120'; $('#zap').href = zap(e.target.value); };
  $('#inFotos').onchange = e => {
    fotos = fotos.concat([...e.target.files]);
    if (fotos.length > 9) aviso('Máximo de 9 fotos. As extras ficaram de fora.');
    fotos = fotos.slice(0, 9); e.target.value = ''; previa();
  };
  $('#cores').onchange = $('#outros').onchange = grades;
  document.querySelectorAll('.tam input').forEach(c => c.onchange = grades);
  $('#f').onsubmit = e => { e.preventDefault(); enviar(tipo); };
  grades();
  scrollTo(0, 0);
}

function previa() {
  $('#prev').innerHTML = fotos.map((f, i) => `<figure><img src="${URL.createObjectURL(f)}" alt="Foto ${i + 1}">
  <button type="button" class="sec" data-capa="${i}">Capa</button><button type="button" class="sec" data-tirar="${i}">Tirar</button></figure>`).join('');
  $('#prev').onclick = e => {
    const { capa, tirar } = e.target.dataset;
    if (capa) fotos.unshift(...fotos.splice(capa, 1));
    else if (tirar) fotos.splice(tirar, 1);
    else return;
    previa();
  };
}

const tamanhos = () => [...document.querySelectorAll('.tam input:checked')].map(c => c.value).concat(lista($('#outros').value));

function grades() {
  const antes = {};
  document.querySelectorAll('[data-k]').forEach(i => antes[i.dataset.k] = i.value);
  const campo = k => `<input type="number" min="0" step="0.01" data-k="${esc(k)}" value="${esc(antes[k])}" aria-label="${esc(k)}">`;
  const t = tamanhos(), c = lista($('#cores').value);
  $('#medidas').innerHTML = t.length ? `<table><tr><th>Tamanho</th><th>Largura (cm)</th><th>Comprimento superior (cm)</th><th>Preço</th></tr>${
    t.map(x => `<tr><th>${esc(x)}</th><td>${campo('l|' + x)}</td><td>${campo('c|' + x)}</td><td>${campo('p|' + x)}</td></tr>`).join('')}</table>` : 'Marque os tamanhos.';
  $('#estoque').innerHTML = t.length && c.length ? `<table><tr><th></th>${t.map(x => `<th>${esc(x)}</th>`).join('')}</tr>${
    c.map(cor => `<tr><th>${esc(cor)}</th>${t.map(x => `<td>${campo(`e|${cor}|${x}`)}</td>`).join('')}</tr>`).join('')}</table>` : 'Informe cores e tamanhos.';
}

async function subir(pasta, arquivo, i) {
  const caminho = `${pasta}/${i}.${arquivo.name.split('.').pop().toLowerCase()}`;
  const { error } = await db.storage.from('material').upload(caminho, arquivo);
  if (error) throw error;
  return caminho;
}

async function enviar(tipo) {
  const v = id => $('#' + id)?.value.trim() || '';
  const videos = [...$('#videos').files], t = tamanhos(), cores = lista(v('cores'));
  if (videos.some(x => x.size > 50 * 1024 * 1024)) return aviso('Há vídeo com mais de 50 MB. Envie uma versão menor.');
  if (tipo === 'novo') {
    const falta = [!fotos.length && 'fotos', !v('preco') && 'preço', !v('obs') && 'observações', !cores.length && 'cores', !t.length && 'tamanhos'].filter(Boolean);
    if (falta.length) return aviso('Falta preencher: ' + falta.join(', '));
  }
  if (!confirm(`Confira:\n${v('nome')}\nPreço: ${v('preco')}\nCores: ${cores.join(', ')}\nTamanhos: ${t.join(', ')}\nFotos: ${fotos.length} | Vídeos: ${videos.length}\nRecebe: ${v('obs')}\n\nEnviar? Depois não dá para editar.`)) return;
  const botao = $('#enviar');
  botao.disabled = true; botao.textContent = 'Enviando, não feche a página…';
  try {
    const pasta = crypto.randomUUID(), valores = {};
    document.querySelectorAll('[data-k]').forEach(i => valores[i.dataset.k] = i.value);
    const dados = { cores, tamanhos: t, valores, fotos: [], videos: [] };
    ['nome','link','mudanca','preco','idade','obs','obsVideo'].forEach(k => dados[k] = v(k));
    for (const [i, f] of fotos.entries()) dados.fotos.push(await subir(pasta, f, 'foto-' + (i + 1)));
    for (const [i, f] of videos.entries()) dados.videos.push(await subir(pasta, f, 'video-' + (i + 1)));
    const img = $('#imgTabela').files[0];
    if (img) dados.tabela = await subir(pasta, img, 'tabela');
    const { error } = await db.from('fichas').insert({ tipo, dados });
    if (error) throw error;
    aviso('Enviado para o Davi.'); inicio();
  } catch (e) {
    botao.disabled = false; botao.textContent = 'Revisar e enviar';
    aviso('Não enviou: ' + e.message);
  }
}
