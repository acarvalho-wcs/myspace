import {georeference,geoLabels} from './georeference.js';
let map=null,rev=0,loading=null,spinFrame=0,spinPaused=false;
function load(){if(window.maplibregl)return Promise.resolve(window.maplibregl);if(!loading)loading=new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/maplibre-gl@5.9.0/dist/maplibre-gl.css';document.head.append(css);const js=document.createElement('script');js.src='https://unpkg.com/maplibre-gl@5.9.0/dist/maplibre-gl.js';js.onload=()=>resolve(window.maplibregl);js.onerror=()=>{loading=null;js.remove();css.remove();reject(new Error('MapLibre indisponível'))};document.head.append(js)});return loading}
export function destroyDashboardMap(){rev++;if(spinFrame)cancelAnimationFrame(spinFrame);spinFrame=0;spinPaused=false;if(map){map.remove();map=null}}
const styles=new Set(['liberty','positron','bright','dark','fiord']);
const palette={'Carreira':'#377fe3','Consultorias':'#149c83','Licitações':'#dd9c40','Negócios':'#a382df','Projetos':'#d06b86','Formação':'#79a54a'};
function element(tag,txt,cls){const el=document.createElement(tag);if(txt!=null)el.textContent=txt;if(cls)el.className=cls;return el}
async function styleFor(prefs){
 const key=prefs.mapStyle;
 if(key==='maptiler'&&prefs.maptilerKey)return 'https://api.maptiler.com/maps/openstreetmap/style.json?key='+encodeURIComponent(prefs.maptilerKey);
 if(key==='omt'||key==='mono'||key==='maptiler'){
  const response=await fetch('https://tiles.openfreemap.org/styles/liberty');
  if(!response.ok)throw Error('Estilo indisponível');
  const style=await response.json();
  const mono=key==='mono';
  for(const layer of style.layers||[]){
   const id=(layer.id||'').toLowerCase(),src=(layer['source-layer']||'').toLowerCase(),kind=id+' '+src,p=layer.paint||(layer.paint={});
   if(layer.type==='background')p['background-color']=mono?'#e7e7e7':'#f1eee8';
   if(layer.type==='fill'){
    if(/water|ocean/.test(kind))p['fill-color']=mono?'#b9b9b9':'#a8cfdb';
    else if(/landcover|landuse|park|forest|grass|wood|agricult/.test(kind))p['fill-color']=mono?'#e2e2e2':'#eae8dd';
    else if(/building/.test(kind))p['fill-color']=mono?'#cecece':'#ded7cf';
   }
   if(layer.type==='line'&&/boundary|admin/.test(kind))p['line-color']=mono?'#8a8a8a':'#b6a0bb';
   if(layer.type==='line'&&/waterway/.test(kind))p['line-color']=mono?'#b9b9b9':'#a8cfdb';
   if(layer.type==='symbol'&&layer.layout&&layer.layout['text-field']){if(mono)p['text-color']='#333333';else if(/country|state|boundary/.test(kind))p['text-color']='#6e5677'}
  }
  return style;
 }
 if(key!=='osm')return 'https://tiles.openfreemap.org/styles/'+(styles.has(key)?key:'liberty');
 return {version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,attribution:'© OpenStreetMap contributors',maxzoom:19}},layers:[{id:'osm',type:'raster',source:'osm'}]};
}
function beginRotation(active,token){
 if(spinFrame)cancelAnimationFrame(spinFrame);
 let last=0;
 const tick=t=>{if(token!==rev||active!==map)return;const delta=last?Math.min(t-last,64):0;last=t;if(!spinPaused&&!active.isMoving()&&active.getZoom()<4.5){const c=active.getCenter();active.jumpTo({center:[((c.lng+delta*.003+540)%360)-180,c.lat]})}spinFrame=requestAnimationFrame(tick)};
 spinFrame=requestAnimationFrame(tick);
}
export async function renderDashboardMap(rows,prefs,onOpen){
 const el=document.getElementById('customMap'),status=document.getElementById('customMapStatus');if(!el||!status)return;const token=++rev;
 const groups=new Map();let missing=0;for(const r of rows){const points=georeference(r);if(!points.length){missing++;continue}for(const loc of points){const k=Number(loc.lng).toFixed(5)+','+Number(loc.lat).toFixed(5);if(!groups.has(k))groups.set(k,{loc,items:[]});groups.get(k).items.push({r,loc})}}
 const info=(rows.length-missing)+' oportunidades mapeadas · '+groups.size+' pontos de referência · '+missing+' pendentes de localização. Referências nacionais e institucionais não são locais de trabalho.';
 status.textContent=info;
 try{const [L,style]=await Promise.all([load(),styleFor(prefs)]);if(token!==rev||!el.isConnected)return;if(map)map.remove();
 const mode=prefs.mapMode;map=new L.Map({container:el,style:style,center:[-60,-5],zoom:mode==='globe'?1.6:3.4,pitch:mode==='pitch'?55:0,bearing:mode==='pitch'?-15:0,maxPitch:75,attributionControl:true});
 const active=map;el.classList.toggle('mono-map',prefs.monochrome===true||prefs.mapStyle==='mono');if(prefs.mapStyle==='maptiler'&&!prefs.maptilerKey)status.textContent=info+' Sem chave MapTiler: usando aproximação livre.';active.addControl(new L.NavigationControl(),'top-right');active.addControl(new L.FullscreenControl({container:document.getElementById('mapStage')||el}),'top-right');active.addControl(new L.ScaleControl({unit:'metric'}),'bottom-left');
 active.on('error',()=>{if(token===rev&&active===map)status.textContent=info+' Alguns recursos do mapa podem estar indisponíveis.'});
 active.on('style.load',()=>{if(token!==rev||active!==map)return;if(mode==='globe'&&active.setProjection)active.setProjection({type:'globe'})});
 const bounds=new L.LngLatBounds();for(const {loc,items} of groups.values()){const marker=element('button',String(items.length),'dashboard-marker');marker.type='button';marker.style.background=items.every(x=>x.r.category===items[0].r.category)?palette[items[0].r.category]||'#377fe3':'#52647d';marker.title=loc.name+' · '+items.length+' oportunidades';marker.setAttribute('aria-label',marker.title);const popup=element('div',null,'dashboard-map-popup');popup.append(element('strong',loc.name),element('small',items.length+' oportunidades · localização aproximada'));for(const {r,loc:p} of items){const b=element('button',r.title,'map-record');b.type='button';b.onclick=()=>onOpen(r.id);const card=element('div',null,'map-entry');card.append(b,element('strong',String(r.org??'').trim()||'Organização não informada','map-employer'),element('small',(geoLabels[p.kind]||p.kind)+' · '+p.name));popup.append(card)}new L.Marker({element:marker}).setLngLat([loc.lng,loc.lat]).setPopup(new L.Popup({offset:18,maxWidth:'320px'}).setDOMContent(popup)).addTo(active);bounds.extend([loc.lng,loc.lat])}
 const reset=()=>{if(mode==='globe')active.easeTo({center:[-60,-5],zoom:1.6,pitch:0,bearing:0});else if(!bounds.isEmpty())active.fitBounds(bounds,{padding:55,maxZoom:9,pitch:mode==='pitch'?55:0,bearing:mode==='pitch'?-15:0,duration:500});else active.easeTo({center:[-60,-5],zoom:3.4})};
 active.on('dragstart',()=>{spinPaused=true});active.on('dragend',()=>{spinPaused=false});active.on('mousedown',()=>{spinPaused=true});active.on('mouseup',()=>{spinPaused=false});active.on('touchstart',()=>{spinPaused=true});active.on('touchend',()=>{spinPaused=false});active.once('load',()=>{if(token===rev&&active===map){reset();if(mode==='globe'&&prefs.spin)beginRotation(active,token)}});const b=document.getElementById('customMapReset');if(b)b.onclick=reset;
 }catch(e){if(token===rev&&el.isConnected){el.textContent='Mapa indisponível neste navegador. Verifique a conexão e o suporte WebGL.';status.textContent=info+' Mapa indisponível.'}}
}
