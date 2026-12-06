import {firebaseConfig,ownerUid} from './firebase-config.js';
import {careerCatalog} from './career-data.js';
import {bidsCatalog} from './bids-data.js';
import {consultingCatalog} from './consulting-data.js';
import {renderBidMap,destroyBidMap} from './bids-map.js?v=20261206-3';
import {baseCategories,extraPages,widgets,themes,loadPrefs,savePrefs,applyPrefs,settingsHtml,normalize} from './preferences.js';
import {renderDashboardMap,destroyDashboardMap} from './dashboard-map.js';
let prefs=loadPrefs();applyPrefs(prefs);
const catalog=[...careerCatalog,...bidsCatalog,...consultingCatalog];
const scoreLabel=r=>r.score==null?'—':String(r.score)+'%';
const $=id=>document.getElementById(id), cats=[...baseCategories,...prefs.custom], stages=['Identificada','Priorizada','Contato','Proposta','Negociação','Concretizada'];
const pages=()=>[['Visão geral','◈'],['Meu dashboard','▦'],['Radar','◎'],['Pipeline','▥'],...cats.map((c,i)=>[c,(['▣','◇','↗','◉','▤','≡'][i]||'◇')]),['Finanças','＄'],['Agenda','▦'],['Ocultadas','⊘'],['Configurações','⚙']].filter(([p])=>!prefs.disabled.includes(p));
const visibleRows=()=>rows.filter(r=>!prefs.disabled.includes(r.category));
const visibleCats=()=>cats.filter(c=>!prefs.disabled.includes(c));
const publicRows=()=>catalog.filter(r=>!r.deadline||r.deadline>=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Manaus'}));
const mergeCatalog=privateRows=>{const ids=new Set(privateRows.map(r=>r.id));return [...privateRows.filter(r=>!r.hidden),...publicRows().filter(r=>!ids.has(r.id))]};
const configured=Boolean(firebaseConfig.apiKey&&firebaseConfig.projectId&&ownerUid);
const localKey='myspace.opportunities.local.v1';
const localMode=!configured;
function localRecords(){if(!localMode)return [];try{const raw=JSON.parse(localStorage.getItem(localKey)||'[]');return Array.isArray(raw)?raw.filter(r=>r&&typeof r.id==='string'):[]}catch(e){return []}}
const initialRows=()=>mergeCatalog(localRecords());
let page='Visão geral',rows=initialRows(),user=null,api=null,db=null,auth=null,editing=null,ready=false,unsubscribe=null;
const canEdit=()=>Boolean(user||localMode);
let cloudRecords=[];
const hiddenRecords=()=> (localMode?localRecords():user?cloudRecords:[]).filter(r=>r.hidden);
const hiddenView=()=>heading('Oportunidades ocultadas','Recupere oportunidades que você retirou da visualização. Elas não aparecem nos indicadores nem no mapa.',false)+'<div class="panel">'+(hiddenRecords().map(r=>'<div class="item"><div><b>'+esc(r.title)+'</b><small>'+esc(r.category)+' · '+esc(r.org)+'</small></div><button class="secondary" data-restore="'+esc(r.id)+'">Restaurar</button>'+sourceButtons(r)+'</div>').join('')||'<p>Nenhuma oportunidade ocultada.</p>')+'</div>';
const removeButton=r=>canEdit()?'<button class="danger remove-record" data-hide="'+esc(r.id)+'" type="button">Remover</button>':'';
function saveLocal(records){localStorage.setItem(localKey,JSON.stringify(records));rows=initialRows()}
const validUrl=value=>{try{const u=new URL(String(value||'').trim());return ['https:','http:'].includes(u.protocol)?u.href:null}catch(e){return null}};
function recordLinks(r){const raw=[r.url,r.source,...(String(r.notes||'').match(/https?:\/\/[^\s<>"']+/gi)||[]).map(u=>u.replace(/[.,;:!?\])}]+$/,''))];return [...new Set(raw.map(validUrl).filter(Boolean))]}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sourceButtons=r=>recordLinks(r).map((u,i)=>'<a class="secondary link-button" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+(i===0?'Abrir link':'Fonte '+(i+1))+'</a>').join('');
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const sources=[['UN Careers','https://careers.un.org/','Carreira internacional'],['UNGM','https://www.ungm.org/','Consultorias e contratações'],['Impactpool','https://www.impactpool.org/','Organizações internacionais'],['ReliefWeb','https://reliefweb.int/jobs','Vagas e consultorias'],['PNCP','https://pncp.gov.br/','Licitações brasileiras'],['TED','https://ted.europa.eu/','Contratações europeias'],['EURAXESS','https://euraxess.ec.europa.eu/','Pesquisa e bolsas'],['BID','https://www.iadb.org/','Desenvolvimento internacional']];
function heading(title,desc,add=true){return '<div class="heading"><div><div class="eyebrow">Personal intelligence workspace</div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'+(add?'<button class="primary" id="newOp">+ Nova oportunidade</button>':'')+'</div>'}
function metric(label,value,sub){return '<div class="metric"><span>'+label+'</span><strong>'+value+'</strong><small>'+sub+'</small></div>'}
function dashboard(){const rows=visibleRows();let total=rows.filter(r=>r.category!=='Licitações').reduce((a,r)=>a+Number(r.value||0),0);return heading('Visão estratégica','Seu painel de oportunidades e próximos passos.')+'<div class="metrics">'+metric('Oportunidades',rows.length,'Registradas')+metric('Alta aderência',rows.filter(r=>r.score>=80).length,'Pontuação ≥ 80')+metric('Em negociação',rows.filter(r=>r.stage==='Negociação').length,'Pipeline ativo')+metric('Valor informado',rows.some(r=>r.category!=='Licitações'&&Number(r.value)>0)?money(total):'—','Bruto · não garantido')+'</div><div class="split"><div class="panel"><h2>Oportunidades prioritárias</h2>'+rows.filter(r=>r.score!=null).sort((a,b)=>b.score-a.score).slice(0,6).map(r=>'<div class="item"><div><b>'+esc(r.title)+'</b><small>'+esc(r.category)+' · '+esc(r.stage)+'</small></div><span class="score">'+esc(scoreLabel(r))+'</span><button class="secondary" data-edit="'+esc(r.id)+'">'+(canEdit()?'Editar':'Ver')+'</button>'+sourceButtons(r)+removeButton(r)+'</div>').join('')+(rows.some(r=>r.score!=null)?'':'<p>Nenhuma oportunidade avaliada.</p>')+'</div><div class="panel"><h2>Pipeline de oportunidades</h2>'+stages.map(s=>{let n=rows.filter(r=>r.stage===s).length;return '<div class="barlabel"><span>'+s+'</span><b>'+n+'</b></div><div class="bar"><i style="width:'+100*n/Math.max(1,rows.length)+'%"></i></div>'}).join('')+'</div></div><div class="panel"><h2>Próximos prazos</h2>'+table(rows.filter(r=>r.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,5))+'</div>'}
function table(list){return '<div class="tablewrap"><table><thead><tr><th>Oportunidade</th><th>'+ (page==='Licitações'?'Localidade':'Categoria') +'</th><th>Prazo</th><th>'+ (page==='Licitações'?'Valor estimado':'Aderência') +'</th><th>Status</th><th></th></tr></thead><tbody>'+list.map(r=>'<tr><td>'+esc(r.title)+'<small style="display:block;color:var(--muted)">'+esc(r.org)+'</small></td><td>'+esc(page==='Licitações'?r.location:r.category)+'</td><td>'+esc(r.deadline||'—')+'</td><td>'+esc(page==='Licitações'?(r.value==null?'Não divulgado':money(r.value)):scoreLabel(r))+'</td><td><span class="tag">'+esc(r.stage)+'</span></td><td><button class="secondary" data-edit="'+esc(r.id)+'">'+(canEdit()?'Editar':'Ver')+'</button>'+sourceButtons(r)+removeButton(r)+'</td></tr>').join('')+(list.length?'':'<tr><td colspan="6">Nenhuma oportunidade registrada.</td></tr>')+'</tbody></table></div>'}
function listView(){return heading(page,page==='Radar'?'Explore fontes e organize oportunidades.':page==='Licitações'?'LIC-01 · Amazonas e Roraima · todos os segmentos. Triagem inicial: confirme o edital oficial. Valores estimados não são receita.':page==='Consultorias'?'CON-01 · Consultorias independentes em outras áreas, sem crimes ambientais ou tráfico de fauna. Confirme dedicação, elegibilidade e ausência de conflito de interesses.':page==='Carreira'?'Radar CAR-01 · anúncios públicos · relevância temática preliminar, não elegibilidade. Consulte as notas e confirme a disponibilidade na fonte.':'Organize e acompanhe suas oportunidades nesta categoria.')+'<div class="panel"><div class="filters">'+(page==='Licitações'?'<select id="ufFilter"><option value="">AM e RR</option><option value="AM">Amazonas</option><option value="RR">Roraima</option></select>':'')+'<input id="search" placeholder="Buscar oportunidade"><select id="stageFilter"><option value="">Todos os status</option>'+stages.map(s=>'<option>'+s+'</option>').join('')+'</select></div>'+(page==='Licitações'?'<div class="bid-map-head"><h2>Mapa de licitações</h2><button class="secondary" id="bidMapReset">Enquadrar mapa</button></div><p id="bidMapSummary" aria-live="polite"></p><div id="bidMap" aria-label="Mapa das licitações por município"></div>':'')+'<div id="results"></div></div>'+(page==='Radar'?'<h2 style="margin-top:25px">Fontes de oportunidades</h2><div class="sources">'+sources.map(s=>'<div class="panel"><a class="secondary link-button" target="_blank" rel="noopener noreferrer" href="'+s[1]+'">'+s[0]+'</a><p>'+s[2]+'</p></div>').join('')+'</div>':'')}
function filter(){let q=$('search').value.toLowerCase(),s=$('stageFilter').value;const filtered=visibleRows().filter(r=>(page==='Radar'||r.category===page)&&(!s||r.stage===s)&&(!$('ufFilter')||!$('ufFilter').value||(r.uf||r.location?.slice(-2))===$('ufFilter').value)&&[r.title,r.org,r.notes,r.location].join(' ').toLowerCase().includes(q)).sort((a,b)=>page==='Licitações'?(a.deadline||'9999').localeCompare(b.deadline||'9999'):b.score-a.score);$('results').innerHTML=table(filtered);if(page==='Licitações'){const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Manaus'});renderBidMap(filtered.filter(r=>(!r.deadline||r.deadline>=today)&&!['encerrada','suspensa','cancelada','revogada','concretizada'].includes(String(r.status||r.stage||'').toLowerCase())),openEditor,canEdit()?hideOpportunity:null)}}
const agendaToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Manaus'});
let agendaMonth=agendaToday().slice(0,7),agendaCategory='';
function shiftAgendaMonth(delta){const [year,month]=agendaMonth.split('-').map(Number);const d=new Date(Date.UTC(year,month-1+delta,1));agendaMonth=d.toISOString().slice(0,7)}
function agendaView(){
 const [year,month]=agendaMonth.split('-').map(Number),first=new Date(Date.UTC(year,month-1,1)),start=first.getUTCDay(),days=new Date(Date.UTC(year,month,0)).getUTCDate(),today=agendaToday();
 const label=first.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
 const scheduled=visibleRows().filter(r=>typeof r.deadline==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.deadline)&&r.deadline.slice(0,7)===agendaMonth&&(!agendaCategory||r.category===agendaCategory)).sort((a,b)=>a.deadline.localeCompare(b.deadline)||String(a.title).localeCompare(String(b.title),'pt-BR'));
 const grouped=new Map();for(const r of scheduled){if(!grouped.has(r.deadline))grouped.set(r.deadline,[]);grouped.get(r.deadline).push(r)}
 const colors={'Carreira':'career','Consultorias':'consulting','Licitações':'bids','Negócios':'business','Projetos':'projects','Formação':'training'};
 const totalCells=Math.ceil((start+days)/7)*7;
 const cells=Array.from({length:totalCells},(_,i)=>{const day=i-start+1;if(day<1||day>days)return '<div class="calendar-day empty" aria-hidden="true"></div>';const date=agendaMonth+'-'+String(day).padStart(2,'0'),items=grouped.get(date)||[];return '<div class="calendar-day'+(date===today?' today':'')+'"><div class="calendar-date"><span>'+day+'</span>'+(items.length?'<small>'+items.length+'</small>':'')+'</div><div class="calendar-events">'+items.map(r=>'<button type="button" class="calendar-event '+(colors[r.category]||'')+'" data-edit="'+esc(r.id)+'" title="'+esc(r.title+' · '+r.org+' · '+r.category)+'"><span>'+esc(r.title)+'</span></button>').join('')+'</div></div>'}).join('');
 return heading('Agenda','Calendário de prazos das oportunidades registradas. Clique em um título para abrir a ficha.')+'<div class="panel agenda-panel"><div class="calendar-toolbar"><div class="calendar-month"><button class="secondary" data-agenda="-1" aria-label="Mês anterior">‹</button><h2>'+esc(label)+'</h2><button class="secondary" data-agenda="1" aria-label="Próximo mês">›</button><button class="secondary" data-agenda="today">Hoje</button></div><label class="calendar-filter">Categoria<select id="agendaCategory"><option value="">Todas as categorias</option>'+visibleCats().map(c=>'<option'+(c===agendaCategory?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label></div><div class="calendar-legend">'+visibleCats().map(c=>'<span class="legend-entry"><i class="'+(colors[c]||'')+'"></i>'+esc(c)+'</span>').join('')+'</div><div class="calendar-scroll"><div class="calendar-grid">'+['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d=>'<div class="calendar-weekday">'+d+'</div>').join('')+cells+'</div></div><p class="calendar-caption">'+scheduled.length+' oportunidade(s) com prazo neste mês'+(agendaCategory?' · '+esc(agendaCategory):'')+'.</p></div><div class="panel agenda-list"><h2>Prazos do mês</h2>'+table(scheduled)+'</div>';
}

function updatePreferences(next,refresh=true){
 try{prefs=savePrefs(next);cats.splice(0,cats.length,...baseCategories,...prefs.custom);applyPrefs(prefs);if(prefs.disabled.includes(page))page='Visão geral';if(prefs.disabled.includes(agendaCategory))agendaCategory='';if(refresh)render();return true}catch(e){alert('Não foi possível salvar as preferências neste navegador.');return false}
}
function dashboardRows(){return visibleRows().filter(r=>!prefs.dashboard.category||r.category===prefs.dashboard.category)}
function customDashboard(){
 const d=prefs.dashboard,rr=dashboardRows(),counts=visibleCats().map(c=>[c,rr.filter(r=>r.category===c).length]),max=Math.max(1,...counts.map(x=>x[1]));
 const options=visibleCats().map(c=>'<option'+(d.category===c?' selected':'')+'>'+esc(c)+'</option>').join('');
 const content={
 map:'<div class="custom-map-head"><h2>Mapa de oportunidades</h2><button type="button" class="secondary" id="customMapReset">Enquadrar</button></div><p id="customMapStatus" class="pref-note" aria-live="polite">Carregando mapa…</p><div id="customMap" style="height:'+d.mapHeight+'px" aria-label="Mapa interativo de oportunidades"></div>',
 metrics:'<h2>Indicadores</h2><div class="custom-metrics">'+metric('Oportunidades',rr.length,'Visíveis')+metric('Com prazo',rr.filter(r=>r.deadline).length,'Registradas')+metric('Priorizadas',rr.filter(r=>r.stage==='Priorizada').length,'Pipeline')+metric('Em negociação',rr.filter(r=>r.stage==='Negociação').length,'Pipeline')+'</div>',
 categories:'<h2>Oportunidades por categoria</h2>'+counts.map(([c,n])=>'<div class="barlabel"><span>'+esc(c)+'</span><b>'+n+'</b></div><div class="bar"><i style="width:'+100*n/max+'%"></i></div>').join(''),
 pipeline:'<h2>Pipeline</h2>'+stages.map(c=>{const n=rr.filter(r=>r.stage===c).length;return '<div class="barlabel"><span>'+esc(c)+'</span><b>'+n+'</b></div><div class="bar"><i style="width:'+100*n/Math.max(1,rr.length)+'%"></i></div>'}).join(''),
 deadlines:'<h2>Próximos prazos</h2>'+table(rr.filter(r=>r.deadline&&r.deadline>=agendaToday()).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,8)),
 priority:'<h2>Prioridades</h2>'+table(rr.filter(r=>r.score!=null||r.stage==='Priorizada').sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,8))
 };
 return heading(d.title,'Seu espaço de análise personalizado.',false)+'<div class="dashboard-toolbar"><label>Categoria<select id="dashboardCategory"><option value="">Todas as categorias</option>'+options+'</select></label><button type="button" class="secondary" data-settings-action="configure">Personalizar dashboard</button></div><div class="custom-dashboard '+d.layout+'">'+d.widgets.filter(k=>!d.off.includes(k)).map(k=>'<section class="panel dashboard-widget widget-'+k+'">'+content[k]+'</section>').join('')+'</div>'+(d.widgets.every(k=>d.off.includes(k))?'<div class="panel">Nenhum componente ativo. Ative componentes nas Configurações.</div>':'');
}
function mountCustomDashboard(){if($('dashboardCategory'))$('dashboardCategory').onchange=e=>updatePreferences({...prefs,dashboard:{...prefs.dashboard,category:e.target.value}});if($('customMap'))renderDashboardMap(dashboardRows(),prefs.dashboard,openEditor)}
function handleSettingsClick(e){
 const theme=e.target.closest('[data-theme]'),move=e.target.closest('[data-move-widget]'),action=e.target.closest('[data-settings-action]');
 if(theme){const k=theme.dataset.theme;if(themes[k])updatePreferences({...prefs,theme:k,colors:{...themes[k]}});return true}
 if(move){const order=[...prefs.dashboard.widgets],i=order.indexOf(move.dataset.moveWidget),j=i+Number(move.dataset.dir);if(i>=0&&j>=0&&j<order.length){[order[i],order[j]]=[order[j],order[i]];updatePreferences({...prefs,dashboard:{...prefs.dashboard,widgets:order}})}return true}
 if(!action)return false;
 const k=action.dataset.settingsAction;
 if(k==='add-category'){const name=$('customCategory').value.trim();if(!name)return true;const n=normalize({...prefs,custom:[...prefs.custom,name]});if(n.custom.length===prefs.custom.length){alert('Categoria já existente ou nome reservado.');return true}updatePreferences(n)}
 else if(k==='reset'){if(confirm('Restaurar apenas as preferências originais? Seus registros serão preservados.'))updatePreferences(normalize({}))}
 else if(k==='dashboard'){if(prefs.disabled.includes('Meu dashboard'))updatePreferences({...prefs,disabled:prefs.disabled.filter(x=>x!=='Meu dashboard')},false);page='Meu dashboard';render()}
 else if(k==='configure'){page='Configurações';render()}
 return true
}
$('view').addEventListener('change',e=>{
 const t=e.target;if(page!=='Configurações')return;
 if(t.dataset.pref){const k=t.dataset.pref;if(['title','layout','mapStyle','mapMode','mapHeight'].includes(k))updatePreferences({...prefs,dashboard:{...prefs.dashboard,[k]:t.value}});else updatePreferences({...prefs,[k]:t.value});return}
 if(t.dataset.color){updatePreferences({...prefs,colors:{...prefs.colors,[t.dataset.color]:t.value}});return}
 if(t.dataset.module){const k=t.dataset.module,disabled=t.checked?prefs.disabled.filter(x=>x!==k):[...prefs.disabled,k];const dashboard={...prefs.dashboard};if(disabled.includes(dashboard.category))dashboard.category='';updatePreferences({...prefs,disabled,dashboard});return}
 if(t.dataset.widget){const k=t.dataset.widget,off=t.checked?prefs.dashboard.off.filter(x=>x!==k):[...prefs.dashboard.off,k];updatePreferences({...prefs,dashboard:{...prefs.dashboard,off}})}
});

function render(){destroyBidMap();destroyDashboardMap(); $('crumb').textContent=page;$('mode').textContent=user?'Área privada':localMode?'Edição local':'Catálogo público';$('authButton').hidden=localMode;$('authButton').textContent=user?'Sair':'Entrar';$('notice').textContent=user?'Edição privada: alterações salvas no Firebase.':localMode?'Acesso direto habilitado, sem login. As edições ficam somente neste navegador e não são sincronizadas. Confirme cada anúncio na fonte.':'Catálogo público. Entre para editar na sua área privada.';$('nav').innerHTML=pages().map(([p,i])=>'<button data-page="'+p+'" class="'+(p===page?'active':'')+'"><span>'+i+'</span>'+p+'</button>').join('');
let h='';if(page==='Visão geral')h=dashboard();else if(page==='Pipeline')h=heading('Pipeline','Acompanhe cada etapa da oportunidade.')+'<div class="kanban">'+stages.map(s=>'<div class="column"><h3>'+s+' · '+visibleRows().filter(r=>r.stage===s).length+'</h3>'+visibleRows().filter(r=>r.stage===s).map(r=>'<div class="opcard" data-edit="'+esc(r.id)+'"><b>'+esc(r.title)+'</b><p>'+esc(r.category)+'</p><span class="score">'+esc(scoreLabel(r))+'</span><div class="record-actions"><button class="secondary" data-edit="'+esc(r.id)+'">'+(canEdit()?'Editar':'Ver')+'</button>'+sourceButtons(r)+removeButton(r)+'</div></div>').join('')+'</div>').join('')+'</div>';else if(page==='Finanças')h=heading('Finanças','Valores estimados por categoria, sem garantia de receita.',false)+'<div class="panel">'+visibleCats().map(c=>'<div class="item"><b>'+esc(c)+'</b><span class="score">'+(c==='Licitações'?'Não compõe receitas':rows.some(r=>r.category===c&&Number(r.value)>0)?money(rows.filter(r=>r.category===c).reduce((a,r)=>a+Number(r.value||0),0)):'—')+'</span></div>').join('')+'</div>';else if(page==='Agenda')h=agendaView();else if(page==='Ocultadas')h=hiddenView();else if(page==='Meu dashboard')h=customDashboard();else if(page==='Configurações')h=heading('Configurações','Personalize seu espaço, módulos e dashboard.',false)+settingsHtml(prefs,ready);else h=listView();$('view').innerHTML=h;if($('search')){filter();$('search').oninput=filter;$('stageFilter').onchange=filter;if($('ufFilter'))$('ufFilter').onchange=filter}if($('newOp'))$('newOp').onclick=()=>openEditor(null);if($('agendaCategory'))$('agendaCategory').onchange=e=>{agendaCategory=e.target.value;render()};if(page==='Meu dashboard')mountCustomDashboard();}
function openEditor(id){
 editing=rows.find(r=>r.id===id)||null;const f=$('opForm');f.reset();
 f.elements.category.innerHTML=cats.map(c=>'<option>'+esc(c)+'</option>').join('');
 f.elements.stage.innerHTML=stages.map(c=>'<option>'+c+'</option>').join('');
 if(cats.includes(page))f.elements.category.value=page;
 if(editing)for(const k of Object.keys(editing))if(f.elements.namedItem(k))f.elements.namedItem(k).value=editing[k]??'';
 const updateLinks=()=>{$('recordLinks').innerHTML=sourceButtons({...editing,url:f.elements.url.value,notes:f.elements.notes.value})||'<small>Nenhum link informado.</small>'};
 f.elements.url.oninput=updateLinks;f.elements.notes.oninput=updateLinks;updateLinks();
 $('formTitle').textContent=editing?(canEdit()?'Editar oportunidade':'Detalhes da oportunidade'):'Nova oportunidade';
 $('editorMode').textContent=user?'Alterações privadas, salvas no Firebase.':localMode?'Alterações salvas apenas neste navegador.':'Entre na sua conta para editar.';
 $('deleteOp').hidden=!canEdit()||!editing;$('deleteOp').textContent='Remover da vista';
 $('resetOp').hidden=!canEdit()||!editing||!catalog.some(r=>r.id===editing.id)||!localRecords().some(r=>r.id===editing.id);
 for(const e of f.querySelectorAll('input,select,textarea,button[type=submit]'))e.disabled=!canEdit();
 $('saveOp').hidden=!canEdit();
 $('editor').showModal()
}
$('nav').onclick=e=>{let b=e.target.closest('[data-page]');if(b){page=b.dataset.page;$('sidebar').classList.remove('open');render()}};
$('view').onclick=e=>{if(handleSettingsClick(e))return;const nav=e.target.closest('[data-agenda]');if(nav){if(nav.dataset.agenda==='today')agendaMonth=agendaToday().slice(0,7);else shiftAgendaMonth(Number(nav.dataset.agenda));render();return}if(e.target.closest('a'))return;const hide=e.target.closest('[data-hide]'),restore=e.target.closest('[data-restore]');if(hide){hideOpportunity(hide.dataset.hide);return}if(restore){restoreOpportunity(restore.dataset.restore);return}const b=e.target.closest('[data-edit]');if(b)openEditor(b.dataset.edit)};
$('menu').onclick=()=>$('sidebar').classList.toggle('open');$('closeEditor').onclick=()=>$('editor').close();$('closeLogin').onclick=()=>$('login').close();
$('authButton').onclick=async()=>{if(localMode)return;if(user){await api.signOut(auth);return}$('loginInfo').textContent=ready?'Entre com a conta autorizada.':'Autenticação indisponível até configurar o Firebase.';$('loginFields').style.display=ready?'grid':'none';$('loginError').textContent='';$('login').showModal()};
$('loginForm').onsubmit=async e=>{e.preventDefault();if(!ready)return;try{await api.signInWithEmailAndPassword(auth,e.target.elements.email.value,e.target.elements.password.value);e.target.reset();$('login').close()}catch(err){$('loginError').textContent='Não foi possível entrar. Verifique as credenciais.'}};
$('opForm').onsubmit=async e=>{e.preventDefault();if(!canEdit())return;const data={...(editing||{}),...Object.fromEntries(new FormData(e.target))};delete data.id;data.score=data.score===''?null:Number(data.score);data.value=data.value===''?null:Number(data.value);if(data.url&&!/^https?:\/\//i.test(data.url)){alert('Use um link HTTP ou HTTPS.');return}try{if(localMode){const id=editing?.id||('local-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)));saveLocal([...localRecords().filter(r=>r.id!==id),{...data,id}]);$('editor').close();render();$('notice').textContent='Alterações salvas neste navegador. Não sincronizadas.'}else{const col=api.collection(db,'users',user.uid,'opportunities');if(editing)await api.setDoc(api.doc(col,editing.id),data);else await api.addDoc(col,data);$('editor').close()}}catch(err){alert(localMode?'Não foi possível gravar neste navegador. Verifique se o armazenamento local está disponível.':'Não foi possível salvar. Verifique as regras do Firestore.')}};
async function changeVisibility(r,hidden){
 if(!canEdit()||!r)return;
 const data={...r,hidden};delete data.id;
 if(localMode){saveLocal([...localRecords().filter(x=>x.id!==r.id),{...data,id:r.id}]);render()}
 else{const col=api.collection(db,'users',user.uid,'opportunities');await api.setDoc(api.doc(col,r.id),data)}
}
async function hideOpportunity(id){
 const r=rows.find(x=>x.id===id);if(!r||!canEdit()||!confirm('Remover esta oportunidade da vista? Você poderá restaurá-la em Ocultadas.'))return;
 try{await changeVisibility(r,true);if($('editor').open)$('editor').close()}catch(err){alert('Não foi possível remover a oportunidade.')}
}
async function restoreOpportunity(id){
 const r=hiddenRecords().find(x=>x.id===id);if(!r||!canEdit())return;
 try{await changeVisibility(r,false)}catch(err){alert('Não foi possível restaurar a oportunidade.')}
}
$('deleteOp').onclick=()=>{if(editing)hideOpportunity(editing.id)};
$('resetOp').onclick=()=>{if(localMode&&editing&&confirm('Restaurar a ficha original e apagar suas alterações locais?'))try{saveLocal(localRecords().filter(r=>r.id!==editing.id));$('editor').close();render()}catch(e){alert('Não foi possível restaurar.')}};
render();
if(configured)(async()=>{try{const base='https://www.gstatic.com/firebasejs/10.14.1/';const [app,au,fs]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);api={...au,...fs};const instance=app.initializeApp(firebaseConfig);auth=au.getAuth(instance);db=fs.getFirestore(instance);ready=true;au.onAuthStateChanged(auth,async u=>{if(unsubscribe){unsubscribe();unsubscribe=null}user=null;cloudRecords=[];rows=initialRows();if(u&&u.uid===ownerUid){user=u;rows=publicRows();unsubscribe=fs.onSnapshot(fs.collection(db,'users',u.uid,'opportunities'),snap=>{cloudRecords=snap.docs.map(d=>({...d.data(),id:d.id}));rows=mergeCatalog(cloudRecords);render()},()=>{$('notice').textContent='Falha de acesso ao Firestore. Verifique as regras.'})}else if(u){await au.signOut(auth);alert('Conta não autorizada.')}render()});render()}catch(err){ready=false;render()}})();