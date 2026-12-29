const STATUS = ['Novo','Fazendo','Com dúvida','Publicado'];

async function painel(filtro = '') {
  const { data, error } = await db.from('fichas').select('*').order('id', { ascending: false });
  if (error) return aviso(error.message);
  tela.innerHTML = `<select id="filtro" aria-label="Filtrar por status"><option value="">Todos os status</option>${
    STATUS.map(s => `<option ${s === filtro ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <button class="sec" id="atualizar">Atualizar</button><p>${STATUS.map(s => `<span class="status" data-s="${s}">${s}: ${data.filter(f => f.status === s).length}</span>`).join(' ')}</p>` +
    (data.filter(f => !filtro || f.status === filtro).map(f => `<div class="ficha">
      <b>Nº ${f.id} ${esc(f.dados.nome)}</b><br><span class="status" data-s="${esc(f.status)}">${esc(f.status)}</span> ${f.tipo === 'novo' ? 'Produto novo' : 'Alteração'}, ${new Date(f.criado_em).toLocaleString('pt-BR')}<br>
      <button data-id="${f.id}">Abrir ficha</button></div>`).join('') || '<section>Nenhuma ficha aqui.</section>');
  $('#filtro').onchange = e => painel(e.target.value);
  $('#atualizar').onclick = () => painel(filtro);
  document.querySelectorAll('[data-id]').forEach(b => b.onclick = () => abrir(data.find(f => f.id == b.dataset.id)));
}

async function link(caminho, baixar) {
  const { data } = await db.storage.from('material').createSignedUrl(caminho, 3600, baixar ? { download: caminho.split('/').pop() } : {});
  return data?.signedUrl || '';
}

async function abrir(f) {
  const d = f.dados, val = d.valores || {};
  const arquivos = [...d.fotos, ...d.videos, ...(d.tabela ? [d.tabela] : [])];
  const fotos = await Promise.all(d.fotos.map(c => link(c)));
  const videos = await Promise.all(d.videos.map(c => link(c)));
  const tabela = d.tabela ? await link(d.tabela) : '';
  const copiar = (rotulo, t) => t ? `<label>${rotulo}</label><p>${esc(t)}</p><button class="sec" data-copiar="${esc(t)}">Copiar</button>` : '';
  tela.innerHTML = `<button class="sec" id="voltar">Voltar</button>
  <section><h2>Nº ${f.id}</h2><select id="status" aria-label="Status">${STATUS.map(s => `<option ${s === f.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
  ${copiar('O que mudar', d.mudanca)}${d.link ? `<p><a href="${esc(d.link)}" target="_blank" rel="noopener">Abrir anúncio</a></p>` : ''}
  <div class="fotos">${fotos.map(u => `<figure><a href="${u}" target="_blank"><img src="${u}" alt=""></a></figure>`).join('')}</div>
  ${copiar('Nome', d.nome)}${copiar('Preço', d.preco)}
  ${d.obs ? `<label>O que o cliente recebe</label><div class="obs">${esc(d.obs)}</div>` : ''}
  ${copiar('Idade recomendada', d.idade)}${copiar('Cores', d.cores.join(', '))}</section>
  ${d.tamanhos.length ? `<section class="rolar"><h3>Medidas, preço e estoque</h3><table><tr><th>Tamanho</th><th>Largura</th><th>Compr.</th><th>Preço</th>${d.cores.map(c => `<th>Estoque ${esc(c)}</th>`).join('')}</tr>${
    d.tamanhos.map(t => `<tr><th>${esc(t)}</th><td>${esc(val['l|' + t])}</td><td>${esc(val['c|' + t])}</td><td>${esc(val['p|' + t] || d.preco)}</td>${d.cores.map(c => `<td>${esc(val[`e|${c}|${t}`])}</td>`).join('')}</tr>`).join('')}</table></section>` : ''}
  <section>${tabela ? `<a class="btn sec" href="${tabela}" target="_blank">Ver imagem da tabela</a>` : ''}
  ${d.obsVideo ? `<div class="obs">${esc(d.obsVideo)}</div>` : ''}${videos.map(u => `<video controls src="${u}"></video>`).join('')}
  <button id="baixar">Baixar todos os arquivos</button><button class="sec" id="apagar">Apagar arquivos (libera espaço)</button></section>`;
  $('#voltar').onclick = () => painel();
  $('#status').onchange = async e => {
    const { error } = await db.from('fichas').update({ status: e.target.value }).eq('id', f.id);
    if (!error) f.status = e.target.value;
    aviso(error ? error.message : 'Status salvo.');
  };
  document.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => { await navigator.clipboard.writeText(b.dataset.copiar); aviso('Copiado.'); });
  $('#baixar').onclick = async () => {
    for (const c of arquivos) {
      const a = document.createElement('a');
      a.href = await link(c, true); a.click();
      await new Promise(r => setTimeout(r, 800));
    }
  };
  $('#apagar').onclick = async () => {
    if (!arquivos.length || !confirm('Já baixou e publicou? Os arquivos serão apagados de vez.')) return;
    const { error } = await db.storage.from('material').remove(arquivos);
    if (error) return aviso(error.message);
    Object.assign(d, { fotos: [], videos: [], tabela: null });
    await db.from('fichas').update({ dados: d }).eq('id', f.id);
    abrir(f);
  };
}
