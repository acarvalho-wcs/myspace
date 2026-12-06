import {municipalities} from './bids-municipalities.js';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const cities=new Map(municipalities.map(m=>[norm(m.name)+'|'+m.uf,{name:m.name+' – '+m.uf,lat:m.lat,lng:m.lng,kind:'municipal',source:'Base municipal IBGE / município informado'}]));
const point=(name,lat,lng,kind='municipal',source='Localidade do anúncio; coordenadas aproximadas')=>({name,lat,lng,kind,source});
const sp=point('São Paulo, Brasil',-23.5505,-46.6333),bsb=point('Brasília, Brasil',-15.7939,-47.8828),rio=point('Rio de Janeiro, Brasil',-22.9068,-43.1729),belem=point('Belém, Brasil',-1.4558,-48.5039),camp=point('Campinas, Brasil',-22.9056,-47.0608);
const br=point('Brasil — referência nacional',-14.235,-51.9253,'country','País informado; ponto representativo nacional, não local de trabalho');
const egypt=point('Egito — referência nacional',26.8206,30.8025,'country','País informado; ponto representativo nacional');
const ref=(p)=>({...p,kind:'reference',source:'Cidade de referência indicada no anúncio; não implica presença física'});
const hq=(name,lat,lng,source)=>point(name,lat,lng,'institution',source);
const geneva=hq('Genebra, Suíça — OIT',46.2044,6.1432,'https://www.ilo.org/ilo-media-contacts');
const wipo=hq('Genebra, Suíça — OMPI',46.2044,6.1432,'https://www.un.org/en/about-us/un-system');
const overrides={
 'car-trm-env-2026':[point('Estados Unidos — referência nacional',39.8283,-98.5795,'country'),point('Reino Unido — referência nacional',55.3781,-3.436,'country'),point('Singapura',1.3521,103.8198,'country'),point('Coreia do Sul — referência nacional',35.9078,127.7669,'country')],
 'car-traffic-7748':[point('Cambridge, Reino Unido',52.2053,.1218)],
 'car-santander-1629606':[sp],'car-solva-22586':[sp],
 'car-tnc-jr104532':[ref(sp),ref(belem)],'car-trm-ds-brazil':[ref(sp)],'car-hrw-ai-8959190002':[ref(sp)],
 'car-rede-cerrado-202612':[bsb],'car-fas-159-2026':[bsb],'car-tnc-jr104494':[ref(sp)],'car-unhabitat-289539':[ref(rio)],
 'car-miraclefeet-pgo-202612':[hq('Chapel Hill, EUA — referência institucional',35.9132,-79.0558,'https://www.miraclefeet.org/we-are-miraclefeet')],
 'car-vtex-6098565004':[br],'car-coderoad-4485116009':[hq('La Paz, Bolívia — sede regional',-16.4897,-68.1193,'https://coderoad.com/contact')],
 'car-openfx-5499310008':[ref(sp)],'car-wellhub-8948905002':[br],'car-axon-7618530003':[br],
 'con-unicef-595051':[hq('Florença, Itália — UNICEF Innocenti',43.7696,11.2558,'https://www.unicef.org/innocenti/contact-us')],
 'con-kolping-pme-2026':[hq('Colônia, Alemanha — sede institucional',50.9375,6.9603,'https://www.kolping.net/en/legal-notice/')],
 'con-undp-bra-01299':[br],'con-ilo-15111':[geneva],'con-ilo-15110':[geneva],'con-ilo-15098':[egypt],
 'con-unesco-novopar-2026':[ref(bsb)],'con-unesco-bi-campinas-2026':[ref(camp)],'con-unesco-avaliacao-politicas-2026':[br],
 'con-unwomen-38336':[hq('Cidade do Panamá — escritório regional',8.9824,-79.5199,'https://chile.unwomen.org/en/where-we-are/americas-and-the-caribbean/regional-and-country-offices')],
 'con-unhabitat-289542':[ref(rio)],'con-ilo-14500':[geneva],'con-wipo-860':[wipo],'con-wipo-859':[wipo],'con-ilo-15263':[geneva],'con-ilo-15147':[geneva],
 'con-unv-00662':[hq('Bonn, Alemanha — sede UNV',50.7374,7.0982,'https://www.un.org/about-us/un-system')],
 'con-ippf-ind8-2026':[hq('Londres, Reino Unido — referência institucional',51.5074,-.1278,'https://www.ippf.org/about-us/contacts')],
 'con-peacedirect-hdp-2026':[hq('Londres, Reino Unido — referência institucional',51.5074,-.1278,'https://www.peacedirect.org/uk-office/')],
 'con-unesco-enem-ai-2026':[ref(bsb)],'con-unesco-negocios-inovacao-2026':[ref(bsb)]
};
for(const [p,uf] of [[sp,'SP'],[bsb,'DF'],[rio,'RJ'],[belem,'PA'],[camp,'SP']])cities.set(norm(p.name.split(',')[0])+'|'+uf,p);
const valid=(lat,lng)=>lat!=null&&lng!=null&&lat!==''&&lng!==''&&Number.isFinite(+lat)&&Number.isFinite(+lng)&&Math.abs(+lat)<=90&&Math.abs(+lng)<=180;
export const geoLabels={municipal:'Localidade municipal',reference:'Cidade de referência',country:'Referência nacional',institution:'Referência institucional',manual:'Coordenadas informadas',pending:'Localização pendente'};
export function georeference(r){
 if(valid(r.lat,r.lng))return [point(r.geoName||r.location||'Localização informada',+r.lat,+r.lng,r.geoKind||'manual',r.geoSource||'Coordenadas informadas no cadastro')];
 if(Array.isArray(r.geoPoints)&&r.geoPoints.some(p=>valid(p.lat,p.lng)))return r.geoPoints.filter(p=>valid(p.lat,p.lng));
 if(overrides[r.id])return overrides[r.id];
 const s=String(r.location||''),m=s.match(/^([^,–—]+?)\s*[,–—-]\s*([A-Z]{2})(?:\b|$)/);if(m){const p=cities.get(norm(m[1])+'|'+m[2]);if(p)return [/remot|a confirmar/i.test(s)?ref(p):p]}
 const names=[...cities].filter(([k])=>k.split('|')[0]===norm(s.split(/\s+[–—-]\s+/)[0].split(',')[0]));if(names.length===1&&!/remot|internacional|global/i.test(s))return [names[0][1]];
 if(/\bbrasil\b/i.test(s)&&!/\bou\b/i.test(s))return [br];
 return [];
}
