(function(){
  const carregarListaPrincipal=window.carregar;
  const e=id=>document.getElementById('ant'+id);
  let slots=[],hoje='',busy=false;
  const data=d=>d.split('-').reverse().join('/');
  const turno=s=>s.time||(s.period==='manha'?'Manhã':'Tarde');
  const atual=()=>slots.find(s=>s.key===e('Turno').value);
  const msg=t=>e('Msg').textContent=t;
  function limpar(){
    e('Link').hidden=true;e('Url').value='';e('Para').textContent='';e('Lista').replaceChildren();
  }
  async function executar(fn){
    if(busy)return;
    busy=true;
    const controls=[...e('Painel').querySelectorAll('input,button,select')];
    controls.forEach(x=>x.disabled=true);msg('Consultando agenda…');
    try{await fn()}catch(err){msg(err.message||'Confira a conexão e atualize.')}
    finally{busy=false;controls.forEach(x=>x.disabled=false);previa()}
  }
  async function pedir(op,d={}){
    const r=await api({acao:'agenda_antecipada',op,...d});
    if(!r.ok)throw Error(r.erro||'Sem confirmação. Atualize a agenda.');
    return r;
  }
  function dias(){
    const n=e('Dias').valueAsNumber;
    return Number.isInteger(n)&&n>=0&&n<=89?n:null;
  }
  function previa(){
    const s=atual(),n=dias();
    e('Salvar').disabled=busy||!s||n===null||s.dias===n;
    e('Off').disabled=busy||!s||s.dias===null;
    if(!s){e('Previa').textContent='Nenhum expediente disponível.';return}
    if(n===null){e('Previa').textContent='Digite quantos dias antes deseja liberar. 0 significa no próprio dia.';return}
    const dt=new Date(s.date+'T12:00Z');dt.setUTCDate(dt.getUTCDate()-n);
    const inicio=dt.toISOString().slice(0,10);
    e('Previa').textContent=(s.dias===n?'Acesso salvo':'Prévia ainda não salva')+' · '+(inicio<=hoje?'Disponível agora':'A partir de '+data(inicio)+' às 00h')+' até '+data(s.date)+' às '+(s.time||(s.period==='manha'?'12h':'17h'))+' (Recife).';
  }
  const box=$('fxBox'),linhas=$('fxLinhas');
  function linha(f={}){
    const l=document.createElement('div');
    l.style='display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin:10px 0';
    l.innerHTML='<label>Das<input type="time" required></label><label>Até<input type="time" required></label><label>Vagas<input type="number" min="1" max="100" required style="width:74px"></label><button type="button" class="cinza">Remover</button>';
    const [a,b,c]=l.querySelectorAll('input');a.value=f.de||'';b.value=f.ate||'';c.value=f.vagas||1;
    l.querySelector('button').onclick=()=>l.remove();linhas.appendChild(l);
  }
  $('fxAdd').onclick=()=>linha();
  $('fxSalvar').onclick=()=>{
    const s=atual();
    if(!s||![...linhas.querySelectorAll('input')].every(x=>x.reportValidity()))return;
    const faixas=[...linhas.children].map(l=>{
      const [a,b,c]=l.querySelectorAll('input');return {de:a.value,ate:b.value,vagas:c.valueAsNumber};
    }).sort((x,y)=>x.de.localeCompare(y.de));
    executar(async()=>{
      await pedir('faixas',{slot:s.key,rev:s.rev,faixas});await carregar();msg('Faixas salvas para '+data(s.date)+' · '+turno(s));
    });
  };
  async function pacientes(s){
    const r=await pedir('pacientes',{slot:s.key});
    e('Lista').replaceChildren();
    box.hidden=false;
    linhas.replaceChildren();
    (s.faixas||[]).forEach(linha);
    const aviso=document.createElement('p');
    aviso.textContent=r.lista.length?'Marcações confirmadas · Confira o turno antes de gerar o link.':'Nenhuma marcação confirmada compatível. Solicitações do site precisam ser confirmadas na agenda.';
    e('Lista').appendChild(aviso);
    for(const m of r.lista){
      const row=document.createElement('div');
      row.style='margin-top:12px;border-top:1px solid #bedad5;padding-top:10px';
      const nome=document.createElement('p');
      nome.textContent=m.nome+(m.compareceu?' · Compareceu':'')+(m.fim?' · telefone final '+m.fim:'')+' · '+(m.hora||(!m.periodo?'turno a definir':turno({period:m.periodo})))+(m.presenca?' · Comparecimento previsto confirmado':m.ativo?' · Link gerado':m.outro?' · Link em outro expediente':'');
      row.appendChild(nome);
      let escolha=null;
      if(!m.compareceu && !m.hora && s.faixas?.length){
        escolha=document.createElement('select');
        escolha.setAttribute('aria-label','Faixa de '+m.nome);
        escolha.add(new Option('Sem faixa de apresentação',''));
        s.faixas.forEach(f=>{
          const usadas=r.lista.filter(p=>p.faixa===f.de).length;
          const opt=new Option(f.de+'–'+f.ate+' · '+usadas+'/'+f.vagas+' reservas',f.de);
          opt.disabled=usadas>=f.vagas&&m.faixa!==f.de;
          escolha.add(opt);
        });
        escolha.value=m.faixa||'';
        row.appendChild(escolha);
      }
      function botao(op,t){
        const b=document.createElement('button');b.type='button';b.textContent=t;
        b.onclick=()=>{
          const faixa=escolha?escolha.value:'';
          if(op==='atribuir'&&faixa===(m.faixa||''))return;
          if(!confirm(t+' para '+m.nome+' em '+data(s.date)+' · '+turno(s)+'?'+(faixa?' Apresentação às '+faixa+'.':'')+(op==='atribuir'?' O link continua válido. Avise o paciente.':m.ativo||m.outro?' O link anterior deixará de funcionar.':'')))return;
          executar(async()=>{
            const r=await pedir(op,{slot:s.key,rev:s.rev,id:m.id,faixa,anterior:m.faixa||""});
            limpar();
            if(r.convite){
              e('Url').value='https://palmares.pneumologia-pe.com.br/espera/#'+r.convite;
              e('Para').textContent='Link de '+m.nome+' · '+data(s.date)+' · '+turno(s);
              e('Link').hidden=false;
            }
            msg(r.convite?'Link gerado. Nenhuma mensagem enviada.':op==='atribuir'?'Faixa atualizada. Avise o paciente.':'Link revogado.');
            carregarListaPrincipal();
            await pacientes(s);
          });
        };
        row.appendChild(b);
      }
      if(escolha&&m.ativo)botao('atribuir','Atualizar faixa');
      if(!m.compareceu)botao('gerar',m.ativo||m.outro?'Substituir link':'Gerar link');
      if(m.ativo)botao('revogar','Revogar');
      e('Lista').appendChild(row);
    }
  }
  async function escolher(){
    box.hidden=true;limpar();const s=atual();e('Dias').value=s?.dias??'';
    if(!s||s.dias===null){msg('Sala desativada para este expediente.');return}
    await pacientes(s);msg('Acesso configurado. Use Atualizar para conferir novas confirmações.');
  }
  async function carregar(){
    const old=e('Turno').value;limpar();
    const r=await pedir('listar');slots=r.slots;hoje=r.hoje;
    e('Turno').replaceChildren();
    slots.forEach(s=>e('Turno').add(new Option(data(s.date)+' · '+turno(s)+' · '+(s.dias===null?'Desativada':s.dias+' dia(s) antes'),s.key)));
    if(slots.some(s=>s.key===old))e('Turno').value=old;
    await escolher();
  }
  function salvar(n){
    const s=atual();if(!s)return;
    if(n===null&&!confirm('Desativar a sala e invalidar os links deste expediente?'))return;
    executar(async()=>{await pedir('salvar',{slot:s.key,rev:s.rev,dias:n});await carregar()});
  }
  e('Copiar').onclick=async()=>{try{await navigator.clipboard.writeText(e('Url').value);msg('Link copiado.')}catch{e('Url').select();msg('Copie o link selecionado.')}};
  e('Salvar').onclick=()=>{if(dias()!==null)salvar(dias())};
  e('Off').onclick=()=>salvar(null);
  e('Dias').oninput=previa;
  e('Turno').onchange=()=>executar(escolher);
  e('Atualizar').onclick=()=>executar(carregar);
  e('Painel').ontoggle=()=>{if(e('Painel').open)executar(carregar);else limpar()};
  document.addEventListener('palmares-ajustes',ev=>{
    e('Painel').hidden=!ev.detail;
    if(ev.detail&&e('Painel').open)executar(carregar);
  });
})();
