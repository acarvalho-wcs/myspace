import {municipalities} from './bids-municipalities.js';
let map=null,rev=0,loading=null;
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const cities=new Map(municipalities.map(m=>[norm(m.name)+'|'+m.uf,{name:m.name+' – '+m.uf,lat:m.lat,lng:m.lng}]));
const known=[['Brasília','DF',-15.7939,-47.8828],['São Paulo','SP',-23.5505,-46.6333],['Rio de Janeiro','RJ',-22.9068,-43.1729],['Campinas','SP',-22.9056,-47.0608],['Curitiba','PR',-25.4284,-49.2733],['Belo Horizonte','MG',-19.9167,-43.9345]];
for(const [name,uf,lat,lng] of known)cities.set(norm(name)+'|'+uf,{name:name+' – '+uf,lat,lng});
function locate(r){
 if(r.lat!=null&&r.lng!=null&&r.lat!==''&&r.lng!==''&&Number.isFinite(+r.lat)&&Number.isFinite(+r.lng)&&Math.abs(+r.lat)<=90&&Math.abs(+r.lng)<=180)return {name:r.location||'Localização informada',lat:+r.lat,lng:+r.lng};
 const text=String(r.location||'');if(/remot[oa]|home based|home-based|global|internacional|a confirmar|\sou\s/i.test(text))return null;
 const p=text.match(/^([^,–—]+?)\s*[,–—-]\s*([A-Z]{2})(?:\b|$)/);
 if(p)return cities.get(norm(p[1])+'|'+p[2])||null;
 const name=norm(text.split(/\s+[–—-]\s+/)[0]);const matches=[...cities].filter(([k])=>k.split('|')[0]===name);return matches.length===1?matches[0][1]:null
}
function load(){if(window.maplibregl)return Promise.resolve(window.maplibregl);if(!loading)loading=new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/maplibre-gl@5.9.0/dist/maplibre-gl.css';document.head.append(css);const js=document.createElement('script');js.src='https://unpkg.com/maplibre-gl@5.9.0/dist/maplibre-gl.js';js.onload=()=>resolve(window.maplibregl);js.onerror=()=>{loading=null;js.remove();css.remove();reject(new Error('MapLibre indisponível'))};document.head.append(js)});return loading}
export function destroyDashboardMap(){rev++;if(map){map.remove();map=null}}
const styles=new Set(['liberty','positron','bright','dark','fiord']);
const palette={'Carreira':'#377fe3','Consultorias':'#149c83','Licitações':'#dd9c40','Negócios':'#a382df','Projetos':'#d06b86','Formação':'#79a54a'};
function element(tag,txt,cls){const el=document.createElement(tag);if(txt!=null)el.textContent=txt;if(cls)el.className=cls;return el}
function styleFor(key){if(key!=='osm')return 'https://tiles.openfreemap.org/styles/'+(styles.has(key)?key:'liberty');return {version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,attribution:'© OpenStreetMap contributors',maxzoom:19}},layers:[{id:'osm',type:'raster',source:'osm'}]}}
export async function renderDashboardMap(rows,prefs,onOpen){
 const el=document.getElementById('customMap'),status=document.getElementById('customMapStatus');if(!el||!status)return;const token=++rev;
 const groups=new Map();let missing=0;for(const r of rows){const loc=locate(r);if(!loc){missing++;continue}const k=loc.lng.toFixed(5)+','+loc.lat.toFixed(5);if(!groups.has(k))groups.set(k,{loc,items:[]});groups.get(k).items.push(r)}
 const info=(rows.length-missing)+' oportunidades mapeadas · '+groups.size+' locais · '+missing+' sem localização inequívoca. Pontos municipais aproximados.';
 status.textContent=info;
 try{const L=await load();if(token!==rev||!el.isConnected)return;if(map)map.remove();
 const mode=prefs.mapMode;map=new L.Map({container:el,style:styleFor(prefs.mapStyle),center:[-60,-5],zoom:mode==='globe'?1.6:3.4,pitch:mode==='pitch'?55:0,bearing:mode==='pitch'?-15:0,maxPitch:75,attributionControl:true});
 const active=map;active.addControl(new L.NavigationControl(),'top-right');active.addControl(new L.FullscreenControl(),'top-right');
 active.on('error',()=>{if(token===rev&&active===map)status.textContent=info+' Alguns recursos do mapa podem estar indisponíveis.'});
 active.on('style.load',()=>{if(token!==rev||active!==map)return;if(mode==='globe'&&active.setProjection)active.setProjection({type:'globe'})});
 const bounds=new L.LngLatBounds();for(const {loc,items} of groups.values()){const marker=element('button',String(items.length),'dashboard-marker');marker.type='button';marker.style.background=items.every(r=>r.category===items[0].category)?palette[items[0].category]||'#377fe3':'#52647d';marker.title=loc.name+' · '+items.length+' oportunidades';marker.setAttribute('aria-label',marker.title);const popup=element('div',null,'dashboard-map-popup');popup.append(element('strong',loc.name),element('small',items.length+' oportunidades · localização aproximada'));for(const r of items){const b=element('button',r.title,'map-record');b.type='button';b.onclick=()=>onOpen(r.id);popup.append(b)}new L.Marker({element:marker}).setLngLat([loc.lng,loc.lat]).setPopup(new L.Popup({offset:18,maxWidth:'320px'}).setDOMContent(popup)).addTo(active);bounds.extend([loc.lng,loc.lat])}
 const reset=()=>{if(mode==='globe')active.easeTo({center:[-60,-5],zoom:1.6,pitch:0,bearing:0});else if(!bounds.isEmpty())active.fitBounds(bounds,{padding:55,maxZoom:9,pitch:mode==='pitch'?55:0,bearing:mode==='pitch'?-15:0,duration:500});else active.easeTo({center:[-60,-5],zoom:3.4})};
 active.once('load',()=>{if(token===rev&&active===map)reset()});const b=document.getElementById('customMapReset');if(b)b.onclick=reset;
 }catch(e){if(token===rev&&el.isConnected){el.textContent='Mapa indisponível neste navegador. Verifique a conexão e o suporte WebGL.';status.textContent=info+' Mapa indisponível.'}}
}
