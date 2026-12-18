// Controle compartilhado pelas duas telas da recepção.
var BuscaRecepcao = (function () {
  var versao=0, timer;
  function cancelar() {
    clearTimeout(timer);
    versao++;
    document.getElementById('rec-lista').textContent='';
    return versao;
  }
  function digitar(atalho) {
    var id=cancelar(), lista=document.getElementById('rec-lista');
    var p={acao:'recepcao_sugerir', finalCpf:v('rec-final').trim()};
    if (p.finalCpf && !/^\d{2}$/.test(p.finalCpf)) return;
    if (atalho) {
      p.atalho=v('rec-atalho').trim();
      if (!/^[a-z]{2,10}\d{4,8}$/i.test(p.atalho)) return;
    } else {
      set('rec-atalho','');
      p.nome=v('f-nome').trim();
      p.dn=v('f-dn').trim();
      if(p.finalCpf && p.dn.length!==10) {
        lista.textContent='Para filtrar pelo CPF, informe também o nascimento completo ou o atalho.';
        return;
      }
      if (p.nome.length<(p.dn?3:5) || (p.dn && p.dn.length<5)) return;
    }
    timer=setTimeout(function(){
      lista.textContent='Procurando…';
      fetchJsonComTimeout(p,22000).then(function(r){return r.json();}).then(function(r){
        if (id!==versao) return;
        if (!r.ok) {lista.textContent=r.erro || 'Busca indisponível.';return;}
        lista.textContent=r.itens.length ? 'Confirme nome e nascimento antes de selecionar.' : p.finalCpf ?
          'Sem resultado com esse final. Remova o filtro para incluir pacientes sem CPF.' :
          'Sem sugestões. Confira a grafia e a data ou use a busca completa.';
        r.itens.forEach(function(item){
          var b=document.createElement('button');
          b.type='button';
          b.className='btn btn-secundario';
          b.style.cssText='display:block;text-align:left;margin-top:6px;white-space:normal;height:auto';
          b.textContent=item.nome+' · '+item.dn+' · '+item.origens.join(' / ');
          b.onclick=function(){
            if(id!==versao) return;
            if(!window.confirm('Confirma com o paciente estes dados?\n'+item.nome+' · '+item.dn+
              '\nA seleção inicia uma ficha limpa e descarta campos ainda não salvos.')) return;
            novoAtendimento();
            set('f-nome',item.nome);
            set('f-dn',item.dn);
            buscarPaciente();
          };
          lista.appendChild(b);
        });
        if (r.mais) lista.appendChild(document.createTextNode('Há mais resultados. Refine a pesquisa.'));
      }).catch(function(){if(id===versao) lista.textContent='Não foi possível consultar. Tente novamente.';});
    },550);
  }
  return {digitar:digitar,cancelar:cancelar,atual:function(id){return id===versao;}};
})();
