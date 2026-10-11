(function(){
'use strict';
var TYPES=[['tray','Instrument trays','Tray'],['instrument','Single instruments','Instrument'],['equipment','Equipment','Equipment'],['consumable','Consumables','Consumable'],['suture','Sutures','Suture'],['drug','Drugs & fluids','Drug'],['implant','Implants','Implant']];
var TLABEL={},TSEC={},TORD={};TYPES.forEach(function(t,i){TLABEL[t[0]]=t[2];TSEC[t[0]]=t[1];TORD[t[0]]=i;});
var TOPT={tray:'Instrument tray / set',instrument:'Single instrument',equipment:'Equipment',consumable:'Consumable',suture:'Suture',drug:'Drug / fluid',implant:'Implant'};
var LKINDS=[['clean-setup','Clean set-up area','lk_clean'],['sterile-stock','Sterile stock room','shelf'],['equipment-bay','Equipment bay','lk_equip'],['implant-store','Implant / loan set store','lk_implant'],['suture-rack','Suture rack','lk_suture'],['theatre','In theatre','lk_theatre'],['anaesthetic','Anaesthetic bay','prep'],['other','Other','pin']];
var LKLABEL={},LKORD={},LKIC={};LKINDS.forEach(function(k,i){LKLABEL[k[0]]=k[1];LKORD[k[0]]=i;LKIC[k[0]]=k[2];});
var TCHIP={tray:'Trays',instrument:'Instruments',equipment:'Equipment',consumable:'Consumables',suture:'Sutures',drug:'Drugs & fluids',implant:'Implants'};
var SETUP=[['position','Position'],['skinPrep','Skin prep'],['drapes','Drapes'],['diathermy','Diathermy'],['tourniquet','Tourniquet'],['dressings','Dressings'],['xray','X-ray'],['codes','Codes'],['notes','Notes']];
var COLLS=['items','cards','surgeons','locations','notes','hospitals','lists','history'];
var D={items:new Map(),cards:new Map(),surgeons:new Map(),locations:new Map(),notes:new Map(),hospitals:new Map(),lists:new Map(),history:new Map()};
var X={};
var S={active:'',db:null,user:null,dl:null,readOnly:false,loaded:{},dirty:false,keepNow:false,refresh:null,draft:null,draftKey:null,
  cards:{q:'',spec:'',surgeon:'',tpl:false,lib:false},index:{q:'',type:'',loc:'',vendor:'',hosp:''},pick:false,pickSort:'type',ticks:{},moreTab:'surgeons',today:{date:''},listTab:'cases',listQ:'',vopen:{},noRenderUntil:0};
S.sel={on:false,ids:new Set()};S.pa={locId:'',bin:'',q:'',log:[]};S.locReorder=false;S.bulk=false;
var $=function(s,r){return (r||document).querySelector(s);};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var nat=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
var clone=function(o){return JSON.parse(JSON.stringify(o));};
var newId=function(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);};
var W=function(){return !S.readOnly;};
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var arr=function(c){return Array.from(D[c].values());};
var app=$('#app');

/* ---------- icons, illustrations, specialty colours ---------- */
var IC={
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  chev:'<path d="M9 5l7 7-7 7"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  lk_clean:'<path d="M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6z"/><path d="M9 12l2.200 2.200L15.500 10"/>',
  lk_equip:'<rect x="3.500" y="4.500" width="17" height="9" rx="2"/><path d="M12 13.500V18M7 20h10M8 9h8"/>',
  lk_implant:'<path d="M4 8.500l8-4 8 4v8.500l-8 3.500-8-3.500z"/><path d="M4 8.500l8 3.500 8-3.500M12 12v8.500"/>',
  lk_suture:'<path d="M18.500 4.500C10 4 5 9 5.500 14.500 5.800 17 8 19 10.500 19"/><path d="M10.500 19l2.800-2.600M10.500 19l2.600 2.600"/><circle cx="18.500" cy="4.500" r="1.300"/>',
  lk_theatre:'<path d="M5 11a7 7 0 0 1 14 0z"/><path d="M12 3.500V6M12 11v4.500M7.500 20h9M12 15.500V20"/>',
  pin:'<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  print:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  edit:'<path d="M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/>',
  more:'<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  trash:'<path d="M5 7h14M10 7V5h4v2M7 7l.8 12.5h8.4L17 7M10 11v5M14 11v5"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  camera:'<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  undo:'<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>',
  up:'<path d="M12 19V6M6 11l6-6 6 6"/>',
  dn:'<path d="M12 5v13M6 13l6 6 6-6"/>',
  cards:'<path d="M8 4h8a2 2 0 0 1 2 2v14H6V6a2 2 0 0 1 2-2z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  index:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/>',
  shelf:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
  user:'<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-4 3.4-6 7-6s6.4 2 7 6"/>',
  tray:'<path d="M3.5 11.5h17l-1.8 7a1.5 1.5 0 0 1-1.5 1.1H6.8a1.5 1.5 0 0 1-1.5-1.1z"/><path d="M7 11.5V8m5 3.5V6m5 5.5V8"/>',
  note:'<path d="M6 3.5h8.5L18.5 7.500V20.500H6z"/><path d="M9 11h6M9 15h6"/>',
  warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4.500M12 17.200v.1"/>',
  sparkle:'<path d="M12 4l1.8 5.200L19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z"/>',
  position:'<circle cx="5.500" cy="10" r="2"/><path d="M8.500 11.500h8.500a3 3 0 0 1 3 3v1.500H8.500z"/><path d="M3 19v-2.500M21 19v-2.500M3 17.500h18"/>',
  prep:'<path d="M12 3.500s6 6.200 6 10.500a6 6 0 0 1-12 0C6 9.700 12 3.500 12 3.500z"/><path d="M9.500 14.500a2.700 2.700 0 0 0 2.300 2.300"/>',
  drapes:'<path d="M4 6c3 2.200 5.500-2 8 0s5 2.200 8 0v12c-3 2.200-5.500-2-8 0s-5 2.200-8 0z"/>',
  diathermy:'<path d="M13 3L5.500 13.500H11L10 21l8.500-11.500H13z"/>',
  tourniquet:'<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M8 8v8M16 8v8M11 12h2"/>',
  xray:'<path d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16"/><path d="M12 8v8M9 10h6M9.500 13h5"/>',
  dressings:'<rect x="2.500" y="8.500" width="19" height="7" rx="3.500" transform="rotate(-35 12 12)"/><path d="M10.200 9.600l3.700 4.800"/>',
  codes:'<path d="M9.500 4L7.500 20M16.500 4l-2 16M4 9h16M3.500 15h16"/>',
  notes:'<path d="M6 3.500h8.500L18.500 7.500V20.500H6z"/><path d="M9 11h6M9 15h6"/>',
  photo:'<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="9" cy="10.500" r="1.700"/><path d="M4 17l5-4.500 3.500 3 3-2.500L20 17"/>',
  play:'<path d="M8 5.500v13l11-6.500z"/>',
  steps:'<circle cx="6" cy="6" r="2.200"/><circle cx="6" cy="18" r="2.200"/><path d="M6 8.200v7.600M11 6h9M11 12h9M11 18h9"/>',
  mayo:'<rect x="3.500" y="4" width="17" height="8" rx="2.500"/><path d="M12 12v7.500M7.500 19.500h9"/>',
  trolley:'<rect x="3" y="6.500" width="18" height="4" rx="1.500"/><path d="M6 10.500V17M18 10.500V17M6 14h12"/><circle cx="6" cy="19" r="1.400"/><circle cx="18" cy="19" r="1.400"/>',
  share:'<path d="M12 15V4M8 8l4-4 4 4"/><path d="M7 10H6a1.500 1.500 0 0 0-1.500 1.500v7A1.500 1.500 0 0 0 6 20h12a1.500 1.500 0 0 0 1.500-1.500v-7A1.500 1.500 0 0 0 18 10h-1"/>',
  zoom:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500M11 8.500v5M8.500 11h5"/>',
  scan:'<path d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16"/><path d="M8 9v6M11 9v6M14 9v6M16.500 9v6"/>',
  today:'<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/><path d="M8 14.500l2.500 2.500 4.500-4.500"/>',
  history:'<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500"/><path d="M4 4v4.500h4.500M12 8v4.500l3 2"/>',
  pdf:'<path d="M6 3.500h8.500L18.500 7.500V20.500H6z"/><path d="M14 3.500v4h4.500"/><path d="M8.500 15.500h7M8.500 12.500h3"/>',
  sync:'<path d="M20 11a8 8 0 0 0-14.200-4.500L4 8.500"/><path d="M4 4v4.500h4.500"/><path d="M4 13a8 8 0 0 0 14.200 4.500L20 15.500"/><path d="M20 20v-4.500h-4.500"/>'
};
function ic(n,c){return '<svg class="ic'+(c?' '+c:'')+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(IC[n]||'')+'</svg>';}
var SETUP_IC={position:'position',skinPrep:'prep',drapes:'drapes',diathermy:'diathermy',tourniquet:'tourniquet',dressings:'dressings',xray:'xray',codes:'codes',notes:'notes'};
var LOGO='<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="var(--brand)"/><rect x="8" y="9" width="24" height="22" rx="4" fill="none" stroke="var(--brand-fg)" stroke-width="2" opacity=".9"/><path d="M12.200 15.500l1.900 1.900 3.300-3.600" fill="none" stroke="var(--accent)" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 15.500h8" stroke="var(--brand-fg)" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="21.500" r="1.300" fill="var(--brand-fg)"/><path d="M20 21.500h8" stroke="var(--brand-fg)" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="26.500" r="1.300" fill="var(--brand-fg)"/><path d="M20 26.500h5" stroke="var(--brand-fg)" stroke-width="2" stroke-linecap="round"/></svg>';
var ILL={
  cards:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="38" y="18" width="62" height="74" rx="9" transform="rotate(-8 69 55)" opacity=".35"/><rect x="46" y="14" width="62" height="74" rx="9" transform="rotate(5 77 51)" opacity=".6"/><rect x="42" y="12" width="64" height="78" rx="9" fill="var(--surface)"/><path d="M54 32h34M54 44h40M54 56h28"/><circle cx="58" cy="72" r="3.500" fill="var(--accent)" stroke="none"/><path d="M68 72h26"/></svg>',
  search:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="30" y="16" width="64" height="70" rx="9" opacity=".4"/><path d="M42 34h34M42 46h24" opacity=".4"/><circle cx="90" cy="54" r="21" fill="var(--surface)"/><path d="M105 69l16 16"/><path d="M81 54h18" opacity=".7"/></svg>',
  tray:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 54h100l-9 32a6 6 0 0 1-6 4.500H39a6 6 0 0 1-6-4.500z" fill="var(--surface)"/><path d="M44 54V32m30 22V20m30 34V32"/><circle cx="44" cy="28" r="4"/><circle cx="74" cy="16" r="4" fill="var(--accent)" stroke="none"/><circle cx="104" cy="28" r="4"/></svg>',
  pin:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="22" y="48" width="104" height="44" rx="8" opacity=".5"/><path d="M22 70h104M74 48v44" opacity=".5"/><path d="M74 62s-20-16-20-32a20 20 0 0 1 40 0c0 16-20 32-20 32z" fill="var(--surface)"/><circle cx="74" cy="30" r="7" fill="var(--accent)" stroke="none"/></svg>',
  note:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M42 12h44l22 22v58H42z" fill="var(--surface)"/><path d="M86 12v22h22"/><path d="M54 52h42M54 64h42M54 76h24"/><circle cx="108" cy="82" r="14" fill="var(--surface)"/><path d="M102 82l4 4 8-8" stroke="var(--accent)" stroke-width="3"/></svg>',
  user:'<svg viewBox="0 0 148 104" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="74" cy="36" r="16" fill="var(--surface)"/><path d="M40 92c3-20 16-30 34-30s31 10 34 30" fill="var(--surface)"/><path d="M62 36h24" opacity=".5"/><circle cx="104" cy="30" r="5" fill="var(--accent)" stroke="none"/></svg>'
};
var SPEC_ABBR={'general':'GEN','breast':'BRE','urology':'URO','lower gi':'LGI','upper gi':'UGI','max fax':'MAX','maxfax':'MAX','orthopaedics':'ORTH','orthopaedic':'ORTH','orthopedics':'ORTH','vascular':'VASC','ent':'ENT','plastics':'PLAS','gynaecology':'GYN','neurosurgery':'NEURO','cardiac':'CARD','thoracic':'THOR'};
var SPEC_HUE={'general':172,'breast':326,'urology':212,'lower gi':14,'upper gi':128,'max fax':268,'maxfax':268,'orthopaedics':36,'orthopaedic':36,'orthopedics':36,'vascular':352};
function specKey(s){return String(s||'').trim().toLowerCase().replace(/\s*\(.*\)\s*$/,'').replace(/\s*\/.*$/,'');}
function specAbbr(s){
  var k=specKey(s);if(!k)return '–';
  if(SPEC_ABBR[k])return SPEC_ABBR[k];
  var w=k.split(/[^a-z0-9]+/).filter(Boolean);
  return (w.length>1?w.map(function(x){return x.charAt(0);}).join(''):(w[0]||'').slice(0,4)).toUpperCase();
}
function specHue(s){
  var k=specKey(s);if(SPEC_HUE[k]!=null)return SPEC_HUE[k];
  var h=0;for(var i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;
  return 150+(h*137)%160;
}
function specAttr(s){
  return specKey(s)?'style="--sh:'+specHue(s)+'"':'style="--sh:210;--sbs:8%;--sfs:10%;--sts:6%"';
}

/* ---------- derived data ---------- */
/* ---------- hospitals: scope, Library copies, management ---------- */
var HCOL=[['teal',190],['blue',215],['violet',268],['rose',340],['orange',24],['green',140],['gold',44],['slate',205]];
var HHUE={};HCOL.forEach(function(x){HHUE[x[0]]=x[1];});
S.activeSel=lsGet('pc.hosp',null);
var hOf=function(r){return r&&r.hospitalId||'';};
var ZERO={cards:0,items:0,locations:0,surgeons:0,notes:0,lists:0,total:0};
function hospList(){return arr('hospitals').sort(function(a,b){return nat.compare(a.name||a.id,b.name||b.id);});}
function getActive(){
  var v=S.activeSel;
  if(v!=null&&(v===''||D.hospitals.has(v)))return v;
  if(D.hospitals.has('h-rnsh'))return 'h-rnsh';
  var l=hospList();return l.length?l[0].id:'';
}
var hName=function(id){var h=id&&D.hospitals.get(id);return id?((h&&h.name)||id):'Library';};
var hShort=function(id){var h=id&&D.hospitals.get(id);return id?((h&&(h.short||h.name))||id):'Library';};
function hHue(id){
  if(!id)return 210;
  var h=D.hospitals.get(id),c=h&&h.colour;
  if(c&&HHUE[c]!=null)return HHUE[c];
  var n=0,s=String(id);for(var i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;
  return HCOL[n%HCOL.length][1];
}
function hColName(id){var hu=hHue(id);for(var i=0;i<HCOL.length;i++)if(HCOL[i][1]===hu)return HCOL[i][0];return 'teal';}
function hTag(id){return '<span class="htag'+(id?'':' lib')+'" style="--hh:'+hHue(id)+'"><i class="hd"></i>'+esc(hShort(id))+'</span>';}
function hswBtn(kind){
  var a=S.active,lib=!a;
  return '<button type="button" class="hsw '+(kind||'inl')+(lib?' lib':'')+'" style="--hh:'+hHue(a)+'" data-act="hsw" aria-label="Hospital: '+esc(hName(a))+'. Change hospital"><i class="hd"></i>'+
    (kind==='rail'?'<span class="hn">'+esc(hShort(a))+'<small>'+(lib?'Shared templates':esc(hName(a)))+'</small></span>':'<span>'+esc(hShort(a))+'</span>')+ic('down')+'</button>';
}
function updateRail(){var el=document.getElementById('hrail');if(el)el.innerHTML='<span class="hl">Hospital</span>'+hswBtn('rail')+'<span class="hl" style="margin-top:14px">Sync</span>'+syncPill();}
function ownOf(coll){return arr(coll).filter(function(r){return hOf(r)===S.active;});}
function surgIn(h,keep){return arr('surgeons').filter(function(s){return hOf(s)===h||s.id===keep;});}
function usableId(id){var it=id&&D.items.get(String(id));return it&&(hOf(it)===S.active||(S.active&&hOf(it)===''))?String(id):null;}
function hCounts(){
  var m={};
  ['cards','items','locations','surgeons','notes','lists'].forEach(function(c){D[c].forEach(function(r){var k=hOf(r),o=m[k]||(m[k]={cards:0,items:0,locations:0,surgeons:0,notes:0,lists:0,total:0});o[c]++;o.total++;});});
  return m;
}
var hCountTxt=function(o){return cnt(o.cards,'card')+' · '+cnt(o.items,'item')+' · '+cnt(o.locations,'location');};

async function setActive(id){
  if(id===S.active)return;
  if(S.dirty){
    if(!await confirmDlg('Discard changes?','You have unsaved changes. Switch hospital without saving?','Discard',true))return;
    discardDraftUploads();S.dirty=false;
  }
  S.activeSel=id;lsSet('pc.hosp',id);S.active=getActive();
  S.cards.surgeon='';S.cards.spec='';S.index.loc='';S.index.hosp='';S.index.vendor='';
  var r=parts()[0]||'cards';
  if(['cards','index','locations','more','today'].indexOf(r)>=0){S.draft=null;S.draftKey=null;render(true);}
  else navTo('#/cards');
  toast('Now working in '+hName(S.active));
}
async function hospSwitcher(){
  var cc=hCounts(),cur=S.active;
  function row(id,name,sub,lib,short){
    return '<button type="button" class="row hopt'+(id===cur?' on':'')+'" data-pick="'+esc(id)+'" role="option" aria-selected="'+(id===cur)+'"><span class="mini-tile hmt'+(lib?' lib':'')+'" style="--hh:'+hHue(id)+'">'+esc(String(short).slice(0,4))+'</span><div class="row-main"><div class="r-title">'+esc(name)+'</div><div class="r-sub">'+esc(sub)+'</div></div>'+(id===cur?ic('check','ck'):'')+'</button>';
  }
  var hs=hospList(),lc=cc['']||ZERO;
  var body=(hs.length?'':'<p class="hint" style="margin:0 0 10px">No hospitals yet. Add one under More, then Hospitals.</p>')+'<div class="list" role="listbox" aria-label="Hospital">'+
    hs.map(function(h){return row(h.id,h.name||h.id,hCountTxt(cc[h.id]||ZERO),false,h.short||h.name||h.id);}).join('')+
    row('','Library','Shared templates and catalogues · '+cnt(lc.cards,'card')+' · '+cnt(lc.items,'item'),true,'LIB')+'</div>'+
    '<p class="hint" style="margin:0">Each hospital keeps its own cards, index, locations, surgeons and notes. The Library is shared: copy a template from it into your hospital.</p>';
  var v=await dlg('Hospital',body,[{label:'Manage hospitals',value:'__manage__'},{label:'Close',cls:'pri',value:null}],{noFocus:true,mount:function(sh,close){
    sh.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(b)close(b.getAttribute('data-pick'));});}});
  if(v==null)return;
  if(v==='__manage__'){navTo('#/more/hospitals');return;}
  setActive(v);
}
function deriveShort(n){
  var w=String(n||'').split(/[^A-Za-z0-9]+/).filter(function(x){return /^[A-Za-z]/.test(x)&&x.toLowerCase()!=='of'&&x.toLowerCase()!=='the';});
  var s=w.length>1?w.map(function(x){return x.charAt(0);}).join('').toUpperCase().slice(0,5):(w[0]||n||'').slice(0,5).toUpperCase();
  return s||'HOSP';
}
function newHospId(s){
  var base='h-'+(String(s||'hosp').toLowerCase().replace(/[^a-z0-9]+/g,'')||'hosp'),id=base,n=2;
  while(D.hospitals.has(id)){id=base+n;n++;}
  return id;
}
async function hospitalForm(h){
  var isNew=!h,cc=hCounts(),o=(h&&cc[h.id])||ZERO,empty=!isNew&&o.total===0;
  var used=new Set(arr('hospitals').map(function(x){return x.colour;}));
  var vals=h?{name:h.name,short:h.short,colour:h.colour||hColName(h.id),notes:h.notes}:{name:'',short:'',colour:(HCOL.filter(function(x){return !used.has(x[0]);})[0]||HCOL[0])[0],notes:''};
  var fields=[{key:'name',label:'Name',req:true},{key:'short',label:'Short name (shown on pills, e.g. RNSH)'},
    {key:'colour',label:'Colour',type:'select',options:HCOL.map(function(x){return {v:x[0],l:x[0].charAt(0).toUpperCase()+x[0].slice(1)};})},
    {key:'notes',label:'Notes',type:'textarea',rows:3}];
  var body='<div class="form" style="grid-template-columns:1fr">'+fields.map(function(f){return fieldHtml(f,vals[f.key]);}).join('')+'</div>'+
    (isNew?'':'<p class="hint" style="margin:12px 0 0">'+(empty?'This hospital is empty, so it can be deleted.':'Has '+hCountTxt(o)+'. A hospital can only be deleted when it is empty. Use Move records to empty it.')+'</p>');
  var btns=[{label:'Cancel',value:null}];
  if(!isNew&&empty)btns.push({label:'Delete',cls:'dng',value:'__del__'});
  if(!isNew&&h.id!==S.active)btns.push({label:'Switch to it',value:'__switch__'});
  btns.push({label:'Save',cls:'pri',value:function(sh){var r={};fields.forEach(function(f){r[f.key]=$('#fd_'+f.key,sh).value.trim();});return r;}});
  var v=await dlg(isNew?'Add hospital':'Edit hospital',body,btns,{validate:function(sh){var el=$('#fd_name',sh),bad=!el.value.trim();el.parentNode.classList.toggle('bad',bad);return !bad;}});
  if(!v)return;
  if(v==='__del__'){
    if(hCounts()[h.id]&&hCounts()[h.id].total){toast('That hospital still has records.','err');return;}
    if(await confirmDlg('Delete hospital?','Delete “'+h.name+'”? It has no records.','Delete',true)&&await delRec('hospitals',h.id)){toast('Hospital deleted');schedule(true);}
    return;
  }
  if(v==='__switch__'){setActive(h.id);return;}
  var rec=Object.assign({},h||{id:newHospId(v.short||v.name)},v);
  if(!rec.short)rec.short=deriveShort(rec.name);
  if(await saveRec('hospitals',rec)){toast(isNew?'Hospital added':'Hospital saved');schedule(true);}
}
function hospTabHtml(){
  var cc=hCounts(),hs=hospList(),lc=cc['']||ZERO;
  var h='<p class="hint" style="margin:0">Each hospital keeps its own cards, index, locations, surgeons and notes, so they never blur together. The Library is shared by all hospitals.</p>';
  if(W())h+='<div class="btnrow"><button class="btn pri" data-act="hosp-new">'+ic('plus')+'Add hospital</button><button class="btn" data-act="hosp-move">Move records…</button></div>';
  h+='<div class="list">'+hs.map(function(x){
    var o=cc[x.id]||ZERO;
    return '<button type="button" class="row" data-act="hosp-edit" data-id="'+esc(x.id)+'"><span class="mini-tile hmt" style="--hh:'+hHue(x.id)+'">'+esc(String(x.short||x.name||'').slice(0,4))+'</span><div class="row-main"><div class="r-title">'+esc(x.name||x.id)+(x.id===S.active?' <span class="tag">Active</span>':'')+'</div><div class="r-sub">'+esc(hCountTxt(o))+'</div></div>'+ic('chev','chev')+'</button>';
  }).join('')+
  '<div class="row" style="cursor:default"><span class="mini-tile hmt lib">LIB</span><div class="row-main"><div class="r-title">Library'+(!S.active?' <span class="tag">Active</span>':'')+'</div><div class="r-sub">Shared templates and catalogues · '+esc(hCountTxt(lc))+'</div></div></div></div>';
  if(!hs.length)h+='<p class="hint" style="margin:0">No hospitals yet. Add one to start keeping its cards separate.</p>';
  h+='<div id="movestat"></div>';
  return h;
}
async function moveRecords(){
  var hs=hospList(),cc=hCounts();
  function opts(sel){return '<option value=""'+(sel===''?' selected':'')+'>Library ('+(cc[''] ||ZERO).total+')</option>'+hs.map(function(x){return '<option value="'+esc(x.id)+'"'+(sel===x.id?' selected':'')+'>'+esc(x.name||x.id)+' ('+(cc[x.id]||ZERO).total+')</option>';}).join('');}
  var toDef=S.active||(hs[0]&&hs[0].id)||'';
  var body='<p class="hint" style="margin:0 0 12px">Moves every card, item, location, surgeon and note from one place to another. Nothing is deleted or merged.</p><div class="form" style="grid-template-columns:1fr"><label class="fld"><span>Move from</span><select id="mv_from">'+opts('')+'</select></label><label class="fld"><span>Move to</span><select id="mv_to">'+opts(toDef)+'</select></label></div><p class="hint" id="mv_sum" style="margin:12px 0 0"></p>';
  function sum(sh){var f=$('#mv_from',sh).value,t=$('#mv_to',sh).value,o=cc[f]||ZERO;$('#mv_sum',sh).textContent=f===t?'Choose two different places.':o.total?'Will move '+cnt(o.cards,'card')+', '+cnt(o.items,'item')+', '+cnt(o.locations,'location')+', '+cnt(o.surgeons,'surgeon')+' and '+cnt(o.notes,'note')+'.':'Nothing to move from there.';}
  var m=await dlg('Move records',body,[{label:'Cancel',value:null},{label:'Move records',cls:'pri',value:function(sh){return {from:$('#mv_from',sh).value,to:$('#mv_to',sh).value};}}],{
    mount:function(sh){sum(sh);sh.addEventListener('change',function(){sum(sh);});},
    validate:function(sh){var f=$('#mv_from',sh).value,t=$('#mv_to',sh).value;if(f===t||!(cc[f]||ZERO).total){sum(sh);return false;}return true;}});
  if(!m)return;
  var tasks=[];
  ['locations','surgeons','items','notes','cards','lists'].forEach(function(c){D[c].forEach(function(r){if(hOf(r)===m.from)tasks.push([c,r]);});});
  if(!tasks.length){toast('Nothing to move.','err');return;}
  if(!await confirmDlg('Move '+tasks.length+' records?','Everything in '+hName(m.from)+' will move to '+hName(m.to)+'. Records already in '+hName(m.to)+' stay as they are, so the two will be combined.','Move records',true))return;
  var st=$('#movestat');
  if(st)st.innerHTML='<div class="bar"><i id="mbar"></i></div><p class="hint" id="mtxt" style="margin:6px 0 0"></p>';
  var done=0,fail=0,stop=false;
  for(var i=0;i<tasks.length&&!stop;i+=100){
    var chunk=tasks.slice(i,i+100).map(function(t){var d=stripped(t[1]);d.hospitalId=m.to;return {coll:t[0],id:t[1].id,data:d};});
    try{await PCStore.batch(chunk);done+=chunk.length;}catch(e){fail+=chunk.length;stop=true;}
    var b=$('#mbar'),t=$('#mtxt');if(b)b.style.width=(100*Math.min(tasks.length,i+100)/tasks.length)+'%';if(t)t.textContent=Math.min(tasks.length,i+100)+' / '+tasks.length+' records';
    await sleep(0);
  }
  rebuild();
  var msg='Moved '+done+' records to '+hName(m.to)+(fail?', '+fail+' failed'+(stop?' (stopped early)':''):'')+'.';
  toast(msg,fail?'err':'long');schedule(true);
}

/* --- Library copies: an item used in a hospital always has its own copy in that hospital's index --- */
function nk(s){return normToks(s).join(' ');}
function localIndex(H){
  var byName=new Map(),byLib=new Map();
  D.items.forEach(function(it){
    if(hOf(it)!==H)return;
    var k=nk(it.name);if(!byName.has(k))byName.set(k,it);
    if(it.libraryId&&!byLib.has(it.libraryId))byLib.set(it.libraryId,it);
  });
  return {byName:byName,byLib:byLib};
}
function localOf(src,ix){var lk=hOf(src)===''?src.id:src.libraryId;return (lk&&ix.byLib.get(lk))||ix.byName.get(nk(src.name))||null;}
async function localize(srcId,H){
  var src=D.items.get(srcId);if(!src)return null;
  if(hOf(src)===H)return {id:src.id,created:false};
  var hit=localOf(src,localIndex(H));
  if(hit)return {id:hit.id,created:false};
  var cp={id:newId('i'),name:src.name,type:src.type,vendor:src.vendor||'',system:src.system||'',code:src.code||'',contents:src.contents||'',notes:src.notes||'',source:src.source||'',locationId:'',bin:'',hospitalId:H};
  var lib=hOf(src)===''?src.id:(src.libraryId||'');if(lib)cp.libraryId=lib;
  if(!await saveRec('items',cp))return null;
  return {id:cp.id,created:true};
}
function itemChoices(q,H,skip){
  var toks=tokens(q),ql=String(q).trim().toLowerCase(),own=[],lib=[],ix=H?localIndex(H):null;
  D.items.forEach(function(it){
    if(skip&&skip.has(it.id))return;
    var h=hOf(it);if(h!==H&&!(H&&h===''))return;
    if(!matchAll((it.name+' '+(it.code||'')+' '+(it.vendor||'')).toLowerCase(),toks))return;
    if(h===H)own.push(it);else if(!localOf(it,ix))lib.push(it);
  });
  function so(a,b){var as=a.name.toLowerCase().indexOf(ql)===0?0:1,bs=b.name.toLowerCase().indexOf(ql)===0?0:1;return as-bs||nat.compare(a.name,b.name);}
  return {own:own.sort(so),lib:lib.sort(so)};
}
async function copyCardToActive(id){
  var c=D.cards.get(id),H=S.active;
  if(!c||!H||hOf(c)===H||!W()||S.copying)return;
  var ck=hOf(c)===''?c.id:(c.libraryId||'');
  if(ck&&arr('cards').some(function(x){return hOf(x)===H&&x.libraryId===ck;})){
    if(!await confirmDlg('Copy again?','“'+c.procedure+'” has already been copied to '+hName(H)+'. Make another copy?','Copy again'))return;
  }
  S.copying=true;
  try{
    var rec=flatCard(c);rec.id=newId('c');rec.hospitalId=H;rec.surgeonId='';if(ck)rec.libraryId=ck;else delete rec.libraryId;delete rec.updatedAt;
    rec.lines=rec.lines||[];
    var ids=[],seen=new Set();
    function want(x){if(x&&x.itemId&&!seen.has(x.itemId)&&D.items.has(x.itemId)){seen.add(x.itemId);ids.push(x.itemId);}}
    rec.lines.forEach(want);
    ['mayo','trolley'].forEach(function(k){if(rec[k]&&Array.isArray(rec[k].items))rec[k].items.forEach(want);});
    var map=new Map(),reused=0,added=0;
    for(var i=0;i<ids.length;i++){
      upShow([{n:'Items for the '+hShort(H)+' index',st:(i+1)+' / '+ids.length,p:Math.max(4,100*i/ids.length)}],'Copying “'+c.procedure+'”');
      var r=await localize(ids[i],H);
      if(!r){upHide();toast('Copy stopped part-way. Try again to finish.','err');return;}
      map.set(ids[i],r.id);if(r.created)added++;else reused++;
    }
    function remap(x){if(x&&x.itemId&&map.has(x.itemId))x.itemId=map.get(x.itemId);}
    rec.lines.forEach(remap);
    ['mayo','trolley'].forEach(function(k){if(rec[k]&&Array.isArray(rec[k].items))rec[k].items.forEach(remap);});
    var ok=await saveRec('cards',rec);upHide();
    if(ok){toast('Copied to '+hShort(H)+': '+cnt(reused,'item')+' reused, '+cnt(added,'item')+' added to the '+hShort(H)+' index.','long');navTo('#/card/'+rec.id);}
  }finally{S.copying=false;}
}
function importIntoHtml(){
  return '<label class="fld" style="margin:0 0 12px"><span>Import into</span><select id="imp_into"><option value="__file" selected>As in the file</option><option value="__lib">Library</option>'+hospList().map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name||x.id)+'</option>';}).join('')+'</select></label>';
}
/* ---------- surgeon variations: a variation card stores only a diff against its standard (base) card ---------- */
function mergeVariant(c){
  if(!c.baseCardId)return c;
  var b=D.cards.get(c.baseCardId);
  if(!b||b.baseCardId){var o=Object.assign({},c);o.lines=[];o._orphan=true;return o;}
  var v=c.variant||{},rm=new Set(v.remove||[]),q=v.qty||{},m=clone(b);
  m.id=c.id;m.hospitalId=c.hospitalId||'';m.surgeonId=c.surgeonId||'';m.procedure=c.procedure||b.procedure;m.baseCardId=c.baseCardId;m.variant=v;m.updatedAt=c.updatedAt;
  m.lines=(b.lines||[]).map(function(l){
    var o=Object.assign({},l);
    if(rm.has(l.itemId))o._tag='removed';
    else if(q[l.itemId]!=null&&(+q[l.itemId]||1)!==(+l.qty||1)){o._tag='qty';o._was=+l.qty||1;o.qty=+q[l.itemId]||1;}
    return o;
  }).concat((v.add||[]).filter(function(l){return l&&l.itemId;}).map(function(l){return Object.assign({},l,{_tag:'add'});}));
  m.setup=Object.assign({},b.setup||{});
  Object.keys(v.setup||{}).forEach(function(k){if(String(v.setup[k]||'').trim())m.setup[k]=v.setup[k];});
  m.variantNotes=String(v.notes||'').trim();
  return m;
}
function rebuild(){
  S.active=getActive();
  X.useCards=new Map();X.cardText=new Map();X.locCount=new Map();X.noLoc=0;X.surgCards=new Map();X.merged=new Map();X.variants=new Map();X.hist=new Map();X.codes=new Map();
  var specs=new Set(),groups=new Set();
  function use(id,cid){var a=X.useCards.get(id);if(!a){a=[];X.useCards.set(id,a);}if(a.indexOf(cid)<0)a.push(cid);}
  D.cards.forEach(function(c){
    var m=mergeVariant(c);X.merged.set(c.id,m);
    if(c.baseCardId){var vv=X.variants.get(c.baseCardId);if(!vv){vv=[];X.variants.set(c.baseCardId,vv);}vv.push(c.id);}
    var names=[];
    (m.lines||[]).forEach(function(l){
      var it=D.items.get(l.itemId);
      if(l._tag!=='removed'&&it)names.push(it.name);
      if(l.group)groups.add(l.group);
      if(l.itemId)use(l.itemId,c.id);
    });
    if(c.variant){(c.variant.remove||[]).forEach(function(i){use(i,c.id);});Object.keys(c.variant.qty||{}).forEach(function(i){use(i,c.id);});}
    if(m.specialty)specs.add(m.specialty);
    var sg=D.surgeons.get(c.surgeonId);
    X.cardText.set(c.id,[m.procedure,m.specialty,m.system,sg?sg.name:'standard',c.baseCardId?'variation':'',names.join(' ')].join(' ').toLowerCase());
    var k=c.surgeonId||'';var a2=X.surgCards.get(k);if(!a2){a2=[];X.surgCards.set(k,a2);}a2.push(c.id);
  });
  D.surgeons.forEach(function(s){if(s.specialty)specs.add(s.specialty);});
  X.specialties=Array.from(specs).sort(nat.compare);
  X.groups=Array.from(groups).sort(nat.compare);
  D.items.forEach(function(it){
    if(it.locationId&&D.locations.has(it.locationId))X.locCount.set(it.locationId,(X.locCount.get(it.locationId)||0)+1);else X.noLoc++;
    (it.barcodes||[]).forEach(function(b){var kk=GS1.key(b);if(!kk)return;var a=X.codes.get(kk);if(!a){a=[];X.codes.set(kk,a);}a.push(it);});
  });
  buildLocs();
  D.history.forEach(function(h){var kk=h.collection+'/'+h.docId,a=X.hist.get(kk);if(!a){a=[];X.hist.set(kk,a);}a.push(h);});
  X.hist.forEach(function(a){a.sort(function(x,y){return y.at-x.at;});});
}
rebuild();

function itemLoc(it){return it&&it.locationId&&D.locations.get(it.locationId)||null;}
/* ---- location tree helpers ---- */
function locKind(l){return l&&LKORD[l.kind]!=null?l.kind:'other';}
function buildLocs(){
  var kids=new Map(),roots=[],num=function(v){var n=parseFloat(v);return isFinite(n)?n:1e9;};
  D.locations.forEach(function(l){
    var p=l.parentId&&l.parentId!==l.id&&D.locations.get(l.parentId);
    if(p&&hOf(p)===hOf(l)){var a=kids.get(p.id);if(!a){a=[];kids.set(p.id,a);}a.push(l);}else roots.push(l);
  });
  var byOrd=function(a,b){return num(a.order)-num(b.order)||nat.compare(a.name||'',b.name||'');};
  roots.sort(function(a,b){return LKORD[locKind(a)]-LKORD[locKind(b)]||byOrd(a,b);});
  X.locKids=new Map();X.locPar=new Map();X.locRank=new Map();X.locOrder=[];X.locCode=new Map();X.locTot=new Map();X.locRoots=[];
  var seen=new Set(),rank=0;
  function walk(l,par){
    if(seen.has(l.id))return;seen.add(l.id);
    X.locRank.set(l.id,rank++);X.locOrder.push(l.id);if(par)X.locPar.set(l.id,par);else X.locRoots.push(l.id);
    var ks=(kids.get(l.id)||[]).slice().sort(byOrd);
    X.locKids.set(l.id,ks.map(function(k){return k.id;}));
    ks.forEach(function(k){walk(k,l.id);});
  }
  roots.forEach(function(l){walk(l,'');});
  D.locations.forEach(function(l){if(!seen.has(l.id))walk(l,'');});
  var direct=new Map();
  D.items.forEach(function(it){var l=it.locationId&&D.locations.get(it.locationId);if(!l)return;var o=direct.get(l.id);if(!o){o={};direct.set(l.id,o);}o[it.type]=(o[it.type]||0)+1;});
  for(var i=X.locOrder.length-1;i>=0;i--){
    var id=X.locOrder[i],t={_n:0},d=direct.get(id)||{};
    Object.keys(d).forEach(function(k){t[k]=d[k];t._n+=d[k];});
    (X.locKids.get(id)||[]).forEach(function(k){var kt=X.locTot.get(k);if(kt)Object.keys(kt).forEach(function(f){if(f!=='_n')t[f]=(t[f]||0)+kt[f];});});
    t._n=0;Object.keys(t).forEach(function(f){if(f!=='_n')t._n+=t[f];});
    X.locTot.set(id,t);
  }
  D.locations.forEach(function(l){(l.barcodes||[]).forEach(function(b){var k=GS1.key(b);if(k&&!X.locCode.has(k))X.locCode.set(k,l);});});
}
function locNames(id){var o=[],seen={},c=D.locations.get(id);while(c&&!seen[c.id]){seen[c.id]=1;o.unshift(c.name||'(unnamed)');var p=X.locPar.get(c.id);c=p&&D.locations.get(p);}return o;}
function locPath(id){return locNames(id).join(' › ');}
function locUnder(id,root){var seen={};while(id&&!seen[id]){if(id===root)return true;seen[id]=1;id=X.locPar.get(id);}return false;}
function locKeyCmp(a,b){if(!a)return b?1:0;if(!b)return -1;return (X.locRank.get(a)||0)-(X.locRank.get(b)||0);}
function aisleHtml(loc){
  if(!loc)return '<div class="aisle">'+ic('pin')+'<h2>No location</h2><span class="cnt"></span></div>';
  var ns=locNames(loc.id),last=ns.pop(),sub=ns.length?ns.join(' › '):(loc.area||'');
  return '<div class="aisle">'+ic(LKIC[locKind(loc)])+'<h2>'+esc(last)+(sub?'<small>'+esc(sub)+'</small>':'')+'</h2><span class="cnt"></span></div>';
}
function chipFor(it,binOnly,edit){
  var loc=itemLoc(it),bin=it&&it.bin?String(it.bin):'';
  var can=!!(edit&&it&&W()&&hOf(it)===S.active);
  function wrap(cls,inner,label){return can?'<button type="button" class="chip act '+cls+'" data-act="item-loc" data-id="'+esc(it.id)+'" aria-label="'+esc(label)+'">'+inner+'</button>':'<span class="chip '+cls+'">'+inner+'</span>';}
  if(!loc)return can?wrap('none',ic('pin')+'No location','Set location for '+it.name):'';
  if(binOnly){
    if(bin)return wrap('',ic('pin')+esc(bin),'Change location of '+it.name);
    return can?wrap('none',ic('pin')+'No bin','Change location of '+it.name):'';
  }
  return wrap('',ic('pin')+esc(locPath(loc.id))+(bin?' · '+esc(bin):''),'Change location of '+it.name);
}
var safeUrl=function(u){u=String(u||'').trim();return /^https?:\/\/[^\s<>"']+$/i.test(u)?u:'';};
var hostOf=function(u){try{return new URL(u).hostname.replace(/^www\./,'');}catch(e){return u;}};
var badge=function(t){return '<span class="badge t-'+esc(t)+'"><i class="tdot"></i>'+esc(TLABEL[t]||t||'Item')+'</span>';};
function tokens(q){return String(q||'').toLowerCase().split(/\s+/).filter(Boolean);}
function matchAll(h,toks){for(var i=0;i<toks.length;i++)if(h.indexOf(toks[i])<0)return false;return true;}
var surgName=function(id){var s=D.surgeons.get(id);return s?s.name:'';};
var cnt=function(n,w){return n+' '+w+(n===1?'':'s');};

/* ---------- toast / dialogs ---------- */
var toastT;
function toast(msg,kind){var t=$('#toast');t.textContent=msg;t.className='show'+(kind==='err'?' err':kind==='warn'?' warn':'')+(msg.length>44&&kind!=='err'&&kind!=='warn'?' lg':'');clearTimeout(toastT);toastT=setTimeout(function(){t.className='';},kind==='err'||kind==='warn'||kind==='long'?5200:2600);}
function dlg(title,body,buttons,opts){
  opts=opts||{};
  return new Promise(function(resolve){
    var m=$('#modal');
    var prevFocus=document.activeElement;
    m.innerHTML='<div class="ovl"><div class="sheet" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><h2>'+esc(title)+'</h2><div class="sheet-body">'+body+'</div><div class="sheet-act">'+
      buttons.map(function(b,i){return '<button type="button" class="btn '+(b.cls||'')+'" data-bi="'+i+'">'+esc(b.label)+'</button>';}).join('')+'</div></div></div>';
    var ovl=$('.ovl',m),sheet=$('.sheet',m);
    function close(v){document.removeEventListener('keydown',onKey,true);m.innerHTML='';try{prevFocus&&prevFocus.focus&&prevFocus.focus();}catch(e){}resolve(v);}
    function onKey(e){if(e.key==='Escape'){if(window.Scanner&&Scanner.isOpen())return;e.stopPropagation();close(null);}}
    document.addEventListener('keydown',onKey,true);
    ovl.addEventListener('click',function(e){if(e.target===ovl)close(null);});
    $$('[data-bi]',sheet).forEach(function(b){b.addEventListener('click',function(){
      var bt=buttons[+b.getAttribute('data-bi')];
      if(bt.value!==null&&opts.validate&&!opts.validate(sheet))return;
      close(bt.value===undefined?null:(typeof bt.value==='function'?bt.value(sheet):bt.value));
    });});
    if(opts.mount)opts.mount(sheet,close);
    var f=$('input,textarea,select,.btn',sheet);if(f&&!opts.noFocus)f.focus();
  });
}
function confirmDlg(title,msg,okLabel,danger){
  return dlg(title,'<p class="prewrap" style="margin:0">'+esc(msg)+'</p>',[{label:'Cancel',value:false},{label:okLabel||'OK',cls:danger?'dng fill':'pri',value:true}]).then(function(v){return v===true;});
}
function locOpts(h,extra,keep){
  var o=[{v:'',l:'No location'}].concat(X.locOrder.map(function(id){return D.locations.get(id);}).filter(function(l){return l&&(hOf(l)===h||l.id===keep);}).map(function(l){return {v:l.id,l:locPath(l.id)};}));
  if(extra)o.push({v:'__new__',l:'+ Add new location…'});
  return o;
}
function fieldHtml(f,val){
  var id='fd_'+f.key,v=val==null?'':val;
  if(f.type==='textarea')return '<label class="fld wide" for="'+id+'"><span>'+esc(f.label)+'</span><textarea id="'+id+'" rows="'+(f.rows||4)+'">'+esc(v)+'</textarea></label>';
  if(f.type==='date')return '<label class="fld" for="'+id+'"><span>'+esc(f.label)+'</span><input type="date" id="'+id+'" value="'+esc(v)+'"></label>';
  if(f.type==='select')return '<label class="fld" for="'+id+'"><span>'+esc(f.label)+'</span><select id="'+id+'">'+f.options.map(function(o){return '<option value="'+esc(o.v)+'"'+(String(o.v)===String(v)?' selected':'')+'>'+esc(o.l)+'</option>';}).join('')+'</select></label>';
  return '<label class="fld" for="'+id+'"><span>'+esc(f.label)+(f.req?' *':'')+'</span><input type="text" id="'+id+'" value="'+esc(v)+'" autocomplete="off"'+(f.list?' list="'+f.list+'"':'')+'></label>';
}
function formDialog(title,fields,values,saveLabel){
  values=values||{};
  return dlg(title,'<div class="form" style="grid-template-columns:1fr">'+fields.map(function(f){return fieldHtml(f,values[f.key]);}).join('')+'</div>',
    [{label:'Cancel',value:null},{label:saveLabel||'Save',cls:'pri',value:function(sh){var o={};fields.forEach(function(f){o[f.key]=$('#fd_'+f.key,sh).value.trim();});return o;}}],
    {validate:function(sh){var ok=true;fields.forEach(function(f){if(f.req){var el=$('#fd_'+f.key,sh);var bad=!el.value.trim();el.parentNode.classList.toggle('bad',bad);if(bad)ok=false;}});return ok;}});
}

/* ---------- writes ---------- */
async function writeRaw(fn){
  for(var a=0;a<2;a++){
    try{await fn();return {ok:true};}
    catch(e){var c=e&&e.code;if(a===0&&(c==='unavailable'||c==='resource_exhausted')){await sleep(900+Math.random()*700);continue;}return {ok:false,code:c,err:e};}
  }
}
function handleErr(c){
  if(c==='quota_exceeded')toast('The database is full. Delete some records before adding more.','err');
  else if(c==='invalid_argument'){S.readOnly=true;toast('Saving was refused. This view is now read-only.','err');schedule(true);}
  else if(c==='revoked'||c==='not_granted'||c==='capability_disabled'||c==='capability_removed')toast('Access to the data was withdrawn. Reload the page.','err');
  else toast('Could not save. Check your connection and try again.','err');
}
async function write(fn){var r=await writeRaw(fn);if(!r.ok)handleErr(r.code);return r.ok;}
function stripped(rec){var d=clone(rec);delete d.id;Object.keys(d).forEach(function(k){if(k.charAt(0)==='_')delete d[k];});return d;}
async function saveRec(coll,rec){
  rec.updatedAt=Date.now();var d=stripped(rec);
  var prev=(coll==='cards'||coll==='items')?D[coll].get(rec.id):null;
  if(prev){try{await recordHistory(coll,prev,d);}catch(e){console.warn('history',e);}}
  var ok=await write(function(){return S.db.collection(coll).doc(rec.id).set(d);});
  if(ok){d.id=rec.id;D[coll].set(rec.id,d);rebuild();}
  return ok;
}
async function delRec(coll,id){
  var ok=await write(function(){return S.db.collection(coll).doc(id).delete();});
  if(ok){D[coll].delete(id);rebuild();}
  return ok;
}

/* ---------- router ---------- */
var curHash=location.hash,scrollMap={};
function parts(){return location.hash.replace(/^#\/?/,'').split('/').filter(Boolean).map(function(s){try{return decodeURIComponent(s);}catch(e){return s;}});}
var navTo=function(h){location.hash=h;};
window.addEventListener('hashchange',function(){
  if(S.dirty&&location.hash!==curHash){
    var target=location.hash;
    try{history.replaceState(null,'',curHash||'#/cards');}catch(e){}
    confirmDlg('Discard changes?','You have unsaved changes. Leave without saving?','Discard',true).then(function(ok){if(ok){discardDraftUploads();S.dirty=false;navTo(target);}});
    return;
  }
  closeRun();closeLb();
  scrollMap[curHash]=window.scrollY;
  curHash=location.hash;S.keepNow=false;render(true);
});
window.addEventListener('beforeunload',function(e){if(S.dirty){e.preventDefault();e.returnValue='';}});
var rT;
function schedule(force){if(S.bulk)return;clearTimeout(rT);rT=setTimeout(function(){render(!!force);},60);}
function allLoaded(){return COLLS.every(function(c){return S.loaded[c];});}
function setNav(root){
  updateRail();
  var cn=$('#nav [data-nav=capture]');if(cn)cn.hidden=!W();
  var m={capture:'capture',cards:'cards',card:'cards',index:'index',item:'index',today:'today',list:'today',locations:'more',location:'more',putaway:'more',more:'more',surgeon:'more',note:'more'}[root]||'cards';
  $$('#nav a').forEach(function(a){a.classList.toggle('on',a.getAttribute('data-nav')===m);if(a.classList.contains('on'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
}
function render(force){
  if(!S.db){app.innerHTML=unavailableHtml();return;}
  if(!allLoaded()){app.innerHTML='<div class="body" style="align-items:center;padding-top:30vh;gap:14px">'+LOGO+'<p class="muted" style="margin:0;font-weight:600">Loading preference cards\u2026</p></div>';return;}
  if(S.keepNow&&!force)return;
  if(!force&&S.noRenderUntil>Date.now())return;
  if(S.onScroll){window.removeEventListener('scroll',S.onScroll);S.onScroll=null;}
  var p=parts(),root=p[0]||'cards';
  var key=location.hash;
  var isEd=(root==='card'&&(p[1]==='new'||p[2]==='edit'))||(root==='item');
  if(!isEd){S.draft=null;S.draftKey=null;}
  var ae=document.activeElement,fid=!force&&ae&&ae.id&&app.contains(ae)?ae.id:null,ss=fid?ae.selectionStart:null;
  var v;
  try{
    if(root==='card'&&p[1]==='new')v=vEditor(null);
    else if(root==='card'&&p[2]==='edit')v=vEditor(p[1]);
    else if(root==='card')v=vCard(p[1]);
    else if(root==='capture')v=vCapture();
    else if(root==='index')v=vIndex();
    else if(root==='item')v=vItem(p[1]);
    else if(root==='today')v=vToday();
    else if(root==='list')v=vList(p[1]);
    else if(root==='locations')v=vMore('more',['more','locations']);
    else if(root==='location')v=vLocation(p[1]);
    else if(root==='putaway')v=vPutaway();
    else if(root==='more'||root==='surgeon'||root==='note')v=vMore(root,p);
    else v=vCards();
  }catch(e){console.error(e);v={html:'<div class="body"><div class="empty"><h2>Something went wrong</h2><p>'+esc(e.message)+'</p><a class="btn" href="#/cards">Back to cards</a></div></div>'};}
  S.keepNow=!!v.keep;S.refresh=v.refresh||null;
  app.innerHTML=v.html;setNav(root);
  if(v.mount)v.mount();
  if(force)window.scrollTo(0,scrollMap[key]||0);
  if(fid){var el=document.getElementById(fid);if(el){try{el.focus();if(ss!=null)el.setSelectionRange(ss,ss);}catch(e){}}}
}
function unavailableHtml(){return '<div class="unavail"><div class="panel"><h2 style="font-size:19px;text-transform:none;letter-spacing:0;color:var(--fg)">Data unavailable</h2><p>Local storage is not available in this browser, so Pref Cards cannot open. Try Safari or Chrome, and turn off private browsing.</p></div></div>';}
function header(title,o){
  o=o||{};
  return '<header class="top'+(o.flow?' flow':'')+'"><div class="top-row">'+(o.back?'<a class="back" href="'+o.back+'" aria-label="Back">'+ic('back')+'</a>':'')+
   '<h1>'+esc(title)+'</h1><div class="top-actions">'+(o.actions||'')+'</div></div>'+(o.tools||'')+'</header>';
}
/* list header: big title scrolls away, search row stays stuck */
function listHeader(title,sub,searchHtml,actions){
  return '<header class="top collapse"><div class="th">'+(o_logo())+'<div style="flex:1;min-width:0"><h1>'+esc(title)+'</h1><p class="hs">'+hswBtn('top')+'<span class="subt">'+sub+'</span></p></div>'+syncPill()+'</div><div class="top-row">'+searchHtml+(actions||'')+'</div></header>';
}
function o_logo(){return LOGO;}
function searchField(id,din,ph,val,label){
  return '<div class="searchw">'+ic('search')+'<input type="text" class="search" id="'+id+'" data-in="'+din+'" placeholder="'+esc(ph)+'" value="'+esc(val)+'" autocomplete="off" enterkeyhint="search" aria-label="'+esc(label)+'"></div>';
}
var roBadge=function(){return S.readOnly?'<p class="hint" style="margin:0">View only. You do not have permission to edit.</p>':'';};
function emptyHtml(h,p,btn,ill){return '<div class="empty"><div class="ill">'+(ILL[ill||'tray']||ILL.tray)+'</div><h2>'+esc(h)+'</h2><p>'+p+'</p>'+(btn||'')+'</div>';}

/* ---------- Cards list ---------- */
function scopeCards(){
  return arr('cards').filter(function(c){var h=hOf(c);return h===S.active||(S.cards.lib&&S.active&&h==='');});
}
function filteredCards(){
  var f=S.cards,toks=tokens(f.q);
  return scopeCards().filter(function(c){
    if(f.spec&&(X.merged.get(c.id)||c).specialty!==f.spec)return false;
    if(f.tpl&&c.status!=='template')return false;
    if(f.surgeon==='__std'){if(c.surgeonId)return false;}else if(f.surgeon&&c.surgeonId!==f.surgeon)return false;
    return !toks.length||matchAll(X.cardText.get(c.id)||'',toks);
  }).sort(function(a,b){return nat.compare(a.procedure,b.procedure);});
}
function cardCounts(c){
  var ls=(c.lines||[]).filter(function(l){return l._tag!=='removed';}),n=ls.length,tr=0,im=0;
  ls.forEach(function(l){var it=D.items.get(l.itemId);if(it&&it.type==='tray')tr++;else if(it&&it.type==='implant')im++;});
  return {n:n,tr:tr,im:im};
}
function nLibCards(){return S.active?arr('cards').filter(function(c){return hOf(c)==='';}).length:0;}
function crowHtml(c,sub){
  var m=X.merged.get(c.id)||c,sg=surgName(c.surgeonId),k=cardCounts(m),lib=hOf(c)!==S.active,isv=!!c.baseCardId;
  return '<a class="row crow'+(sub?' sub':'')+'" href="#/card/'+esc(c.id)+'" '+specAttr(m.specialty)+'><span class="stile" aria-hidden="true">'+esc(specAbbr(m.specialty))+'</span>'+
    '<span class="mainc"><span class="ct">'+esc(c.procedure)+'</span>'+
    '<span class="cs">'+(sg?'<b>'+esc(sg)+'</b>':'<span class="std">Standard</span>')+(m.system?' · '+esc(m.system):'')+'</span>'+
    '<span class="cp">'+(lib?'<span class="tag lib">Library</span>':'')+(isv?'<span class="tag">Variation</span>':'')+'<span class="pill">'+cnt(k.n,'line')+'</span>'+(k.tr?'<span class="pill">'+cnt(k.tr,'tray')+'</span>':'')+(k.im?'<span class="pill">'+cnt(k.im,'implant')+'</span>':'')+(m.status==='template'?'<span class="tag warn">Template</span>':'')+'</span></span>'+
    ic('chev','chev')+'</a>';
}
function cardsListHtml(){
  var l=filteredCards(),own=ownOf('cards').length,nlib=nLibCards(),hn=hShort(S.active);
  if(!own&&!l.length){
    if(!S.active)return emptyHtml('The Library has no cards yet','Library cards are shared templates that every hospital can copy. Create one with <b>New card</b>, or restore a backup from More.',W()?'<a class="btn pri" href="#/card/new">'+ic('plus')+'New card</a>':'','cards');
    return emptyHtml('No '+hn+' cards yet','Capture one from a list or photo, or copy a Library template and make it yours. Nothing from other hospitals shows here.',
      '<div class="btnrow" style="justify-content:center">'+(W()?'<a class="btn pri" href="#/capture">'+ic('camera')+'Capture a card</a>':'')+(nlib?'<button class="btn" data-act="cards-lib-on">'+ic('cards')+'Library templates <span class="muted">'+nlib+'</span></button>':'')+(W()?'<a class="btn" href="#/card/new">'+ic('plus')+'New card</a>':'')+'</div>','cards');
  }
  if(!l.length)return emptyHtml('No cards match','Try a different search or clear the filters.','<button class="btn" data-act="cards-clear">Clear filters</button>','search');
  var showHint=S.cards.lib&&S.active&&!own;
  var set=new Set(l.map(function(c){return c.id;})),vmap=new Map(),tops=[];
  l.forEach(function(c){
    if(c.baseCardId&&set.has(c.baseCardId)){var a=vmap.get(c.baseCardId);if(!a){a=[];vmap.set(c.baseCardId,a);}a.push(c);}
    else tops.push(c);
  });
  var searching=!!S.cards.q.trim();
  return '<div class="listmeta"><span>'+cnt(l.length,'card')+'</span></div>'+(showHint?'<p class="hint" style="margin:0 2px">These are Library templates. Open one and choose <b>Copy to '+esc(hn)+'</b> to use it here.</p>':'')+'<div class="cards-list">'+tops.map(function(c){
    var vs=vmap.get(c.id);if(!vs)return crowHtml(c);
    vs.sort(function(a,b){return nat.compare(surgName(a.surgeonId),surgName(b.surgeonId));});
    return '<div class="cgrp">'+crowHtml(c)+'<details class="vgrp" data-b="'+esc(c.id)+'"'+(searching||S.vopen[c.id]?' open':'')+'><summary>'+ic('user')+cnt(vs.length,'surgeon variation')+ic('down','cv')+'</summary><div class="vlist">'+vs.map(function(v){return crowHtml(v,true);}).join('')+'</div></details></div>';
  }).join('')+'</div>';
}
function vCards(){
  var f=S.cards,vis=scopeCards(),own=ownOf('cards').length,nlib=nLibCards();
  var ntpl=vis.filter(function(c){return c.status==='template';}).length;
  var specs=Array.from(new Set(vis.map(function(c){return (X.merged.get(c.id)||c).specialty;}).filter(Boolean))).sort(nat.compare);
  var chips='<div class="strip" role="group" aria-label="Specialty">'+'<button class="chipf'+(f.spec?'':' on')+'" data-act="spec" data-v="">All</button>'+(ntpl?'<button class="chipf'+(f.tpl?' on':'')+'" data-act="tpl" aria-pressed="'+!!f.tpl+'">Templates <small>'+ntpl+'</small></button>':'')+(nlib?'<button class="chipf'+(f.lib?' on':'')+'" data-act="cards-lib" aria-pressed="'+!!f.lib+'">Library templates <small>'+nlib+'</small></button>':'')+specs.map(function(s){return '<button class="chipf'+(f.spec===s?' on':'')+'" data-act="spec" data-v="'+esc(s)+'" '+specAttr(s)+'><span class="tdot" style="background:hsl(var(--sh) var(--sts) var(--stl))"></span>'+esc(s)+'</button>';}).join('')+'</div>';
  var sel='<div class="selrow"><label class="fld"><span>'+ic('user')+'Surgeon</span><select id="sg" data-in="cards.surgeon"><option value="">All surgeons</option><option value="__std"'+(f.surgeon==='__std'?' selected':'')+'>Standard (no surgeon)</option>'+ownOf('surgeons').sort(function(a,b){return nat.compare(a.name,b.name);}).map(function(s){return '<option value="'+esc(s.id)+'"'+(f.surgeon===s.id?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+'</select></label></div>';
  var sub=cnt(own,'card')+' · '+cnt(specs.length,'specialty').replace('specialtys','specialties');
  var hd=listHeader('Preference cards',sub,searchField('q','cards.q','Search cards, surgeons, items',f.q,'Search cards'),W()?'<a class="btn pri icon" href="#/card/new" aria-label="New card">'+ic('plus','')+'</a>':'');
  return {html:hd+'<div class="body">'+roBadge()+(vis.length||nlib?'<div class="filters">'+chips+sel+'</div>':'')+'<div id="list">'+cardsListHtml()+'</div></div>',
    refresh:function(){$('#list').innerHTML=cardsListHtml();}};
}

/* ---------- Card view ---------- */
function resolveLines(c){
  return (c.lines||[]).map(function(l,i){
    var it=D.items.get(l.itemId);
    return {l:l,i:i,it:it,type:it&&it.type||'instrument',key:l.itemId+'|'+(l.group||''),tag:l._tag||'',was:l._was};
  });
}
function lineHtml(r,pick,byLoc){
  var l=r.l,it=r.it,q=(+l.qty||1),rem=r.tag==='removed';
  var name=it?esc(it.name):'<i>(item removed)</i>';
  var vtag=r.tag==='add'?'<span class="tag vt add">+ surgeon</span>':rem?'<span class="tag vt rem">– removed</span>':r.tag==='qty'?'<span class="tag vt qty">qty changed (was ×'+(r.was||1)+')</span>':'';
  var main='<span class="lbody"><span class="nm">'+(pick||!it?name:'<a class="nm" href="#/item/'+esc(it.id)+'">'+name+'</a>')+'</span>'+vtag+
    (l.group?'<span class="tag">'+esc(l.group)+'</span>':'')+(l.note?'<span class="ln-note">'+esc(l.note)+'</span>':'')+'</span>';
  var qty='<span class="qty num'+(q>1?' n':'')+'">'+(q>1?'×'+q:'1')+'</span>';
  var chip=it?chipFor(it,byLoc,true):'';
  if(pick)return '<label class="line pick"><input type="checkbox" class="tick" data-act="tick" data-key="'+esc(r.key)+'"'+(S.ticks[r.key]?' checked':'')+'><span class="box"></span>'+qty+main+chip+'</label>';
  var contents=it&&it.type==='tray'&&it.contents&&it.contents.trim()&&!rem?'<details class="tray"><summary>Tray contents</summary><ul>'+it.contents.split(/\n/).filter(function(x){return x.trim();}).map(function(x){return '<li>'+esc(x.trim())+'</li>';}).join('')+'</ul></details>':'';
  return '<li class="line'+(rem?' removed':'')+'">'+qty+main+chip+contents+'</li>';
}
function vCard(id){
  var c0=D.cards.get(id);
  if(!c0)return {html:header('Card not found',{back:'#/cards'})+'<div class="body">'+emptyHtml('Card not found','It may have been deleted.','<a class="btn" href="#/cards">Back to cards</a>','search')+'</div>'};
  var c=X.merged.get(id)||c0,isVar=!!c0.baseCardId,base=isVar?D.cards.get(c0.baseCardId):null;
  S.ticks=lsGet('pc.ticks.'+id,{});
  var sg=D.surgeons.get(c.surgeonId),rows=resolveLines(c),prow=rows.filter(function(r){return r.tag!=='removed';}),pick=S.pick,tpl=c.status==='template';
  var su=c.setup||{},sd=SETUP.filter(function(s){return su[s[0]]&&String(su[s[0]]).trim();});
  var k=cardCounts(c),canCopy=W()&&S.active&&hOf(c0)!==S.active;
  var gp=generalPhotos(c),nPos=gp.filter(function(p){return p.section==='position';}).length,nSet=gp.filter(function(p){return p.section==='setup';}).length;S.lbLists={};
  var nHist=(X.hist.get('cards/'+id)||[]).length;
  /* toolbar */
  var tb='<div class="toolbar screenonly">'+
    '<button class="btn pri big" data-act="pick-toggle" aria-pressed="'+pick+'">'+ic('check')+'Pick</button>'+
    '<button class="btn icon" data-act="print" aria-label="Print">'+ic('print')+'</button>'+
    (W()?'<a class="btn icon" href="#/card/'+esc(id)+'/edit" aria-label="Edit card">'+ic('edit')+'</a>':'')+
    '<details class="menu"><summary class="btn icon" aria-label="More actions" role="button">'+ic('more')+'</summary><div class="pop">'+
      (canCopy?'<button type="button" data-act="copy-card" data-id="'+esc(id)+'">'+ic('copy')+'Copy to '+esc(hShort(S.active))+'</button>':'')+
      (W()&&!isVar&&!canCopy?'<button type="button" data-act="make-var" data-id="'+esc(id)+'">'+ic('user')+'Make surgeon variation</button>':'')+
      '<button type="button" data-act="history" data-c="cards" data-id="'+esc(id)+'">'+ic('history')+'History'+(nHist?' ('+nHist+')':'')+'</button>'+
      (W()&&!isVar?'<button type="button" data-act="dup" data-id="'+esc(id)+'">'+ic('copy')+'Duplicate card</button>':'')+
      (W()?'<button type="button" class="dng" data-act="del-card" data-id="'+esc(id)+'">'+ic('trash')+'Delete card</button>':'')+
    '</div></details></div>';
  /* setup tiles */
  var setupHtml=sd.length?'<section class="screenonly" id="sec-setup" aria-label="Setup"><div class="sec-h"><h2>Setup</h2>'+(nSet?camBadge(nSet):'')+'</div><dl class="stiles">'+sd.map(function(s){
    var v=String(su[s[0]]).trim(),cls=v.length>120||/\n/.test(v)&&v.length>60?' xwide':v.length>34?' wide':'';
    var ov=isVar&&c0.variant&&c0.variant.setup&&String(c0.variant.setup[s[0]]||'').trim();
    return '<div class="st'+cls+'"><span class="ico">'+ic(SETUP_IC[s[0]]||'note')+'</span><div class="sv"><dt>'+s[1]+(ov?' <span class="tag vt add">surgeon</span>':'')+(s[0]==='position'&&nPos?camBadge(nPos):'')+'</dt><dd>'+esc(v)+'</dd></div></div>';
  }).join('')+'</dl></section>':'';
  var notesHtml=c.notes&&c.notes.trim()?'<section class="panel screenonly callout"><span class="ico">'+ic('note')+'</span><div style="min-width:0"><div class="sec-h" style="margin:2px 0 4px"><h2>Card notes</h2></div><div class="prewrap">'+esc(c.notes)+'</div></div></section>':'';
  var vnotes=c.variantNotes?'<section class="panel screenonly callout"><span class="ico">'+ic('user')+'</span><div style="min-width:0"><div class="sec-h" style="margin:2px 0 4px"><h2>Surgeon variation notes</h2></div><div class="prewrap">'+esc(c.variantNotes)+'</div></div></section>':'';
  var surgHtml=sg&&(sg.gloves||sg.notes)?'<section class="panel screenonly" style="padding:6px 14px"><details class="sd"'+(sg.notes&&sg.notes.length<140?' open':'')+'><summary><span class="avatar">'+esc(sg.name.replace(/^(A\/Prof|Prof|Mr|Mrs|Ms|Miss|Dr)\.?\s+/i,'').charAt(0).toUpperCase())+'</span><b>'+esc(sg.name)+'</b>'+(sg.gloves?'<span class="pill">Gloves '+esc(sg.gloves)+'</span>':'')+(sg.notes?'<span class="tag">Notes</span>':'')+(sg.notes?ic('down','cv'):'')+'</summary>'+(sg.notes?'<div class="prewrap" style="margin:4px 0 10px">'+esc(sg.notes)+'</div>':'')+'</details></section>':'';
  var info=setupHtml+vnotes+notesHtml+surgHtml;
  /* pick bar */
  var bar='';
  if(pick){
    bar='<div class="pickbar screenonly"><div class="pb-row"><div class="ring" id="ring"><span id="ringn">0</span></div><div class="pb-t"><span class="prog" id="prog"></span><span class="pb-sub" id="pbsub"></span></div><div class="pb-btns"><button class="btn icon ghost" data-act="pick-scan" aria-label="Scan barcode to tick">'+ic('scan')+'</button><button class="btn icon ghost" data-act="pick-reset" aria-label="Reset picks">'+ic('undo')+'</button><button class="btn pri sm" data-act="pick-toggle">Done</button></div></div><div class="seg" role="group" aria-label="Order"><button data-act="pick-sort" data-v="type" class="'+(S.pickSort==='type'?'on':'')+'">By type</button><button data-act="pick-sort" data-v="loc" class="'+(S.pickSort==='loc'?'on':'')+'">By location</button></div><div class="bar"><i id="progbar"></i></div></div>';
  }
  /* sections */
  var secs='';
  if(!rows.length)secs=emptyHtml('No items on this card','Add trays, instruments and consumables from the editor.',W()&&!isVar?'<a class="btn pri" href="#/card/'+esc(id)+'/edit">'+ic('edit')+'Edit card</a>':'','tray');
  else if(pick&&S.pickSort==='loc'){
    var gm=new Map();
    prow.forEach(function(r){var kk=r.it&&itemLoc(r.it)?r.it.locationId:'';if(!gm.has(kk))gm.set(kk,[]);gm.get(kk).push(r);});
    var keys=Array.from(gm.keys()).sort(locKeyCmp);
    secs='<div class="stack">'+keys.map(function(kk){
      var rs=gm.get(kk).sort(function(a,b){return nat.compare(a.it&&a.it.bin||'',b.it&&b.it.bin||'')||(TORD[a.type]-TORD[b.type])||a.i-b.i;});
      var loc=D.locations.get(kk);
      return '<div class="sgrp">'+aisleHtml(loc)+'<ul class="lines">'+rs.map(function(r){return lineHtml(r,true,true);}).join('')+'</ul></div>';
    }).join('')+'</div>';
  }else{
    var src=pick?prow:rows;
    secs='<div class="stack">'+TYPES.map(function(t){
      var rs=src.filter(function(r){return r.type===t[0];});if(!rs.length)return '';
      return '<div class="sgrp"><div class="sech t-'+t[0]+'"><i class="tdot"></i><h2>'+t[1]+'</h2><span class="cnt">'+rs.length+'</span></div><ul class="lines">'+rs.map(function(r){return lineHtml(r,pick,false);}).join('')+'</ul></div>';
    }).join('')+'</div>';
  }
  var notice=tpl?'<div class="warnbox screenonly" role="note">'+ic('warn')+'<span><b>Template.</b> Template from manufacturer/online sources – verify against your local set lists and surgeon before use.</span>'+(W()&&!isVar?'<button class="btn" data-act="verify" data-id="'+esc(id)+'">Mark as verified</button>':'')+'</div>':'';
  var copyBar=canCopy?'<div class="banner screenonly" role="note"><span><b>'+(hOf(c0)===''?'Library card':esc(hName(hOf(c0)))+' card')+'.</b> Copy it to '+esc(hName(S.active))+' to use and edit it there. Its items are added to the '+esc(hShort(S.active))+' index, and only the copy refers to them.</span><button class="btn pri" data-act="copy-card" data-id="'+esc(id)+'">'+ic('copy')+'Copy to '+esc(hShort(S.active))+'</button></div>':'';
  var varBar=isVar?'<div class="banner screenonly vbar" role="note"><span>'+(base?'<b>'+esc(sg?sg.name:'Surgeon')+' variation</b> of <b>'+esc(base.procedure)+'</b>. Tags show what differs from the standard card; edits to the standard card carry through.':'<b>The standard card for this variation is missing.</b> Delete this card or restore the standard card from history.')+'</span>'+(base?'<a class="btn" href="#/card/'+esc(base.id)+'">Open standard card</a>':'')+'</div>':'';
  var nVar=(X.variants.get(id)||[]).length;
  var varList=nVar&&!isVar?'<section class="screenonly" id="sec-vars"><div class="sech"><h2>Surgeon variations</h2><span class="cnt">'+nVar+'</span></div><div class="cards-list">'+X.variants.get(id).map(function(vid){return crowHtml(D.cards.get(vid),false);}).join('')+'</div></section>':'';
  var srcs=(c.sources||[]).filter(Boolean);
  var srcHtml=srcs.length?'<section class="panel screenonly src"><h2>'+ic('index')+'Sources</h2><ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px">'+srcs.map(function(u){var su_=safeUrl(u);return '<li>'+(su_?'<a href="'+esc(su_)+'" target="_blank" rel="noopener noreferrer">'+esc(su_)+'</a>':esc(u))+'</li>';}).join('')+'</ul></section>':'';
  var jmp=[];if(sd.length)jmp.push(['setup','Setup']);if(trayHas(c,'mayo'))jmp.push(['mayo','Mayo']);if(stepsOf(c).length)jmp.push(['steps','Steps']);if(rows.length)jmp.push(['items','Items']);if(gp.length)jmp.push(['photos','Photos']);
  var jump=jmp.length>1?'<nav class="jump screenonly" aria-label="Jump to section"><div class="seg" role="group">'+jmp.map(function(x){return '<button type="button" data-act="jump-sec" data-v="'+x[0]+'">'+x[1]+'</button>';}).join('')+'</div></nav>':'';
  var head,bodyIn;
  if(pick){
    head=header(c.procedure,{back:'#/cards',flow:true});
    if(info)info='<details class="panel screenonly" style="padding:4px 14px"><summary style="cursor:pointer;min-height:46px;display:flex;align-items:center;font-weight:700">Setup, notes and surgeon</summary><div style="display:flex;flex-direction:column;gap:14px;margin:6px 0 10px">'+info+'</div></details>';
    bodyIn='<div class="body screenonly">'+bar+info+secs+srcHtml+'</div>';
  }else{
    var pills='<span class="pill">'+esc(hName(hOf(c0)))+'</span><span class="pill">'+cnt(k.n,'line')+'</span>'+(k.tr?'<span class="pill">'+cnt(k.tr,'tray')+'</span>':'')+(k.im?'<span class="pill">'+cnt(k.im,'implant')+'</span>':'');
    head='<header class="top hero" '+specAttr(c.specialty)+' data-abbr="'+esc(specAbbr(c.specialty))+'"><div class="hero-nav"><a class="back" href="#/cards" aria-label="Back to cards">'+ic('back')+'</a><span class="over">'+esc(isVar?'Surgeon variation · '+(c.specialty||''):c.specialty||'Preference card')+'</span>'+(tpl?'<span class="tag tplflag">Template</span>':'')+'</div>'+
      '<h1>'+esc(c.procedure)+'</h1><div class="hero-meta">'+(sg?'<span class="hm">'+ic('user')+esc(sg.name)+'</span>':'<span class="hm std">Standard (any surgeon)</span>')+(c.system?'<span class="hm">'+ic('tray')+esc(c.system)+'</span>':'')+'</div><div class="hero-pills">'+pills+'</div></header>';
    bodyIn='<div class="body hasHero screenonly">'+tb+copyBar+varBar+notice+jump+setupHtml+vnotes+surgHtml+trayViewHtml(c,'mayo')+trayViewHtml(c,'trolley')+stepsViewHtml(c)+'<div id="sec-items">'+secs+'</div>'+varList+photosViewHtml(c,gp)+filesViewHtml(c)+notesHtml+srcHtml+'</div>';
  }
  return {html:head+bodyIn+printHtml(c,sg,prow,su,sd),
    mount:function(){updatePickUi();if(!pick)setupSpy(jmp.map(function(x){return x[0];}));}};
}
function printHtml(c,sg,rows,su,sd){
  var d=new Date().toLocaleDateString('en-AU',{day:'2-digit',month:'short',year:'numeric'});
  var h='<div class="printonly"><div class="ph"><h1>'+esc(c.procedure)+'</h1><div><b>'+(sg?esc(sg.name):'Standard')+'</b><br>'+esc(c.specialty||'')+'<br>'+d+'</div></div>';
  if(sd.length)h+='<div class="ps">'+sd.map(function(s){return '<div><b>'+s[1]+':</b> '+esc(su[s[0]])+'</div>';}).join('')+'</div>';
  if(c.notes&&c.notes.trim())h+='<div class="ps"><div style="grid-column:1/-1"><b>Notes:</b> '+esc(c.notes)+'</div></div>';
  h+='<div class="pcols">'+TYPES.map(function(t){
    var rs=rows.filter(function(r){return r.type===t[0];});if(!rs.length)return '';
    return '<div class="pg"><h3>'+t[1]+'</h3>'+rs.map(function(r){
      var q=+r.l.qty||1,it=r.it,loc=itemLoc(it);
      return '<div class="pl"><span class="pbox"></span><span class="pn">'+(q>1?'<span class="pq">×'+q+'</span> ':'')+esc(it?it.name:'(item removed)')+(r.l.group?' ['+esc(r.l.group)+']':'')+(r.l.note?'<small>'+esc(r.l.note)+'</small>':'')+'</span><span class="pw">'+(loc?esc(locPath(loc.id))+(it.bin?' · '+esc(it.bin):''):'')+'</span></div>';
    }).join('')+'</div>';
  }).join('')+'</div>'+printExtras(c)+'</div>';
  return h;
}
function updatePickUi(){
  var boxes=$$('input.tick'),done=boxes.filter(function(b){return b.checked;}).length,tot=boxes.length,pc=tot?100*done/tot:0;
  var p=$('#prog');if(p)p.textContent=done+' / '+tot+' picked';
  var b=$('#progbar');if(b)b.style.width=pc+'%';
  var rg=$('#ring');if(rg){rg.style.setProperty('--p',pc.toFixed(1));var rn=$('#ringn');if(rn)rn.textContent=done;}
  var ps=$('#pbsub');if(ps)ps.textContent=tot&&done===tot?'All picked':(tot-done)+' to go';
  $$('.sgrp').forEach(function(g){var bs=$$('input.tick',g);var c=$('.cnt',g);if(c&&bs.length)c.textContent=bs.filter(function(x){return x.checked;}).length+' / '+bs.length;});
}

/* ---------- Draft binding ---------- */
function setPath(o,path,val){var k=path.split('.');for(var i=0;i<k.length-1;i++){if(o[k[i]]==null)o[k[i]]={};o=o[k[i]];}o[k[k.length-1]]=val;}
function markDirty(){S.dirty=true;}

/* setup fields: show filled ones, offer the rest as "add" chips */
function setupSecHtml(kind){
  var isEd=kind==='ed',isV=isEd&&!!S.draft.baseCardId,vbase=isV?(D.cards.get(S.draft.baseCardId)||{}):{};
  var su=isEd?(isV?(S.draft.variant.setup||(S.draft.variant.setup={})):(S.draft.setup||{})):(S.cap.draft.setup||{});
  var show=isEd?(S.draft._show||(S.draft._show={})):S.cap.showSet;
  var list=isEd?SETUP:SETUP.concat([['__notes','Card notes']]);
  function val(k){return k==='__notes'?S.cap.draft.notes:su[k];}
  function attr(k){return k==='__notes'?'data-cap="notes"':(isEd?(isV?'data-d="variant.setup.':'data-d="setup.'):'data-cap="setup.')+k+'"';}
  function ph(k){var b=isV&&vbase.setup&&vbase.setup[k];return b?' placeholder="Standard: '+esc(String(b).slice(0,80))+'"':'';}
  var vis=[],hid=[];
  list.forEach(function(s){(String(val(s[0])||'').trim()||show[s[0]]?vis:hid).push(s);});
  var h='<div class="form setup-form">'+vis.map(function(s){
    return '<label class="fld'+(s[0]==='position'||s[0]==='notes'||s[0]==='__notes'?' wide':'')+'"><span>'+ic(SETUP_IC[s[0]]||'note')+s[1]+'</span><textarea rows="2" '+attr(s[0])+ph(s[0])+'>'+esc(val(s[0])||'')+'</textarea></label>';
  }).join('')+'</div>';
  if(hid.length)h+='<div class="addf"><span class="addf-l">'+(vis.length?'Add another setup field':'Add setup field')+'</span><div class="strip wrap">'+hid.map(function(s){return '<button type="button" class="chipf dashed" data-act="setup-add" data-m="'+kind+'" data-v="'+s[0]+'">'+ic('plus')+s[1]+'</button>';}).join('')+'</div></div>';
  return h;
}
function refreshSetup(kind){var el=$('#setup-sec');if(el)el.innerHTML=setupSecHtml(kind);}

/* ---------- Card editor ---------- */
function vEditor(id){
  var key=location.hash,isNew=id==null;
  if(S.draftKey!==key||!S.draft){
    var c=isNew?{id:newId('c'),procedure:'',specialty:'',surgeonId:'',system:'',status:'verified',setup:{},notes:'',lines:[],hospitalId:S.active,_new:true}:(D.cards.get(id)&&clone(D.cards.get(id)));
    if(!c)return {html:header('Card not found',{back:'#/cards'})+'<div class="body">'+emptyHtml('Card not found','It may have been deleted.','<a class="btn" href="#/cards">Back to cards</a>','search')+'</div>'};
    c.setup=c.setup||{};c.lines=c.lines||[];c._src=(c.sources||[]).join('\n');c._up=[];S.draft=c;S.draftKey=key;S.dirty=false;
  }
  var c2=S.draft;
  if(c2.baseCardId){if(!W())return {html:header('Edit card',{back:'#/cards'})+'<div class="body">'+emptyHtml('View only','You do not have permission to edit.','<a class="btn" href="#/cards">Back</a>','user')+'</div>'};return vVarEditor(c2,id);}
  normDraft(c2);
  if(!W())return {html:header('Edit card',{back:'#/cards'})+'<div class="body">'+emptyHtml('View only','You do not have permission to edit.','<a class="btn" href="#/cards">Back</a>','user')+'</div>'};
  var back=isNew?'#/cards':'#/card/'+esc(id);
  var h=header(isNew?'New card':'Edit card',{back:back,actions:hTag(hOf(c2))});
  h+='<div class="body">';
  h+='<section class="fsec"><h2>'+ic('cards')+'Procedure</h2><div class="form">'+
    '<label class="fld wide"><span>Procedure *</span><input type="text" id="e_proc" data-d="procedure" value="'+esc(c2.procedure)+'" autocomplete="off"></label>'+
    '<label class="fld"><span>Specialty</span><input type="text" data-d="specialty" list="dl-spec" value="'+esc(c2.specialty)+'" autocomplete="off"></label>'+
    '<label class="fld"><span>Surgeon</span><select data-d="surgeonId"><option value="">Standard / any</option>'+surgIn(hOf(c2),c2.surgeonId).sort(function(a,b){return nat.compare(a.name,b.name);}).map(function(s){return '<option value="'+esc(s.id)+'"'+(c2.surgeonId===s.id?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+'</select></label>'+
    '<label class="fld"><span>System / implant range</span><input type="text" data-d="system" value="'+esc(c2.system||'')+'" placeholder="e.g. Stryker Triathlon" autocomplete="off"></label>'+
    '<div class="fld"><span>Status</span><div class="seg full" role="radiogroup" aria-label="Status"><label class="segr"><input type="radio" name="e_status" data-d="status" value="verified"'+(c2.status!=='template'?' checked':'')+'><span>Verified</span></label><label class="segr"><input type="radio" name="e_status" data-d="status" value="template"'+(c2.status==='template'?' checked':'')+'><span>Template</span></label></div></div>'+
    '</div></section>';
  h+='<section class="fsec"><h2>'+ic('position')+'Setup</h2><div id="setup-sec">'+setupSecHtml('ed')+'</div></section>';
  h+='<section class="fsec" id="sec-ed-mayo"><h2>'+ic('mayo')+'Mayo stand</h2><div id="edb-mayo">'+trayEdHtml('mayo')+'</div></section>';
  h+='<section class="fsec" id="sec-ed-trolley"><h2>'+ic('trolley')+'Back table</h2><div id="edb-trolley">'+trayEdHtml('trolley')+'</div></section>';
  h+='<section class="fsec" id="sec-ed-steps"><h2>'+ic('steps')+'Sequence of surgery</h2><div id="edb-steps">'+stepsEdHtml()+'</div></section>';
  h+='<section><div class="sech"><h2>Items on this card</h2><span class="cnt" id="ed-count"></span></div><ul class="ed-lines" id="ed-lines"></ul></section>';
  h+=addItemSecHtml(c2);
  if(canPh()||c2.photos.length)h+='<section class="fsec" id="sec-ed-photos"><h2>'+ic('camera')+'Photos</h2><div id="edb-photos">'+photosEdHtml()+'</div></section>';
  h+='<section class="fsec" id="sec-ed-files"><h2>'+ic('pdf')+'Technique guide (PDF)</h2><div id="edb-files">'+filesEdHtml()+'</div></section>';
  h+='<section class="fsec"><h2>'+ic('note')+'Notes and sources</h2><div class="form"><label class="fld wide"><span>Card notes</span><textarea rows="3" data-d="notes">'+esc(c2.notes||'')+'</textarea></label><label class="fld wide"><span>Sources (one web address per line)</span><textarea rows="2" data-d="_src" autocapitalize="off">'+esc(c2._src||'')+'</textarea></label></div></section>';
  h+='<datalist id="dl-spec">'+X.specialties.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist><datalist id="dl-groups">'+X.groups.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist>';
  h+='<div class="savebar"><button class="btn" data-act="ed-cancel">Cancel</button><button class="btn pri" data-act="ed-save">'+ic('check')+'Save card</button></div></div>';
  return {html:h,keep:true,mount:function(){renderEdLines();if(S.edScroll){var se=document.getElementById('sec-ed-'+S.edScroll);S.edScroll=null;if(se)se.scrollIntoView({block:'start'});}}};
}
function renderEdLines(){
  var ul=$('#ed-lines');if(!ul||!S.draft)return;var ls=edLines(),pre=edPre();
  $('#ed-count').textContent=cnt(ls.length,'line');
  if(!ls.length){ul.innerHTML='<li class="hint" style="padding:6px 2px">'+(S.draft.baseCardId?'Nothing added. Search below for a line only this surgeon uses.':'No items yet. Search below to add the first one.')+'</li>';return;}
  ul.innerHTML=ls.map(function(l,i){
    var it=D.items.get(l.itemId);
    return '<li class="ed-line"><div class="ed-top"><span class="nm">'+(it?esc(it.name):'(item removed)')+'</span>'+(it?badge(it.type):'')+(it?chipFor(it):'')+'</div><div class="ed-ctl">'+
     '<div class="stepper"><button type="button" data-act="qty" data-i="'+i+'" data-n="-1" aria-label="Decrease quantity">−</button><input type="number" inputmode="numeric" min="1" data-d="'+pre+'.'+i+'.qty" data-num="1" value="'+(+l.qty||1)+'" aria-label="Quantity"><button type="button" data-act="qty" data-i="'+i+'" data-n="1" aria-label="Increase quantity">+</button></div>'+
     '<input type="text" data-d="'+pre+'.'+i+'.note" value="'+esc(l.note||'')+'" placeholder="Note" aria-label="Line note" autocomplete="off">'+
     '<input type="text" class="grp" list="dl-groups" data-d="'+pre+'.'+i+'.group" value="'+esc(l.group||'')+'" placeholder="Group (e.g. On side)" aria-label="Group" autocomplete="off">'+
     '<div class="mv"><button type="button" class="btn" data-act="mv" data-i="'+i+'" data-n="-1" aria-label="Move up"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button type="button" class="btn" data-act="mv" data-i="'+i+'" data-n="1" aria-label="Move down"'+(i===ls.length-1?' disabled':'')+'>'+ic('dn')+'</button><button type="button" class="btn dng" data-act="rm" data-i="'+i+'" aria-label="Remove line">'+ic('trash')+'Remove</button></div>'+
     '</div></li>';
  }).join('');
}
function flatCard(c){
  var m=clone(X.merged.get(c.id)||c);
  if(m.lines)m.lines=m.lines.filter(function(l){return l._tag!=='removed';}).map(function(l){var o=Object.assign({},l);delete o._tag;delete o._was;return o;});
  ['baseCardId','variant','variantNotes','_orphan'].forEach(function(k){delete m[k];});
  return m;
}
function edHosp(){return S.draft&&S.draft.hospitalId||'';}
function resRow(it,H){return '<button type="button" class="res" data-act="addline" data-id="'+esc(it.id)+'"><span class="nm">'+esc(it.name)+'</span>'+badge(it.type)+(hOf(it)!==H?'<span class="tag lib">Library</span>':'')+(it.code?'<span class="muted num" style="font-size:13px">'+esc(it.code)+'</span>':'')+(it.vendor&&it.type==='suture'?'<span class="muted" style="font-size:13px">'+esc(it.vendor)+'</span>':'')+chipFor(it)+'</button>';}
function addResultsHtml(q){
  q=q.trim();if(!q)return '';
  var H=edHosp(),ql=q.toLowerCase(),ch=itemChoices(q,H);
  var exact=ch.own.concat(ch.lib).some(function(it){return it.name.toLowerCase()===ql;});
  var h=ch.own.slice(0,30).map(function(it){return resRow(it,H);}).join('');
  if(ch.own.length>30)h+='<div class="hint" style="padding:8px 14px">Showing 30 of '+ch.own.length+'. Keep typing to narrow.</div>';
  if(ch.lib.length)h+='<div class="rgrp">Library · copied into the '+esc(hShort(H))+' index when added</div>'+ch.lib.slice(0,20).map(function(it){return resRow(it,H);}).join('')+(ch.lib.length>20?'<div class="hint" style="padding:8px 14px">Showing 20 of '+ch.lib.length+' Library items.</div>':'');
  if(!exact)h+='<button type="button" class="res create" data-act="newitem" data-q="'+esc(q)+'">'+ic('plus')+'<span class="nm">Create new item “'+esc(q)+'”'+(H?' in '+esc(hShort(H)):'')+'</span></button>';
  return h;
}
function addLine(itemId,extra){
  edLines().push({itemId:itemId,qty:1,note:'',group:''});markDirty();renderEdLines();
  var q=$('#addq');if(q){q.value='';$('#addres').innerHTML='';}
  var it=D.items.get(itemId);toast('Added '+(it?it.name:'item')+(extra||''));
}
async function addLineAny(id){
  var src=D.items.get(id),d=S.draft;if(!src||!d)return;
  var H=edHosp(),tid=id,extra='';
  if(hOf(src)!==H){
    var r=await localize(id,H);
    if(!r){toast('Could not add that item. Try again.','err');return;}
    tid=r.id;extra=r.created?' (copied to the '+hShort(H)+' index)':' ('+hShort(H)+' copy)';
  }
  if(S.draft!==d)return;
  addLine(tid,extra);
}
async function newItemFlow(name){
  var H=edHosp();
  var v=await formDialog('New item'+(H?' in '+hShort(H):''),[
    {key:'name',label:'Name',req:true},
    {key:'type',label:'Type',type:'select',options:TYPES.map(function(t){return {v:t[0],l:TOPT[t[0]]};})},
    {key:'code',label:'Catalogue / ref no.'},
    {key:'locationId',label:'Location',type:'select',options:locOpts(H)},
    {key:'bin',label:'Shelf / bin / row'}],{name:name,type:'instrument'},'Save and add');
  if(!v)return;
  var it={id:newId('i'),name:v.name,type:v.type,code:v.code,locationId:v.locationId,bin:v.bin,notes:'',contents:'',hospitalId:H};
  if(await saveRec('items',it))addLine(it.id);
}
async function saveCard(){
  var c=S.draft;
  if(!c.procedure.trim()){toast('Enter a procedure name first.','err');var e=$('#e_proc');e&&e.focus();return;}
  if(c.baseCardId)return saveVariant(c);
  var rec=clone(c);rec.procedure=rec.procedure.trim();rec.hospitalId=rec.hospitalId||'';
  Object.keys(rec.setup||{}).forEach(function(k){if(!String(rec.setup[k]||'').trim())delete rec.setup[k];});
  rec.lines=rec.lines.filter(function(l){return l.itemId;}).map(function(l){return {itemId:l.itemId,qty:Math.max(1,parseInt(l.qty,10)||1),note:l.note||'',group:(l.group||'').trim()};});
  rec.sources=String(rec._src||'').split(/\s*\n\s*/).map(function(x){return x.trim();}).filter(Boolean);delete rec._src;
  rec.system=(rec.system||'').trim();rec.status=rec.status==='template'?'template':'verified';
  rec.surgeonId=rec.surgeonId||'';rec.specialty=(rec.specialty||'').trim();rec.notes=rec.notes||'';
  ['mayo','trolley'].forEach(function(k){
    var t=rec[k]||{};
    var items=(t.items||[]).map(function(x){return {name:s_(x.name),itemId:x.itemId||null,qty:Math.max(1,parseInt(x.qty,10)||1),note:s_(x.note)};}).filter(function(x){return x.name;});
    var photos=phList(t.photos).map(function(p){return {id:p.id,caption:p.caption.trim()};}),notes=s_(t.notes);
    if(items.length||notes||photos.length)rec[k]={items:items,notes:notes,photos:photos};else delete rec[k];
  });
  var steps=(rec.steps||[]).map(function(x){return {text:s_(x.text),items:s_(x.items),itemIds:(Array.isArray(x.itemIds)?x.itemIds:[]).filter(function(i){return D.items.has(i);}),note:s_(x.note),photos:phList(x.photos).map(function(p){return {id:p.id,caption:p.caption.trim()};})};}).filter(function(x){return x.text||x.items||x.note||x.photos.length||x.itemIds.length;});
  if(steps.length||rec._hadSteps)rec.steps=steps;else delete rec.steps;
  var gph=generalPhotos(rec).map(function(p){return {id:p.id,caption:p.caption.trim(),section:p.section};});
  if(gph.length)rec.photos=gph;else delete rec.photos;
  var fls=filesOf(rec);if(fls.length)rec.files=fls;else delete rec.files;
  var oldC=D.cards.get(rec.id),before=oldC?allAssetIds(oldC):[],upl=(c._up||[]).slice();
  if(await saveRec('cards',rec)){
    S.dirty=false;
    var after=allAssetIds(rec);
    dropAssets(before.concat(upl).filter(function(id){return after.indexOf(id)<0;}));
    toast('Card saved');navTo('#/card/'+rec.id);
  }
}

/* ---------- Index ---------- */
function letterOf(n){var ch=String(n||'').trim().charAt(0).toUpperCase();return /[A-Z]/.test(ch)?ch:'#';}
function idxScope(it){var v=S.index.hosp,h=hOf(it);return v===''?h===S.active:v==='__lib'?h==='':v==='__all'?true:h===v;}
function scopeItems(){return arr('items').filter(idxScope);}
function scopeLocs(){var v=S.index.hosp;return arr('locations').filter(function(l){var h=hOf(l);return v===''?h===S.active:v==='__lib'?h==='':v==='__all'?true:h===v;});}
function indexMatches(skipType){
  var f=S.index,toks=tokens(f.q);
  return scopeItems().filter(function(it){
    if(!skipType&&f.type&&it.type!==f.type)return false;
    if(f.loc==='__none'){if(itemLoc(it))return false;}else if(f.loc&&!locUnder(it.locationId,f.loc))return false;
    if(f.vendor&&it.vendor!==f.vendor)return false;
    return !toks.length||matchAll((it.name+' '+(it.code||'')+' '+(it.vendor||'')+' '+(it.system||'')+' '+(it.notes||'')+' '+(it.barcodes||[]).join(' ')).toLowerCase(),toks);
  });
}
function indexListHtml(){
  var f=S.index,l=indexMatches(false).sort(function(a,b){return nat.compare(a.name,b.name);}),all=f.hosp==='__all';
  if(!scopeItems().length){
    var sc=f.hosp===''?S.active:f.hosp==='__lib'?'':f.hosp==='__all'?null:f.hosp;
    if(sc===null)return emptyHtml('The index is empty','Items are added when you build a card (Add item, then Create new item), or with New item above. You can also import a backup from More.','','tray');
    if(sc==='')return emptyHtml('The Library index is empty','The Library holds shared catalogues, such as manufacturer templates and suture ranges. Items you add while the Library is active go here.',W()?'<a class="btn pri" href="#/item/new">'+ic('plus')+'New item</a>':'','tray');
    return emptyHtml('No '+hShort(sc)+' items yet','Items appear here when you build or capture a card. Library items you use are copied into this index automatically, so it only holds what '+hShort(sc)+' actually uses.',
      '<div class="btnrow" style="justify-content:center">'+(W()?'<a class="btn pri" href="#/item/new">'+ic('plus')+'New item</a>':'')+'<button class="btn" data-act="index-scope" data-v="__lib">Browse the Library</button></div>','tray');
  }
  if(!l.length)return emptyHtml('No items match','Try a different search or clear the filters.','<button class="btn" data-act="index-clear">Clear filters</button>','search');
  var out='<div class="listmeta" style="margin-bottom:8px"><span>'+cnt(l.length,'item')+'</span></div><div class="list">',last='';
  l.forEach(function(it){
    var L=letterOf(it.name);
    if(L!==last){out+='<div class="lh" id="L-'+(L==='#'?'num':L)+'">'+L+'</div>';last=L;}
    var n=(X.useCards.get(it.id)||[]).length,su=it.type==='suture';
    var ids=su?(it.vendor?'<span class="sv">'+esc(it.vendor)+'</span>':'')+(it.code?'<span class="sc">'+esc(it.code)+'</span>':''):(it.code?'<span class="code">'+esc(it.code)+'</span>':'')+(it.vendor?'<span>'+esc(it.vendor)+'</span>':'');
    var on=S.sel.on&&S.sel.ids.has(it.id);
    out+=(S.sel.on?'<label class="row irow selrow t-'+esc(it.type)+(on?' on':'')+'"><input type="checkbox" class="selbox" data-id="'+esc(it.id)+'"'+(on?' checked':'')+' aria-label="Select '+esc(it.name)+'">':'<a class="row irow t-'+esc(it.type)+'" href="#/item/'+esc(it.id)+'">')+'<i class="tdot" title="'+esc(TLABEL[it.type]||'')+'"></i><div class="im"><div class="r-title">'+esc(it.name)+'</div><div class="r-sub">'+(all?hTag(hOf(it)):'')+badge(it.type)+ids+(it.system?'<span>'+esc(it.system)+'</span>':'')+'<span>'+(n?'used on '+cnt(n,'card'):'not used')+'</span></div></div>'+chipFor(it)+(S.sel.on?'</label>':'</a>');
  });
  return out+'</div>';
}
function lettersHtml(){
  var have=new Set(indexMatches(false).map(function(i){return letterOf(i.name);}));
  var L='#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return L.map(function(x){return '<button data-act="jump" data-v="'+(x==='#'?'num':x)+'"'+(have.has(x)?'':' disabled')+'>'+x+'</button>';}).join('');
}
function vIndex(){
  var f=S.index,base=indexMatches(true),all=f.hosp==='__all';
  var counts={};base.forEach(function(i){counts[i.type]=(counts[i.type]||0)+1;});
  var chips='<div class="strip" role="group" aria-label="Type"><button class="chipf'+(f.type?'':' on')+'" data-act="itype" data-v="">All <small>'+base.length+'</small></button>'+TYPES.map(function(t){return '<button class="chipf t-'+t[0]+(f.type===t[0]?' on':'')+'" data-act="itype" data-v="'+t[0]+'"><i class="tdot"></i>'+TCHIP[t[0]]+' <small>'+(counts[t[0]]||0)+'</small></button>';}).join('')+'</div>';
  var hopts='<option value="">'+esc(hName(S.active))+' (active)</option>'+(S.active?'<option value="__lib"'+(f.hosp==='__lib'?' selected':'')+'>Library</option>':'')+'<option value="__all"'+(all?' selected':'')+'>All hospitals</option>'+hospList().filter(function(x){return x.id!==S.active;}).map(function(x){return '<option value="'+esc(x.id)+'"'+(f.hosp===x.id?' selected':'')+'>'+esc(x.name||x.id)+'</option>';}).join('');
  var sel='<label class="fld"><span>'+ic('index')+'Hospital</span><select id="hf" data-in="index.hosp">'+hopts+'</select></label>';
  var locs=scopeLocs().sort(function(a,b){return (X.locRank.get(a.id)||0)-(X.locRank.get(b.id)||0);});
  sel+='<label class="fld"><span>'+ic('pin')+'Location</span><select id="lf" data-in="index.loc"><option value="">All locations</option><option value="__none"'+(f.loc==='__none'?' selected':'')+'>No location</option>'+locs.map(function(l){return '<option value="'+esc(l.id)+'"'+(f.loc===l.id?' selected':'')+'>'+esc(locPath(l.id))+(all?' ('+esc(hShort(hOf(l)))+')':'')+'</option>';}).join('')+'</select></label>';
  var nNoLoc=scopeItems().filter(function(i){return !itemLoc(i);}).length,nlOn=f.loc==='__none';
  var nlBar=(nNoLoc||nlOn)?'<button type="button" class="nlbar'+(nlOn?' on':'')+'" data-act="inoloc" aria-pressed="'+nlOn+'">'+ic('pin')+'<span class="nl-t">'+(nlOn?'Showing items with no location':'No location')+'</span><span class="nl-n">'+nNoLoc+'</span><span class="nl-go">'+(nlOn?'Show all':'Show')+'</span></button>':'';
  var vends=Array.from(new Set(scopeItems().map(function(i){return i.vendor;}).filter(Boolean))).sort(nat.compare);
  if(vends.length)sel+='<label class="fld"><span>'+ic('tray')+'Vendor</span><select id="vf" data-in="index.vendor"><option value="">All vendors</option>'+vends.map(function(x){return '<option value="'+esc(x)+'"'+(f.vendor===x?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select></label>';
  var hd=listHeader('Index',cnt(scopeItems().length,'item')+' · '+cnt(locs.length,'location'),searchField('q','index.q','Search name or code',f.q,'Search index'),'<button class="btn icon" data-act="idx-scan" aria-label="Scan barcode">'+ic('scan')+'</button>'+(W()?'<button class="btn icon'+(S.sel.on?' on':'')+'" data-act="sel-toggle" aria-pressed="'+S.sel.on+'" aria-label="Select items">'+ic('check')+'</button><a class="btn pri icon" href="#/item/new" aria-label="New item">'+ic('plus')+'</a>':''));
  return {html:hd+'<div class="body">'+roBadge()+'<div class="filters">'+nlBar+chips+'<div class="selrow">'+sel+'</div><div class="letters" id="letters" role="group" aria-label="Jump to letter">'+lettersHtml()+'</div></div><div id="list">'+indexListHtml()+'</div><div id="selbar">'+(S.sel.on?selBarHtml():'')+'</div></div>',
    refresh:function(){$('#list').innerHTML=indexListHtml();var l=$('#letters');if(l)l.innerHTML=lettersHtml();selRefresh();}};
}

/* ---------- Item detail ---------- */
function vItem(id){
  var key=location.hash,isNew=id==='new';
  if(S.draftKey!==key||!S.draft){
    var it=isNew?{id:newId('i'),name:'',type:'instrument',code:'',locationId:'',bin:'',notes:'',contents:'',barcodes:(S.newItemCodes||[]).slice(),hospitalId:S.active,_new:true}:(D.items.get(id)&&clone(D.items.get(id)));
    if(!it)return {html:header('Item not found',{back:'#/index'})+'<div class="body">'+emptyHtml('Item not found','It may have been merged or deleted.','<a class="btn" href="#/index">Back to index</a>','search')+'</div>'};
    S.newItemCodes=null;S.draft=it;S.draftKey=key;S.dirty=!!(isNew&&it.barcodes&&it.barcodes.length);
  }
  var it2=S.draft,uses=isNew?[]:(X.useCards.get(it2.id)||[]),ro=!W();
  var dis=ro?' disabled':'';
  var h=header(isNew?'New item':it2.name||'Item',{back:'#/index',actions:hTag(hOf(it2))})+'<div class="body">'+roBadge()+(it2.libraryId&&D.items.get(it2.libraryId)?'<p class="hint" style="margin:0">Copied from the Library item “'+esc(D.items.get(it2.libraryId).name)+'”.</p>':'');
  h+='<section class="fsec t-'+esc(it2.type)+'" id="it_id"><h2>'+ic('tray')+'Item</h2><div class="form">'+
    '<label class="fld wide"><span>Name *</span><input type="text" id="it_name" data-d="name" value="'+esc(it2.name)+'" autocomplete="off"'+dis+'></label>'+
    '<label class="fld"><span>Type</span><select data-d="type" data-act-change="itemtype"'+dis+'>'+TYPES.map(function(t){return '<option value="'+t[0]+'"'+(it2.type===t[0]?' selected':'')+'>'+TOPT[t[0]]+'</option>';}).join('')+'</select></label>'+
    '<label class="fld"><span>Catalogue / ref no.</span><input type="text" data-d="code" value="'+esc(it2.code||'')+'" autocomplete="off"'+dis+'></label>'+
    '</div></section>';
  h+='<section class="fsec"><h2>'+ic('pin')+'Where it lives</h2><div class="form">'+
    '<div class="fld wide"><span>Location</span><button type="button" class="locbtn'+(itemLoc(it2)?'':' none')+'" id="it_loc" data-act="ed-loc"'+dis+'>'+ic(itemLoc(it2)?LKIC[locKind(itemLoc(it2))]:'pin')+'<b>'+(itemLoc(it2)?esc(locPath(it2.locationId)):'No location – tap to choose')+'</b>'+ic('chev','chev')+'</button></div>'+
    '<label class="fld"><span>Shelf / bin / row</span><input type="text" data-d="bin" id="it_bin" value="'+esc(it2.bin||'')+'" autocomplete="off"'+dis+'></label>'+
    '<label class="fld" id="parWrap"'+(it2.type==='consumable'?'':' hidden')+'><span>Par level</span><input type="text" inputmode="decimal" data-d="parLevel" value="'+esc(it2.parLevel==null?'':it2.parLevel)+'" autocomplete="off" placeholder="Usual stock"'+dis+'></label>'+
    '</div></section>';
  h+='<section class="fsec" id="sec-codes"><h2>'+ic('scan')+'Barcodes</h2><div id="codes-list">'+codesHtml()+'</div>'+(ro?'':'<div class="btnrow"><button type="button" class="btn" data-act="code-scan">'+ic('scan')+'Scan</button><button type="button" class="btn" data-act="code-type">Type a code</button></div>')+'</section>';
  h+='<section class="fsec"><h2>'+ic('note')+'Details</h2><div class="form">'+
    '<label class="fld"><span>Vendor</span><input type="text" data-d="vendor" list="dl-vendor" value="'+esc(it2.vendor||'')+'" autocomplete="off"'+dis+'></label>'+
    '<label class="fld"><span>System / range</span><input type="text" data-d="system" value="'+esc(it2.system||'')+'" autocomplete="off"'+dis+'></label>'+
    '<label class="fld wide"><span>Source (web address)</span><input type="text" inputmode="url" autocapitalize="off" data-d="source" value="'+esc(it2.source||'')+'" autocomplete="off"'+dis+'>'+(safeUrl(it2.source)?'<a href="'+esc(safeUrl(it2.source))+'" target="_blank" rel="noopener noreferrer" style="min-height:36px;display:inline-flex;align-items:center;color:var(--brand-ink);font-weight:600">Open source ('+esc(hostOf(safeUrl(it2.source)))+')</a>':'')+'</label>'+
    '<label class="fld wide"><span>Notes</span><textarea rows="2" data-d="notes"'+dis+'>'+esc(it2.notes||'')+'</textarea></label>'+
    '<label class="fld wide" id="contentsWrap"'+(it2.type==='tray'?'':' hidden')+'><span>Tray contents (one instrument per line)</span><textarea rows="8" data-d="contents"'+dis+'>'+esc(it2.contents||'')+'</textarea></label>'+
    '</div></section><datalist id="dl-vendor">'+Array.from(new Set(arr('items').map(function(i){return i.vendor;}).filter(Boolean))).sort(nat.compare).map(function(x){return '<option value="'+esc(x)+'">';}).join('')+'</datalist>';
  if(!isNew&&!ro&&uses.length)h+='<p class="hint" style="margin:0">Used on '+cnt(uses.length,'card')+', so it cannot be deleted. Merge it into another item to remove a duplicate.</p>';
  if(!isNew){
    h+='<section><div class="sech"><h2>Used on</h2><span class="cnt">'+cnt(uses.length,'card')+'</span></div>';
    h+=uses.length?'<div class="cards-list">'+uses.map(function(cid){var c=D.cards.get(cid);return '<a class="row crow" href="#/card/'+esc(cid)+'" '+specAttr(c.specialty)+'><span class="stile" aria-hidden="true">'+esc(specAbbr(c.specialty))+'</span><span class="mainc"><span class="ct">'+esc(c.procedure)+'</span><span class="cs">'+(surgName(c.surgeonId)||'Standard')+(c.specialty?' · '+esc(c.specialty):'')+'</span></span>'+ic('chev','chev')+'</a>';}).join('')+'</div>':'<p class="hint">Not used on any card yet.</p>';
    h+='</section>';
  }
  if(!isNew)h+='<div class="btnrow"><button class="btn" data-act="history" data-c="items" data-id="'+esc(it2.id)+'">'+ic('history')+'History'+((X.hist.get('items/'+it2.id)||[]).length?' ('+(X.hist.get('items/'+it2.id)||[]).length+')':'')+'</button></div>';
  if(!ro)h+='<div class="savebar"><button class="btn pri" data-act="item-save">'+ic('check')+'Save item</button>'+(isNew?'':'<button class="btn" data-act="item-merge">Merge into…</button><button class="btn dng icon" data-act="item-del" aria-label="Delete item">'+ic('trash')+'</button>')+'</div>';
  return {html:h+'</div>',keep:true};
}
async function itemSave(){
  var it=S.draft;
  if(!it.name.trim()){toast('Enter a name first.','err');var e=$('#it_name');e&&e.focus();return;}
  var rec=clone(it);rec.name=rec.name.trim();if(rec.type!=='tray')rec.contents=rec.contents||'';
  var pl=parseFloat(rec.parLevel);if(isFinite(pl)&&pl>=0)rec.parLevel=pl;else delete rec.parLevel;
  if(await saveRec('items',rec)){S.dirty=false;toast('Item saved');history.back&&navTo('#/index');}
}
async function itemMerge(){
  var from=D.items.get(S.draft.id);if(!from)return;
  var target=await dlg('Merge “'+from.name+'” into…','<p class="hint" style="margin:0 0 8px">Pick the item to keep. Every card line using this item will point to it, then this item is deleted.</p><input type="text" class="search" id="mq" placeholder="Search items" autocomplete="off"><div class="results" id="mres" style="margin-top:8px;max-height:45vh;overflow:auto"></div>',[{label:'Cancel',value:null}],{
    mount:function(sh,close){
      var q=$('#mq',sh),res=$('#mres',sh);
      function fill(){var toks=tokens(q.value);if(!toks.length){res.innerHTML='';return;}
        res.innerHTML=arr('items').filter(function(i){return i.id!==from.id&&hOf(i)===hOf(from)&&matchAll((i.name+' '+(i.code||'')).toLowerCase(),toks);}).sort(function(a,b){return nat.compare(a.name,b.name);}).slice(0,30).map(function(i){return '<button type="button" class="res" data-pick="'+esc(i.id)+'"><span class="nm">'+esc(i.name)+'</span>'+badge(i.type)+(i.code?'<span class="muted">'+esc(i.code)+'</span>':'')+'</button>';}).join('');}
      q.addEventListener('input',fill);
      res.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(b)close(b.getAttribute('data-pick'));});
    }});
  if(!target)return;
  var to=D.items.get(target),n=(X.useCards.get(from.id)||[]).length;
  if(!await confirmDlg('Merge items?','“'+from.name+'” will be deleted. '+cnt(n,'card')+' will use “'+to.name+'” instead.','Merge',true))return;
  var ids=(X.useCards.get(from.id)||[]).slice();
  for(var k=0;k<ids.length;k++){
    var c=clone(D.cards.get(ids[k]));
    c.lines.forEach(function(l){if(l.itemId===from.id){l.itemId=to.id;l._r=1;}});
    remapVariant(c,from.id,to.id);(c.steps||[]).forEach(function(st){if(st.itemIds)st.itemIds=st.itemIds.map(function(x){return x===from.id?to.id:x;});});
    var out=[];
    c.lines.forEach(function(l){
      var dup=out.find(function(o){return o.itemId===l.itemId&&(o.group||'')===(l.group||'')&&(o._r||l._r);});
      if(dup){dup.qty=(+dup.qty||1)+(+l.qty||1);if(l.note&&String(dup.note||'').indexOf(l.note)<0)dup.note=[dup.note,l.note].filter(Boolean).join('; ');}else out.push(l);});
    out.forEach(function(l){delete l._r;});c.lines=out;
    if(!await saveRec('cards',c)){toast('Merge stopped part-way. Run it again to finish.','err');return;}
  }
  if((from.barcodes||[]).length){var tr0=clone(D.items.get(to.id));tr0.barcodes=(tr0.barcodes||[]).concat(from.barcodes.filter(function(b){return (tr0.barcodes||[]).indexOf(b)<0;}));await saveRec('items',tr0);}
  if(await delRec('items',from.id)){S.dirty=false;toast('Merged into '+to.name);navTo('#/item/'+to.id);}
}

/* ---------- Locations ---------- */
function locCountsHtml(tot){return TYPES.filter(function(t){return tot&&tot[t[0]];}).map(function(t){return '<span class="tc t-'+t[0]+'"><i class="tdot"></i>'+tot[t[0]]+'<em>'+esc(TCHIP[t[0]])+'</em></span>';}).join('');}
function locDesc(id){var s=new Set();(function go(i){(X.locKids.get(i)||[]).forEach(function(k){if(!s.has(k)){s.add(k);go(k);}});})(id);return s;}
function locSibs(l){
  var p=X.locPar.get(l.id);
  var ids=p?(X.locKids.get(p)||[]):X.locRoots.filter(function(id){var r=D.locations.get(id);return r&&hOf(r)===hOf(l)&&locKind(r)===locKind(l)&&!X.locPar.get(id);});
  return ids.map(function(id){return D.locations.get(id);}).filter(Boolean);
}
function nextOrder(parentId,kind,h,exceptId){
  var m=0;
  D.locations.forEach(function(l){
    if(l.id===exceptId||hOf(l)!==h||(X.locPar.get(l.id)||'')!==(parentId||''))return;
    if(!parentId&&locKind(l)!==kind)return;
    var o=parseFloat(l.order);if(isFinite(o)&&o>m)m=o;
  });
  return m+10;
}
async function saveMany(coll,recs,prog){
  S.bulk=true;var done=0;
  try{
    for(var i=0;i<recs.length;i++){
      if(!await saveRec(coll,recs[i]))return done;
      done++;if(prog)prog(done,recs.length);
    }
  }finally{S.bulk=false;schedule(false);}
  return done;
}
function progressUi(title,total){
  var m=$('#modal');
  m.innerHTML='<div class="ovl"><div class="sheet" role="alertdialog" aria-label="'+esc(title)+'"><h2>'+esc(title)+'</h2><div class="bar thick"><i id="bp_bar"></i></div><p class="hint num" id="bp_txt" style="margin:0" aria-live="polite">0 / '+total+'</p></div></div>';
  return {set:function(d,t){var b=$('#bp_bar'),x=$('#bp_txt');if(b)b.style.width=(t?100*d/t:100)+'%';if(x)x.textContent=d+' / '+t;},close:function(){m.innerHTML='';}};
}
/* write location/bin onto items. res:{locationId,bin}. Returns number changed (or -1 if stopped). */
async function applyLoc(items,res,quiet){
  var recs=[];
  items.forEach(function(it){
    var r=clone(it),same=(it.locationId||'')===(res.locationId||'');
    r.locationId=res.locationId||'';
    if(!r.locationId)r.bin='';else if(res.bin)r.bin=res.bin;else if(!same)r.bin='';
    if(r.locationId!==(it.locationId||'')||(r.bin||'')!==(it.bin||''))recs.push(r);
  });
  if(!recs.length){if(!quiet)toast('Nothing to change.');return 0;}
  var n;
  if(recs.length===1){n=(await saveRec('items',recs[0]))?1:0;}
  else{
    var pu=progressUi('Setting location',recs.length);
    try{n=await saveMany('items',recs,pu.set);}finally{pu.close();}
  }
  if(n<recs.length){toast('Stopped after '+n+' of '+recs.length+'. Try again to finish.','err');return -1;}
  if(!quiet)toast(res.locationId?(recs.length===1?'Location saved: ':'Location set on '+cnt(recs.length,'item')+': ')+locPath(res.locationId):'Location cleared on '+cnt(recs.length,'item'));
  return n;
}
async function seedLayout(h){
  h=h==null?S.active:h;
  if(arr('locations').some(function(l){return hOf(l)===h;})){toast('This hospital already has locations.','warn');return 0;}
  var plan=[['Clean set-up area','clean-setup',['Bay A','Bay B','Bay C','Bay D']],['Sterile stock room','sterile-stock',['Aisle 1','Aisle 2','Aisle 3','Aisle 4']],['Equipment bay','equipment-bay',[]],['Implant / loan set store','implant-store',[]],['Suture rack','suture-rack',[]],['Anaesthetic bay','anaesthetic',[]]];
  var recs=[],k=0;
  plan.forEach(function(p,i){
    var rid=newId('l')+(k++).toString(36);
    recs.push({id:rid,name:p[0],kind:p[1],parentId:'',order:(i+1)*10,area:'',notes:'',barcodes:[],hospitalId:h});
    p[2].forEach(function(n,j){recs.push({id:newId('l')+(k++).toString(36),name:n,kind:p[1],parentId:rid,order:(j+1)*10,area:'',notes:'',barcodes:[],hospitalId:h});});
  });
  var pu=progressUi('Creating standard layout',recs.length),n;
  try{n=await saveMany('locations',recs,pu.set);}finally{pu.close();}
  if(n===recs.length)toast('Standard layout created. Rename or move anything you like.');
  return n;
}
async function locationForm(loc,h,pre){
  pre=pre||{};h=h==null?(loc?hOf(loc):S.active):h;
  var cur=loc||{},par0=cur.parentId!=null?cur.parentId:(pre.parentId||'');
  if(par0&&!D.locations.has(par0))par0='';
  var kind=cur.kind||pre.kind||(par0?locKind(D.locations.get(par0)):'other');
  var excl=new Set([cur.id]);if(loc)locDesc(loc.id).forEach(function(x){excl.add(x);});
  var popts=[{v:'',l:'Top level (not inside anything)'}].concat(X.locOrder.map(function(id){return D.locations.get(id);}).filter(function(l){return l&&hOf(l)===h&&!excl.has(l.id);}).map(function(l){return {v:l.id,l:locPath(l.id)};}));
  var body='<div class="form" style="grid-template-columns:1fr">'+
    '<label class="fld"><span>Name *</span><input type="text" id="lc_name" value="'+esc(cur.name||'')+'" autocomplete="off" placeholder="e.g. Bay B, Shelf 3"></label>'+
    '<label class="fld"><span>Kind of place</span><select id="lc_kind">'+LKINDS.map(function(k){return '<option value="'+k[0]+'"'+(k[0]===kind?' selected':'')+'>'+esc(k[1])+'</option>';}).join('')+'</select></label>'+
    '<label class="fld"><span>Inside</span><select id="lc_par">'+popts.map(function(o){return '<option value="'+esc(o.v)+'"'+(o.v===par0?' selected':'')+'>'+esc(o.l)+'</option>';}).join('')+'</select></label>'+
    '<label class="fld"><span>Walk order</span><input type="text" id="lc_ord" inputmode="decimal" value="'+esc(cur.order!=null?cur.order:'')+'" autocomplete="off" placeholder="Blank = last. Lower numbers are picked first"></label>'+
    '<label class="fld"><span>Area / room (optional)</span><input type="text" id="lc_area" value="'+esc(cur.area||'')+'" autocomplete="off" placeholder="e.g. Theatre 6"></label>'+
    '<div class="fld"><span>Shelf label codes</span><div class="inrow"><input type="text" id="lc_codes" value="'+esc((cur.barcodes||[]).join(', '))+'" autocomplete="off" autocapitalize="off" placeholder="Scan or type; separate with commas" aria-label="Shelf label codes"><button type="button" class="btn icon" id="lc_scan" aria-label="Scan shelf label">'+ic('scan')+'</button></div></div>'+
    '<label class="fld"><span>Notes</span><textarea id="lc_notes" rows="2">'+esc(cur.notes||'')+'</textarea></label></div>';
  var v=await dlg(loc?'Edit location':'New location',body,[{label:'Cancel',value:null},{label:'Save',cls:'pri',value:function(sh){
    return {name:$('#lc_name',sh).value.trim(),kind:$('#lc_kind',sh).value,parentId:$('#lc_par',sh).value,order:$('#lc_ord',sh).value.trim(),area:$('#lc_area',sh).value.trim(),codes:$('#lc_codes',sh).value,notes:$('#lc_notes',sh).value.trim()};
  }}],{validate:function(sh){var el=$('#lc_name',sh),bad=!el.value.trim();el.parentNode.classList.toggle('bad',bad);return !bad;},
    mount:function(sh){
      var sc=$('#lc_scan',sh);
      sc.addEventListener('click',async function(){
        if(!window.Scanner){toast('Scanner not available.','err');return;}
        var raw=await Scanner.open({title:'Scan shelf label'});if(!raw)return;
        var inp=$('#lc_codes',sh),k=GS1.key(raw);if(!k)return;
        var have=inp.value.split(/[,;\n]/).map(function(x){return x.trim();}).filter(Boolean);
        if(have.map(GS1.key).indexOf(k)<0)have.push(k);inp.value=have.join(', ');
      });
    }});
  if(!v)return null;
  var codes=[];v.codes.split(/[,;\n]/).forEach(function(x){var k=GS1.key(x.trim());if(k&&codes.indexOf(k)<0)codes.push(k);});
  for(var i=0;i<codes.length;i++){
    var o=X.locCode.get(codes[i]);
    if(o&&o.id!==cur.id&&hOf(o)===h){toast('Label '+codes[i]+' is already on '+locPath(o.id)+'.','err');return null;}
  }
  var rec=Object.assign({},loc||{id:newId('l'),hospitalId:h});
  rec.name=v.name;rec.kind=v.kind;rec.parentId=v.parentId;rec.area=v.area;rec.notes=v.notes;rec.barcodes=codes;
  var on=parseFloat(v.order);
  if(isFinite(on))rec.order=on;
  else if(!loc)rec.order=nextOrder(v.parentId,v.kind,h,'');
  else delete rec.order;
  return (await saveRec('locations',rec))?rec:null;
}
async function moveLoc(id,n){
  var l=D.locations.get(id);if(!l)return;
  var sibs=locSibs(l),i=sibs.findIndex(function(s){return s.id===id;}),j=i+n;
  if(i<0||j<0||j>=sibs.length)return;
  var t=sibs[i];sibs[i]=sibs[j];sibs[j]=t;
  var recs=[];
  sibs.forEach(function(s,k){var o=(k+1)*10;if(+s.order!==o){var r=clone(s);r.order=o;recs.push(r);}});
  await saveMany('locations',recs);
}
function locRowHtml(l,i,n){
  var tot=X.locTot.get(l.id)||{_n:0},kids=(X.locKids.get(l.id)||[]).length;
  var sub=[kids?cnt(kids,'sub-location'):'',l.area||''].filter(Boolean).join(' · ');
  var rd=S.locReorder&&W()?'<div class="mvb"><button type="button" class="btn icon" data-act="loc-mv" data-id="'+esc(l.id)+'" data-n="-1" aria-label="Move '+esc(l.name)+' earlier"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button type="button" class="btn icon" data-act="loc-mv" data-id="'+esc(l.id)+'" data-n="1" aria-label="Move '+esc(l.name)+' later"'+(i===n-1?' disabled':'')+'>'+ic('dn')+'</button></div>':'';
  return '<div class="row lrow"><a class="lr-a" href="#/location/'+esc(l.id)+'"><span class="mini-tile">'+ic(LKIC[locKind(l)])+'</span><div class="row-main"><div class="r-title">'+esc(l.name)+'</div>'+(sub?'<div class="r-sub">'+esc(sub)+'</div>':'')+(tot._n?'<div class="tcs">'+locCountsHtml(tot)+'</div>':'<div class="r-sub">Nothing stored yet</div>')+'</div><div class="r-side"><b>'+tot._n+'</b>'+(tot._n===1?'item':'items')+'</div>'+(rd?'':ic('chev','chev'))+'</a>'+rd+'</div>';
}
function locBodyHtml(){
  var nl=arr('items').filter(function(i){return hOf(i)===S.active&&!itemLoc(i);}).length;
  var roots=X.locRoots.map(function(id){return D.locations.get(id);}).filter(function(l){return l&&hOf(l)===S.active;});
  var h='';
  if(W()&&roots.length)h+='<div class="btnrow"><button class="btn pri" data-act="loc-new">'+ic('plus')+'Add location</button><button class="btn" data-act="pa-start" data-id="">'+ic('scan')+'Put-away</button><button class="btn'+(S.locReorder?' on':'')+'" data-act="loc-reorder" aria-pressed="'+(!!S.locReorder)+'">'+ic('up')+'Walk order</button></div>';
  if(nl&&roots.length)h+='<div class="banner"><span><b>'+cnt(nl,'item')+'</b> still need'+(nl===1?'s':'')+' a location.</span>'+(W()?'<button class="btn" data-act="noloc-assign">Assign…</button>':'')+'<button class="btn" data-act="show-noloc">Show items</button></div>';
  if(!roots.length)return h+emptyHtml('No '+hShort(S.active)+' locations yet','Most theatres keep things in a clean set-up area, a sterile stock room, an equipment bay and a few racks. Start from a standard layout and rename anything, or add your own.',W()?'<div class="btnrow" style="justify-content:center"><button class="btn pri" data-act="loc-seed">'+ic('sparkle')+'Create standard theatre layout</button><button class="btn" data-act="loc-new">'+ic('plus')+'Add location</button></div>':'','pin');
  h+='<div class="stack">';
  LKINDS.forEach(function(k){
    var rs=roots.filter(function(l){return locKind(l)===k[0];});if(!rs.length)return;
    h+='<section><div class="sech kindh">'+ic(k[2])+'<h2>'+esc(k[1])+'</h2><span class="cnt">'+rs.length+'</span></div><div class="list">'+rs.map(function(l,i){return locRowHtml(l,i,rs.length);}).join('')+'</div></section>';
  });
  return h+'</div>';
}
function crumbsHtml(id){
  var chain=[],c=D.locations.get(id),seen={};
  while(c&&!seen[c.id]){seen[c.id]=1;chain.unshift(c);c=X.locPar.get(c.id)&&D.locations.get(X.locPar.get(c.id));}
  return '<nav class="crumbs" aria-label="Location path"><a href="#/more/locations">Locations</a>'+chain.map(function(x,i){return ' › '+(i===chain.length-1?'<b>'+esc(x.name)+'</b>':'<a href="#/location/'+esc(x.id)+'">'+esc(x.name)+'</a>');}).join('')+'</nav>';
}
function vLocation(id){
  var l=D.locations.get(id);
  if(!l)return {html:header('Location not found',{back:'#/more/locations'})+'<div class="body">'+emptyHtml('Location not found','It may have been deleted.','<a class="btn" href="#/more/locations">Back</a>','pin')+'</div>'};
  var items=arr('items').filter(function(i){return i.locationId===id;}),par=X.locPar.get(id),kids=(X.locKids.get(id)||[]).map(function(k){return D.locations.get(k);}).filter(Boolean),tot=X.locTot.get(id)||{_n:0};
  var h=header(l.name,{back:par?'#/location/'+par:'#/more/locations',actions:W()?'<button class="btn sm" data-act="loc-edit" data-id="'+esc(id)+'">'+ic('edit')+'Edit</button>':''})+'<div class="body">'+roBadge()+crumbsHtml(id);
  h+='<div class="r-sub" style="font-size:15.5px;margin-top:-4px"><span class="pill">'+ic(LKIC[locKind(l)])+esc(LKLABEL[locKind(l)])+'</span>'+(l.area?'<span class="pill">'+esc(l.area)+'</span>':'')+'<span class="pill">'+cnt(items.length,'item')+' here'+(tot._n>items.length?' · '+tot._n+' inside':'')+'</span>'+((l.barcodes||[]).length?'<span class="pill">'+ic('scan')+cnt(l.barcodes.length,'label')+'</span>':'')+'</div>';
  if(l.notes)h+='<div class="panel prewrap">'+esc(l.notes)+'</div>';
  if(W())h+='<div class="btnrow"><button class="btn pri" data-act="pa-start" data-id="'+esc(id)+'">'+ic('scan')+'Put-away here</button><button class="btn" data-act="loc-new-in" data-id="'+esc(id)+'">'+ic('plus')+'Add sub-location</button>'+(kids.length>1?'<button class="btn'+(S.locReorder?' on':'')+'" data-act="loc-reorder" aria-pressed="'+(!!S.locReorder)+'">'+ic('up')+'Walk order</button>':'')+'</div>';
  if(kids.length)h+='<section><div class="sech kindh"><h2>Inside '+esc(l.name)+'</h2><span class="cnt">'+kids.length+'</span></div><div class="list">'+kids.map(function(k,i){return locRowHtml(k,i,kids.length);}).join('')+'</div></section>';
  if(!items.length&&!kids.length)h+=emptyHtml('Nothing stored here yet','Use Put-away here to scan items onto this shelf, or set the location from the index.','','pin');
  h+='<div class="stack">'+TYPES.map(function(t){
    var rs=items.filter(function(i){return i.type===t[0];}).sort(function(a,b){return nat.compare(a.bin||'~',b.bin||'~')||nat.compare(a.name,b.name);});if(!rs.length)return '';
    return '<div><div class="sech t-'+t[0]+'"><i class="tdot"></i><h2>'+t[1]+'</h2><span class="cnt">'+rs.length+'</span></div><ul class="lines">'+rs.map(function(i){return '<li class="line" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><span class="lbody" style="grid-column:1"><a class="nm" href="#/item/'+esc(i.id)+'">'+esc(i.name)+'</a>'+(i.code?'<span class="muted num" style="font-size:13px">'+esc(i.code)+'</span>':'')+(i.parLevel!=null&&i.parLevel!==''?'<span class="tag">par '+esc(i.parLevel)+'</span>':'')+'</span>'+(i.bin?'<span class="chip" style="grid-column:2;grid-row:1">'+esc(i.bin)+'</span>':'<span class="chip none" style="grid-column:2;grid-row:1">No bin</span>')+'</li>';}).join('')+'</ul></div>';
  }).join('')+'</div>';
  if(W())h+='<div class="btnrow"><button class="btn dng" data-act="loc-del" data-id="'+esc(id)+'">'+ic('trash')+'Delete location</button></div>';
  return {html:h+'</div>'};
}
async function locDelete(id){
  var l=D.locations.get(id),items=arr('items').filter(function(i){return i.locationId===id;}),kids=(X.locKids.get(id)||[]).map(function(k){return D.locations.get(k);}).filter(Boolean),par=X.locPar.get(id)||'';
  var msg=[];
  if(items.length)msg.push(cnt(items.length,'item')+' stored here will be set to “No location”.');
  if(kids.length)msg.push(cnt(kids.length,'sub-location')+' will move up one level'+(par?' into “'+D.locations.get(par).name+'”':'')+'.');
  if(!await confirmDlg('Delete “'+l.name+'”?',msg.length?msg.join(' ')+' Delete anyway?':'Delete “'+l.name+'”?',msg.length?'Delete anyway':'Delete',true))return;
  if(items.length&&await applyLoc(items,{locationId:'',bin:''},true)<0)return;
  if(kids.length){
    var recs=kids.map(function(k){var r=clone(k);r.parentId=par;return r;});
    if(await saveMany('locations',recs)<recs.length){toast('Stopped part-way. Try again.','err');return;}
  }
  if(await delRec('locations',id)){toast('Location deleted');navTo(par?'#/location/'+par:'#/more/locations');}
}

/* ----- location picker (one sheet used everywhere) ----- */
async function pickLocation(o){
  o=o||{};
  var h=o.h==null?S.active:o.h;
  for(;;){
    var r=await pickerSheet(o,h);
    if(!r)return null;
    if(r.act==='new'){
      var rec=await locationForm(null,h,{parentId:r.parentId});
      o.current=rec?rec.id:r.sel;o.bin=r.bin;o.code=r.code;continue;
    }
    if(r.act==='seed'){
      await seedLayout(h);o.current=r.sel;o.bin=r.bin;o.code=r.code;continue;
    }
    if(r.code&&r.locationId){
      var l=D.locations.get(r.locationId);
      if(l){var nl=clone(l);nl.barcodes=(nl.barcodes||[]).filter(function(x){return GS1.key(x)!==r.code;}).concat([r.code]);await saveRec('locations',nl);}
    }
    return {locationId:r.locationId,bin:r.bin};
  }
}
function pickerSheet(o,h){
  var st={cur:'',sel:o.current&&D.locations.has(o.current)?o.current:'',none:false,q:'',code:o.code||'',binTouched:!!o.binTouched};
  st.cur=st.sel?(X.locPar.get(st.sel)||''):'';
  var withBin=o.withBin!==false,body='<div class="pkwrap">'+
    '<div class="pk-top"><div class="searchw">'+ic('search')+'<input type="text" class="search" id="pk_q" placeholder="Search locations" autocomplete="off" aria-label="Search locations"></div><button type="button" class="btn icon" data-pkscan aria-label="Scan shelf label">'+ic('scan')+'</button></div>'+
    '<div id="pk_note"></div><nav class="pkcrumbs" id="pk_crumbs" aria-label="Location level"></nav><div class="pklist" id="pk_list"></div>'+
    '<div class="pk-foot"><div class="pk-sel" id="pk_sel" aria-live="polite"></div>'+(withBin?'<label class="fld"><span>Shelf / bin / row (optional)</span><input type="text" id="pk_bin" list="pk_bins" value="'+esc(o.bin||'')+'" autocomplete="off" placeholder="e.g. Shelf 3, Bin 12"></label><datalist id="pk_bins"></datalist>':'')+'</div></div>';
  return dlg(o.title||'Choose location',body,[{label:'Cancel',value:null},{label:o.okLabel||'Set location',cls:'pri',value:function(sh){
    var b=$('#pk_bin',sh);return {act:'ok',locationId:st.none?'':st.sel,bin:b?b.value.trim():'',code:st.code};}}],{
    noFocus:true,
    validate:function(sh){if(!st.sel&&!st.none){toast('Choose a location first.','err');return false;}return true;},
    mount:function(sh,close){
      var list=$('#pk_list',sh),crumbs=$('#pk_crumbs',sh),sel=$('#pk_sel',sh),note=$('#pk_note',sh),qi=$('#pk_q',sh),binI=$('#pk_bin',sh);
      var mine=function(){return X.locOrder.map(function(id){return D.locations.get(id);}).filter(function(l){return l&&hOf(l)===h;});};
      function rowBtn(l,full){
        var kids=(X.locKids.get(l.id)||[]).length,tot=X.locTot.get(l.id)||{_n:0},on=st.sel===l.id&&!st.none;
        return '<button type="button" class="pk'+(on?' on':'')+'" data-pk="'+esc(l.id)+'"><span class="mini-tile sm">'+ic(LKIC[locKind(l)])+'</span><span class="pkm"><b>'+esc(full?locPath(l.id):l.name)+'</b><small>'+(full?esc(LKLABEL[locKind(l)])+' · ':'')+(kids?cnt(kids,'sub-location')+' · ':'')+cnt(tot._n,'item')+'</small></span>'+(kids?ic('chev','chev'):on?ic('check','ck'):'')+'</button>';
      }
      function draw(){
        var all=mine(),q=st.q.trim().toLowerCase(),hh='';
        note.innerHTML=st.code?'<div class="banner pknote">'+ic('scan')+'<span>Label <b class="num">'+esc(st.code)+'</b> is not linked yet. Choose its location and it will be saved there.</span></div>':'';
        if(!all.length){
          crumbs.innerHTML='';
          list.innerHTML='<div class="pkempty"><p>No locations yet for '+esc(hShort(h))+'.</p>'+(W()?'<button type="button" class="btn pri" data-pkseed>'+ic('sparkle')+'Create standard theatre layout</button><button type="button" class="btn" data-pknew="">'+ic('plus')+'Add location</button>':'')+'</div>';
        }else if(q){
          crumbs.innerHTML='';
          var hit=all.filter(function(l){return locPath(l.id).toLowerCase().indexOf(q)>=0||(l.barcodes||[]).some(function(b){return String(b).toLowerCase().indexOf(q)>=0;})||(l.area||'').toLowerCase().indexOf(q)>=0;});
          list.innerHTML=hit.length?hit.slice(0,60).map(function(l){return rowBtn(l,true);}).join(''):'<div class="pkempty"><p>No match.</p></div>';
        }else{
          var chain=[],c=st.cur&&D.locations.get(st.cur),seen={};
          while(c&&!seen[c.id]){seen[c.id]=1;chain.unshift(c);c=X.locPar.get(c.id)&&D.locations.get(X.locPar.get(c.id));}
          crumbs.innerHTML=st.cur?'<button type="button" data-pkgo="">All</button>'+chain.map(function(x,i){return ' › '+(i===chain.length-1?'<b>'+esc(x.name)+'</b>':'<button type="button" data-pkgo="'+esc(x.id)+'">'+esc(x.name)+'</button>');}).join(''):'';
          if(o.allowNone&&!st.cur)hh+='<button type="button" class="pk'+(st.none?' on':'')+'" data-pknone><span class="mini-tile sm">'+ic('close')+'</span><span class="pkm"><b>No location</b><small>Clear it</small></span>'+(st.none?ic('check','ck'):'')+'</button>';
          if(st.cur){
            var cl=D.locations.get(st.cur);
            hh+='<button type="button" class="pk here'+(st.sel===st.cur&&!st.none?' on':'')+'" data-pk="'+esc(st.cur)+'" data-stay="1"><span class="mini-tile sm">'+ic('check')+'</span><span class="pkm"><b>Use “'+esc(cl.name)+'” itself</b><small>'+esc(locPath(st.cur))+'</small></span>'+(st.sel===st.cur&&!st.none?ic('check','ck'):'')+'</button>';
            hh+=(X.locKids.get(st.cur)||[]).map(function(id){return rowBtn(D.locations.get(id));}).join('');
          }else{
            var roots=all.filter(function(l){return !X.locPar.get(l.id);});
            LKINDS.forEach(function(k){
              var rs=roots.filter(function(l){return locKind(l)===k[0];});if(!rs.length)return;
              hh+='<div class="pkkind">'+ic(k[2])+esc(k[1])+'</div>'+rs.map(function(l){return rowBtn(l);}).join('');
            });
          }
          if(W())hh+='<button type="button" class="pknew" data-pknew="'+esc(st.cur)+'">'+ic('plus')+(st.cur?'New location inside “'+esc(D.locations.get(st.cur).name)+'”':'New top-level location')+'</button>';
          list.innerHTML=hh;
        }
        sel.innerHTML=st.none?'Will clear the location':st.sel?'Selected: <b>'+esc(locPath(st.sel))+'</b>':'Nothing selected yet';
        var dl=$('#pk_bins',sh);
        if(dl){var bins={};arr('items').forEach(function(it){if(it.locationId===st.sel&&it.bin)bins[it.bin]=1;});dl.innerHTML=Object.keys(bins).sort(nat.compare).slice(0,60).map(function(b){return '<option value="'+esc(b)+'">';}).join('');}
      }
      function choose(id,stay){
        st.sel=id;st.none=false;
        if(binI&&!st.binTouched)binI.value=id===o.current?(o.bin||''):'';
        if(!stay&&(X.locKids.get(id)||[]).length){st.cur=id;}
        else if(!stay)st.cur=X.locPar.get(id)||'';
        if(st.q){st.q='';qi.value='';st.cur=(X.locKids.get(id)||[]).length?id:(X.locPar.get(id)||'');}
        draw();
      }
      if(binI)binI.addEventListener('input',function(){st.binTouched=true;});
      qi.addEventListener('input',function(){st.q=qi.value;draw();});
      sh.addEventListener('click',async function(e){
        var b=e.target.closest('button');if(!b||!sh.contains(b))return;
        if(b.hasAttribute('data-pk'))choose(b.getAttribute('data-pk'),b.getAttribute('data-stay')==='1');
        else if(b.hasAttribute('data-pkgo')){st.cur=b.getAttribute('data-pkgo');draw();}
        else if(b.hasAttribute('data-pknone')){st.none=true;st.sel='';if(binI&&!st.binTouched)binI.value='';draw();}
        else if(b.hasAttribute('data-pknew'))close({act:'new',parentId:b.getAttribute('data-pknew'),sel:st.sel,bin:binI?binI.value.trim():'',code:st.code});
        else if(b.hasAttribute('data-pkseed'))close({act:'seed',sel:st.sel,bin:binI?binI.value.trim():'',code:st.code});
        else if(b.hasAttribute('data-pkscan')){
          if(!window.Scanner){toast('Scanner not available.','err');return;}
          var raw=await Scanner.open({title:'Scan shelf label'});if(!raw)return;
          var k=GS1.key(raw),l=X.locCode.get(k);
          if(l&&hOf(l)===h){st.code='';st.q='';qi.value='';choose(l.id);toast('Shelf label: '+locPath(l.id));}
          else{st.code=k;draw();toast('That label is not linked yet. Choose its location.','warn');}
        }
      });
      draw();
    }});
}
async function itemLocQuick(id){
  var it=D.items.get(id);if(!it||!W())return;
  var res=await pickLocation({h:hOf(it),title:'Location for '+it.name,current:it.locationId,bin:it.bin,allowNone:true});
  if(res)await applyLoc([it],res);
}

/* ----- put-away mode ----- */
function paLoc(){return S.pa.locId&&D.locations.get(S.pa.locId)||null;}
function paResultsHtml(){
  var loc=paLoc(),q=S.pa.q;
  if(!loc||!tokens(q).length)return '';
  var ch=itemChoices(q,hOf(loc)).own.slice(0,12);
  if(!ch.length)return '<div class="hint" style="padding:10px 14px">No match. Press Enter to treat it as a new code.</div>';
  return ch.map(function(i){var at=itemLoc(i);return '<button type="button" class="res" data-act="pa-item" data-id="'+esc(i.id)+'"><span class="nm">'+esc(i.name)+'</span>'+badge(i.type)+(at?'<span class="muted" style="font-size:13px">'+(at.id===S.pa.locId?'already here':esc(locPath(at.id)))+'</span>':'<span class="chip none">No location</span>')+'</button>';}).join('');
}
function vPutaway(){
  var pa=S.pa,loc=paLoc();
  var h=header('Put-away',{back:loc?'#/location/'+loc.id:'#/more/locations'})+'<div class="body">'+roBadge();
  if(!loc){
    h+='<section class="panel"><h2>'+ic('pin')+'Where is it going?</h2><p style="margin:0 0 12px">Choose the shelf or bay you are stocking, or scan its label. Then scan each item to put it there.</p><div class="btnrow"><button class="btn pri" data-act="pa-choose">'+ic('pin')+'Choose location…</button><button class="btn" data-act="pa-shelf">'+ic('scan')+'Scan shelf label</button></div></section>';
    return {html:h+'</div>'};
  }
  var n=(X.locCount.get(loc.id)||0);
  h+='<section class="panel pa-target"><div class="pa-t"><span class="mini-tile">'+ic(LKIC[locKind(loc)])+'</span><div style="min-width:0;flex:1"><div class="r-sub" style="margin:0">Putting away into</div><div class="pa-path" id="pa_path">'+esc(locPath(loc.id))+'</div><div class="r-sub">'+cnt(n,'item')+' here</div></div></div><div class="btnrow"><button class="btn sm" data-act="pa-choose">Change</button><button class="btn sm" data-act="pa-shelf">'+ic('scan')+'Scan label</button></div></section>';
  h+='<section class="fsec"><div class="form" style="grid-template-columns:1fr"><label class="fld"><span>Shelf / bin / row for the next items (optional)</span><input type="text" id="pa_bin" data-in="pa.bin" value="'+esc(pa.bin)+'" autocomplete="off" placeholder="e.g. Shelf 3, Bin 12"></label>'+
    '<button type="button" class="btn pri big" data-act="pa-scan">'+ic('scan')+'Scan items</button>'+
    '<div class="searchw">'+ic('search')+'<input type="text" class="search" id="pa_q" data-in="pa.q" value="'+esc(pa.q)+'" placeholder="Type a code or search by name, then Enter" autocomplete="off" autocapitalize="off" enterkeyhint="go" aria-label="Item code or name"></div></div><div class="results" id="pa_res" style="margin-top:10px">'+paResultsHtml()+'</div></section>';
  h+='<section><div class="sech"><h2>Put away this session</h2><span class="cnt" id="pa_cnt">'+pa.log.length+'</span></div>'+(pa.log.length?'<ul class="lines" id="pa_log">'+pa.log.slice().reverse().map(function(x){return '<li class="line" style="grid-template-columns:minmax(0,1fr)"><span class="lbody" style="grid-column:1"><span class="nm">'+esc(x.name)+'</span><span class="ln-note">'+esc(x.note)+'</span></span></li>';}).join('')+'</ul>':'<p class="hint" style="margin:0">Nothing yet. Scan an item or search above.</p>')+'</section>';
  return {html:h+'</div>',refresh:function(){var r=$('#pa_res');if(r)r.innerHTML=paResultsHtml();},
    mount:function(){var q=$('#pa_q');if(q)q.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();paSubmit();}});}};
}
async function paAssign(it,fromScan){
  var loc=paLoc();if(!loc)return {text:'Choose a location first',kind:'bad'};
  if(hOf(it)!==hOf(loc)){var m=it.name+' belongs to '+hName(hOf(it))+', not '+hShort(hOf(loc))+'.';if(!fromScan)toast(m,'err');return {text:m,kind:'bad'};}
  var prev=itemLoc(it),bin=S.pa.bin.trim();
  if(prev&&prev.id===loc.id&&(!bin||bin===(it.bin||''))){S.pa.log.push({id:it.id,name:it.name,note:'Already here'+(it.bin?' · '+it.bin:'')});if(!fromScan)toast('Already here: '+it.name);if(!fromScan)render();return {text:'Already here: '+it.name,kind:'warn'};}
  var n=await applyLoc([it],{locationId:loc.id,bin:bin},true);
  if(n<0)return {text:'Could not save '+it.name,kind:'bad'};
  var note=(prev&&prev.id!==loc.id?'Moved from '+locPath(prev.id):'Put away')+(bin?' · '+bin:(it.bin&&prev&&prev.id===loc.id?' · '+it.bin:''));
  S.pa.log.push({id:it.id,name:it.name,note:note});
  if(!fromScan)toast('Put away: '+it.name);
  render();
  return {text:'Put away: '+it.name+(bin?' · '+bin:''),kind:'ok'};
}
async function paSubmit(){
  var raw=S.pa.q.trim();if(!raw||!paLoc())return;
  var H=hOf(paLoc()),it=findItemByCode(raw);
  if(!it){
    var ch=itemChoices(raw,H).own;
    if(ch.length===1)it=ch[0];
    else if(!ch.length&&/\d/.test(raw)&&raw.indexOf(' ')<0&&raw.length>=5){var r=await resolveCode(raw,{hospital:H,createMode:'dialog'});it=r&&r.item;if(!it)return;}
    else{toast(ch.length?'Tap the item in the list.':'No match.','warn');return;}
  }
  S.pa.q='';
  await paAssign(it);
}
async function paScan(){
  var loc=paLoc();if(!loc)return;
  if(!window.Scanner){toast('Scanner not available.','err');return;}
  await Scanner.open({title:'Scan items into '+loc.name,continuous:true,onCode:async function(raw){
    var it=findItemByCode(raw);
    if(!it){var r=await resolveCode(raw,{hospital:hOf(loc),createMode:'dialog'});it=r&&r.item;if(!it)return {text:'Skipped',kind:'warn'};}
    return paAssign(it,true);
  }});
  render();
}
async function paShelf(){
  if(!window.Scanner){toast('Scanner not available.','err');return;}
  var raw=await Scanner.open({title:'Scan shelf label'});if(!raw)return;
  var k=GS1.key(raw),l=X.locCode.get(k);
  if(l&&hOf(l)===S.active){S.pa.locId=l.id;toast('Shelf: '+locPath(l.id));render(true);return;}
  var res=await pickLocation({h:S.active,title:'Which location is this label?',code:k,withBin:false,okLabel:'Use this location'});
  if(res&&res.locationId){S.pa.locId=res.locationId;render(true);}
}
async function paChoose(){
  var res=await pickLocation({h:S.active,title:'Put away into…',current:S.pa.locId,withBin:false,okLabel:'Use this location'});
  if(res&&res.locationId){S.pa.locId=res.locationId;render(true);}
}

/* ----- index multi-select ----- */
function selBarHtml(){
  var n=S.sel.ids.size,m=indexMatches(false).length;
  return '<div class="selbar"><div class="sb-t"><b>'+n+' selected</b><span>'+m+' shown</span><button type="button" class="btn sm" data-act="sel-all">Select all '+m+'</button><button type="button" class="btn sm" data-act="sel-none"'+(n?'':' disabled')+'>Clear</button></div><div class="sb-b"><button type="button" class="btn pri" data-act="sel-set"'+(n?'':' disabled')+'>'+ic('pin')+'Set location…</button><button type="button" class="btn" data-act="sel-done">Done</button></div></div>';
}
function selRefresh(){var el=$('#selbar');if(el)el.innerHTML=S.sel.on?selBarHtml():'';}
function selToggle(t){
  var id=t.getAttribute('data-id');
  if(t.checked)S.sel.ids.add(id);else S.sel.ids.delete(id);
  var r=t.closest('label');if(r)r.classList.toggle('on',t.checked);
  selRefresh();
}
async function selSetLocation(){
  var items=Array.from(S.sel.ids).map(function(i){return D.items.get(i);}).filter(Boolean);
  if(!items.length)return;
  var hs=new Set(items.map(hOf));
  if(hs.size>1){toast('Select items from one hospital at a time.','err');return;}
  var res=await pickLocation({h:hOf(items[0]),title:'Set location for '+cnt(items.length,'item'),allowNone:true});
  if(!res)return;
  var n=await applyLoc(items,res);
  if(n>=0){S.sel.ids.clear();S.sel.on=false;render(true);}
}

/* ---------- More ---------- */
var SURGF=[{key:'name',label:'Name',req:true},{key:'specialty',label:'Specialty',list:'dl-spec'},{key:'gloves',label:'Gloves'},{key:'notes',label:'Notes',type:'textarea',rows:4}];
var NOTEF=[{key:'title',label:'Title',req:true},{key:'body',label:'Note',type:'textarea',rows:10}];
function initials(n){return String(n||'?').replace(/^(A\/Prof|Prof|Mr|Mrs|Ms|Miss|Dr)\.?\s+/i,'').charAt(0).toUpperCase();}
function vMore(root,p){
  if(root==='surgeon')return vSurgeon(p[1]);
  if(root==='note')return vNote(p[1]);
  var tab=p[1]||lsGet('pc.moretab','surgeons');if(['surgeons','notes','locations','hospitals','backup','sync'].indexOf(tab)<0)tab='surgeons';
  lsSet('pc.moretab',tab);
  var h=header('More',{actions:hswBtn('top')+syncPill()})+'<div class="body"><div class="tabs"><div class="seg scrolly" role="tablist">'+['surgeons:Surgeons','notes:Notes','locations:Locations','hospitals:Hospitals','backup:Backup','sync:Sync'].map(function(x){var k=x.split(':');return '<button role="tab" aria-selected="'+(tab===k[0])+'" class="'+(tab===k[0]?'on':'')+'" data-act="moretab" data-v="'+k[0]+'">'+k[1]+'</button>';}).join('')+'</div></div>'+roBadge();
  if(tab==='surgeons'){
    var ss=ownOf('surgeons').sort(function(a,b){return nat.compare(a.name,b.name);});
    h+=(W()?'<div class="btnrow"><button class="btn pri" data-act="surg-new">'+ic('plus')+'Add surgeon</button></div>':'');
    h+=ss.length?'<div class="list">'+ss.map(function(s){var n=(X.surgCards.get(s.id)||[]).length;return '<a class="row" href="#/surgeon/'+esc(s.id)+'"><span class="mini-tile round">'+esc(initials(s.name))+'</span><div class="row-main"><div class="r-title">'+esc(s.name)+'</div><div class="r-sub">'+esc(s.specialty||'')+(s.gloves?(s.specialty?' · ':'')+'gloves '+esc(s.gloves):'')+'</div></div><div class="r-side"><b>'+n+'</b>'+(n===1?'card':'cards')+'</div></a>';}).join('')+'</div>':emptyHtml('No surgeons yet','Add a surgeon to link preference cards to them and keep their glove size and notes handy.','','user');
  }else if(tab==='notes'){
    var ns=ownOf('notes').sort(function(a,b){return nat.compare(a.title,b.title);});
    h+=(W()?'<div class="btnrow"><button class="btn pri" data-act="note-new">'+ic('plus')+'Add note</button></div>':'');
    h+=ns.length?'<div class="list">'+ns.map(function(n){return '<a class="row" href="#/note/'+esc(n.id)+'"><span class="mini-tile">'+ic('note')+'</span><div class="row-main"><div class="r-title">'+esc(n.title)+'</div><div class="r-sub">'+esc((n.body||'').split('\n')[0].slice(0,90))+'</div></div>'+ic('chev','chev')+'</a>';}).join('')+'</div>':emptyHtml('No theatre notes yet','Use notes for hot tips, room set-up reminders and anything that does not belong on a single card.','','note');
  }else if(tab==='locations'){
    h+=locBodyHtml();
  }else if(tab==='sync'){
    h+=syncTabHtml();
  }else if(tab==='hospitals'){
    h+=hospTabHtml();
  }else{
    var tiles=[['Cards',D.cards.size],['Items',D.items.size],['Hospitals',D.hospitals.size],['Surgeons',D.surgeons.size],['Locations',D.locations.size],['Notes',D.notes.size],['Lists',D.lists.size]];
    h+='<div class="tiles">'+tiles.map(function(t){return '<div class="tile"><b>'+t[1]+'</b><span>'+t[0]+'</span></div>';}).join('')+'</div>';
    h+='<section class="panel"><h2>'+ic('copy')+'Backup</h2><p style="margin:0 0 12px">Save everything as a JSON file, or restore from one. Importing replaces records that have the same id.</p>'+(W()?importIntoHtml():'')+'<div class="stack" style="gap:8px;margin:0 0 12px"><label class="chkrow"><input type="checkbox" id="exp_assets"><span>Export: include photos and PDFs<small>Makes the file much larger.</small></span></label><label class="chkrow"><input type="checkbox" id="exp_hist"><span>Export: include change history</span></label></div><div class="btnrow">'+(S.dl?'<button class="btn pri" data-act="export">Export all data (JSON)</button>':'')+(W()?'<button class="btn" data-act="import">Import JSON</button><input type="file" id="impfile" accept=".json,application/json" hidden>':'')+'</div>'+(S.dl?'':'<p class="hint">Export is not available here.</p>')+'<div id="impstat" style="margin-top:12px"></div></section>';
    var cur=lsGet('pc.theme','auto');
    h+='<section class="panel appearance"><h2>'+ic('sparkle')+'Appearance</h2><div class="seg full" role="group" aria-label="Theme">'+['auto:Auto','light:Light','dark:Dark'].map(function(x){var k=x.split(':');return '<button data-act="theme" data-v="'+k[0]+'" class="'+(cur===k[0]?'on':'')+'">'+k[1]+'</button>';}).join('')+'</div></section>';
    h+=homeScreenHtml();
  }
  return {html:h+'<datalist id="dl-spec">'+X.specialties.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist></div>'};
}
function vSurgeon(id){
  var s=D.surgeons.get(id);
  if(!s)return {html:header('Surgeon not found',{back:'#/more/surgeons'})+'<div class="body">'+emptyHtml('Surgeon not found','','<a class="btn" href="#/more/surgeons">Back</a>','user')+'</div>'};
  var cs=(X.surgCards.get(id)||[]).map(function(c){return D.cards.get(c);}).sort(function(a,b){return nat.compare(a.procedure,b.procedure);});
  var h=header(s.name,{back:'#/more/surgeons',actions:W()?'<button class="btn sm" data-act="surg-edit" data-id="'+esc(id)+'">'+ic('edit')+'Edit</button>':''})+'<div class="body">'+roBadge();
  h+='<section class="panel"><dl class="stiles" style="grid-template-columns:repeat(auto-fit,minmax(10rem,1fr))">'+(s.specialty?'<div class="st"><span class="ico">'+ic('cards')+'</span><div class="sv"><dt>Specialty</dt><dd>'+esc(s.specialty)+'</dd></div></div>':'')+(s.gloves?'<div class="st"><span class="ico">'+ic('user')+'</span><div class="sv"><dt>Gloves</dt><dd>'+esc(s.gloves)+'</dd></div></div>':'')+(s.notes?'<div class="st" style="grid-column:1/-1"><span class="ico">'+ic('note')+'</span><div class="sv"><dt>Notes</dt><dd>'+esc(s.notes)+'</dd></div></div>':'')+'</dl></section>';
  h+='<section><div class="sech"><h2>Cards</h2><span class="cnt">'+cs.length+'</span></div>'+(cs.length?'<div class="cards-list">'+cs.map(function(c){return '<a class="row crow" href="#/card/'+esc(c.id)+'" '+specAttr(c.specialty)+'><span class="stile" aria-hidden="true">'+esc(specAbbr(c.specialty))+'</span><span class="mainc"><span class="ct">'+esc(c.procedure)+'</span><span class="cs">'+esc(c.specialty||'')+'</span><span class="cp"><span class="pill">'+cnt(cardCounts(X.merged.get(c.id)||c).n,'line')+'</span></span></span>'+ic('chev','chev')+'</a>';}).join('')+'</div>':'<p class="hint">No cards for this surgeon yet.</p>')+'</section>';
  if(W())h+='<div class="btnrow"><button class="btn dng" data-act="surg-del" data-id="'+esc(id)+'">'+ic('trash')+'Delete surgeon</button></div>';
  return {html:h+'</div>'};
}
function vNote(id){
  var n=D.notes.get(id);
  if(!n)return {html:header('Note not found',{back:'#/more/notes'})+'<div class="body">'+emptyHtml('Note not found','','<a class="btn" href="#/more/notes">Back</a>','note')+'</div>'};
  return {html:header(n.title,{back:'#/more/notes',actions:W()?'<button class="btn sm" data-act="note-edit" data-id="'+esc(id)+'">'+ic('edit')+'Edit</button>':''})+'<div class="body">'+roBadge()+'<section class="panel prewrap" style="font-size:17px;line-height:1.55">'+esc(n.body||'')+'</section>'+(W()?'<div class="btnrow"><button class="btn dng" data-act="note-del" data-id="'+esc(id)+'">'+ic('trash')+'Delete note</button></div>':'')+'</div>'};
}
function blobToDataURL(b){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){rej(r.error);};r.readAsDataURL(b);});}
async function exportAll(){
  var withA=!!($('#exp_assets')&&$('#exp_assets').checked),withH=!!($('#exp_hist')&&$('#exp_hist').checked);
  var o={exportedAt:new Date().toISOString(),hospitals:arr('hospitals'),items:arr('items'),cards:arr('cards'),surgeons:arr('surgeons'),locations:arr('locations'),notes:arr('notes'),lists:arr('lists')};
  if(withH)o.history=arr('history');
  if(withA){
    o.assets=[];
    var bl=PCStore.blobList().filter(function(b){return !b.deleted;});
    for(var i=0;i<bl.length;i++){
      var row=await PCStore.getBlob(bl[i].id);if(!row||!row.blob)continue;
      o.assets.push({id:bl[i].id,type:bl[i].type,name:bl[i].name||'',data:await blobToDataURL(row.blob)});
    }
  }
  var data=JSON.stringify(o,null,1);
  try{await S.dl.save({filename:'preference-cards-'+new Date().toISOString().slice(0,10)+'.json',data:data});toast('Backup saved');}
  catch(e){if(!e||e.code!=='declined')toast('Could not save the file ('+((e&&e.code)||'error')+').','err');}
}
async function importFile(file){
  var st=$('#impstat'),sel=$('#imp_into'),into=sel?sel.value:'__file';
  var data;try{data=JSON.parse(await file.text());}catch(e){toast('That file is not valid JSON.','err');return;}
  if(!data||typeof data!=='object'){toast('No records found in that file.','err');return;}
  var order=['hospitals','locations','surgeons','items','notes','cards','lists','history'],okId=/^[A-Za-z0-9_\-.~:@+]{1,200}$/;
  var tasks=[],skipped=0,noH=0;
  order.forEach(function(c){
    if(c==='hospitals'&&into!=='__file')return;
    (Array.isArray(data[c])?data[c]:[]).forEach(function(r){
      if(r&&typeof r==='object'&&okId.test(String(r.id||''))&&r.id!=='.'&&r.id!=='..'){tasks.push([c,r]);if(c!=='hospitals'&&c!=='history'&&!r.hospitalId)noH++;}else skipped++;});
  });
  var assets=(Array.isArray(data.assets)?data.assets:[]).filter(function(a){return a&&/^[0-9a-f]{32}$/.test(String(a.id||''))&&/^data:/.test(String(a.data||''));});
  if(!tasks.length&&!assets.length){toast('No records found in that file.','err');return;}
  var where=into==='__file'?(noH?' '+noH+' records have no hospital and will go to the Library.':''):' Every record will be put into '+(into==='__lib'?'the Library':hName(into))+'.';
  if(!await confirmDlg('Import '+tasks.length+' records?','Records with the same id will be overwritten.'+where+(assets.length?' '+cnt(assets.length,'photo or file')+' will be restored.':'')+(skipped?' '+skipped+' invalid records will be skipped.':''),'Import'))return;
  st.innerHTML='<div class="bar"><i id="ibar"></i></div><p class="hint" id="itxt" style="margin:6px 0 0"></p>';
  var done=0,fail=0,stop=false,total=tasks.length+assets.length,n=0;
  function prog(){var b=$('#ibar'),t=$('#itxt');if(b)b.style.width=(100*n/Math.max(1,total))+'%';if(t)t.textContent=n+' / '+total+' records';}
  for(var a=0;a<assets.length;a++){
    try{var blob=await (await fetch(assets[a].data)).blob();await PCStore.putBlob(blob,{id:assets[a].id,type:assets[a].type||blob.type,name:assets[a].name||''});}catch(e){fail++;}
    n++;if(a%5===0){prog();await sleep(0);}
  }
  for(var i=0;i<tasks.length&&!stop;i+=100){
    var chunk=tasks.slice(i,i+100);
    var items=chunk.map(function(t){
      var c=t[0],r=t[1],d=stripped(r);
      if(c!=='hospitals'&&c!=='history'&&into!=='__file')d.hospitalId=into==='__lib'?'':into;
      return {coll:c,id:String(r.id),data:d};
    });
    try{await PCStore.batch(items);done+=items.length;}
    catch(e){fail+=items.length;stop=true;toast('Import stopped: '+((e&&e.message)||'storage error'),'err');}
    n+=items.length;prog();await sleep(0);
  }
  rebuild();
  var msg='Imported '+done+' records'+(assets.length?' and '+cnt(assets.length,'file'):'')+(fail?', '+fail+' failed'+(stop?' (stopped early)':''):'')+(skipped?', '+skipped+' skipped':'')+'.';
  toast(msg,fail?'err':'');var t2=$('#itxt');if(t2)t2.textContent=msg;
  schedule(true);
}
/* ---------- Capture ---------- */
var CAP_KEY='pc.capture';
var CAPTYPES=TYPES.map(function(t){return t[0];});
function capLoad(){
  var s=lsGet(CAP_KEY,null)||{};
  return {step:s.step||'input',text:s.text||'',target:s.target||'new',cardId:s.cardId||'',trayId:s.trayId||'',draft:s.draft||null,
    images:[],urls:[],showSet:{},busy:false,ctl:null,progress:'',err:'',pick:-1,saving:false,restored:!!(s.draft||s.text)};
}
S.cap=capLoad();
function capSave(){var c=S.cap;lsSet(CAP_KEY,{step:c.step,text:c.text,target:c.target,cardId:c.cardId,trayId:c.trayId,draft:c.draft});}
function capReset(keepTarget){
  var c=S.cap;c.urls.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});
  var t=keepTarget?c.target:'new';
  S.cap=capLoad();S.cap.step='input';S.cap.text='';S.cap.draft=null;S.cap.target=t;S.cap.cardId='';S.cap.trayId='';S.cap.restored=false;
  try{localStorage.removeItem(CAP_KEY);}catch(e){}
}

/* --- rule-based parser --- */
var RX={
  suture:/\b(polysorb|vicryl|pds|prolene|monocryl|silk|stratafix|ethibond|nylon|biosyn|ties|dermalon|ethilon|maxon|v-?loc|suture|stitch)\b|(^|[^\d])\d{1,2}\s*[-\/]\s*0\b/i,
  drug:/\b(marcaine|bupivacaine|ropivacaine|naropin|lignocaine|lidocaine|adrenaline|epinephrine|txa|tranexamic|gentamicin|cefazolin|cephazolin|vancomycin|saline|water|betadine|chlorhexidine|heparin|contrast|hartmann'?s?|ketorolac|dexamethasone)\b/i,
  cons:/\b(blades?|drapes?|swabs?|sponges?|dressings?|gloves?|gowns?|syringes?|needles?|tapes?|tubing|bags?|covers?|sleeves?|cuffs?|bandages?|gauze|mesh|lavage)\b/i,
  equip:/\b(saw|drill|driver|handpiece|tourniquet|image intensifier|c-?arm|table|stack|camera|light source|light|diathermy machine|cement gun|cement mixer|vacuum mixer|monitor|shaver|foot ?pedal)\b/i,
  set:/\b(sets?|boxe?s?)\b/i,
  impl:/\b(implants?|prosthesis|prostheses|stems?|cups?|liners?|heads?|femoral|tibial|inserts?|patella|baseplate|plates?|screws?|nails?|cement|k-?wires?|anchors?|cages?|augments?)\b/i,
  tray:/\b(trays?|instruments)\b/i,
  instr:/\b(forceps|retractors?|scissors|clamps?|hohmann|osteotomes?|mallets?|rongeurs?|curettes?|elevators?|holders?|probe|dissector|spreader|gouge|lever|hooks?|reamers?|rasp|chisel|trials?|cutter|punch|gauge|knife|handle|kocher|babcock|allis)\b/i
};
function classify(name){
  var n=String(name||'');
  if(RX.suture.test(n))return 'suture';
  if(RX.drug.test(n))return 'drug';
  if(RX.cons.test(n))return 'consumable';
  if(RX.equip.test(n))return 'equipment';
  if(RX.set.test(n))return 'tray';
  if(RX.impl.test(n))return 'implant';
  if(RX.tray.test(n))return 'tray';
  if(RX.instr.test(n))return 'instrument';
  return null;
}
function normToks(s){return String(s||'').toLowerCase().replace(/\([^)]*\)/g,' ').split(/[^a-z0-9]+/).filter(Boolean).map(function(w){return w.length>3&&w.slice(-1)==='s'?w.slice(0,-1):w;});}
function capItems(){var o=[],l=[];D.items.forEach(function(it){var h=hOf(it);if(h===S.active)o.push(it);else if(S.active&&h==='')l.push(it);});return o.concat(l);}
function capIndex(){
  return capItems().map(function(it){var t=normToks(it.name);return {id:it.id,key:t.join(''),set:new Set(t)};});
}
function matchItem(name,idx){
  var t=normToks(name);if(!t.length)return null;
  var key=t.join(''),ts=new Set(t),best=null,bs=0;
  for(var i=0;i<idx.length;i++){
    var e=idx[i];if(e.key===key)return {id:e.id,conf:'high'};
    var inter=0;ts.forEach(function(w){if(e.set.has(w))inter++;});
    var sc=inter/(ts.size+e.set.size-inter);
    if(sc>bs){bs=sc;best=e;}
  }
  return best&&bs>=0.6?{id:best.id,conf:'low'}:null;
}
var LABELS=[['procedure',/^(procedure|operation)$/i],['surgeonName',/^(surgeon|consultant)$/i],['specialty',/^specialty$/i],['system',/^(system|implant system|range)$/i],
  ['setup.position',/^position(ing)?$/i],['setup.skinPrep',/^(skin\s*prep(aration)?|prep)$/i],['setup.drapes',/^drap(e|es|ing)$/i],['setup.diathermy',/^(diathermy|cautery|bovie)$/i],
  ['setup.tourniquet',/^(tourniquet|tnq)$/i],['setup.dressings',/^dressings?$/i],['setup.xray',/^(x-?ray|xr|imaging|image intensifier)$/i],['setup.notes',/^(notes?|comments?|other)$/i]];
var SURG_RX=/\b(?:A\/Prof|Prof(?:essor)?|Mr|Mrs|Ms|Miss|Dr)\.?\s+[A-Z][A-Za-z'’\-]+/;
var TYPEHEAD=/^(implants?|(?:instrument\s+)?trays?|instruments|equipment|sutures?|drugs?(?:\s*(?:&|and)\s*fluids)?|consumables?)\b\s*[-–—,:()]*\s*(.*)$/i;
var HINTMAP=[[/^implant/i,'implant'],[/tray/i,'tray'],[/^instrument/i,'tray'],[/^equip/i,'equipment'],[/^suture/i,'suture'],[/^drug/i,'drug'],[/^consum/i,'consumable']];
function hintOf(w){for(var i=0;i<HINTMAP.length;i++)if(HINTMAP[i][0].test(w))return HINTMAP[i][1];return '';}
function canonGroup(g){
  g=String(g||'').replace(/[\s:]+$/,'').replace(/^[\s\-–—,]+/,'').trim();if(!g)return '';
  var low=g.toLowerCase(),hit='';
  X.groups.forEach(function(x){if(x.toLowerCase()===low)hit=x;});
  return hit||g.charAt(0).toUpperCase()+g.slice(1);
}
function headerOf(t){
  var h=null;
  if(/:\s*$/.test(t))h=t.replace(/:\s*$/,'');
  else if(/^(have\s+)?on\s+side\b/i.test(t)&&t.split(/\s+/).length<=9)h=t;
  else if(/^(open\s+)?on\s+request$/i.test(t))h=t;
  else if(/^if\s+\S+/i.test(t)&&t.split(/\s+/).length<=6&&!/\d/.test(t))h=t;
  else if(/^implants?\s*([\-–—].*)?$/i.test(t))h=t;
  else if(/^((instrument\s+)?trays?|instruments|equipment|sutures?|drugs?(\s*(&|and)\s*fluids)?|consumables?)$/i.test(t))h=t;
  if(h==null)return null;
  var m=h.match(TYPEHEAD),hint='',rest=h;
  if(m){hint=hintOf(m[1]);rest=m[2].replace(/\)\s*$/,'');}
  rest=rest.replace(/^have\s+/i,'');
  return {group:canonGroup(rest),hint:hint};
}
function parseItemLine(t){
  var notes=[],name=t,qty=1,m;
  m=name.match(/\s[-–—]\s+(ask\b.*)$/i);if(m){notes.push(m[1].trim());name=name.slice(0,m.index);}
  name=name.replace(/\(([^)]*)\)?/g,function(_,x){if(x.trim())notes.push(x.trim());return ' ';});
  if((m=name.match(/\s+[x×]\s*(\d+)\s*$/i))){qty=+m[1];name=name.slice(0,m.index);}
  else if((m=name.match(/^\s*(\d+)\s*[x×]\s*(?=[A-Za-z])/i))){qty=+m[1];name=name.slice(m[0].length);}
  else if((m=name.match(/\s+qty\.?\s*:?\s*(\d+)\s*$/i))){qty=+m[1];name=name.slice(0,m.index);}
  name=name.replace(/\s+/g,' ').replace(/^[\s,;:.\-–—]+|[\s,;:.\-–—]+$/g,'');
  return {name:name,qty:Math.max(1,qty||1),note:notes.join('; ')};
}
function stripBullet(s){return s.replace(/^\s*(?:[•·▪□☐☑✓*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))\s*/,'').trim();}
function findSurgeon(text){
  var low=text.toLowerCase(),hit=null;
  D.surgeons.forEach(function(s){
    if(hOf(s)!==S.active)return;
    var parts=normToks(s.name).filter(function(w){return ['mr','mrs','ms','miss','dr','prof','professor'].indexOf(w)<0;});
    var last=parts[parts.length-1];
    if(last&&new RegExp('\\b'+last+'\\b','i').test(low)&&!hit)hit={id:s.id,name:s.name,last:last};
  });
  return hit;
}
function blankDraft(kind){
  return {kind:kind,procedure:'',specialty:'',surgeonName:'',surgeonId:'',system:'',status:'verified',setup:{},notes:'',lines:[],mayo:[],trolley:[],steps:[],contentsText:'',trayMode:'append',src:'rules'};
}
function ruleParse(text,target){
  var d=blankDraft(target==='tray'?'tray':'card');
  var raw=String(text||'').replace(/\r/g,'').split('\n');
  if(target==='tray'){
    d.contentsText=raw.map(stripBullet).filter(function(x){return x&&!/:\s*$/.test(x);}).join('\n');
    return d;
  }
  var idx=capIndex(),group='',hint='',first=true;
  var sg=target==='new'?findSurgeon(text):null;
  var mode='',mcount=0;
  function nextNumbered(i){for(var j=i+1;j<raw.length;j++){if(raw[j].trim())return /^\s*\d{1,2}\s*[.)]\s+/.test(raw[j]);}return false;}
  function feed(t){
    if(mode==='steps'){
      var hm=t.match(/^(?:have\s+ready|ready|items?|instruments?)\s*[:\-\u2013\u2014]\s*(.+)$/i),last=d.steps[d.steps.length-1];
      if(hm&&last)last.items=last.items?last.items+', '+hm[1].trim():hm[1].trim();
      else d.steps.push({text:t,items:'',note:''});
    }else{
      var it=parseItemLine(t);if(!it.name)return;
      var mt=matchItem(it.name,idx),itm=mt&&mt.conf==='high'&&D.items.get(mt.id);
      d[mode].push({name:itm?itm.name:it.name,itemId:itm?itm.id:null,qty:it.qty,note:it.note});
    }
    mcount++;
  }
  for(var i=0;i<raw.length;i++){
    var t=stripBullet(raw[i]);
    if(!t){if(mode&&mcount>0&&!(mode==='steps'&&nextNumbered(i)))mode='';group='';hint='';continue;}
    var bh=blockHead(t);
    if(bh){mode=bh.k;mcount=0;group='';hint='';first=false;if(bh.rest){if(mode==='steps')feed(bh.rest);else splitList(bh.rest).forEach(feed);}continue;}
    var lm=t.match(/^([A-Za-z][A-Za-z \-\/]{1,24}?)\s*(?::|=|–|—|\s-\s)\s*(.*)$/),lk=null;
    if(lm){var lab=lm[1].trim();for(var k=0;k<LABELS.length;k++)if(LABELS[k][1].test(lab)){lk=LABELS[k][0];break;}}
    if(mode){if(lk||headerOf(t))mode='';else{feed(t);continue;}}
    if(lk){
      var val=lm[2].trim();
      if(val){
        if(lk.indexOf('setup.')===0){var sk=lk.slice(6);d.setup[sk]=d.setup[sk]?d.setup[sk]+'; '+val:val;}
        else if(target==='new'||lk==='system')d[lk]=val;
      }
      first=false;continue;
    }
    if(first&&target==='new'){
      first=false;
      var sm=t.match(SURG_RX),procLike=/\b(replacement|repair|excision|resection|arthroplasty|scopy|ectomy|otomy|plasty|fixation|release|reconstruction|biopsy|THR|TKR|TKA|THA|ORIF|ACL|LSCS|laparoscopic|hernia)\b/i.test(t);
      var nextIsLabel=false;for(var j=i+1;j<raw.length;j++){var nt=stripBullet(raw[j]);if(nt){nextIsLabel=/^[A-Za-z][A-Za-z \-\/]{1,24}?\s*(?::|=)/.test(nt);break;}}
      if((sm||sg)&&!classify(t.replace(SURG_RX,''))||procLike||(!classify(t)&&nextIsLabel&&t.split(/\s+/).length<=8)){
        var sname=sg?sg.name:(sm?sm[0].replace(/\.$/,''):'');
        var proc=t;
        if(sm)proc=proc.replace(SURG_RX,' ');else if(sg)proc=proc.replace(new RegExp('\\b'+sg.last+'\\b','i'),' ').replace(/\b(Mr|Mrs|Ms|Miss|Dr|Prof)\.?\s*/i,' ');
        proc=proc.replace(/\s+/g,' ').replace(/^[\s,;:|\-–—]+|[\s,;:|\-–—]+$/g,'');
        d.procedure=proc;d.surgeonName=sname;
        continue;
      }
    }
    first=false;
    var hd=headerOf(t);
    if(hd){group=hd.group;hint=hd.hint;continue;}
    var it=parseItemLine(t);if(!it.name)continue;
    var kt=classify(it.name);
    if(hint&&kt&&kt!==hint){group='';hint='';}
    var mt=matchItem(it.name,idx),itm=mt&&D.items.get(mt.id);
    d.lines.push({text:raw[i].trim(),name:it.name,type:itm?itm.type:(kt||hint||'consumable'),qty:it.qty,note:it.note,group:group,matchId:mt?mt.id:null,confidence:mt?mt.conf:'high'});
  }
  return d;
}

/* --- AI parser --- */
function capPrompt(){
  var c=S.cap,tr=c.target==='tray',cd=D.cards.get(c.cardId),ti=D.items.get(c.trayId);
  var tgt=tr?'the contents list of the instrument tray "'+(ti?ti.name:'')+'"':c.target==='card'?'additional lines for the existing preference card "'+(cd?cd.procedure:'')+'"':'a NEW preference card';
  var p='You are helping an operating-theatre scrub nurse turn a surgeon\'s preference list, pick list or tray list into structured data for a preference-card app.\n\n'+
   'SOURCE: the pasted text below and/or the attached photo(s) of a printed or handwritten list. Read everything carefully. Do NOT copy any patient identifiers (names, MRN, DOB) anywhere.\n'+
   'TARGET: '+tgt+'.\n\nPASTED TEXT:\n"""\n'+(c.text.trim()||'(none - read the photo(s))')+'\n"""\n\n';
  if(tr){
    p+='OUTPUT: reply with ONLY one JSON object, no commentary: {"contents":["Kelly forceps x2","Mayo scissors", ...]}\n'+
       'RULES: one string per instrument or component, in the order listed, keeping any quantity as written (e.g. "x 2"). Skip headings, tray names and page furniture. Do not invent items.';
    return p;
  }
  p+='EXISTING INDEX of items already in the app (id|name|type); type is one of '+CAPTYPES.join(', ')+':\n'+
    capItems().map(function(it){return it.id+'|'+String(it.name).slice(0,80)+'|'+it.type;}).join('\n')+'\n\n'+
   'OUTPUT: reply with ONLY one JSON object, no commentary, exactly this shape (use "" for unknown strings, null for no match):\n'+
   '{"procedure":"","specialty":"","surgeonName":"","system":"","setup":{"position":"","skinPrep":"","drapes":"","diathermy":"","tourniquet":"","dressings":"","xray":"","notes":""},"notes":"",'+
   '"lines":[{"text":"original line as written","name":"short item name","type":"tray|instrument|equipment|consumable|suture|drug|implant","qty":1,"note":"","group":"","matchId":null,"confidence":"high|low"}],"mayo":[{"name":"","qty":1,"note":""}],"trolley":[{"name":"","qty":1,"note":""}],"steps":[{"text":"","items":"","note":""}]}\n\n'+
   'RULES:\n- One line per item. Setup labels (position, skin prep, drapes, diathermy, tourniquet, dressings, x-ray, notes) go in "setup", not in lines. Headings are not items.\n'+
   '- "group" is a sub-heading the item sits under (e.g. "On side", "Open on request", "If cemented"); otherwise "". Do not use a type word like "Sutures" as a group.\n'+
   '- "matchId": the id of an existing index item that is clearly the same thing (allow different wording, plurals, abbreviations). If none, null. Never invent ids.\n'+
   '- "confidence": "high" when the item and its match (or lack of one) are clear, "low" when you are guessing or the handwriting is hard to read.\n'+
   '- "qty" is a whole number (default 1). Suture sizes such as "1 Vicryl" or "3-0 Monocryl" are NOT quantities. Put extra detail (sizes, brands, "ask ...", "(LIA)") in "note".\n'+
   '- Type guide: sets/trays of instruments = tray; implants, cement, plates, screws, prostheses = implant; saws, drills, tourniquets, imaging, tables = equipment; local anaesthetic, antibiotics, fluids, skin prep = drug; sutures = suture; single reusable tools = instrument; everything else = consumable.\n'+
   '- "mayo" is what goes on the Mayo stand, in the order it is laid out (top to bottom, left to right); "trolley" is the back table / trolley set-up. Fill them only when the source has a Mayo, back table or trolley section, otherwise []. Items in those sections go in "mayo"/"trolley", not in "lines", unless they are also in the main list.\n'+
   '- "steps" is the sequence of surgery when the source gives ordered or numbered steps: "text" is the step, "items" is the instruments or sutures needed at that step as free text, "note" is any caution. Otherwise [].\n'+
   '- Use the surgeon\'s name only for "surgeonName". Do not invent anything that is not in the source.';
  return p;
}
function s_(v){return v==null?'':String(v).trim();}
function normAI(o,target){
  var d=blankDraft(target==='tray'?'tray':'card');d.src='ai';
  o=o&&typeof o==='object'?o:{};
  if(target==='tray'){
    var cs=Array.isArray(o.contents)?o.contents:Array.isArray(o)?o:[];
    d.contentsText=cs.map(s_).filter(Boolean).join('\n');return d;
  }
  d.procedure=s_(o.procedure);d.specialty=s_(o.specialty);d.surgeonName=s_(o.surgeonName);d.system=s_(o.system);d.notes=s_(o.notes);
  var su=o.setup&&typeof o.setup==='object'?o.setup:{};
  SETUP.forEach(function(s){var v=s_(su[s[0]]);if(v)d.setup[s[0]]=v;});
  var idx=capIndex();
  (Array.isArray(o.lines)?o.lines:[]).forEach(function(l){
    if(!l||typeof l!=='object')return;
    var name=s_(l.name)||s_(l.text);if(!name)return;
    var mid=usableId(l.matchId),conf=l.confidence==='low'?'low':'high';
    if(!mid){var mt=matchItem(name,idx);if(mt&&mt.conf==='high')mid=mt.id;}
    var itm=mid&&D.items.get(mid),ty=String(l.type||'').toLowerCase();
    if(CAPTYPES.indexOf(ty)<0)ty=classify(name)||'consumable';
    d.lines.push({text:s_(l.text),name:name,type:itm?itm.type:ty,qty:Math.max(1,parseInt(l.qty,10)||1),note:s_(l.note),group:canonGroup(s_(l.group)),matchId:mid,confidence:mid?conf:'high'});
  });
  d.mayo=normTrayAI(o.mayo);d.trolley=normTrayAI(o.trolley);d.steps=normStepsAI(o.steps);
  return d;
}
function finalizeDraft(d){
  if(d.kind==='tray')return d;
  var sid='';
  if(d.surgeonName){
    var sg=findSurgeon(d.surgeonName);
    sid=sg?sg.id:'__create__';
    if(sg&&!d.specialty&&D.surgeons.get(sg.id).specialty)d.specialty=D.surgeons.get(sg.id).specialty;
  }
  d.surgeonId=sid;d.status='verified';
  return d;
}

/* --- views --- */
function vCapture(){
  if(!W())return {html:header('Capture')+'<div class="body">'+emptyHtml('View only','You do not have permission to add or edit cards.','<a class="btn" href="#/cards">Back to cards</a>','user')+'</div>'};
  var c=S.cap;
  if(c.target==='card'&&!(D.cards.has(c.cardId)&&hOf(D.cards.get(c.cardId))===S.active))c.cardId='';
  if(c.target==='tray'&&!(D.items.has(c.trayId)&&hOf(D.items.get(c.trayId))===S.active))c.trayId='';
  if(c.draft&&c.draft.lines)c.draft.lines.forEach(function(l){if(l.matchId&&!usableId(l.matchId))l.matchId=null;});
  if(c.step==='review'&&!c.draft)c.step='input';
  return {html:header('Capture')+'<div class="body" id="capbody"></div>',keep:true,mount:function(){capDraw();}};
}
function capDraw(){
  var el=$('#capbody');if(!el)return;
  var c=S.cap;
  if(c.step==='review'&&c.draft){el.innerHTML=capReviewHtml();capDrawLines();}
  else{c.step='input';el.innerHTML=capInputHtml();}
}
function stepsHtml(step){
  var idx=step==='review'?1:0,names=['Input','Review','Save'];
  return '<ol class="steps" aria-label="Progress">'+names.map(function(n,i){
    var st=i<idx?'done':i===idx?'on':'';
    return '<li class="'+st+'"'+(i===idx?' aria-current="step"':'')+'><span class="sn">'+(i<idx?ic('check'):(i+1))+'</span>'+n+'</li>';
  }).join('')+'</ol>';
}
function lineCount(t){return String(t||'').split(/\n/).filter(function(x){return x.trim();}).length;}
function capInputHtml(){
  var c=S.cap,h='',nimg=c.images.length;
  h+=stepsHtml('input');
  if(c.draft)h+='<div class="banner"><span><b>Draft in progress.</b> '+(c.restored?'Restored from your last visit. ':'')+'Review it or discard it.</span><button class="btn pri" data-act="cap-resume">Continue to review</button><button class="btn dng" data-act="cap-discard">Discard draft</button></div>';
  h+='<section class="fsec"><h2>'+ic('cards')+'Save to</h2><div class="form"><div class="fld wide"><span>Hospital</span><div>'+hswBtn('inl')+'</div></div>';
  h+='<label class="fld wide"><span>Destination</span><select id="cap_target" data-capin="target"><option value="new"'+(c.target==='new'?' selected':'')+'>New card</option><option value="card"'+(c.target==='card'?' selected':'')+'>Add to existing card</option><option value="tray"'+(c.target==='tray'?' selected':'')+'>Tray contents for item</option></select></label>';
  if(c.target==='card')h+='<label class="fld wide"><span>Card</span><select id="cap_card" data-capin="cardId"><option value="">Choose a card…</option>'+ownOf('cards').filter(function(x){return !x.baseCardId;}).sort(function(a,b){return nat.compare(a.procedure,b.procedure);}).map(function(x){return '<option value="'+esc(x.id)+'"'+(c.cardId===x.id?' selected':'')+'>'+esc(x.procedure+(surgName(x.surgeonId)?' – '+surgName(x.surgeonId):''))+'</option>';}).join('')+'</select></label>';
  if(c.target==='tray')h+='<label class="fld wide"><span>Tray</span><select id="cap_tray" data-capin="trayId"><option value="">Choose a tray…</option>'+ownOf('items').filter(function(i){return i.type==='tray';}).sort(function(a,b){return nat.compare(a.name,b.name);}).map(function(x){return '<option value="'+esc(x.id)+'"'+(c.trayId===x.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select></label>';
  h+='</div></section>';
  /* photo zone */
  if(canPh()){
    var full=nimg>=capMaxImg()||c.busy;
    h+='<section class="stack" style="gap:12px" aria-label="Photos"><button type="button" class="dropzone" data-act="cap-photo"'+(full?' disabled':'')+'><span class="camic">'+ic('camera')+'</span><b>'+(nimg?'Add another photo':'Attach a photo of the list')+'</b><small>Take a photo or choose one (up to '+capMaxImg()+'). It is attached to the card. Type or paste the list below to turn it into lines.</small></button>';
    if(nimg)h+='<div class="thumbs">'+c.urls.map(function(u,i){return '<div class="thumb"><img src="'+esc(u)+'" alt="Photo '+(i+1)+'"><button type="button" data-act="cap-rmimg" data-i="'+i+'" aria-label="Remove photo '+(i+1)+'"><span>'+ic('close')+'</span></button></div>';}).join('')+'</div>';
    h+='<input type="file" id="cap_file" accept="image/*" capture="environment" hidden></section>';
  }else h+='<div class="dropzone off"><span class="camic">'+ic('camera')+'</span><div><b>Photo reading is unavailable</b><br><small>'+(S.sample?'Photo reading is not available in this view.':'Photo reading needs Claude, which is not available here.')+' Type or paste the list instead.</small></div></div>';
  /* text */
  h+='<div class="fld"><span>'+ic('index')+'List (one item per line)</span><div class="paper"><textarea id="cap_text" rows="9" data-capin="text" placeholder="Paste or type here…&#10;Position: supine&#10;Major ortho set&#10;Hohmann retractors x 2" autocapitalize="sentences" aria-label="List, one item per line">'+esc(c.text)+'</textarea><div class="paper-f"><span id="cap_cnt" class="num">'+cnt(lineCount(c.text),'line')+'</span><span>Labels like Position: are picked up as setup</span></div></div></div>';
  if(c.err)h+='<div class="warnbox" role="alert">'+ic('warn')+'<span>'+esc(c.err)+'</span></div>';
  if(c.busy){
    h+='<div class="panel" role="status"><div style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center"><span class="ring" style="--p:62;animation:spin 1.1s linear infinite;width:30px;height:30px"></span><span id="cap_prog" style="flex:1 1 12rem;font-weight:700">'+esc(c.progress)+'</span><button class="btn" data-act="cap-cancel">Cancel</button></div></div>';
  }else{
    var hasT=!!c.text.trim(),canAI=S.aiOK&&(hasT||nimg>0),ok=(c.target!=='card'||c.cardId)&&(c.target!=='tray'||c.trayId);
    h+='<div class="btnrow">'+(S.aiOK?'<button class="btn pri big" data-act="cap-parse-ai"'+(canAI&&ok?'':' disabled')+' style="flex:1 1 14rem">'+ic('sparkle')+'Parse with Claude</button><button class="btn big" style="flex:1 1 10rem" data-act="cap-parse-rules"'+(hasT&&ok?'':' disabled')+'>Quick parse (no AI)</button>':
      '<button class="btn pri big" data-act="cap-parse-rules"'+(hasT&&ok?'':' disabled')+' style="flex:1 1 14rem">Parse</button>')+(c.text||c.draft?'<button class="btn dng" data-act="cap-discard">Discard draft</button>':'')+'</div>';
    if(!ok)h+='<p class="hint" style="margin:0">Choose where to save first.</p>';
    else if(S.aiOK&&!hasT&&nimg)h+='<p class="hint" style="margin:0">Quick parse reads typed text only.</p>';
  }
  return h;
}
function capMaxImg(){return Math.max(1,Math.min(4,(S.imgLim&&S.imgLim.maxCount)||4));}
function capReviewHtml(){
  var c=S.cap,d=c.draft,h=stepsHtml('review');
  if(d.kind==='tray'){
    var tray=D.items.get(c.trayId),ex=tray&&tray.contents?tray.contents.split(/\n/).filter(function(x){return x.trim();}).length:0;
    h+='<section class="fsec"><h2>'+ic('tray')+'Tray contents for '+esc(tray?tray.name:'(missing tray)')+'</h2><label class="fld"><span>Contents (one per line)</span><textarea id="cap_ct" rows="14" data-cap="contentsText">'+esc(d.contentsText)+'</textarea></label>';
    if(ex)h+='<label class="fld" style="margin-top:14px"><span>Existing contents ('+cnt(ex,'line')+')</span><select data-cap="trayMode"><option value="append"'+(d.trayMode!=='replace'?' selected':'')+'>Add new lines to the end, skip duplicates</option><option value="replace"'+(d.trayMode==='replace'?' selected':'')+'>Replace existing contents</option></select></label>';
    h+='</section>';
  }else{
    var cd=c.target==='card'?D.cards.get(c.cardId):null;
    if(cd)h+='<section class="fsec"><h2>'+ic('cards')+'Adding to</h2><div><b>'+esc(cd.procedure)+'</b>'+(surgName(cd.surgeonId)?' · '+esc(surgName(cd.surgeonId)):'')+'</div><p class="hint" style="margin:6px 0 0">New lines are added at the end; lines already on the card are skipped. Setup fields only fill blanks.</p></section>';
    else{
      var sopts='<option value="">Standard / any</option>'+ownOf('surgeons').sort(function(a,b){return nat.compare(a.name,b.name);}).map(function(s){return '<option value="'+esc(s.id)+'"'+(d.surgeonId===s.id?' selected':'')+'>'+esc(s.name)+'</option>';}).join('');
      if(d.surgeonName&&!findSurgeon(d.surgeonName))sopts+='<option value="__create__"'+(d.surgeonId==='__create__'?' selected':'')+'>Create surgeon “'+esc(d.surgeonName)+'”</option>';
      h+='<section class="fsec"><h2>'+ic('cards')+'Card</h2><div class="form">'+capFld('Procedure *','procedure',d.procedure,{wide:1,id:'cap_proc'})+capFld('Specialty','specialty',d.specialty,{list:'dl-spec'})+
        '<label class="fld"><span>Surgeon</span><select data-cap="surgeonId">'+sopts+'</select></label>'+capFld('System / implant range','system',d.system)+
        '<div class="fld"><span>Status</span><div class="seg full" role="radiogroup" aria-label="Status"><label class="segr"><input type="radio" name="cap_status" data-cap="status" value="verified"'+(d.status!=='template'?' checked':'')+'><span>Verified</span></label><label class="segr"><input type="radio" name="cap_status" data-cap="status" value="template"'+(d.status==='template'?' checked':'')+'><span>Template</span></label></div></div></div></section>';
    }
    h+='<section class="fsec"><h2>'+ic('position')+'Setup and notes</h2><div id="setup-sec">'+setupSecHtml('cap')+'</div></section>';
    h+='<section><div class="sech"><h2>Parsed lines</h2><span class="cnt" id="cap_count"></span></div><div class="legend" style="margin:-2px 2px 10px"><span><i style="background:var(--ok)"></i>Matched</span><span><i style="background:var(--warn-line)"></i>Check match</span><span><i style="background:var(--info)"></i>New item</span></div><ul class="ed-lines" id="cap_lines"></ul><div class="btnrow" style="margin-top:10px"><button class="btn" data-act="cap-add">'+ic('plus')+'Add line</button><button class="btn" data-act="cap-scan">'+ic('scan')+'Scan item</button></div></section>';
    h+=capExtraHtml();
    h+='<datalist id="dl-spec">'+X.specialties.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist><datalist id="dl-groups">'+X.groups.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist>';
  }
  h+='<div class="savebar"><button class="btn ghost" data-act="cap-back" style="flex:0 0 auto">'+ic('back')+'Back</button><button class="btn dng" data-act="cap-discard" style="flex:0 0 auto">Discard</button><button class="btn pri" data-act="cap-save"'+(c.saving?' disabled':'')+'>'+ic('check')+(d.kind==='tray'?'Save contents':c.target==='card'?'Add to card':'Create card')+'</button></div>';
  return h;
}
function capFld(label,path,val,o){
  o=o||{};
  return '<label class="fld'+(o.wide?' wide':'')+'"><span>'+esc(label)+'</span>'+(o.ta?'<textarea rows="'+(o.rows||2)+'" data-cap="'+path+'">'+esc(val)+'</textarea>':'<input type="text" data-cap="'+path+'" value="'+esc(val)+'"'+(o.list?' list="'+o.list+'"':'')+(o.id?' id="'+o.id+'"':'')+' autocomplete="off">')+'</label>';
}
function capIsDup(l){
  var c=S.cap;if(c.target!=='card'||!l.matchId)return false;
  var cd=D.cards.get(c.cardId);if(!cd)return false;
  return (cd.lines||[]).some(function(x){return x.itemId===l.matchId&&String(x.group||'').trim().toLowerCase()===String(l.group||'').trim().toLowerCase();});
}
function capDrawLines(){
  var ul=$('#cap_lines');if(!ul||!S.cap.draft)return;
  var ls=S.cap.draft.lines,pick=S.cap.pick;
  var cc=$('#cap_count');if(cc)cc.textContent=cnt(ls.length,'line');
  if(!ls.length){ul.innerHTML='<li class="hint">No lines were found. Use Add line, or go Back and check the text.</li>';return;}
  ul.innerHTML=ls.map(function(l,i){
    var it=l.matchId&&D.items.get(l.matchId),low=it&&l.confidence==='low',dup=capIsDup(l);
    var m;
    if(it)m='<div class="matchrow'+(low?' low':'')+'"><span class="mt"><span class="st-l">'+(low?'Check match':'Matched')+'</span> <b>'+esc(it.name)+'</b> '+badge(it.type)+(hOf(it)!==S.active?' <span class="tag lib">Library · copied to '+esc(hShort(S.active))+'</span>':'')+(dup?' <span class="tag">Already on card, skipped</span>':'')+'</span><button type="button" class="btn sm" data-act="cap-pick" data-i="'+i+'">Change</button><button type="button" class="btn sm" data-act="cap-new" data-i="'+i+'">New item</button></div>';
    else m='<div class="matchrow newm"><span class="mt"><span class="st-l">New item</span> will be added to the index</span><button type="button" class="btn sm" data-act="cap-pick" data-i="'+i+'">Match existing</button></div>';
    var pk=pick===i?'<div><div class="searchw">'+ic('search')+'<input type="text" id="cap_pq" class="search" placeholder="Search existing items" autocomplete="off" aria-label="Search existing items" value=""></div><div class="results" id="cap_pres" style="margin-top:6px"></div><button type="button" class="btn sm" data-act="cap-pickclose" style="margin-top:6px">Close</button></div>':'';
    return '<li class="ed-line cap-line cl '+(it?(low?'low':'matched'):'newi')+(dup?' dup':'')+'">'+(l.text?'<span class="orig">From: “'+esc(l.text)+'”</span>':'<span class="orig">Added by hand</span>')+
     '<div class="nameRow"><input type="text" data-cap="lines.'+i+'.name" value="'+esc(l.name)+'" aria-label="Item name" placeholder="Item name" autocomplete="off"><button type="button" class="rmx" data-act="cap-rm" data-i="'+i+'" aria-label="Remove line '+(i+1)+'">'+ic('trash')+'</button></div>'+
     '<div class="ctl2"><select data-cap="lines.'+i+'.type" aria-label="Type"'+(it?' disabled':'')+'>'+TYPES.map(function(t){return '<option value="'+t[0]+'"'+((it?it.type:l.type)===t[0]?' selected':'')+'>'+t[2]+'</option>';}).join('')+'</select>'+
     '<div class="stepper"><button type="button" data-act="cap-qty" data-i="'+i+'" data-n="-1" aria-label="Decrease quantity">−</button><input type="number" inputmode="numeric" min="1" data-cap="lines.'+i+'.qty" data-num="1" value="'+(+l.qty||1)+'" aria-label="Quantity"><button type="button" data-act="cap-qty" data-i="'+i+'" data-n="1" aria-label="Increase quantity">+</button></div></div>'+
     m+
     '<details class="more"'+((l.note||l.group)?' open':'')+'><summary>'+ic('plus')+'Note and group'+((l.note||l.group)?'':'')+'</summary><div class="form"><input type="text" data-cap="lines.'+i+'.note" value="'+esc(l.note||'')+'" placeholder="Note" aria-label="Line note" autocomplete="off"><input type="text" list="dl-groups" data-cap="lines.'+i+'.group" value="'+esc(l.group||'')+'" placeholder="Group (e.g. On side)" aria-label="Group" autocomplete="off"></div></details>'+pk+'</li>';
  }).join('');
  if(pick>=0){var q=$('#cap_pq');if(q)q.focus();}
}
function capPickResults(q){
  var toks=tokens(q);if(!toks.length)return '';
  var ch=itemChoices(q,S.active);
  function r(it){return '<button type="button" class="res" data-act="cap-setmatch" data-id="'+esc(it.id)+'"><span class="nm">'+esc(it.name)+'</span>'+badge(it.type)+(hOf(it)!==S.active?'<span class="tag lib">Library</span>':'')+'</button>';}
  return ch.own.slice(0,8).map(r).join('')+ch.lib.slice(0,6).map(r).join('')||'<div class="hint" style="padding:8px 14px">No match. Close this to keep it as a new item.</div>';
}
/* --- actions --- */
function capFail(e){
  var c=S.cap,code=e&&e.code;
  if(code==='cancelled')return;
  if(code==='not_granted'||code==='sampling_disabled'||code==='not_declared'||code==='capability_disabled'||code==='capability_removed'){S.aiOK=false;c.err='Claude is not available for this page. '+(c.text.trim()?'Use Parse on the typed text instead.':'Type or paste the list instead.');}
  else if(code==='images_unavailable'){S.imgLim=null;c.images=[];c.urls=[];c.err='Photo reading is not available in this view. Type or paste the list instead.';}
  else if(code==='image_rejected')c.err='A photo could not be read. Try a different or smaller photo.';
  else if(code==='rate_limited')c.err='Too many requests, or your Claude usage limit has been reached. Try again later, or use Quick parse.';
  else if(code==='session_expired')c.err='Please sign in to Claude again, then retry.';
  else if(code==='prompt_too_large')c.err='That text is too long. Parse it in smaller parts.';
  else c.err='Claude could not turn that into a list. Try again'+(c.text.trim()?', or use Quick parse.':'.');
}
async function capParse(ai){
  var c=S.cap;if(c.busy)return;
  c.err='';
  if(c.target==='card'&&!c.cardId||c.target==='tray'&&!c.trayId){c.err='Choose where to save first.';capDraw();return;}
  var d;
  if(!ai){
    if(!c.text.trim()){c.err='Type or paste a list first.';capDraw();return;}
    d=ruleParse(c.text,c.target);
  }else{
    c.busy=true;c.ctl=new AbortController();c.progress=c.images.length?'Reading photo…':'Reading list…';capDraw();
    try{
      var opts={modelTier:'default',cache:false,signal:c.ctl.signal,onText:function(u){
        var n=(u.text.match(/"(?:text|name)"\s*:/g)||[]).length,p=$('#cap_prog');c.progress=n?'Structuring… '+cnt(Math.ceil(n/2),'line')+' so far':'Structuring…';if(p)p.textContent=c.progress;}};
      if(c.images.length)opts.images=c.images.slice();
      var out=await S.sample.json(capPrompt(),opts);
      d=normAI(out,c.target);
    }catch(e){capFail(e);}
    c.busy=false;c.ctl=null;
    if(!d){if(!$('#capbody'))return;capDraw();return;}
  }
  d=finalizeDraft(d);
  if(d.kind==='card'&&!d.lines.length&&!Object.keys(d.setup).length&&!d.procedure&&!d.mayo.length&&!d.trolley.length&&!d.steps.length){c.err='No lines were recognised. Check the text, or try again.';if($('#capbody'))capDraw();return;}
  if(d.kind==='tray'&&!d.contentsText.trim()){c.err='No tray contents were recognised.';if($('#capbody'))capDraw();return;}
  c.draft=d;c.step='review';c.pick=-1;c.restored=false;capSave();
  if($('#capbody')){capDraw();window.scrollTo(0,0);}
}
async function capCommit(){
  var c=S.cap,d=c.draft;if(!d||c.saving||!W())return;
  c.saving=true;
  var sb=$('[data-act=cap-save]');if(sb)sb.disabled=true;
  try{
    if(d.kind==='tray'){
      var tray=D.items.get(c.trayId);if(!tray){toast('That tray no longer exists.','err');return;}
      var nl=d.contentsText.split(/\n/).map(function(x){return x.trim();}).filter(Boolean),out;
      var old=(tray.contents||'').split(/\n/).map(function(x){return x.trim();}).filter(Boolean);
      if(d.trayMode==='replace'||!old.length)out=nl;
      else{var seen=new Set(old.map(function(x){return x.toLowerCase();}));out=old.slice();nl.forEach(function(x){if(!seen.has(x.toLowerCase())){seen.add(x.toLowerCase());out.push(x);}});}
      var rec=clone(tray);rec.contents=out.join('\n');
      if(!await saveRec('items',rec))return;
      var added=out.length-(d.trayMode==='replace'?0:old.length);
      toast(d.trayMode==='replace'?'Tray contents replaced ('+cnt(out.length,'line')+')':'Added '+cnt(added,'line')+' to '+tray.name);
      var tid=tray.id;capReset(true);navTo('#/item/'+tid);return;
    }
    var existing=c.target==='card'?D.cards.get(c.cardId):null;
    if(c.target==='card'&&!existing){toast('That card no longer exists.','err');return;}
    if(!existing&&!String(d.procedure).trim()){toast('Enter a procedure name first.','err');var pe=$('#cap_proc');pe&&pe.focus();return;}
    var lines=d.lines.filter(function(l){return l.matchId||String(l.name||'').trim();});
    if(!lines.length&&!existing&&!Object.keys(d.setup).some(function(k){return d.setup[k];})&&!(d.mayo||[]).length&&!(d.trolley||[]).length&&!(d.steps||[]).length){toast('Add at least one line first.','err');return;}
    var sid=d.surgeonId;
    if(!existing&&sid==='__create__'){
      var sr={id:newId('s'),name:d.surgeonName.trim(),specialty:(d.specialty||'').trim(),gloves:'',notes:'',hospitalId:S.active};
      if(!await saveRec('surgeons',sr))return;
      sid=sr.id;d.surgeonId=sid;capSave();
    }
    var made=0,copied=0,byKey=new Map();
    for(var i0=0;i0<lines.length;i0++){
      var l0=lines[i0];if(!l0.matchId)continue;
      var s0=D.items.get(l0.matchId);
      if(!s0){l0.matchId=null;continue;}
      if(hOf(s0)!==S.active){
        if(hOf(s0)===''&&S.active){var r0=await localize(l0.matchId,S.active);if(!r0){capSave();toast('Stopped part-way. Press save again to continue.','err');return;}l0.matchId=r0.id;if(r0.created)copied++;}
        else l0.matchId=null;
      }
    }
    capSave();
    for(var i=0;i<lines.length;i++){
      var l=lines[i];if(l.matchId&&D.items.has(l.matchId))continue;
      var nm=String(l.name).trim(),key=nm.toLowerCase()+'|'+l.type;
      if(byKey.has(key)){l.matchId=byKey.get(key);continue;}
      var it={id:newId('i'),name:nm,type:CAPTYPES.indexOf(l.type)<0?'consumable':l.type,code:'',locationId:'',bin:'',notes:'',contents:'',hospitalId:S.active};
      if(!await saveRec('items',it)){capSave();toast('Stopped part-way. Press save again to continue.','err');return;}
      l.matchId=it.id;l.confidence='high';byKey.set(key,it.id);made++;capSave();
      await sleep(2);
    }
    var cl=lines.map(function(l){return {itemId:l.matchId,qty:Math.max(1,parseInt(l.qty,10)||1),note:String(l.note||'').trim(),group:String(l.group||'').trim()};});
    var setup={};SETUP.forEach(function(s){var v=String(d.setup[s[0]]||'').trim();if(v)setup[s[0]]=v;});
    var card,skipped=0;
    if(existing){
      card=clone(existing);card.lines=card.lines||[];card.setup=card.setup||{};
      cl.forEach(function(x){
        var dup=card.lines.some(function(y){return y.itemId===x.itemId&&String(y.group||'').trim().toLowerCase()===x.group.toLowerCase();});
        if(dup)skipped++;else card.lines.push(x);
      });
      Object.keys(setup).forEach(function(k){if(!String(card.setup[k]||'').trim())card.setup[k]=setup[k];});
      if(!card.system&&d.system)card.system=d.system.trim();
      var nn=String(d.notes||'').trim();if(nn&&String(card.notes||'').indexOf(nn)<0)card.notes=(card.notes?card.notes+'\n':'')+nn;
    }else{
      card={id:newId('c'),procedure:String(d.procedure).trim(),specialty:String(d.specialty||'').trim(),surgeonId:sid||'',system:String(d.system||'').trim(),status:d.status==='template'?'template':'verified',setup:setup,notes:String(d.notes||'').trim(),lines:cl,sources:[],hospitalId:S.active};
    }
    for(var kx=0;kx<2;kx++){var ka=['mayo','trolley'][kx];for(var xi=0;xi<(d[ka]||[]).length;xi++){var xo=d[ka][xi];if(!xo.itemId)continue;var xs=D.items.get(xo.itemId);if(!xs){xo.itemId=null;continue;}if(hOf(xs)!==S.active){if(hOf(xs)===''&&S.active){var xr=await localize(xo.itemId,S.active);xo.itemId=xr?xr.id:null;if(xr&&xr.created)copied++;}else xo.itemId=null;}}}
    function linkNames(a0){return (a0||[]).map(function(x){var nm=String(x.name||'').trim();if(!nm)return null;var iid=x.itemId&&D.items.has(x.itemId)?x.itemId:null;if(!iid){var kk=normToks(nm).join('');lines.forEach(function(l){if(!iid&&l.matchId&&normToks(l.name).join('')===kk)iid=l.matchId;});}return {name:nm,itemId:iid||null,qty:Math.max(1,parseInt(x.qty,10)||1),note:String(x.note||'').trim()};}).filter(Boolean);}
    ['mayo','trolley'].forEach(function(k){
      var add=linkNames(d[k]);if(!add.length)return;
      var cur=card[k]&&Array.isArray(card[k].items)?card[k]:{items:[],notes:'',photos:[]},have=new Set(cur.items.map(function(x){return String(x.name).toLowerCase();}));
      add.forEach(function(x){if(!have.has(x.name.toLowerCase())){have.add(x.name.toLowerCase());cur.items.push(x);}});
      card[k]={items:cur.items,notes:cur.notes||'',photos:cur.photos||[]};
    });
    var addSteps=(d.steps||[]).map(function(x){return {text:String(x.text||'').trim(),items:String(x.items||'').trim(),note:String(x.note||'').trim(),photos:[]};}).filter(function(x){return x.text;});
    if(addSteps.length){
      var haveS=new Set((card.steps||[]).map(function(x){return String(x.text||'').trim().toLowerCase();}));
      card.steps=(card.steps||[]).concat(addSteps.filter(function(x){return !haveS.has(x.text.toLowerCase());}));
    }
    if(c.images.length&&c.attach!==false&&canPh()){
      if(!c.pids)c.pids=await phProcess(c.images.slice(),'Attaching photos');
      if(c.pids.length)card.photos=(card.photos||[]).concat(c.pids.map(function(id){return {id:id,caption:'',section:'other'};}));
    }
    if(!await saveRec('cards',card)){capSave();return;}
    toast(existing?'Added '+cnt(cl.length-skipped,'line')+(skipped?' ('+skipped+' already there)':'')+(made?', '+cnt(made,'new item'):'')+(copied?', '+cnt(copied,'item')+' copied from the Library':''):'Card created: '+cnt(cl.length,'line')+(made?', '+cnt(made,'new item'):'')+(copied?', '+cnt(copied,'item')+' copied from the Library':''));
    var cid=card.id;capReset(true);navTo('#/card/'+cid);
  }finally{
    c.saving=false;var sb2=$('[data-act=cap-save]');if(sb2)sb2.disabled=false;
  }
}
function capAct(a,b){
  var c=S.cap,i=+b.getAttribute('data-i'),id=b.getAttribute('data-id'),d=c.draft;
  switch(a){
    case 'cap-parse-ai':capParse(true);break;
    case 'cap-parse-rules':capParse(false);break;
    case 'cap-cancel':if(c.ctl)c.ctl.abort();break;
    case 'cap-photo':var f=$('#cap_file');if(f)f.click();break;
    case 'cap-rmimg':try{URL.revokeObjectURL(c.urls[i]);}catch(e){}c.images.splice(i,1);c.urls.splice(i,1);capDraw();break;
    case 'cap-resume':c.step='review';capSave();capDraw();window.scrollTo(0,0);break;
    case 'cap-back':c.step='input';c.pick=-1;capSave();capDraw();window.scrollTo(0,0);break;
    case 'cap-discard':
      confirmDlg('Discard draft?','The pasted text and parsed draft will be cleared.','Discard',true).then(function(ok){if(ok){capReset(true);capDraw();}});break;
    case 'cap-qty':var l=d.lines[i];l.qty=Math.max(1,(+l.qty||1)+(+b.getAttribute('data-n')));capSave();b.parentNode.querySelector('input').value=l.qty;break;
    case 'cap-rm':d.lines.splice(i,1);if(c.pick===i)c.pick=-1;else if(c.pick>i)c.pick--;capSave();capDrawLines();break;
    case 'cap-add':d.lines.push({text:'',name:'',type:'consumable',qty:1,note:'',group:'',matchId:null,confidence:'high'});capSave();capDrawLines();var inp=$$('#cap_lines [data-cap$=".name"]').pop();inp&&inp.focus();break;
    case 'cap-pick':c.pick=i;capDrawLines();break;
    case 'cap-pickclose':c.pick=-1;capDrawLines();break;
    case 'cap-new':if(d.lines[i].origType)d.lines[i].type=d.lines[i].origType;d.lines[i].matchId=null;d.lines[i].confidence='high';capSave();capDrawLines();break;
    case 'cap-setmatch':var l2=d.lines[c.pick],it=D.items.get(id);if(l2&&it){if(!l2.matchId)l2.origType=l2.type;l2.matchId=id;l2.type=it.type;l2.confidence='high';}c.pick=-1;capSave();capDrawLines();break;
    case 'cap-save':capCommit();break;
    case 'cap-scan':capScan();break;
    case 'cap-xrm':var xk=b.getAttribute('data-k');if(d&&d[xk]){d[xk].splice(i,1);capSave();capDraw();}break;
    case 'cap-xqty':var xk2=b.getAttribute('data-k'),xx=d&&d[xk2]&&d[xk2][i];if(xx){xx.qty=Math.max(1,(+xx.qty||1)+(+b.getAttribute('data-n')));capSave();b.parentNode.querySelector('input').value=xx.qty;}break;
  }
}
function capOnInput(e,t){
  var c=S.cap;
  var ci=t.getAttribute('data-capin');
  if(ci){
    c[ci]=t.value;c.err='';capSave();
    if(t.tagName==='SELECT'){var fid=t.id;capDraw();var n=fid&&document.getElementById(fid);if(n&&e.type==='change')n.focus();}
    else{var cn=$('#cap_cnt');if(cn&&ci==='text')cn.textContent=cnt(lineCount(c.text),'line');var pb=$$('[data-act^=cap-parse]');var hasT=!!c.text.trim();pb.forEach(function(x){if(x.getAttribute('data-act')==='cap-parse-rules')x.disabled=!hasT||(c.target==='card'&&!c.cardId)||(c.target==='tray'&&!c.trayId);else x.disabled=!(hasT||c.images.length)||(c.target==='card'&&!c.cardId)||(c.target==='tray'&&!c.trayId);});}
    return true;
  }
  if(t.id==='cap_pq'){$('#cap_pres').innerHTML=capPickResults(t.value);return true;}
  var cp=t.getAttribute('data-cap');
  if(cp&&c.draft){
    var v=t.value;if(t.getAttribute('data-num'))v=Math.max(1,parseInt(v,10)||1);
    setPath(c.draft,cp,v);
    if(cp==='surgeonId'&&v!=='__create__'&&c.draft.surgeonId!=='__create__'){}
    capSave();return true;
  }
  return false;
}
function capAddFiles(files){
  var c=S.cap,room=capMaxImg()-c.images.length,n=0;
  Array.prototype.slice.call(files||[]).forEach(function(f){
    if(!f||!/^image\//i.test(f.type||'image/jpeg'))return;
    if(n>=room)return;n++;c.images.push(f);try{c.urls.push(URL.createObjectURL(f));}catch(e){c.urls.push('');}
  });
  if(files&&files.length>n)toast('Up to '+capMaxImg()+' photos.','err');
  c.err='';capDraw();
}

/* ---------- Mayo stand, back table, sequence of surgery, photos ---------- */
var PH_SECS=[['position','Patient position'],['setup','Theatre set-up'],['mayo','Mayo stand'],['trolley','Back table'],['step','Surgical steps'],['other','Other']];
var PH_LABEL={};PH_SECS.forEach(function(s){PH_LABEL[s[0]]=s[1];});
var TRAYS={mayo:{title:'Mayo stand',sub:'Top to bottom, left to right',add:'Add Mayo stand set-up',icon:'mayo'},trolley:{title:'Back table',sub:'Trolley set-up',add:'Add back table set-up',icon:'trolley'}};
var GFX={
  mayo:'<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 4.500h46l-7 16.500H6z" fill="currentColor" fill-opacity=".16"/><path d="M17 15l20-7M26 17l16-8" stroke-opacity=".9"/><circle cx="48" cy="12" r="3" stroke-opacity=".9"/><path d="M31 21v16M14 37.500h34"/><circle cx="14" cy="41" r="2.200"/><circle cx="48" cy="41" r="2.200"/></svg>',
  trolley:'<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="54" height="8" rx="3" fill="currentColor" fill-opacity=".14"/><rect x="11" y="3.500" width="14" height="4.500" rx="1.500" stroke-opacity=".6"/><rect x="30" y="2" width="9" height="6" rx="1.500" stroke-opacity=".6"/><path d="M45 8V4h7v4" stroke-opacity=".6"/><path d="M11 16v18M53 16v18M11 27h42" /><circle cx="11" cy="38.500" r="3"/><circle cx="53" cy="38.500" r="3"/></svg>'
};
var canPh=function(){return !!S.assets&&W();};
function phNorm(p){
  if(!p)return null;
  if(typeof p==='string')return {id:p,caption:''};
  if(typeof p==='object'&&p.id)return {id:String(p.id),caption:s_(p.caption),section:p.section};
  return null;
}
function phList(a){return (Array.isArray(a)?a:[]).map(phNorm).filter(Boolean);}
function trayOf(c,k){var t=c&&c[k]||{};return {items:(Array.isArray(t.items)?t.items:[]).filter(function(x){return x&&s_(x.name);}),notes:s_(t.notes),photos:phList(t.photos)};}
function trayHas(c,k){var t=trayOf(c,k);return !!(t.items.length||t.notes||t.photos.length);}
function stepsOf(c){return (Array.isArray(c&&c.steps)?c.steps:[]).map(function(s){s=s||{};return {text:s_(s.text),items:s_(s.items),itemIds:(Array.isArray(s.itemIds)?s.itemIds:[]).filter(Boolean).map(String),note:s_(s.note),photos:phList(s.photos)};}).filter(function(s){return s.text||s.items||s.note||s.photos.length||s.itemIds.length;});}
function generalPhotos(c){return phList(c&&c.photos).map(function(p){if(!PH_LABEL[p.section])p.section='other';return p;});}
function photoSlots(c){
  var a=[];if(Array.isArray(c.photos))a.push(c.photos);
  ['mayo','trolley'].forEach(function(k){if(c[k]&&Array.isArray(c[k].photos))a.push(c[k].photos);});
  (Array.isArray(c.steps)?c.steps:[]).forEach(function(s){if(s&&Array.isArray(s.photos))a.push(s.photos);});
  return a;
}
function allPhotoIds(c){var ids=[];photoSlots(c).forEach(function(l){phList(l).forEach(function(p){ids.push(p.id);});});return ids;}
function photoRefd(id){var hit=false;D.cards.forEach(function(c){if(!hit&&allAssetIds(c).indexOf(id)>=0)hit=true;});D.history.forEach(function(h){if(!hit&&h.before&&allAssetIds(h.before).indexOf(id)>=0)hit=true;});return hit;}
async function dropAssets(ids){
  if(!S.assets)return;
  for(var i=0;i<ids.length;i++){
    if(photoRefd(ids[i]))continue;
    try{await S.assets.delete(ids[i]);}catch(e){}
  }
}
function removePhotoIn(c,id){photoSlots(c).forEach(function(l){for(var i=l.length-1;i>=0;i--){var p=phNorm(l[i]);if(p&&p.id===id)l.splice(i,1);}});}
function setCaptionIn(c,id,cap){photoSlots(c).forEach(function(l){l.forEach(function(x,i){var p=phNorm(x);if(p&&p.id===id)l[i]=Object.assign({},typeof x==='object'?x:{id:id},{caption:cap});});});}
function getPath(o,p){return p.split('.').reduce(function(a,k){return a==null?a:a[k];},o);}
function ensureArr(o,p){var k=p.split('.');for(var i=0;i<k.length-1;i++){if(o[k[i]]==null)o[k[i]]={};o=o[k[i]];}var l=k[k.length-1];if(!Array.isArray(o[l]))o[l]=[];return o[l];}
function splitList(s){
  var out=[],cur='',d=0;s=String(s||'');
  for(var i=0;i<s.length;i++){
    var ch=s.charAt(i);
    if(ch==='(')d++;else if(ch===')')d=Math.max(0,d-1);
    if(d===0&&(ch===','||ch===';'||ch==='\n')){if(cur.trim())out.push(cur.trim());cur='';}else cur+=ch;
  }
  if(cur.trim())out.push(cur.trim());return out;
}
function numberedNotes(c){
  var out=[];String(c&&c.notes||'').split(/\r?\n/).forEach(function(l,i){var m=l.match(/^\s*(\d{1,2})\s*[.)]\s+(\S.*)$/);if(m)out.push({i:i,n:+m[1],text:m[2].trim()});});
  return out;
}
async function convertNotes(id){
  var c=D.cards.get(id);if(!c)return;
  var nl=numberedNotes(c);if(nl.length<2)return;
  if(!await confirmDlg('Convert to steps?',cnt(nl.length,'numbered line')+' in the card notes will become steps and be removed from the notes. Everything else in the notes stays.','Convert'))return;
  var lines=String(c.notes).split(/\r?\n/),drop={};
  nl.forEach(function(x){drop[x.i]=1;});
  var f=nl[0].i-1;if(f>=0&&/:\s*$/.test(lines[f].trim()))drop[f]=1;
  var rec=clone(c);
  rec.steps=nl.map(function(x){return {text:x.text,items:'',note:'',photos:[]};});
  rec.notes=lines.filter(function(l,i){return !drop[i];}).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  if(await saveRec('cards',rec)){toast('Converted to '+cnt(nl.length,'step'));schedule();}
}

/* --- card view builders --- */
function photosGridHtml(list,cls,whole,off){
  if(!list.length)return '';
  var g=newId('g');S.lbLists[g]=whole||list;off=off||0;
  return '<div class="pgrid'+(cls?' '+cls:'')+'">'+list.map(function(p,i){
    return '<figure class="pf"><button type="button" class="pic" data-act="lb" data-g="'+g+'" data-i="'+(off+i)+'" aria-label="'+esc(p.caption?'Open photo: '+p.caption:'Open photo '+(off+i+1))+'"><img data-asset="'+esc(p.id)+'" alt="'+esc(p.caption||'Photo')+'" decoding="async"></button>'+(p.caption?'<figcaption>'+esc(p.caption)+'</figcaption>':'')+'</figure>';
  }).join('')+'</div>';
}
function camBadge(n,section){return '<button type="button" class="cambadge" data-act="jump-sec" data-v="photos" aria-label="'+cnt(n,'photo')+', go to photos">'+ic('camera')+n+'</button>';}
function addPrompt(k,id,label,icon){return '<section class="screenonly" id="sec-'+k+'"><button type="button" class="addprompt" data-act="goedit" data-k="'+k+'" data-id="'+esc(id)+'">'+ic(icon)+'<span>'+label+'</span>'+ic('plus','pl')+'</button></section>';}
function trayViewHtml(c,k){
  var m=TRAYS[k];
  if(!trayHas(c,k))return W()&&!c.baseCardId?addPrompt(k,c.id,m.add,m.icon):'';
  var t=trayOf(c,k);
  var rows=t.items.map(function(x,i){
    var q=Math.max(1,parseInt(x.qty,10)||1),it=x.itemId&&D.items.get(x.itemId);
    return '<li class="line mrow"><span class="mn">'+(i+1)+'</span><span class="qty num'+(q>1?' n':'')+'">×'+q+'</span><span class="lbody"><span class="nm">'+(it?'<a class="nm" href="#/item/'+esc(it.id)+'">'+esc(x.name)+'</a>':esc(x.name))+'</span>'+(x.note?'<span class="ln-note">'+esc(x.note)+'</span>':'')+'</span></li>';
  }).join('');
  return '<section class="screenonly" id="sec-'+k+'" aria-label="'+m.title+'"><div class="blk"><div class="aisle"><span class="gfx">'+GFX[k]+'</span><h2>'+m.title+'<small>'+m.sub+'</small></h2>'+(t.items.length?'<span class="cnt">'+t.items.length+'</span>':'')+'</div>'+
    (rows?'<ul class="lines">'+rows+'</ul>':'')+
    (t.notes?'<div class="blk-n"><div class="sec-h" style="margin:0 0 4px"><h2>Notes</h2></div><div class="prewrap">'+esc(t.notes)+'</div></div>':'')+
    (t.photos.length?'<div class="blk-p">'+photosGridHtml(t.photos)+'</div>':'')+'</div></section>';
}
function stepsViewHtml(c){
  var st=stepsOf(c);
  if(!st.length){
    if(!W()||c.baseCardId)return '';
    if(numberedNotes(c).length>=2)return '<section class="screenonly" id="sec-steps"><div class="banner">'+ic('steps')+'<span><b>Steps found in the notes.</b> This card has a numbered list in its notes.</span><button class="btn pri" data-act="conv-notes" data-id="'+esc(c.id)+'">Convert numbered notes into steps</button></div></section>';
    return addPrompt('steps',c.id,'Add sequence of surgery','steps');
  }
  return '<section class="screenonly" id="sec-steps" aria-label="Sequence of surgery"><div class="blk"><div class="aisle"><span class="gfx sm">'+ic('steps')+'</span><h2>Sequence of surgery<small>'+cnt(st.length,'step')+'</small></h2><button type="button" class="rt" data-act="run-open" data-id="'+esc(c.id)+'">'+ic('play')+'Run-through</button></div><ol class="tl">'+
    st.map(function(s,i){
      return '<li class="tli"><span class="tn">'+(i+1)+'</span><div class="tc"><div class="tt">'+esc(s.text||('Step '+(i+1)))+'</div>'+haveHtml(s.items,s.itemIds)+(s.note?'<div class="tnote">'+ic('note')+'<span>'+esc(s.note)+'</span></div>':'')+photosGridHtml(s.photos,'sm')+'</div></li>';
    }).join('')+'</ol></div></section>';
}
function photosViewHtml(c,gp){
  var can=canPh()&&!c.baseCardId;
  if(!gp.length&&!can)return '';
  var h='<section class="screenonly" id="sec-photos" aria-label="Photos"><div class="sech"><h2>Photos</h2><span class="cnt">'+(gp.length||'')+'</span></div><div class="panel">';
  if(gp.length){
    var ordered=[];PH_SECS.forEach(function(s){gp.forEach(function(p){if(p.section===s[0])ordered.push(p);});});
    var off=0;
    PH_SECS.forEach(function(s,si){
      var l=ordered.filter(function(p){return p.section===s[0];});if(!l.length)return;
      h+='<div class="pgl">'+s[1]+'<span class="pill">'+l.length+'</span></div>'+photosGridHtml(l,'',ordered,off);off+=l.length;
    });
  }else h+='<p class="hint" style="margin:0">No photos yet. Add the patient position, theatre layout or trays.</p>';
  if(can)h+='<div class="phadd"><label class="fld"><span>Photo of</span><select id="ph_sec" aria-label="Photo section">'+PH_SECS.map(function(s){return '<option value="'+s[0]+'"'+(S.phSec===s[0]?' selected':'')+'>'+s[1]+'</option>';}).join('')+'</select></label><button type="button" class="phz" data-act="ph-add" data-path="photos" data-m="view" data-id="'+esc(c.id)+'"><span class="camic">'+ic('camera')+'</span><b>Add photos</b><small>Take a photo or choose from your library</small></button></div>';
  return h+'</div></section>';
}
function printExtras(c){
  var h='',tr=['mayo','trolley'].filter(function(k){return trayOf(c,k).items.length||trayOf(c,k).notes;});
  if(tr.length)h+='<div class="pcols pm">'+tr.map(function(k){
    var t=trayOf(c,k);
    return '<div class="pg"><h3>'+TRAYS[k].title+'</h3>'+t.items.map(function(x,i){var q=Math.max(1,parseInt(x.qty,10)||1);return '<div class="pl"><span class="pbox"></span><span class="pn"><b>'+(i+1)+'.</b> '+(q>1?'<span class="pq">×'+q+'</span> ':'')+esc(x.name)+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</span></div>';}).join('')+(t.notes?'<div class="pl"><span class="pn"><small>'+esc(t.notes)+'</small></span></div>':'')+'</div>';
  }).join('')+'</div>';
  var st=stepsOf(c);
  if(st.length)h+='<div class="pm"><div class="pg"><h3>Sequence of surgery</h3>'+st.map(function(s,i){return '<div class="pl"><span class="pn"><b>'+(i+1)+'.</b> '+esc(s.text)+(s.items?'<small>Have ready: '+esc(s.items)+'</small>':'')+(s.note?'<small>'+esc(s.note)+'</small>':'')+'</span></div>';}).join('')+'</div></div>';
  return h;
}
function setupSpy(ids){
  var bar=$('.jump');if(!bar||!ids.length)return;
  var btns=$$('button[data-v]',bar),tick=false;
  function upd(){
    tick=false;var cur=ids[0];
    ids.forEach(function(id){var el=document.getElementById('sec-'+id);if(el&&el.getBoundingClientRect().top<=110)cur=id;});
    btns.forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')===cur);});
  }
  S.onScroll=function(){if(!tick){tick=true;requestAnimationFrame(upd);}};
  window.addEventListener('scroll',S.onScroll,{passive:true});upd();
}

/* --- editor builders --- */
function normDraft(c){
  ['mayo','trolley'].forEach(function(k){
    var t=c[k]||{};
    c[k]={items:(Array.isArray(t.items)?t.items:[]).map(function(x){x=x||{};return {name:s_(x.name),itemId:x.itemId||null,qty:Math.max(1,parseInt(x.qty,10)||1),note:s_(x.note)};}),notes:s_(t.notes),photos:phList(t.photos).map(function(p){return {id:p.id,caption:p.caption};})};
  });
  if(c._hadSteps===undefined)c._hadSteps=Array.isArray(c.steps);
  c.steps=(Array.isArray(c.steps)?c.steps:[]).map(function(s){s=s||{};return {text:s_(s.text),items:s_(s.items),itemIds:(Array.isArray(s.itemIds)?s.itemIds:[]).filter(Boolean).map(String),note:s_(s.note),photos:phList(s.photos).map(function(p){return {id:p.id,caption:p.caption};})};});
  c.photos=generalPhotos(c).map(function(p){return {id:p.id,caption:p.caption,section:p.section};});
}
function secSelect(attrs,val){return '<select '+attrs+'>'+PH_SECS.map(function(s){return '<option value="'+s[0]+'"'+(val===s[0]?' selected':'')+'>'+s[1]+'</option>';}).join('')+'</select>';}
function phEdHtml(path,general){
  var list=getPath(S.draft,path)||[],h='<div class="phe-w" data-phpath="'+path+'">';
  h+=list.map(function(p,i){
    return '<div class="phe"><img data-asset="'+esc(p.id)+'" alt=""><div class="phe-f"><input type="text" data-d="'+path+'.'+i+'.caption" value="'+esc(p.caption||'')+'" placeholder="Caption" aria-label="Photo caption" autocomplete="off">'+(general?secSelect('data-d="'+path+'.'+i+'.section" aria-label="Photo section"',p.section):'')+'</div><button type="button" class="btn icon dng" data-act="ph-rm" data-path="'+path+'" data-i="'+i+'" aria-label="Remove photo">'+ic('trash')+'</button></div>';
  }).join('');
  if(canPh())h+=(general?'<label class="fld"><span>New photos are</span>'+secSelect('id="ph_sec_ed" aria-label="Section for new photos"',S.phSec)+'</label>':'')+'<button type="button" class="btn" data-act="ph-add" data-path="'+path+'" data-m="ed">'+ic('camera')+'Add photos</button>';
  return h+'</div>';
}
function phFld(path,general){
  var has=(getPath(S.draft,path)||[]).length>0;
  return canPh()||has?'<div class="fld" style="margin-top:14px"><span>'+ic('camera')+'Photos</span>'+phEdHtml(path,general)+'</div>':'';
}
function trayEdHtml(k){
  var m=TRAYS[k],t=S.draft[k],ls=t.items;
  var h='<div class="egfx">'+GFX[k]+'<p class="hint">'+m.sub+'. Add things in the order you lay them out.</p></div>';
  h+='<ul class="ed-lines">'+(ls.length?ls.map(function(x,i){
    var it=x.itemId&&D.items.get(x.itemId);
    return '<li class="ed-line"><div class="ed-top"><span class="mn">'+(i+1)+'</span><input type="text" class="nm" data-d="'+k+'.items.'+i+'.name" value="'+esc(x.name)+'" aria-label="Item '+(i+1)+' name" autocomplete="off">'+(it?badge(it.type):'')+'</div><div class="ed-ctl c3">'+
      '<div class="stepper"><button type="button" data-act="t-qty" data-k="'+k+'" data-i="'+i+'" data-n="-1" aria-label="Decrease quantity">−</button><input type="number" inputmode="numeric" min="1" data-d="'+k+'.items.'+i+'.qty" data-num="1" value="'+(+x.qty||1)+'" aria-label="Quantity"><button type="button" data-act="t-qty" data-k="'+k+'" data-i="'+i+'" data-n="1" aria-label="Increase quantity">+</button></div>'+
      '<input type="text" data-d="'+k+'.items.'+i+'.note" value="'+esc(x.note||'')+'" placeholder="Note" aria-label="Item note" autocomplete="off">'+
      '<div class="mv"><button type="button" class="btn" data-act="t-mv" data-k="'+k+'" data-i="'+i+'" data-n="-1" aria-label="Move up"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button type="button" class="btn" data-act="t-mv" data-k="'+k+'" data-i="'+i+'" data-n="1" aria-label="Move down"'+(i===ls.length-1?' disabled':'')+'>'+ic('dn')+'</button><button type="button" class="btn dng" data-act="t-rm" data-k="'+k+'" data-i="'+i+'" aria-label="Remove item '+(i+1)+'">'+ic('trash')+'Remove</button></div></div></li>';
  }).join(''):'<li class="hint" style="padding:2px">Nothing here yet. Search below to add the first item.</li>')+'</ul>';
  h+='<div class="addf"><span class="addf-l">Add to '+m.title.toLowerCase()+'</span><div class="searchw">'+ic('search')+'<input type="text" class="search" id="tq-'+k+'" data-tq="'+k+'" placeholder="Type to find an item, or write your own" autocomplete="off" enterkeyhint="done" aria-label="Add item to '+m.title+'"></div><div class="results" id="tres-'+k+'"></div></div>';
  h+='<div class="btnrow"><button type="button" class="btn" data-act="t-copy" data-k="'+k+'">'+ic('copy')+'Copy from another card</button></div>';
  h+='<label class="fld" style="margin-top:14px"><span>Notes</span><textarea rows="2" data-d="'+k+'.notes" placeholder="e.g. Drape the stand; blade on the left">'+esc(t.notes||'')+'</textarea></label>';
  h+=phFld(k+'.photos');
  return h;
}
function stepsEdHtml(){
  var st=S.draft.steps,h='';
  h+='<ul class="ed-lines">'+(st.length?st.map(function(s,i){
    return '<li class="ed-line"><div class="ed-top"><span class="mn">'+(i+1)+'</span><b>Step '+(i+1)+'</b></div>'+
      '<label class="fld"><span>What happens</span><textarea rows="3" data-d="steps.'+i+'.text">'+esc(s.text||'')+'</textarea></label>'+
      '<label class="fld"><span>Have ready</span><input type="text" data-d="steps.'+i+'.items" value="'+esc(s.items||'')+'" placeholder="Instruments, sutures (separate with commas)" autocomplete="off"></label>'+
      '<div class="fld"><span>'+ic('tray')+'Linked items</span><div class="strip wrap">'+(s.itemIds||[]).map(function(x){var it=D.items.get(x);return it?'<span class="chip">'+esc(it.name)+'</span>':'';}).join('')+'<button type="button" class="chipf dashed" data-act="s-link" data-i="'+i+'">'+ic('plus')+((s.itemIds||[]).length?'Change':'Link items')+'</button></div></div>'+
      '<label class="fld"><span>Note</span><input type="text" data-d="steps.'+i+'.note" value="'+esc(s.note||'')+'" autocomplete="off"></label>'+
      phFld('steps.'+i+'.photos').replace(' style="margin-top:14px"','')+
      '<div class="mv"><button type="button" class="btn" data-act="s-mv" data-i="'+i+'" data-n="-1" aria-label="Move step up"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button type="button" class="btn" data-act="s-mv" data-i="'+i+'" data-n="1" aria-label="Move step down"'+(i===st.length-1?' disabled':'')+'>'+ic('dn')+'</button><button type="button" class="btn dng" data-act="s-rm" data-i="'+i+'" aria-label="Remove step '+(i+1)+'">'+ic('trash')+'Remove</button></div></li>';
  }).join(''):'<li class="hint" style="padding:2px">No steps yet. Add the main stages of the operation, in order.</li>')+'</ul>';
  h+='<div class="btnrow"><button type="button" class="btn pri" data-act="s-add">'+ic('plus')+'Add step</button><button type="button" class="btn" data-act="s-paste">Paste a numbered list</button></div>';
  return h;
}
function photosEdHtml(){return '<p class="hint" style="margin:0 0 10px">Patient position, theatre layout, trays. Mayo, back table and step photos are added in their own sections.</p>'+phEdHtml('photos',true);}
function homeScreenHtml(){
  var st=[['Open this page in <b>Safari</b>.','Use the web address you were given for Pref Cards.'],
    ['Tap the <b>Share</b> button <span class="shareic">'+ic('share')+'</span>','iPhone: bottom of the screen. iPad: top right.'],
    ['Scroll down and tap <b>Add to Home Screen</b>.','Not there? Tap Edit Actions or scroll to the end of the list.'],
    ['Check the name, <b>Pref Cards</b>, then tap <b>Add</b>.','']];
  return '<section class="panel" id="sec-a2hs"><h2>'+ic('share')+'Add to Home Screen</h2><p style="margin:0 0 14px">Put Pref Cards on your iPhone or iPad like an app, so it opens in one tap.</p><ol class="howto">'+st.map(function(x,i){return '<li><span class="mn">'+(i+1)+'</span><div>'+x[0]+(x[1]?'<small>'+x[1]+'</small>':'')+'</div></li>';}).join('')+'</ol><div class="banner" style="margin-top:14px" role="note"><span>Once installed it works with no signal, in theatre or anywhere. Open it once with a connection first so it can save itself to the device.</span></div></section>';
}
function edBody(k){return k==='steps'?stepsEdHtml():k==='photos'?photosEdHtml():trayEdHtml(k);}
function edRender(k,focusSel){
  var el=document.getElementById('edb-'+k);if(!el||!S.draft)return;
  el.innerHTML=edBody(k);
  if(focusSel){var f=$(focusSel);if(f)f.focus();}
}
function pathSection(path){return path.indexOf('mayo')===0?'mayo':path.indexOf('trolley')===0?'trolley':path.indexOf('steps')===0?'steps':'photos';}
function tqResults(k,q){
  var c=S.draft,H=edHosp(),toks=tokens(q),seen=new Set(),onCard=[],h='';
  (c.lines||[]).forEach(function(l){var it=D.items.get(l.itemId);if(!it||seen.has(it.id))return;seen.add(it.id);if(!toks.length||matchAll((it.name+' '+(it.code||'')).toLowerCase(),toks))onCard.push({it:it,qty:+l.qty||1});});
  function btn(it,qty){return '<button type="button" class="res" data-act="t-add" data-k="'+k+'" data-id="'+esc(it.id)+'" data-q="'+(qty||1)+'"><span class="nm">'+esc(it.name)+'</span>'+badge(it.type)+(hOf(it)!==H?'<span class="tag lib">Library</span>':'')+'</button>';}
  if(onCard.length)h+='<div class="rgrp">On this card</div>'+onCard.slice(0,toks.length?10:12).map(function(x){return btn(x.it,x.qty);}).join('');
  if(toks.length){
    var ch=itemChoices(q,H,seen);
    if(ch.own.length)h+='<div class="rgrp">'+(H?esc(hShort(H))+' index':'Whole index')+'</div>'+ch.own.slice(0,12).map(function(it){return btn(it,1);}).join('');
    if(ch.lib.length)h+='<div class="rgrp">Library · copied into the '+esc(hShort(H))+' index when added</div>'+ch.lib.slice(0,8).map(function(it){return btn(it,1);}).join('');
    h+='<button type="button" class="res create" data-act="t-addfree" data-k="'+k+'" data-q="'+esc(q.trim())+'">'+ic('plus')+'<span class="nm">Add “'+esc(q.trim())+'” as written</span></button>';
  }
  return h;
}
function tqFill(inp){var k=inp.getAttribute('data-tq'),r=document.getElementById('tres-'+k);if(r)r.innerHTML=tqResults(k,inp.value);}
function tqAdd(k,name,itemId,qty){
  S.draft[k].items.push({name:name,itemId:itemId||null,qty:Math.max(1,parseInt(qty,10)||1),note:''});markDirty();
  edRender(k,'#tq-'+k);
  var inp=$('#tq-'+k);if(inp){inp.value='';tqFill(inp);}
  toast('Added '+name);
}
async function trayCopyFlow(k){
  var m=TRAYS[k],cur=S.draft;
  var srcs=arr('cards').filter(function(x){return x.id!==cur.id&&trayHas(x,k)&&(hOf(x)===hOf(cur)||(hOf(x)===''&&hOf(cur)));}).sort(function(a,b){return nat.compare(a.procedure,b.procedure);});
  if(!srcs.length){toast('No other card has a '+m.title.toLowerCase()+' set-up yet.','err');return;}
  var pickId=await dlg('Copy '+m.title.toLowerCase()+' from…','<input type="text" class="search" id="cpq" placeholder="Search cards" autocomplete="off" aria-label="Search cards" style="padding-left:14px"><div class="results" id="cpres" style="margin-top:8px;max-height:48vh;overflow:auto"></div>',[{label:'Cancel',value:null}],{
    mount:function(sh,close){
      var q=$('#cpq',sh),res=$('#cpres',sh);
      function fill(){
        var toks=tokens(q.value);
        res.innerHTML=srcs.filter(function(x){return !toks.length||matchAll((x.procedure+' '+surgName(x.surgeonId)+' '+(x.specialty||'')).toLowerCase(),toks);}).slice(0,40).map(function(x){var t=trayOf(x,k);return '<button type="button" class="res" data-pick="'+esc(x.id)+'"><span class="nm">'+esc(x.procedure)+'</span><span class="muted" style="font-size:13.5px">'+esc(surgName(x.surgeonId)||'Standard')+' · '+cnt(t.items.length,'item')+'</span></button>';}).join('')||'<div class="hint" style="padding:10px 14px">No cards match.</div>';
      }
      q.addEventListener('input',fill);fill();
      res.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(b)close(b.getAttribute('data-pick'));});
    }});
  if(!pickId)return;
  var src=D.cards.get(pickId);if(!src)return;
  var t=trayOf(src,k),items=t.items.map(function(x){return {name:x.name,itemId:x.itemId||null,qty:Math.max(1,parseInt(x.qty,10)||1),note:s_(x.note)};});
  for(var qi=0;qi<items.length;qi++){var xs0=items[qi].itemId&&D.items.get(items[qi].itemId);if(items[qi].itemId&&!xs0)items[qi].itemId=null;else if(xs0&&hOf(xs0)!==hOf(cur)){var lr=await localize(xs0.id,hOf(cur));items[qi].itemId=lr?lr.id:null;}}
  var mode='replace';
  if(cur[k].items.length){
    mode=await dlg('Add to your list?','<p style="margin:0" class="prewrap">This card already has '+cnt(cur[k].items.length,'item')+' on its '+esc(m.title.toLowerCase())+'. Copied '+cnt(items.length,'item')+' can go after them, or replace them.</p>',[{label:'Cancel',value:null},{label:'Replace',cls:'dng',value:'replace'},{label:'Add to end',cls:'pri',value:'append'}]);
    if(!mode)return;
  }
  if(mode==='replace')cur[k].items=items;else cur[k].items=cur[k].items.concat(items);
  if(!cur[k].notes&&t.notes)cur[k].notes=t.notes;
  markDirty();edRender(k);toast('Copied '+cnt(items.length,'item')+' from '+src.procedure);
}
function parseNumberedText(txt){
  var out=[];
  String(txt||'').split(/\r?\n/).forEach(function(l){
    var t=l.trim();if(!t)return;
    var m=t.match(/^\d{1,2}\s*[.)]\s*(.*)$/);
    out.push(m?(m[1]||'').trim():t);
  });
  return out.filter(Boolean);
}
async function stepsPasteFlow(){
  var txt=await dlg('Paste a numbered list','<label class="fld"><span>One step per line</span><textarea id="pst" rows="9" placeholder="1. Time-out&#10;2. Incision&#10;3. …"></textarea></label>',[{label:'Cancel',value:null},{label:'Add steps',cls:'pri',value:function(sh){return $('#pst',sh).value;}}]);
  if(!txt)return;
  var l=parseNumberedText(txt);if(!l.length)return;
  l.forEach(function(x){S.draft.steps.push({text:x,items:'',note:'',photos:[]});});
  markDirty();edRender('steps');toast('Added '+cnt(l.length,'step'));
}
async function discardDraftUploads(){
  var d=S.draft;if(!d||!d._up||!d._up.length)return;
  var ids=d._up.slice();d._up=[];await dropAssets(ids);
}

/* --- photo engine --- */
async function downscale(file){
  var bmp=null,img=null,w,h,url=null;
  try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'});}
  catch(e){try{bmp=await createImageBitmap(file);}catch(e2){bmp=null;}}
  try{
    if(bmp){w=bmp.width;h=bmp.height;}
    else{
      url=URL.createObjectURL(file);
      img=await new Promise(function(res,rej){var i=new Image();i.onload=function(){res(i);};i.onerror=function(){rej(new Error('decode'));};i.src=url;});
      w=img.naturalWidth;h=img.naturalHeight;
    }
    if(!w||!h)throw new Error('size');
    var sc=Math.min(1,1600/Math.max(w,h)),cw=Math.max(1,Math.round(w*sc)),ch=Math.max(1,Math.round(h*sc));
    var cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
    var cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cw,ch);
    cx.drawImage(bmp||img,0,0,cw,ch);
    var blob=await new Promise(function(res){cv.toBlob(res,'image/jpeg',0.82);});
    if(!blob||!blob.size)throw new Error('encode');
    return blob;
  }catch(e){var er=new Error('bad image');er.code='bad_image';throw er;}
  finally{try{bmp&&bmp.close&&bmp.close();}catch(e){}if(url)URL.revokeObjectURL(url);}
}
async function upOne(blob){
  for(var a=0;a<2;a++){
    try{return await S.assets.upload(blob,{type:'image/jpeg'});}
    catch(e){if(a===0&&e&&e.code==='store_unavailable'){await sleep(1200);continue;}throw e;}
  }
}
function upErr(e){
  var c=e&&e.code;
  if(c==='bad_image')return {msg:'That file could not be read as a photo.'};
  if(c==='quota_or_state')return {msg:'Photo storage is full or unavailable. Remove some photos, then try again.',stop:true};
  if(c==='too_large')return {msg:'That photo is too large even after resizing.'};
  if(c==='unsupported_type')return {msg:'That photo type is not supported.'};
  if(c==='rate_limited')return {msg:'Uploading too fast. Wait a moment, then add the rest.',stop:true};
  if(c==='upstream_auth')return {msg:'Please reload and sign in to Claude again, then retry.',stop:true};
  if(c==='store_unavailable')return {msg:'Photo storage is busy. Try again shortly.',stop:true};
  if(c==='not_granted'||c==='capability_disabled'||c==='capability_removed'){S.assets=null;return {msg:'Photo upload is not available in this view.',stop:true,off:true};}
  return {msg:'Could not upload the photo. Check your connection and try again.'};
}
function upShow(rows,title){
  var el=$('#upprog');if(!el)return;
  el.innerHTML='<div class="upp" role="status"><h3>'+esc(title||'Adding photos')+'</h3>'+rows.map(function(r){return '<div class="upr'+(r.bad?' bad':r.st==='Done'?' ok':'')+'"><span class="n">'+esc(r.n)+'</span><span class="s">'+esc(r.st)+'</span><div class="bar"><i style="width:'+r.p+'%"></i></div></div>';}).join('')+'</div>';
}
function upHide(){var el=$('#upprog');if(el)el.innerHTML='';}
async function phProcess(files,title){
  var out=[],rows=files.map(function(f,i){return {n:(f.name&&f.name.length<40?f.name:('Photo '+(i+1))),st:'Waiting',p:4};}),stop=false,fails=0,msg='',off=false;
  upShow(rows,title);
  for(var i=0;i<files.length&&!stop;i++){
    var r=rows[i];
    try{
      r.st='Resizing';r.p=20;upShow(rows,title);
      var blob=await downscale(files[i]);
      r.st='Uploading';r.p=55;upShow(rows,title);
      var res=await upOne(blob);
      r.st='Done';r.p=100;upShow(rows,title);out.push(res.id);
    }catch(e){
      r.st='Failed';r.p=100;r.bad=true;upShow(rows,title);fails++;
      var m=upErr(e);msg=m.msg;if(m.stop)stop=true;if(m.off)off=true;
    }
  }
  await sleep(fails?1400:450);upHide();
  if(fails)toast((fails>1&&!stop?fails+' photos failed. ':'')+msg,'err');
  if(off)schedule(true);
  return out;
}
async function phUpload(files,t){
  files=Array.prototype.slice.call(files||[]).filter(function(f){return /^image\//i.test(f.type||'')||/\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name||'');});
  if(!files.length){toast('Choose an image file.','err');return;}
  if(!canPh()){toast('Photo upload is not available in this view.','err');return;}
  if(S.upBusy){toast('Wait for the current upload to finish.','err');return;}
  if(files.length>12){files=files.slice(0,12);toast('Adding the first 12 photos.');}
  S.upBusy=true;
  try{
    if(t.mode==='view'){
      var ids=await phProcess(files);if(!ids.length)return;
      var c=D.cards.get(t.cardId);if(!c){await dropAssets(ids);return;}
      var rec=clone(c),list=ensureArr(rec,t.path);
      ids.forEach(function(id){list.push(t.path==='photos'?{id:id,caption:'',section:t.section||'other'}:{id:id,caption:''});});
      if(await saveRec('cards',rec)){toast(cnt(ids.length,'photo')+' added');schedule();}else await dropAssets(ids);
    }else{
      var d=S.draft,ids2=await phProcess(files);if(!ids2.length)return;
      if(S.draft!==d){await dropAssets(ids2);return;}
      var l2=ensureArr(d,t.path);
      ids2.forEach(function(id){l2.push(t.path==='photos'?{id:id,caption:'',section:t.section||'other'}:{id:id,caption:''});});
      d._up=(d._up||[]).concat(ids2);markDirty();edRender(pathSection(t.path));
      toast(ids2.length===1?'Photo added. Save to keep it.':ids2.length+' photos added. Save to keep them.');
    }
  }finally{S.upBusy=false;}
}

/* --- lightbox --- */
var LB=null;
function openLb(list,i,cardId){
  if(!list||!list.length)return;
  LB={list:list.slice(),i:Math.max(0,Math.min(i,list.length-1)),zoom:false,cardId:cardId||null,prev:document.activeElement};
  document.addEventListener('keydown',lbKey,true);
  document.body.style.overflow='hidden';
  lbDraw();
}
function closeLb(){
  document.removeEventListener('keydown',lbKey,true);
  var el=$('#lightbox');if(el)el.innerHTML='';
  var p=LB&&LB.prev;LB=null;
  if(!RUN)document.body.style.overflow='';
  try{p&&p.focus&&p.focus();}catch(e){}
}
function lbKey(e){
  if(!LB||$('#modal .ovl'))return;
  if(e.key==='Escape'){e.stopPropagation();closeLb();}
  else if(e.key==='ArrowRight'){e.preventDefault();lbGo(1);}
  else if(e.key==='ArrowLeft'){e.preventDefault();lbGo(-1);}
}
function lbGo(n){if(!LB)return;var j=LB.i+n;if(j<0||j>=LB.list.length)return;LB.i=j;LB.zoom=false;lbDraw();}
function lbDraw(){
  var el=$('#lightbox');if(!el||!LB)return;
  var p=LB.list[LB.i],n=LB.list.length,w=!!LB.cardId&&canPh()&&!(D.cards.get(LB.cardId)||{}).baseCardId;
  el.innerHTML='<div class="lbx" role="dialog" aria-modal="true" aria-label="Photo viewer"><div class="lbx-top"><span class="lc">'+(LB.i+1)+' / '+n+'</span>'+
    '<button type="button" class="ib" data-act="lb-zoom" aria-label="'+(LB.zoom?'Fit to screen':'Zoom in')+'" aria-pressed="'+LB.zoom+'">'+ic('zoom')+'</button>'+
    (w?'<button type="button" class="ib" data-act="lb-cap" aria-label="Edit caption">'+ic('edit')+'</button><button type="button" class="ib dng" data-act="lb-del" aria-label="Remove photo">'+ic('trash')+'</button>':'')+
    '<button type="button" class="ib" data-act="lb-close" aria-label="Close">'+ic('close')+'</button></div>'+
    '<div class="lbx-stage'+(LB.zoom?' zoom':'')+'" id="lbstage"><img data-asset="'+esc(p.id)+'" alt="'+esc(p.caption||'Photo')+'" draggable="false">'+
    (n>1&&!LB.zoom?'<button type="button" class="ib nav l" data-act="lb-prev" aria-label="Previous photo"'+(LB.i===0?' disabled':'')+'>'+ic('back')+'</button><button type="button" class="ib nav r" data-act="lb-next" aria-label="Next photo"'+(LB.i===n-1?' disabled':'')+'>'+ic('chev')+'</button>':'')+'</div>'+
    '<div class="lbx-cap" aria-live="polite">'+esc(p.caption||'')+'</div></div>';
  var cb=$('[data-act=lb-close]',el);if(cb)cb.focus({preventScroll:true});
  [LB.i-1,LB.i+1].forEach(function(j){if(LB.list[j])assetURL(LB.list[j].id);});
}
async function lbEditCaption(){
  if(!LB||!LB.cardId||!canPh())return;
  var p=LB.list[LB.i],c=D.cards.get(LB.cardId);if(!c)return;
  var v=await formDialog('Photo caption',[{key:'caption',label:'Caption'}],{caption:p.caption||''},'Save');
  if(!v)return;
  var rec=clone(c);setCaptionIn(rec,p.id,v.caption);
  if(await saveRec('cards',rec)){p.caption=v.caption;LB.list.forEach(function(x){if(x.id===p.id)x.caption=v.caption;});lbDraw();schedule();}
}
async function lbDelete(){
  if(!LB||!LB.cardId||!canPh())return;
  var p=LB.list[LB.i],c=D.cards.get(LB.cardId);if(!c)return;
  if(!await confirmDlg('Remove photo?','This removes the photo from the card.','Remove',true))return;
  var rec=clone(c);removePhotoIn(rec,p.id);
  if(await saveRec('cards',rec)){
    await dropAssets([p.id]);
    LB.list.splice(LB.i,1);
    if(!LB.list.length){closeLb();toast('Photo removed');schedule();return;}
    LB.i=Math.min(LB.i,LB.list.length-1);LB.zoom=false;lbDraw();toast('Photo removed');schedule();
  }
}

/* --- run-through --- */
var RUN=null;
function openRun(id,start){
  var st=stepsOf(D.cards.get(id));if(!st.length)return;
  RUN={id:id,i:Math.max(0,Math.min(start||0,st.length-1)),dir:0,lock:null,prev:document.activeElement};
  document.addEventListener('keydown',runKey,true);
  document.body.style.overflow='hidden';
  try{if(navigator.wakeLock&&navigator.wakeLock.request){navigator.wakeLock.request('screen').then(function(l){if(RUN)RUN.lock=l;else l.release();}).catch(function(){});}}catch(e){}
  runDraw();
}
function closeRun(){
  document.removeEventListener('keydown',runKey,true);
  try{RUN&&RUN.lock&&RUN.lock.release();}catch(e){}
  var el=$('#run');if(el)el.innerHTML='';
  var p=RUN&&RUN.prev;RUN=null;
  if(!LB)document.body.style.overflow='';
  try{p&&p.focus&&p.focus();}catch(e){}
}
function runKey(e){
  if(!RUN||LB||$('#modal .ovl'))return;
  if(e.key==='Escape'){e.stopPropagation();closeRun();}
  else if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'){e.preventDefault();runGo(1);}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();runGo(-1);}
}
function runGo(n){
  if(!RUN)return;
  var st=stepsOf(D.cards.get(RUN.id)),j=RUN.i+n;
  if(j>=st.length){closeRun();return;}
  if(j<0)return;
  RUN.i=j;RUN.dir=n;runDraw();
}
function runDraw(){
  var el=$('#run');if(!el||!RUN)return;
  var c=D.cards.get(RUN.id),st=stepsOf(c);
  if(!c||!st.length){closeRun();return;}
  RUN.i=Math.min(RUN.i,st.length-1);
  var s=st[RUN.i],n=st.length,last=RUN.i===n-1;
  el.innerHTML='<div class="run" role="dialog" aria-modal="true" aria-label="Run-through"><div class="run-top"><button type="button" class="btn icon ghost" data-act="run-close" aria-label="Close run-through">'+ic('close')+'</button><div class="run-t"><b>Step '+(RUN.i+1)+' of '+n+'</b><span>'+esc(c.procedure)+'</span></div></div><div class="run-bar"><i style="width:'+(100*(RUN.i+1)/n).toFixed(1)+'%"></i></div>'+
    '<div class="run-stage'+(RUN.dir>0?' fwd':RUN.dir<0?' back':'')+'" id="run-stage" tabindex="-1"><div class="run-n" aria-hidden="true">'+(RUN.i+1)+'</div><div class="run-text">'+esc(s.text||('Step '+(RUN.i+1)))+'</div>'+haveHtml(s.items,s.itemIds,true)+(s.note?'<div class="tnote">'+ic('note')+'<span>'+esc(s.note)+'</span></div>':'')+photosGridHtml(s.photos)+'<p class="run-hint">Swipe left or right to move between steps</p></div>'+
    '<div class="run-nav"><button type="button" class="btn big" data-act="run-prev"'+(RUN.i===0?' disabled':'')+'>'+ic('back')+'Back</button><button type="button" class="btn pri big" data-act="run-next">'+(last?'Finish':'Next')+(last?ic('check'):ic('chev'))+'</button></div></div>';
  var nb=$('[data-act=run-next]',el);if(nb)nb.focus({preventScroll:true});
}
var touchX=null;
document.addEventListener('touchstart',function(e){
  touchX=null;
  var host=(LB&&e.target.closest&&e.target.closest('#lbstage'))||(RUN&&!LB&&e.target.closest&&e.target.closest('#run-stage'));
  if(!host||e.touches.length!==1||(LB&&LB.zoom))return;
  touchX={x:e.touches[0].clientX,y:e.touches[0].clientY,multi:false,lb:!!LB};
},{passive:true});
document.addEventListener('touchmove',function(e){if(touchX&&e.touches.length>1)touchX.multi=true;},{passive:true});
document.addEventListener('touchend',function(e){
  var t=touchX;if(!t||t.multi||!e.changedTouches.length)return;touchX=null;
  var dx=e.changedTouches[0].clientX-t.x,dy=e.changedTouches[0].clientY-t.y;
  if(Math.abs(dx)<56||Math.abs(dx)<Math.abs(dy)*1.4)return;
  if(t.lb&&LB)lbGo(dx<0?1:-1);else if(!t.lb&&RUN&&!LB)runGo(dx<0?1:-1);
},{passive:true});

async function syncDetailsDlg(){
  var s=SYNC&&SYNC.state;
  var btns=[{label:'Close',value:null},{label:s&&s.user?'Account':'Sign in',value:'acct'}];
  if(s&&s.user)btns.push({label:'Sync now',cls:'pri',value:'sync'});
  var v=await dlg('Sync status',syncInfoHtml()+(s&&!s.user?'<p class="hint" style="margin:10px 0 0">Everything is saved on this device. Sign in to back it up and sync with your other devices.</p>':''),btns,{noFocus:true});
  if(v==='sync'&&SYNC)SYNC.sync('manual');else if(v==='acct')navTo('#/more/sync');
}

/* --- extra click actions (returns true when handled) --- */
function extAct(a,b){
  var id=b.getAttribute('data-id'),i=+b.getAttribute('data-i'),k=b.getAttribute('data-k'),v=b.getAttribute('data-v');
  switch(a){
    case 'sync-details':syncDetailsDlg();return true;
    case 'sync-now':if(SYNC)SYNC.sync('manual');return true;
    case 'sync-signin':syncAuth('in');return true;
    case 'sync-signup':syncAuth('up');return true;
    case 'sync-reset':syncAuth('reset');return true;
    case 'sync-signout':(async function(){if(SYNC&&await confirmDlg('Sign out?','Your cards stay on this device. They just stop syncing until you sign in again.','Sign out',true)){await SYNC.signOut();toast('Signed out');render(true);}})();return true;
    case 'history':historyDlg(b.getAttribute('data-c'),id);return true;
    case 'make-var':makeVariation(id);return true;
    case 'vq':
      var vb0=D.cards.get(S.draft.baseCardId),vq0=S.draft.variant.qty||(S.draft.variant.qty={}),bq0=varBaseQty(vb0,id),cur0=vq0[id]!=null?(+vq0[id]||1):bq0,nv0=Math.max(1,cur0+(+b.getAttribute('data-n')));
      if(nv0===bq0)delete vq0[id];else vq0[id]=nv0;
      markDirty();varBaseRefresh();return true;
    case 'vrm':
      var vr0=S.draft.variant.remove=S.draft.variant.remove||[],vx0=vr0.indexOf(id);
      if(vx0>=0)vr0.splice(vx0,1);else vr0.push(id);
      markDirty();varBaseRefresh();return true;
    case 's-link':stepLinkDlg(i);return true;
    case 'pdf-add':var pdfIn=$('#pdf_file');if(pdfIn)pdfIn.click();return true;
    case 'pdf-rm':var fl0=filesOf(S.draft);fl0.splice(i,1);S.draft.files=fl0;markDirty();var fe0=$('#edb-files');if(fe0)fe0.innerHTML=filesEdHtml();return true;
    case 'pdf-open':pdfOpen(id,b.getAttribute('data-n'));return true;
    case 'code-scan':(async function(){if(!window.Scanner)return;var raw0=await Scanner.open({title:'Scan to link barcode'});if(raw0)codeAdd(raw0);})();return true;
    case 'code-type':(async function(){var cv0=await formDialog('Add barcode',[{key:'code',label:'Barcode or label code',req:true}],{},'Add');if(cv0)codeAdd(cv0.code);})();return true;
    case 'code-rm':S.draft.barcodes.splice(i,1);markDirty();codesRefresh();return true;
    case 'idx-scan':idxScan();return true;
    case 'ed-scan':edScan();return true;
    case 'pick-scan':pickScan();return true;
    case 'list-new':listForm(null);return true;
    case 'list-edit':listForm(D.lists.get(id));return true;
    case 'list-addcase':
      var l1=D.lists.get(parts()[1]);S.listQ='';
      if(l1){listSaveCases(l1,function(rec){rec.cases.push({cardId:id,order:rec.cases.length,note:''});});toast('Case added');}
      return true;
    case 'list-mv':
      var l2=D.lists.get(parts()[1]),nn2=+b.getAttribute('data-n');
      if(l2)listSaveCases(l2,function(rec){var j3=i+nn2;if(j3>=0&&j3<rec.cases.length){var t3=rec.cases[i];rec.cases[i]=rec.cases[j3];rec.cases[j3]=t3;}});
      return true;
    case 'list-rm':var l3=D.lists.get(parts()[1]);if(l3)listSaveCases(l3,function(rec){rec.cases.splice(i,1);});return true;
    case 'listtab':S.listTab=v==='pick'?'pick':'cases';render(true);return true;
    case 'list-scan':listScan(parts()[1]);return true;
    case 'list-csv':var l4=D.lists.get(parts()[1]);if(l4)listCsv(l4);return true;
    case 'list-print':try{window.print();}catch(e){toast('Printing is not available here.','err');}return true;
    case 'list-reset':
      (async function(){var l5=D.lists.get(parts()[1]);if(l5&&await confirmDlg('Reset ticks?','Untick every item on this list?','Reset')){var r5=clone(l5);r5.ticks={};if(await saveRec('lists',r5))schedule(true);}})();return true;
    case 'day':S.today.date=shiftDay(S.today.date||todayStr(),+b.getAttribute('data-n'));render(true);return true;
    case 'day-today':S.today.date=todayStr();render(true);return true;
    case 'goedit':S.edScroll=k;navTo('#/card/'+id+'/edit');return true;
    case 'jump-sec':var el=document.getElementById('sec-'+v);if(el)el.scrollIntoView({block:'start',behavior:'smooth'});return true;
    case 'conv-notes':convertNotes(id);return true;
    case 'run-open':openRun(id,0);return true;
    case 'run-prev':runGo(-1);return true;
    case 'run-next':runGo(1);return true;
    case 'run-close':closeRun();return true;
    case 'lb':var lst=S.lbLists[b.getAttribute('data-g')];openLb(lst,i,RUN?null:parts()[1]);return true;
    case 'lb-close':closeLb();return true;
    case 'lb-prev':lbGo(-1);return true;
    case 'lb-next':lbGo(1);return true;
    case 'lb-zoom':if(LB){LB.zoom=!LB.zoom;lbDraw();}return true;
    case 'lb-cap':lbEditCaption();return true;
    case 'lb-del':lbDelete();return true;
    case 'ph-add':
      var path=b.getAttribute('data-path'),mode=b.getAttribute('data-m');
      var ssel=document.getElementById(mode==='view'?'ph_sec':'ph_sec_ed');
      if(ssel)S.phSec=ssel.value;
      S.phTarget={path:path,mode:mode,cardId:id||parts()[1],section:path==='photos'?S.phSec:null};
      var fi=$('#ph_file');if(fi)fi.click();return true;
    case 'ph-rm':
      var pth=b.getAttribute('data-path'),l=getPath(S.draft,pth);
      if(l){var gone=l.splice(i,1)[0];markDirty();edRender(pathSection(pth));}
      return true;
    case 't-add':(async function(){var it0=D.items.get(id),H0=edHosp(),tid=id,dd=S.draft;if(it0&&hOf(it0)!==H0){var lr0=await localize(id,H0);tid=lr0?lr0.id:null;}if(S.draft===dd)tqAdd(k,it0?it0.name:'Item',tid,b.getAttribute('data-q'));})();return true;
    case 't-addfree':tqAdd(k,b.getAttribute('data-q'),null,1);return true;
    case 't-qty':var x=S.draft[k].items[i];x.qty=Math.max(1,(+x.qty||1)+(+b.getAttribute('data-n')));markDirty();b.parentNode.querySelector('input').value=x.qty;return true;
    case 't-mv':
      var ls=S.draft[k].items,j=i+(+b.getAttribute('data-n'));
      if(j>=0&&j<ls.length){var tmp=ls[i];ls[i]=ls[j];ls[j]=tmp;markDirty();edRender(k);var nb=$('[data-act="t-mv"][data-k="'+k+'"][data-i="'+j+'"][data-n="'+b.getAttribute('data-n')+'"]');if(nb&&!nb.disabled)nb.focus();}
      return true;
    case 't-rm':S.draft[k].items.splice(i,1);markDirty();edRender(k);return true;
    case 't-copy':trayCopyFlow(k);return true;
    case 's-add':S.draft.steps.push({text:'',items:'',itemIds:[],note:'',photos:[]});markDirty();edRender('steps');var ta=$$('#edb-steps textarea[data-d$=".text"]').pop();if(ta)ta.focus();return true;
    case 's-mv':
      var ss=S.draft.steps,j2=i+(+b.getAttribute('data-n'));
      if(j2>=0&&j2<ss.length){var t2=ss[i];ss[i]=ss[j2];ss[j2]=t2;markDirty();edRender('steps');var nb2=$('[data-act="s-mv"][data-i="'+j2+'"][data-n="'+b.getAttribute('data-n')+'"]');if(nb2&&!nb2.disabled)nb2.focus();}
      return true;
    case 's-rm':S.draft.steps.splice(i,1);markDirty();edRender('steps');return true;
    case 's-paste':stepsPasteFlow();return true;
  }
  return false;
}

/* --- Mayo / back table / steps blocks (capture) --- */
var BLK=[['mayo',/^mayo(?:\s*(?:stand|set-?\s?up|tray|table))?$/i],
  ['trolley',/^(?:back\s*table(?:\s*(?:\/|&|and)\s*trolley)?|trolley(?:\s*set-?\s?up)?|back\s*trolley)$/i],
  ['steps',/^(?:(?:operative|surgical|procedure|procedural)\s+)?(?:steps?|sequence(?:\s+of\s+(?:surgery|operation|procedure))?)$/i]];
function blockHead(t){
  var m=t.match(/^([A-Za-z][A-Za-z \/&\-]{1,40}?)\s*:\s*(.*)$/);if(!m)return null;
  var lab=m[1].trim();
  for(var i=0;i<BLK.length;i++)if(BLK[i][1].test(lab))return {k:BLK[i][0],rest:m[2].trim()};
  return null;
}
function normTrayAI(a){
  var idx=capIndex();
  return (Array.isArray(a)?a:[]).map(function(x){
    if(typeof x==='string')x={name:x};
    if(!x||typeof x!=='object')return null;
    var nm=s_(x.name)||s_(x.text);if(!nm)return null;
    var mt=matchItem(nm,idx),itm=mt&&mt.conf==='high'&&D.items.get(mt.id);
    return {name:itm?itm.name:nm,itemId:itm?itm.id:null,qty:Math.max(1,parseInt(x.qty,10)||1),note:s_(x.note)};
  }).filter(Boolean);
}
function normStepsAI(a){
  return (Array.isArray(a)?a:[]).map(function(x){
    if(typeof x==='string')x={text:x};
    if(!x||typeof x!=='object')return null;
    var t=s_(x.text)||s_(x.step);if(!t)return null;
    return {text:t,items:Array.isArray(x.items)?x.items.map(s_).filter(Boolean).join(', '):s_(x.items),note:s_(x.note)};
  }).filter(Boolean);
}
function capExtraHtml(){
  var c=S.cap,d=c.draft,h='';
  [['mayo','Mayo stand','mayo'],['trolley','Back table','trolley']].forEach(function(m){
    var l=d[m[0]]||[];if(!l.length)return;
    h+='<section class="fsec"><h2>'+ic(m[2])+m[1]+'<span class="cnt" style="margin-left:auto;font-weight:700">'+l.length+'</span></h2><ul class="ed-lines">'+l.map(function(x,i){
      return '<li class="ed-line"><div class="ed-top"><span class="mn">'+(i+1)+'</span><input type="text" class="nm" data-cap="'+m[0]+'.'+i+'.name" value="'+esc(x.name)+'" aria-label="Item name" autocomplete="off"><button type="button" class="btn icon ghost" data-act="cap-xrm" data-k="'+m[0]+'" data-i="'+i+'" aria-label="Remove item '+(i+1)+'">'+ic('trash')+'</button></div><div class="ed-ctl c3">'+
        '<div class="stepper"><button type="button" data-act="cap-xqty" data-k="'+m[0]+'" data-i="'+i+'" data-n="-1" aria-label="Decrease quantity">−</button><input type="number" inputmode="numeric" min="1" data-cap="'+m[0]+'.'+i+'.qty" data-num="1" value="'+(+x.qty||1)+'" aria-label="Quantity"><button type="button" data-act="cap-xqty" data-k="'+m[0]+'" data-i="'+i+'" data-n="1" aria-label="Increase quantity">+</button></div>'+
        '<input type="text" data-cap="'+m[0]+'.'+i+'.note" value="'+esc(x.note||'')+'" placeholder="Note" aria-label="Item note" autocomplete="off"></div></li>';
    }).join('')+'</ul></section>';
  });
  var st=d.steps||[];
  if(st.length)h+='<section class="fsec"><h2>'+ic('steps')+'Sequence of surgery<span class="cnt" style="margin-left:auto;font-weight:700">'+st.length+'</span></h2><ul class="ed-lines">'+st.map(function(s,i){
    return '<li class="ed-line"><div class="ed-top"><span class="mn">'+(i+1)+'</span><b style="flex:1">Step '+(i+1)+'</b><button type="button" class="btn icon ghost" data-act="cap-xrm" data-k="steps" data-i="'+i+'" aria-label="Remove step '+(i+1)+'">'+ic('trash')+'</button></div>'+
      '<textarea rows="2" data-cap="steps.'+i+'.text" aria-label="Step text">'+esc(s.text)+'</textarea>'+
      '<input type="text" data-cap="steps.'+i+'.items" value="'+esc(s.items||'')+'" placeholder="Have ready (instruments, sutures)" aria-label="Have ready" autocomplete="off"></li>';
  }).join('')+'</ul></section>';
  if(c.images.length&&canPh())h+='<label class="chkrow"><input type="checkbox" id="cap_attach"'+(c.attach!==false?' checked':'')+'><span>Attach these photos to the card<small>'+cnt(c.images.length,'photo')+', resized and saved with the card.</small></span></label>';
  return h;
}

/* =====================================================================================
   PWA additions: local assets, sync UI, history, barcodes, Today lists, variations, linked steps, PDFs
   ===================================================================================== */

/* ---------- local photo / file resolver (replaces the old /_blob/ URLs) ---------- */
var SYNC=null,urlCache=new Map();
async function assetURL(id,type){
  if(urlCache.has(id))return urlCache.get(id);
  var blob=null;
  try{var row=await PCStore.getBlob(id);blob=row&&row.blob;}catch(e){}
  if(!blob&&SYNC){try{blob=await SYNC.fetchBlob(id,type);}catch(e){blob=null;}}
  if(!blob)return null;
  var u=URL.createObjectURL(blob);urlCache.set(id,u);return u;
}
function hydrateImgs(){
  $$('img[data-asset]:not([data-hyd])').forEach(function(img){
    img.setAttribute('data-hyd','1');
    assetURL(img.getAttribute('data-asset')).then(function(u){
      if(u)img.src=u;else{var p=img.closest('.pic');if(p)p.classList.add('broken');}
    });
  });
}
try{new MutationObserver(function(){hydrateImgs();}).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}

/* ---------- date helpers ---------- */
function p2(n){return (n<10?'0':'')+n;}
function dstr(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function todayStr(){return dstr(new Date());}
function parseDay(s){var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?new Date(+m[1],+m[2]-1,+m[3]):new Date();}
function shiftDay(s,n){var d=parseDay(s);d.setDate(d.getDate()+n);return dstr(d);}
function fmtDay(s){return parseDay(s).toLocaleDateString('en-AU',{weekday:'short',day:'numeric',month:'short',year:'numeric'});}
function fmtAt(t){return new Date(t).toLocaleString('en-AU',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});}
function agoTxt(iso){
  if(!iso)return 'never';
  var s=Math.max(0,(Date.now()-Date.parse(iso))/1000);
  if(s<45)return 'just now';if(s<3600)return Math.round(s/60)+' min ago';if(s<86400)return Math.round(s/3600)+' h ago';
  return new Date(iso).toLocaleDateString('en-AU',{day:'numeric',month:'short'});
}

/* ---------- change history ---------- */
function normV(v){if(v==null||v==='')return null;if(Array.isArray(v)&&!v.length)return null;if(typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length)return null;return v;}
function diffJ(a,b){return JSON.stringify(normV(a))!==JSON.stringify(normV(b));}
function diffSummary(coll,a,b){
  var parts=[];
  if(coll==='cards'){
    var key=function(l){return l.itemId+'|'+String(l.group||'').trim().toLowerCase();};
    var A=new Map((a.lines||[]).map(function(l){return [key(l),l];})),B=new Map((b.lines||[]).map(function(l){return [key(l),l];})),n=0;
    B.forEach(function(l,k){var o=A.get(k);if(!o||(+o.qty||1)!==(+l.qty||1)||String(o.note||'')!==String(l.note||''))n++;});
    A.forEach(function(l,k){if(!B.has(k))n++;});
    if(n)parts.push(cnt(n,'line')+' changed');
    if(diffJ(a.setup,b.setup))parts.push('setup edited');
    if(diffJ(a.mayo,b.mayo))parts.push('Mayo stand edited');
    if(diffJ(a.trolley,b.trolley))parts.push('back table edited');
    if(diffJ(a.steps,b.steps))parts.push('steps edited');
    if(diffJ(a.variant,b.variant))parts.push('variation edited');
    if(JSON.stringify(allAssetIds(a).sort())!==JSON.stringify(allAssetIds(b).sort()))parts.push('photos or files changed');
    var meta=['procedure','specialty','surgeonId','system','status','notes','sources','hospitalId','baseCardId'].filter(function(f){return diffJ(a[f],b[f]);});
    if(meta.length)parts.push('details edited');
  }else if(coll==='items'){
    var L={name:'name',type:'type',code:'catalogue no.',locationId:'location',bin:'bin',parLevel:'par level',vendor:'vendor',system:'system',source:'source',notes:'notes',contents:'tray contents',barcodes:'barcodes',hospitalId:'hospital'};
    var ch=Object.keys(L).filter(function(f){return diffJ(a[f],b[f]);}).map(function(f){return L[f];});
    if(ch.length)parts.push('changed '+ch.join(', '));
  }
  var s=parts.join(', ');return s?s.charAt(0).toUpperCase()+s.slice(1):'';
}
async function recordHistory(coll,prev,next){
  var sum=diffSummary(coll,prev,next);if(!sum)return;
  var h={id:newId('h'),collection:coll,docId:prev.id,at:Date.now(),summary:sum,before:stripped(prev),hospitalId:hOf(prev)};
  var d=stripped(h);
  var r=await writeRaw(function(){return S.db.collection('history').doc(h.id).set(d);});
  if(!r.ok)return;
  d.id=h.id;D.history.set(h.id,d);rebuild();
  var list=X.hist.get(coll+'/'+prev.id)||[];
  for(var i=20;i<list.length;i++){
    var gone=list[i].id;
    var rr=await writeRaw(function(){return S.db.collection('history').doc(gone).delete();});
    if(rr.ok)D.history.delete(gone);
  }
  if(list.length>20)rebuild();
}
async function historyDlg(coll,docId){
  var list=X.hist.get(coll+'/'+docId)||[];
  var body=list.length?'<div class="list">'+list.map(function(h){
    return '<div class="row hrow"><div class="row-main"><div class="r-title">'+esc(fmtAt(h.at))+'</div><div class="r-sub">'+esc(h.summary||'Edited')+'</div></div>'+(W()?'<button type="button" class="btn sm" data-restore="'+esc(h.id)+'">Restore this version</button>':'')+'</div>';
  }).join('')+'</div><p class="hint" style="margin:10px 0 0">The last '+Math.min(list.length,20)+' earlier versions are kept. Each entry is the version before that change.</p>':'<p class="hint" style="margin:0">No earlier versions yet. Each time you save a change, the version before it is kept here.</p>';
  var v=await dlg('History',body,[{label:'Close',cls:'pri',value:null}],{noFocus:true,mount:function(sh,close){sh.addEventListener('click',function(e){var b=e.target.closest('[data-restore]');if(b)close(b.getAttribute('data-restore'));});}});
  if(!v)return;
  if(S.dirty&&!await confirmDlg('Discard unsaved changes?','Restoring replaces what is on screen.','Discard',true))return;
  if(!await confirmDlg('Restore this version?','The current version is kept in history, so you can undo this.','Restore'))return;
  restoreHistory(v);
}
async function restoreHistory(hid){
  var h=D.history.get(hid);if(!h||!h.before)return;
  var rec=clone(h.before);rec.id=h.docId;
  if(await saveRec(h.collection,rec)){S.dirty=false;S.draft=null;S.draftKey=null;toast('Restored the version from '+fmtAt(h.at));render(true);}
}

/* ---------- barcodes ---------- */
function findItemByCode(raw){
  var k=GS1.key(raw);if(!k)return null;
  var a=X.codes.get(k);if(!a||!a.length)return null;
  var best=null,rank=9;
  a.forEach(function(it){var r=hOf(it)===S.active?0:hOf(it)===''?1:2;if(r<rank){best=it;rank=r;}});
  return best;
}
function expiryNote(p){
  if(!p||!p.expiry)return null;
  var st=GS1.expiryStatus(p.expiry);
  if(st.state==='expired')return {kind:'bad',text:'EXPIRED '+fmtDay(p.expiry)};
  if(st.state==='soon')return {kind:'warn',text:'Expires in '+st.days+(st.days===1?' day':' days')+' ('+fmtDay(p.expiry)+')'};
  return {kind:'ok',text:'Exp '+fmtDay(p.expiry)};
}
function expiryToast(en,name){if(en&&en.kind==='bad')toast(en.text+(name?' – '+name:''),'err');else if(en&&en.kind==='warn')toast(en.text+(name?' – '+name:''),'warn');}
async function pickItemDlg(title,H,hint){
  return dlg(title,(hint?'<p class="hint" style="margin:0 0 8px">'+hint+'</p>':'')+'<input type="text" class="search" id="pq" placeholder="Search items" autocomplete="off" style="padding-left:14px"><div class="results" id="pres" style="margin-top:8px;max-height:45vh;overflow:auto"></div>',[{label:'Cancel',value:null}],{
    mount:function(sh,close){
      var q=$('#pq',sh),res=$('#pres',sh);
      function fill(){
        if(!tokens(q.value).length){res.innerHTML='';return;}
        var ch=itemChoices(q.value,H);
        res.innerHTML=ch.own.slice(0,20).concat(ch.lib.slice(0,10)).map(function(i){return '<button type="button" class="res" data-pick="'+esc(i.id)+'"><span class="nm">'+esc(i.name)+'</span>'+badge(i.type)+(hOf(i)!==H?'<span class="tag lib">Library</span>':'')+(i.code?'<span class="muted num" style="font-size:13px">'+esc(i.code)+'</span>':'')+'</button>';}).join('')||'<div class="hint" style="padding:10px 14px">No match.</div>';
      }
      q.addEventListener('input',fill);
      res.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(b)close(b.getAttribute('data-pick'));});
    }});
}
async function addBarcodeTo(item,key,quiet){
  var rec=clone(item);rec.barcodes=(rec.barcodes||[]).filter(Boolean);
  if(rec.barcodes.map(GS1.key).indexOf(key)<0)rec.barcodes.push(key);
  var ok=await saveRec('items',rec);
  if(ok&&!quiet)toast('Linked to '+item.name);
  return ok;
}
async function newItemWithCode(key,H){
  var v=await formDialog('New item'+(H?' in '+hShort(H):''),[
    {key:'name',label:'Name',req:true},
    {key:'type',label:'Type',type:'select',options:TYPES.map(function(t){return {v:t[0],l:TOPT[t[0]]};})},
    {key:'code',label:'Catalogue / ref no.'},
    {key:'locationId',label:'Location',type:'select',options:locOpts(H)},
    {key:'bin',label:'Shelf / bin / row'}],{type:'instrument'},'Save');
  if(!v)return null;
  var it={id:newId('i'),name:v.name,type:v.type,code:v.code,locationId:v.locationId,bin:v.bin,notes:'',contents:'',barcodes:[key],hospitalId:H};
  return (await saveRec('items',it))?it:null;
}
/* Resolve a scanned code to an item; if unknown, offer to link it to an existing item or create a new one. */
async function resolveCode(raw,o){
  o=o||{};var p=GS1.parse(raw),H=o.hospital!==undefined?o.hospital:S.active;
  var it=findItemByCode(raw);
  if(it)return {item:it,parsed:p};
  var pretty=p.kind==='gs1'?'GTIN '+p.gtin+(p.lot?' · lot '+p.lot:''):p.key;
  var choice=await dlg('Code not recognised','<p style="margin:0 0 6px">No item has this code yet.</p><p class="num" style="margin:0;overflow-wrap:anywhere;font-weight:600">'+esc(pretty)+'</p>',[
    {label:'Cancel',value:null},{label:'Link to existing item…',value:'link'},{label:'Create new item',cls:'pri',value:'new'}]);
  if(choice==='link'){
    var id=await pickItemDlg('Link this code to…',H,'Search for the item this label belongs to.');
    if(!id)return null;
    var target=D.items.get(id);if(!target)return null;
    if(!await addBarcodeTo(target,p.key))return null;
    return {item:D.items.get(id)||target,parsed:p,linked:true};
  }
  if(choice==='new'){
    if(o.createMode==='form'){S.newItemCodes=[p.key];navTo('#/item/new');return null;}
    var n=await newItemWithCode(p.key,H);return n?{item:n,parsed:p,created:true}:null;
  }
  return null;
}
async function scanToItem(o){
  o=o||{};
  if(!window.Scanner){toast('Scanner not available.','err');return null;}
  var raw=await Scanner.open({title:o.title||'Scan an item'});
  if(!raw)return null;
  var r=await resolveCode(raw,o);
  if(r)expiryToast(expiryNote(r.parsed),r.item.name);
  return r;
}
async function idxScan(){var r=await scanToItem({title:'Scan an item',createMode:'form'});if(r&&r.item)navTo('#/item/'+r.item.id);}
async function edScan(){
  if(!S.draft)return;
  var r=await scanToItem({title:'Scan item to add',createMode:'dialog',hospital:edHosp()});
  if(r&&r.item&&S.draft)await addLineAny(r.item.id);
}
async function capScan(){
  var c=S.cap,d=c.draft;if(!d||d.kind!=='card')return;
  var r=await scanToItem({title:'Scan item to add',createMode:'dialog',hospital:S.active});
  if(!r||!r.item||!S.cap.draft)return;
  S.cap.draft.lines.push({text:'',name:r.item.name,type:r.item.type,qty:1,note:'',group:'',matchId:r.item.id,confidence:'high'});
  capSave();capDrawLines();toast('Added '+r.item.name);
}
async function linkLineDlg(rows,p,title){
  var pretty=p.kind==='gs1'?'GTIN '+p.gtin:p.key;
  var body='<p class="hint" style="margin:0 0 8px">Code <b class="num">'+esc(pretty)+'</b> is not linked to any item. Which line is it?</p><div class="results" style="max-height:48vh;overflow:auto">'+rows.map(function(r,i){return '<button type="button" class="res" data-pick="'+i+'"><span class="nm">'+esc(r.name)+'</span></button>';}).join('')+'</div>';
  var v=await dlg(title||'Link to a line',body,[{label:'Skip',value:null}],{noFocus:true,mount:function(sh,close){sh.addEventListener('click',function(e){var b=e.target.closest('[data-pick]');if(b)close(+b.getAttribute('data-pick'));});}});
  return v==null?null:v;
}
/* continuous scanner that ticks rows. o: {title, rows(): [{key,itemId,name}], isTicked(row), tick(row)} */
async function tickScan(o){
  if(!window.Scanner){toast('Scanner not available.','err');return;}
  await Scanner.open({title:o.title,continuous:true,onCode:async function(raw){
    var p=GS1.parse(raw),rows=o.rows(),it=findItemByCode(raw),row=null;
    if(it){
      var m=rows.filter(function(r){return r.itemId===it.id;});
      row=m.filter(function(r){return !o.isTicked(r);})[0]||m[0]||null;
    }else{
      var ix=await linkLineDlg(rows,p,o.linkTitle);
      if(ix==null||!rows[ix])return {text:'Skipped',kind:'warn'};
      row=rows[ix];
      var target=D.items.get(row.itemId);
      if(target)await addBarcodeTo(target,p.key,true);
      it=target;
    }
    if(!row)return {text:'Not on this list: '+(it?it.name:p.key),kind:'warn'};
    var en=expiryNote(p),was=o.isTicked(row);
    if(!was){o.tick(row);toast('Ticked: '+row.name);}
    expiryToast(en,row.name);
    var bad=en&&(en.kind==='bad'||en.kind==='warn');
    return {text:(was?'Already ticked: ':'Ticked: ')+row.name+(en?' · '+en.text:''),kind:bad?en.kind:(was?'warn':'ok')};
  }});
}
function pickScan(){
  var cid=parts()[1],c=X.merged.get(cid);if(!c)return;
  tickScan({title:'Scan to tick',linkTitle:'Link to a line on this card',
    rows:function(){return resolveLines(c).filter(function(r){return r.tag!=='removed'&&r.it;}).map(function(r){return {key:r.key,itemId:r.l.itemId,name:r.it.name};});},
    isTicked:function(r){return !!S.ticks[r.key];},
    tick:function(r){
      S.ticks[r.key]=1;lsSet('pc.ticks.'+cid,S.ticks);
      var cb=$$('input.tick').filter(function(b){return b.getAttribute('data-key')===r.key;})[0];if(cb)cb.checked=true;updatePickUi();
    }});
}
function codesHtml(){
  var l=(S.draft&&S.draft.barcodes)||[];
  return (l.length?'<ul class="lines" style="margin-bottom:10px">'+l.map(function(b,i){
    var p=GS1.parse(b);
    return '<li class="line" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><span class="lbody" style="grid-column:1"><span class="nm num" style="font-size:15px">'+esc(b)+'</span><span class="ln-note">'+(p.kind==='gtin'||p.kind==='gs1'?'GTIN':'Label code')+'</span></span><button type="button" class="btn icon ghost" style="grid-column:2" data-act="code-rm" data-i="'+i+'" aria-label="Remove barcode">'+ic('trash')+'</button></li>';
  }).join('')+'</ul>':'<p class="hint" style="margin:0 0 10px">No barcodes yet. Scan a product or tray label to link it to this item.</p>');
}
function codesRefresh(){var el=$('#codes-list');if(el)el.innerHTML=codesHtml();}
async function codeAdd(raw){
  var k=GS1.key(raw);if(!k)return;
  var d=S.draft;if(!d)return;
  d.barcodes=d.barcodes||[];
  if(d.barcodes.map(GS1.key).indexOf(k)>=0){toast('Already linked.');return;}
  var other=(X.codes.get(k)||[]).filter(function(i){return i.id!==d.id;})[0];
  if(other&&!await confirmDlg('Code already used','This code is linked to “'+other.name+'”. Link it to this item as well?','Link as well'))return;
  d.barcodes.push(k);markDirty();codesRefresh();
  expiryToast(expiryNote(GS1.parse(raw)),d.name);
  toast('Barcode added. Save to keep it.');
}

/* ---------- steps linked to items ---------- */
function stepCandidates(d){
  var seen=new Set(),out=[];
  function add(id,nm,src){if(id&&!seen.has(id)&&D.items.has(id)){seen.add(id);out.push({id:id,name:D.items.get(id).name,src:src});}}
  (d.lines||[]).forEach(function(l){add(l.itemId,'','Card line');});
  ['mayo','trolley'].forEach(function(k){((d[k]&&d[k].items)||[]).forEach(function(x){add(x.itemId,'',k==='mayo'?'Mayo stand':'Back table');});});
  return out;
}
async function stepLinkDlg(i){
  var st=S.draft.steps[i],cands=stepCandidates(S.draft),sel=new Set(st.itemIds||[]);
  if(!cands.length){toast('Add items to the card, Mayo stand or back table first.','err');return;}
  var body='<p class="hint" style="margin:0 0 10px">Tick the items needed at this step. They show as chips on the card and large in the run-through.</p><div style="display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow:auto">'+cands.map(function(c){
    return '<label class="chkrow"><input type="checkbox" value="'+esc(c.id)+'"'+(sel.has(c.id)?' checked':'')+'><span>'+esc(c.name)+'<small>'+esc(c.src)+'</small></span></label>';
  }).join('')+'</div>';
  var v=await dlg('Link items to step '+(i+1),body,[{label:'Cancel',value:null},{label:'Done',cls:'pri',value:function(sh){return $$('input[type=checkbox]',sh).filter(function(x){return x.checked;}).map(function(x){return x.value;});}}],{noFocus:true});
  if(!v)return;
  S.draft.steps[i].itemIds=v;markDirty();edRender('steps');
}
function haveHtml(items,ids,run){
  var l=splitList(items),linked=(ids||[]).map(function(id){return D.items.get(id);}).filter(Boolean);
  if(!l.length&&!linked.length)return '';
  var lc=linked.map(function(it){
    var loc=itemLoc(it),w=loc?esc(locPath(loc.id))+(it.bin?' · '+esc(it.bin):''):'';
    return run?'<span class="chip mute lk"><b>'+esc(it.name)+'</b>'+(w?'<small>'+ic('pin')+w+'</small>':'')+'</span>'
      :'<a class="chip mute lk" href="#/item/'+esc(it.id)+'"><b>'+esc(it.name)+'</b>'+(w?'<small>'+w+'</small>':'')+'</a>';
  }).join('');
  return '<div class="have"><span class="hl">Have ready</span>'+lc+l.map(function(x){return '<span class="chip mute">'+esc(x)+'</span>';}).join('')+'</div>';
}

/* ---------- technique-guide PDFs ---------- */
function filesOf(c){return (Array.isArray(c&&c.files)?c.files:[]).filter(function(f){return f&&f.id;}).map(function(f){return {id:String(f.id),name:s_(f.name)||'Technique guide.pdf',type:f.type||'application/pdf'};});}
function allAssetIds(c){return allPhotoIds(c).concat(filesOf(c).map(function(f){return f.id;}));}
function filesViewHtml(c){
  var fl=filesOf(c);if(!fl.length)return '';
  return '<section class="screenonly" id="sec-guide" aria-label="Technique guide"><div class="sech"><h2>Technique guide</h2><span class="cnt">'+fl.length+'</span></div><div class="list">'+fl.map(function(f){
    return '<button type="button" class="row" data-act="pdf-open" data-id="'+esc(f.id)+'" data-n="'+esc(f.name)+'"><span class="mini-tile">'+ic('pdf')+'</span><div class="row-main"><div class="r-title">'+esc(f.name)+'</div><div class="r-sub">PDF · opens in a new tab</div></div>'+ic('chev','chev')+'</button>';
  }).join('')+'</div></section>';
}
async function pdfOpen(id,name){
  var w=null;try{w=window.open('','_blank');}catch(e){}
  var u=await assetURL(id,'application/pdf');
  if(!u){if(w)w.close();toast('This PDF is not on this device yet. Connect and sync, then try again.','err');return;}
  if(w&&!w.closed){try{w.location.href=u;return;}catch(e){}}
  var a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();
}
function filesEdHtml(){
  var fl=filesOf(S.draft),h='';
  h+=fl.length?'<div class="phe-w">'+fl.map(function(f,i){return '<div class="phe"><span class="mini-tile">'+ic('pdf')+'</span><div class="phe-f"><input type="text" data-d="files.'+i+'.name" value="'+esc(f.name)+'" aria-label="PDF name" autocomplete="off"></div><button type="button" class="btn icon dng" data-act="pdf-rm" data-i="'+i+'" aria-label="Remove PDF">'+ic('trash')+'</button></div>';}).join('')+'</div>':'<p class="hint" style="margin:0 0 10px">Attach a manufacturer technique guide or surgeon protocol as a PDF. It is stored on this device and syncs when you are signed in.</p>';
  if(canPh())h+='<div class="btnrow"><button type="button" class="btn" data-act="pdf-add">'+ic('plus')+'Add PDF</button></div>';
  return h;
}
async function pdfUpload(file){
  var d=S.draft;if(!d||!file)return;
  if(!/pdf/i.test(file.type)&&!/\.pdf$/i.test(file.name)){toast('Choose a PDF file.','err');return;}
  if(file.size>20*1024*1024){toast('That PDF is over 20 MB.','err');return;}
  try{
    var r=await S.assets.upload(file,{type:'application/pdf',name:file.name});
    d.files=filesOf(d).concat([{id:r.id,name:file.name,type:'application/pdf'}]);
    d._up=(d._up||[]).concat([r.id]);markDirty();
    var el=$('#edb-files');if(el)el.innerHTML=filesEdHtml();
    toast('PDF added. Save to keep it.');
  }catch(e){toast('Could not add that PDF.','err');}
}

/* ---------- sync & account ---------- */
var SYNC_LABEL={signedout:'Not signed in',syncing:'Syncing…',offline:'Offline',error:'Sync error',synced:'Synced ✓'};
function syncStatus(){return SYNC?SYNC.state.status:'signedout';}
function syncPill(){
  var st=syncStatus();
  return '<button type="button" class="spill '+st+'" data-act="sync-details" aria-label="Sync status: '+esc(SYNC_LABEL[st])+'. Tap for details"><i class="sd"></i><span class="sst">'+SYNC_LABEL[st]+'</span></button>';
}
function syncInfoHtml(){
  var s=SYNC&&SYNC.state,st=syncStatus();
  if(!s)return '<p class="hint" style="margin:0">Sync is not available.</p>';
  var rows=[['Status',SYNC_LABEL[st]],['Account',s.user?esc(s.user.email||s.user.id):'Not signed in'],['Last synced',s.lastSync?agoTxt(s.lastSync)+' ('+esc(fmtAt(Date.parse(s.lastSync)))+')':'Never'],['Waiting to upload',cnt(s.pending||0,'change')]];
  return '<dl class="syncdl">'+rows.map(function(r){return '<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>';}).join('')+'</dl>'+
    (s.lastError?'<div class="warnbox" role="alert" style="margin-top:10px">'+ic('warn')+'<span>'+esc(s.lastError)+'</span></div>':'')+
    (s.detail&&!s.lastError?'<p class="hint" style="margin:10px 0 0">'+esc(s.detail)+'</p>':'');
}
function updateSyncUi(){
  var st=syncStatus();
  $$('.spill').forEach(function(el){el.className='spill '+st;var t=el.querySelector('.sst');if(t)t.textContent=SYNC_LABEL[st];el.setAttribute('aria-label','Sync status: '+SYNC_LABEL[st]+'. Tap for details');});
  var si=$('#sync-info');if(si)si.innerHTML=syncInfoHtml();
  var sb=$('#sync-now');if(sb)sb.disabled=st==='syncing'||st==='signedout';
  if(st==='synced'){
    $$('img[data-asset][data-hyd]:not([src])').forEach(function(i){i.removeAttribute('data-hyd');var p=i.closest('.pic');if(p)p.classList.remove('broken');});hydrateImgs();
  }
  if(SYNC&&SYNC.state.recovery&&!S.recoveryOpen)passwordRecovery();
}
async function passwordRecovery(){
  S.recoveryOpen=true;
  var v=await dlg('Choose a new password','<label class="fld"><span>New password</span><input type="password" id="np1" autocomplete="new-password" minlength="6" style="min-height:46px;width:100%;border:1.5px solid var(--line);background:var(--surface);border-radius:12px;padding:9px 13px"></label>',[{label:'Cancel',value:null},{label:'Save password',cls:'pri',value:function(sh){return $('#np1',sh).value;}}],{validate:function(sh){return $('#np1',sh).value.length>=6;}});
  S.recoveryOpen=false;if(SYNC)SYNC.state.recovery=false;
  if(!v)return;
  var r=await SYNC.updatePassword(v);
  toast(r&&r.error?'Could not change the password: '+r.error.message:'Password changed.',r&&r.error?'err':'');
}
function syncTabHtml(){
  var s=SYNC&&SYNC.state,h='<section class="panel" id="sec-sync"><h2>'+ic('sync')+'Sync & account</h2><div id="sync-info">'+syncInfoHtml()+'</div>'+
    '<div class="btnrow"><button class="btn" id="sync-now" data-act="sync-now"'+(!s||!s.user||s.status==='syncing'?' disabled':'')+'>'+ic('sync')+'Sync now</button></div></section>';
  if(s&&s.user){
    h+='<section class="panel"><h2>'+ic('user')+'Account</h2><p style="margin:0 0 12px">Signed in as <b>'+esc(s.user.email||'')+'</b>. Your cards sync to your other devices signed in with this account.</p><div class="btnrow"><button class="btn dng" data-act="sync-signout">Sign out</button></div><p class="hint" style="margin:12px 0 0">Signing out keeps everything on this device. It just stops syncing.</p><div id="sync-msg" role="status" style="margin-top:10px"></div></section>';
  }else{
    h+='<section class="panel"><h2>'+ic('user')+'Sign in to sync</h2><p style="margin:0 0 12px">Pref Cards works fully without an account, with everything kept on this device. Sign in to back it up and sync between your iPhone and iPad.</p>'+
      '<form class="form" id="sync-form" style="grid-template-columns:1fr"><label class="fld"><span>Email</span><input type="text" inputmode="email" autocomplete="email" autocapitalize="off" id="sync_email" placeholder="you@example.com"></label>'+
      '<label class="fld"><span>Password</span><input type="password" autocomplete="current-password" id="sync_pw" placeholder="At least 6 characters" class="pwin"></label></form>'+
      '<div class="btnrow"><button class="btn pri" data-act="sync-signin">Sign in</button><button class="btn" data-act="sync-signup">Create account</button><button class="btn ghost" data-act="sync-reset">Forgot password</button></div>'+
      '<div id="sync-msg" role="status" style="margin-top:12px"></div></section>';
  }
  return h;
}
function syncMsg(t,bad){var el=$('#sync-msg');if(el)el.innerHTML=t?'<div class="'+(bad?'warnbox':'banner')+'" role="'+(bad?'alert':'status')+'"><span>'+esc(t)+'</span></div>':'';}
async function syncAuth(kind){
  if(!SYNC){syncMsg('Sync is not available in this browser.',true);return;}
  var em=($('#sync_email')||{}).value||'',pw=($('#sync_pw')||{}).value||'';em=em.trim();
  if(kind==='reset'){
    if(!em){syncMsg('Enter your email first, then tap Forgot password.',true);return;}
    syncMsg('Sending…');var rr=await SYNC.resetPassword(em);
    syncMsg(rr&&rr.error?rr.error.message:'If that email has an account, a reset link is on its way.',!!(rr&&rr.error));return;
  }
  if(!em||!pw){syncMsg('Enter your email and password.',true);return;}
  if(kind==='up'&&pw.length<6){syncMsg('Use a password of at least 6 characters.',true);return;}
  syncMsg(kind==='up'?'Creating account…':'Signing in…');
  var r=kind==='up'?await SYNC.signUp(em,pw):await SYNC.signIn(em,pw);
  if(r.error){syncMsg(/fetch|network/i.test(r.error.message)?'You are offline. Connect to sign in.':r.error.message,true);return;}
  if(kind==='up'&&r.needsConfirm){syncMsg('Account created. Check your email and tap the confirmation link, then sign in here.');return;}
  toast('Signed in. Syncing…');render(true);
}

/* ---------- Today: day lists + combined pick list ---------- */
function listsFor(date){return arr('lists').filter(function(l){return hOf(l)===S.active&&l.date===date;}).sort(function(a,b){return nat.compare(a.theatre||'',b.theatre||'')||(a.updatedAt||0)-(b.updatedAt||0);});}
function listCombine(l){
  var byItem=new Map();
  (l.cases||[]).forEach(function(cs,idx){
    var c=X.merged.get(cs.cardId);if(!c)return;
    var per=new Map();
    function slot(id){var o=per.get(id);if(!o){o={lines:0,table:0};per.set(id,o);}return o;}
    (c.lines||[]).forEach(function(ln){if(ln._tag==='removed'||!ln.itemId)return;slot(ln.itemId).lines+=(+ln.qty||1);});
    ['mayo','trolley'].forEach(function(k){trayOf(c,k).items.forEach(function(x){if(x.itemId)slot(x.itemId).table+=Math.max(1,parseInt(x.qty,10)||1);});});
    per.forEach(function(v,iid){
      var q=Math.max(v.lines,v.table),e=byItem.get(iid);
      if(!e){e={itemId:iid,it:D.items.get(iid),total:0,cases:[]};byItem.set(iid,e);}
      e.total+=q;e.cases.push({n:idx+1,qty:q});
    });
  });
  var rows=Array.from(byItem.values()).filter(function(r){return r.it;});
  rows.forEach(function(r){r.name=r.it.name;r.locId=r.it.locationId&&D.locations.has(r.it.locationId)?r.it.locationId:'';});
  return rows;
}
function listGroups(rows){
  var gm=new Map();rows.forEach(function(r){if(!gm.has(r.locId))gm.set(r.locId,[]);gm.get(r.locId).push(r);});
  var keys=Array.from(gm.keys()).sort(locKeyCmp);
  return keys.map(function(k){
    var rs=gm.get(k).sort(function(a,b){return nat.compare(a.it.bin||'~',b.it.bin||'~')||(TORD[a.it.type]-TORD[b.it.type])||nat.compare(a.name,b.name);});
    return {id:k,loc:D.locations.get(k)||null,rows:rs};
  });
}
function caseTxt(r){return r.cases.map(function(c){return 'Case '+c.n+(c.qty>1?' ×'+c.qty:'');}).join(' · ');}
function listProg(l){var rows=listCombine(l),t=l.ticks||{};return {done:rows.filter(function(r){return t[r.itemId];}).length,total:rows.length};}
function vToday(){
  var date=S.today.date||(S.today.date=todayStr()),ls=listsFor(date),isToday=date===todayStr();
  var hd=header('Today',{actions:hswBtn('top')+syncPill()});
  var h=hd+'<div class="body">'+roBadge();
  h+='<div class="datebar"><button class="btn icon" data-act="day" data-n="-1" aria-label="Previous day">'+ic('back')+'</button><input type="date" id="tdate" value="'+esc(date)+'" aria-label="Date"><button class="btn icon" data-act="day" data-n="1" aria-label="Next day">'+ic('chev')+'</button>'+(isToday?'':'<button class="btn" data-act="day-today">Today</button>')+'</div>';
  h+='<div class="sech"><h2>'+esc(fmtDay(date))+(isToday?' <small>· today</small>':'')+'</h2><span class="cnt">'+ls.length+'</span>'+(W()?'<button class="btn pri sm" data-act="list-new">'+ic('plus')+'New list</button>':'')+'</div>';
  if(!ls.length)h+=emptyHtml('No list for this day','Make a list for the day, add the cases in order, and get one combined pick list for the whole list.',W()?'<button class="btn pri" data-act="list-new">'+ic('plus')+'New list</button>':'','cards');
  else h+='<div class="list">'+ls.map(function(l){return listRowHtml(l,false);}).join('')+'</div>';
  var others=arr('lists').filter(function(l){return hOf(l)===S.active&&l.date!==date;});
  var t0=todayStr();
  others.sort(function(a,b){var fa=a.date>=t0,fb=b.date>=t0;if(fa!==fb)return fa?-1:1;return fa?(a.date<b.date?-1:1):(a.date<b.date?1:-1);});
  if(others.length)h+='<div class="sech" style="margin-top:6px"><h2>Other days</h2></div><div class="list">'+others.slice(0,10).map(function(l){return listRowHtml(l,true);}).join('')+'</div>';
  return {html:h+'</div>'};
}
function listRowHtml(l,showDate){
  var cs=l.cases||[],pr=listProg(l);
  var names=cs.slice(0,3).map(function(c){var cd=D.cards.get(c.cardId);return cd?cd.procedure:'?';}).join(' · ');
  return '<a class="row" href="#/list/'+esc(l.id)+'"><span class="mini-tile">'+ic('today')+'</span><div class="row-main"><div class="r-title">'+esc((showDate?fmtDay(l.date)+' · ':'')+(l.theatre||'Theatre list'))+'</div><div class="r-sub">'+cnt(cs.length,'case')+(names?' · '+esc(names)+(cs.length>3?'…':''):'')+'</div></div>'+(pr.total?'<div class="r-side"><b>'+pr.done+'/'+pr.total+'</b>picked</div>':ic('chev','chev'))+'</a>';
}
function listCaseResults(q){
  var toks=tokens(q);if(!toks.length)return '<div class="hint" style="padding:10px 14px">Search by procedure, surgeon or item.</div>';
  var l=ownOf('cards').filter(function(c){return matchAll(X.cardText.get(c.id)||'',toks);}).sort(function(a,b){return nat.compare(a.procedure,b.procedure)||nat.compare(surgName(a.surgeonId),surgName(b.surgeonId));}).slice(0,25);
  if(!l.length)return '<div class="hint" style="padding:10px 14px">No cards match.</div>';
  return l.map(function(c){var sg=surgName(c.surgeonId);return '<button type="button" class="res" data-act="list-addcase" data-id="'+esc(c.id)+'"><span class="nm">'+esc(c.procedure)+'</span><span class="muted" style="font-size:13.5px">'+(sg?esc(sg):'Standard')+'</span>'+(c.baseCardId?'<span class="tag">Variation</span>':'')+'</button>';}).join('');
}
function vList(id){
  var l=D.lists.get(id);
  if(!l)return {html:header('List not found',{back:'#/today'})+'<div class="body">'+emptyHtml('List not found','It may have been deleted.','<a class="btn" href="#/today">Back to Today</a>','search')+'</div>'};
  var cases=l.cases||[],tab=S.listTab==='pick'?'pick':'cases';
  var hd=header(l.theatre||'Theatre list',{back:'#/today',actions:(W()?'<button class="btn sm" data-act="list-edit" data-id="'+esc(id)+'">'+ic('edit')+'Edit</button>':'')});
  var h=hd+'<div class="body screenonly"><div class="r-sub" style="font-size:15.5px;margin-top:-6px"><span class="pill">'+ic('today')+esc(fmtDay(l.date))+'</span><span class="pill">'+cnt(cases.length,'case')+'</span></div>';
  h+='<div class="tabs"><div class="seg" role="tablist"><button role="tab" aria-selected="'+(tab==='cases')+'" class="'+(tab==='cases'?'on':'')+'" data-act="listtab" data-v="cases">Cases</button><button role="tab" aria-selected="'+(tab==='pick')+'" class="'+(tab==='pick'?'on':'')+'" data-act="listtab" data-v="pick">Pick list</button></div></div>';
  if(tab==='cases'){
    h+=cases.length?'<ul class="ed-lines">'+cases.map(function(cs,i){
      var c=D.cards.get(cs.cardId),sg=c&&surgName(c.surgeonId);
      return '<li class="ed-line"><div class="ed-top"><span class="mn">'+(i+1)+'</span>'+(c?'<a class="nm" href="#/card/'+esc(c.id)+'">'+esc(c.procedure)+'</a>':'<span class="nm"><i>(card removed)</i></span>')+(sg?'<span class="pill">'+esc(sg)+'</span>':'')+(c&&c.baseCardId?'<span class="tag">Variation</span>':'')+'</div>'+
        '<input type="text" data-lnote="'+i+'" value="'+esc(cs.note||'')+'" placeholder="Case note (position, start time…)" aria-label="Case '+(i+1)+' note" autocomplete="off"'+(W()?'':' disabled')+'>'+
        (W()?'<div class="mv"><button type="button" class="btn" data-act="list-mv" data-i="'+i+'" data-n="-1" aria-label="Move up"'+(i===0?' disabled':'')+'>'+ic('up')+'</button><button type="button" class="btn" data-act="list-mv" data-i="'+i+'" data-n="1" aria-label="Move down"'+(i===cases.length-1?' disabled':'')+'>'+ic('dn')+'</button><button type="button" class="btn dng" data-act="list-rm" data-i="'+i+'" aria-label="Remove case '+(i+1)+'">'+ic('trash')+'Remove</button></div>':'')+'</li>';
    }).join('')+'</ul>':'<p class="hint" style="margin:0">No cases yet. Search below to add the first one.</p>';
    if(W())h+='<section class="fsec"><h2>'+ic('plus')+'Add case</h2><div class="searchw">'+ic('search')+'<input type="text" class="search" id="lq" placeholder="Search cards, surgeons, items" autocomplete="off" aria-label="Search cards to add" value="'+esc(S.listQ)+'"></div><div class="results" id="lres" style="margin-top:10px">'+listCaseResults(S.listQ)+'</div></section>';
    h+='<datalist id="dl-none"></datalist>';
  }else h+=listPickHtml(l);
  h+='</div>'+listPrintHtml(l);
  return {html:h,mount:function(){if(tab==='pick')updatePickUi();}};
}
function listPickHtml(l){
  var rows=listCombine(l),t=l.ticks||{};
  if(!rows.length)return emptyHtml('Nothing to pick yet','Add cases to this list and every line from their cards is combined here, grouped by where it lives.','<button class="btn" data-act="listtab" data-v="cases">Back to cases</button>','tray');
  var bar='<div class="pickbar"><div class="pb-row"><div class="ring" id="ring"><span id="ringn">0</span></div><div class="pb-t"><span class="prog" id="prog"></span><span class="pb-sub" id="pbsub"></span></div><div class="pb-btns"><button class="btn icon ghost" data-act="list-scan" aria-label="Scan barcode to tick">'+ic('scan')+'</button><button class="btn icon ghost" data-act="list-csv" aria-label="Export list">'+ic('share')+'</button><button class="btn icon ghost" data-act="list-print" aria-label="Print list">'+ic('print')+'</button><button class="btn icon ghost" data-act="list-reset" aria-label="Reset ticks">'+ic('undo')+'</button></div></div><div class="bar"><i id="progbar"></i></div></div>';
  var legend='<details class="panel" style="padding:4px 14px"><summary style="cursor:pointer;min-height:46px;display:flex;align-items:center;font-weight:700">Cases on this list</summary><ol class="casel">'+(l.cases||[]).map(function(cs,i){var c=D.cards.get(cs.cardId),sg=c&&surgName(c.surgeonId);return '<li><b>Case '+(i+1)+'</b> '+(c?esc(c.procedure):'(removed)')+(sg?' · '+esc(sg):'')+(cs.note?'<small>'+esc(cs.note)+'</small>':'')+'</li>';}).join('')+'</ol></details>';
  var groups=listGroups(rows).map(function(g){
    return '<div class="sgrp">'+aisleHtml(g.loc)+'<ul class="lines">'+g.rows.map(function(r){
      return '<label class="line pick"><input type="checkbox" class="tick" data-act="tick" data-lid="'+esc(l.id)+'" data-key="'+esc(r.itemId)+'"'+(t[r.itemId]?' checked':'')+'><span class="box"></span><span class="qty num'+(r.total>1?' n':'')+'">'+(r.total>1?'×'+r.total:'1')+'</span><span class="lbody"><span class="nm">'+esc(r.name)+'</span><span class="ln-note">'+esc(caseTxt(r))+'</span></span>'+chipFor(r.it,true,true)+'</label>';
    }).join('')+'</ul></div>';
  }).join('');
  return bar+legend+'<p class="hint" style="margin:0 2px">Lines from all cases are merged by item. Quantities add up across cases; Mayo and back-table items count once per case.</p><div class="stack">'+groups+'</div>';
}
function listPrintHtml(l){
  var rows=listCombine(l),t=l.ticks||{};
  var h='<div class="printonly"><div class="ph"><h1>'+esc(l.theatre||'Theatre list')+' – pick list</h1><div><b>'+esc(fmtDay(l.date))+'</b><br>'+esc(hName(hOf(l)))+'</div></div>';
  h+='<div class="ps">'+(l.cases||[]).map(function(cs,i){var c=D.cards.get(cs.cardId);return '<div><b>Case '+(i+1)+':</b> '+(c?esc(c.procedure):'(removed)')+(c&&surgName(c.surgeonId)?' – '+esc(surgName(c.surgeonId)):'')+'</div>';}).join('')+'</div>';
  h+='<div class="pcols">'+listGroups(rows).map(function(g){
    return '<div class="pg"><h3>'+(g.loc?esc(locPath(g.loc.id)):'No location')+'</h3>'+g.rows.map(function(r){return '<div class="pl"><span class="pbox"></span><span class="pn">'+(r.total>1?'<span class="pq">×'+r.total+'</span> ':'')+esc(r.name)+'<small>'+esc(caseTxt(r))+'</small></span><span class="pw">'+(r.it.bin?esc(r.it.bin):'')+'</span></div>';}).join('')+'</div>';
  }).join('')+'</div></div>';
  return h;
}
function csvCell(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
async function listCsv(l){
  var rows=listCombine(l),t=l.ticks||{},out=[['Location','Bin','Item','Type','Qty','Cases','Picked']];
  listGroups(rows).forEach(function(g){g.rows.forEach(function(r){out.push([g.loc?locPath(g.loc.id):'No location',r.it.bin||'',r.name,TLABEL[r.it.type]||r.it.type,r.total,caseTxt(r),t[r.itemId]?'yes':'']);});});
  var data=out.map(function(r){return r.map(csvCell).join(',');}).join('\r\n');
  try{await S.dl.save({filename:'pick-list-'+l.date+(l.theatre?'-'+l.theatre.replace(/[^\w\-]+/g,'_'):'')+'.csv',data:data});toast('List exported');}
  catch(e){if(!e||e.code!=='declined')toast('Could not export the list.','err');}
}
var listChain=Promise.resolve();
function listTick(lid,iid,on){
  listChain=listChain.then(async function(){
    var l=D.lists.get(lid);if(!l)return;
    var rec=clone(l);rec.ticks=rec.ticks||{};if(on)rec.ticks[iid]=1;else delete rec.ticks[iid];
    S.noRenderUntil=Date.now()+700;
    await saveRec('lists',rec);
  }).catch(function(){});
  return listChain;
}
function listSaveCases(l,mut,noRender){
  listChain=listChain.then(async function(){
    var cur=D.lists.get(l.id);if(!cur)return;
    var rec=clone(cur);rec.cases=(rec.cases||[]);mut(rec);
    rec.cases.forEach(function(c,i){c.order=i;});
    await saveRec("lists",rec);if(!noRender)schedule(true);
  }).catch(function(){});
  return listChain;
}
function listScan(lid){
  var l0=D.lists.get(lid);if(!l0)return;
  tickScan({title:'Scan to tick',linkTitle:'Link to an item on this list',
    rows:function(){return listCombine(D.lists.get(lid)||l0).map(function(r){return {key:r.itemId,itemId:r.itemId,name:r.name};});},
    isTicked:function(r){return !!(D.lists.get(lid)&&D.lists.get(lid).ticks&&D.lists.get(lid).ticks[r.itemId]);},
    tick:function(r){
      var cb=$$('input.tick').filter(function(b){return b.getAttribute('data-key')===r.itemId;})[0];if(cb)cb.checked=true;
      listTick(lid,r.itemId,true);setTimeout(updatePickUi,50);
    }});
}
async function listForm(l){
  var isNew=!l,v=l||{date:S.today.date||todayStr(),theatre:''};
  var body='<div class="form" style="grid-template-columns:1fr"><label class="fld"><span>Date</span><input type="date" id="lf_date" value="'+esc(v.date)+'"></label><label class="fld"><span>Theatre / list name</span><input type="text" id="lf_theatre" value="'+esc(v.theatre||'')+'" placeholder="e.g. Theatre 3, Mr Smith list" autocomplete="off"></label></div>';
  var btns=[{label:'Cancel',value:null}];
  if(!isNew)btns.push({label:'Delete',cls:'dng',value:'__del__'});
  btns.push({label:'Save',cls:'pri',value:function(sh){return {date:$('#lf_date',sh).value||todayStr(),theatre:$('#lf_theatre',sh).value.trim()};}});
  var r=await dlg(isNew?'New list':'Edit list',body,btns);
  if(!r)return;
  if(r==='__del__'){if(await confirmDlg('Delete list?','Delete this list and its ticks? Cards are not affected.','Delete',true)&&await delRec('lists',l.id)){toast('List deleted');navTo('#/today');}return;}
  var rec=Object.assign({},l||{id:newId('ls'),cases:[],ticks:{},hospitalId:S.active},r);
  if(await saveRec('lists',rec)){S.today.date=rec.date;if(isNew)navTo('#/list/'+rec.id);else schedule(true);}
}

/* ---------- surgeon variations ---------- */
async function makeVariation(id){
  var base=D.cards.get(id);if(!base||base.baseCardId||!W())return;
  var H=hOf(base),ss=surgIn(H,'').sort(function(a,b){return nat.compare(a.name,b.name);});
  var body='<p class="hint" style="margin:0 0 12px">A surgeon variation keeps only what differs from this standard card: extra lines, removed lines, changed quantities and notes.</p>'+
    '<label class="fld"><span>Surgeon</span><select id="mv_surg">'+ss.map(function(s){return '<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>';}).join('')+'<option value="__new__"'+(ss.length?'':' selected')+'>+ New surgeon…</option></select></label>'+
    '<label class="fld" id="mv_newwrap" style="margin-top:10px"'+(ss.length?' hidden':'')+'><span>New surgeon name</span><input type="text" id="mv_new" autocomplete="off" placeholder="e.g. Mr Jones"></label>';
  var v=await dlg('Make surgeon variation',body,[{label:'Cancel',value:null},{label:'Create',cls:'pri',value:function(sh){return {sid:$('#mv_surg',sh).value,name:$('#mv_new',sh).value.trim()};}}],{
    mount:function(sh){var sel=$('#mv_surg',sh);sel.addEventListener('change',function(){$('#mv_newwrap',sh).hidden=sel.value!=='__new__';});},
    validate:function(sh){if($('#mv_surg',sh).value==='__new__'&&!$('#mv_new',sh).value.trim()){$('#mv_new',sh).parentNode.classList.add('bad');return false;}return true;}});
  if(!v)return;
  var sid=v.sid;
  if(sid==='__new__'){
    var sr={id:newId('s'),name:v.name,specialty:base.specialty||'',gloves:'',notes:'',hospitalId:H};
    if(!await saveRec('surgeons',sr))return;sid=sr.id;
  }
  var ex=(X.variants.get(id)||[]).map(function(x){return D.cards.get(x);}).filter(function(x){return x&&x.surgeonId===sid;})[0];
  if(ex){
    if(await confirmDlg('Variation exists','There is already a variation for '+surgName(sid)+'. Open it?','Open it'))navTo('#/card/'+ex.id);
    return;
  }
  var rec={id:newId('c'),procedure:base.procedure,specialty:base.specialty||'',surgeonId:sid,system:base.system||'',status:'verified',baseCardId:id,variant:{add:[],remove:[],qty:{},notes:'',setup:{}},setup:{},lines:[],notes:'',hospitalId:H};
  if(await saveRec('cards',rec)){toast('Variation created. Add what differs.');navTo('#/card/'+rec.id+'/edit');}
}
var edLines=function(){return S.draft.baseCardId?(S.draft.variant.add||(S.draft.variant.add=[])):S.draft.lines;};
var edPre=function(){return S.draft.baseCardId?'variant.add':'lines';};
function varBaseQty(base,iid){var l=(base.lines||[]).filter(function(x){return x.itemId===iid;})[0];return l?(+l.qty||1):1;}
function varBaseHtml(){
  var d=S.draft,base=D.cards.get(d.baseCardId),v=d.variant,rm=new Set(v.remove||[]),q=v.qty||{};
  if(!base||!(base.lines||[]).length)return '<p class="hint" style="margin:0">The standard card has no lines.</p>';
  return '<ul class="ed-lines">'+base.lines.map(function(l){
    var it=D.items.get(l.itemId),bq=+l.qty||1,eq=q[l.itemId]!=null?(+q[l.itemId]||1):bq,gone=rm.has(l.itemId);
    return '<li class="ed-line'+(gone?' vrem':'')+'"><div class="ed-top"><span class="nm">'+(it?esc(it.name):'(item removed)')+'</span>'+(it?badge(it.type):'')+(gone?'<span class="tag vt rem">– removed</span>':eq!==bq?'<span class="tag vt qty">qty changed</span>':'')+'</div><div class="ed-ctl vctl">'+
      '<div class="stepper"><button type="button" data-act="vq" data-id="'+esc(l.itemId)+'" data-n="-1" aria-label="Decrease quantity"'+(gone?' disabled':'')+'>−</button><input type="number" inputmode="numeric" min="1" data-vqin="'+esc(l.itemId)+'" value="'+eq+'" aria-label="Quantity (standard '+bq+')"'+(gone?' disabled':'')+'><button type="button" data-act="vq" data-id="'+esc(l.itemId)+'" data-n="1" aria-label="Increase quantity"'+(gone?' disabled':'')+'>+</button></div>'+
      '<button type="button" class="btn'+(gone?'':' dng')+'" data-act="vrm" data-id="'+esc(l.itemId)+'">'+(gone?'Restore':ic('trash')+'Remove from this card')+'</button><span class="hint" style="align-self:center">standard ×'+bq+'</span></div></li>';
  }).join('')+'</ul>';
}
function varBaseRefresh(){var el=$('#var-base');if(el)el.innerHTML=varBaseHtml();}
function addItemSecHtml(c2){
  var H=hOf(c2);
  return '<section class="fsec"><h2>'+ic('plus')+'Add item</h2>'+(H?'<p class="hint" style="margin:-4px 0 10px">Searches the '+esc(hShort(H))+' index first, then the Library. A Library item is copied into the '+esc(hShort(H))+' index when you add it.</p>':'')+'<div class="searchw">'+ic('search')+'<input type="text" class="search" id="addq" placeholder="Search items by name or code" autocomplete="off" aria-label="Search items to add"></div><div class="results" id="addres" style="margin-top:10px"></div><div class="btnrow"><button type="button" class="btn" data-act="ed-scan">'+ic('scan')+'Scan an item</button></div></section>';
}
function vVarEditor(c2,id){
  var base=D.cards.get(c2.baseCardId);
  var back='#/card/'+esc(c2.id);
  if(!base)return {html:header('Edit variation',{back:back})+'<div class="body">'+emptyHtml('Standard card missing','The standard card this variation is based on was deleted.','<a class="btn" href="'+back+'">Back</a>','search')+'</div>'};
  c2.variant=c2.variant||{};['add','remove'].forEach(function(k){if(!Array.isArray(c2.variant[k]))c2.variant[k]=[];});c2.variant.qty=c2.variant.qty||{};c2.variant.setup=c2.variant.setup||{};
  var h=header('Edit variation',{back:back,actions:hTag(hOf(c2))})+'<div class="body">';
  h+='<section class="fsec"><h2>'+ic('user')+'Surgeon variation</h2><p class="hint" style="margin:-4px 0 12px">Based on <a href="#/card/'+esc(base.id)+'" style="color:var(--brand-ink);font-weight:700">'+esc(base.procedure)+'</a>. Only the differences are stored; changes to the standard card carry through.</p><div class="form">'+
    '<label class="fld"><span>Surgeon</span><select data-d="surgeonId">'+surgIn(hOf(c2),c2.surgeonId).sort(function(a,b){return nat.compare(a.name,b.name);}).map(function(s){return '<option value="'+esc(s.id)+'"'+(c2.surgeonId===s.id?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+'</select></label>'+
    '<label class="fld"><span>Card title</span><input type="text" id="e_proc" data-d="procedure" value="'+esc(c2.procedure)+'" autocomplete="off"></label></div></section>';
  h+='<section class="fsec"><h2>'+ic('tray')+'Standard lines</h2><p class="hint" style="margin:-4px 0 12px">Change a quantity or remove a line for this surgeon.</p><div id="var-base">'+varBaseHtml()+'</div></section>';
  h+='<section><div class="sech"><h2>Added for this surgeon</h2><span class="cnt" id="ed-count"></span></div><ul class="ed-lines" id="ed-lines"></ul></section>';
  h+=addItemSecHtml(c2);
  h+='<section class="fsec"><h2>'+ic('position')+'Setup differences</h2><p class="hint" style="margin:-4px 0 12px">Fill in only what is different from the standard card.</p><div id="setup-sec">'+setupSecHtml('ed')+'</div></section>';
  h+='<section class="fsec"><h2>'+ic('note')+'Variation notes</h2><label class="fld"><textarea rows="3" data-d="variant.notes" placeholder="e.g. Prefers the long sucker; no tourniquet">'+esc(c2.variant.notes||'')+'</textarea></label></section>';
  h+='<datalist id="dl-groups">'+X.groups.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist>';
  h+='<div class="savebar"><button class="btn" data-act="ed-cancel">Cancel</button><button class="btn pri" data-act="ed-save">'+ic('check')+'Save variation</button></div></div>';
  return {html:h,keep:true,mount:function(){renderEdLines();}};
}
async function saveVariant(c){
  var base=D.cards.get(c.baseCardId);if(!base){toast('The standard card is missing.','err');return;}
  var rec=clone(c),v=rec.variant||{};
  var baseQ={};(base.lines||[]).forEach(function(l){if(!(l.itemId in baseQ))baseQ[l.itemId]=+l.qty||1;});
  var remove=(v.remove||[]).filter(function(i){return i in baseQ;}),qty={};
  Object.keys(v.qty||{}).forEach(function(i){var n=Math.max(1,parseInt(v.qty[i],10)||1);if(i in baseQ&&remove.indexOf(i)<0&&n!==baseQ[i])qty[i]=n;});
  var add=(v.add||[]).filter(function(l){return l&&l.itemId;}).map(function(l){return {itemId:l.itemId,qty:Math.max(1,parseInt(l.qty,10)||1),note:l.note||'',group:(l.group||'').trim()};});
  var setup={};Object.keys(v.setup||{}).forEach(function(k){var s=String(v.setup[k]||'').trim();if(s)setup[k]=s;});
  rec.variant={add:add,remove:remove,qty:qty,notes:String(v.notes||'').trim(),setup:setup};
  rec.procedure=String(rec.procedure||'').trim()||base.procedure;rec.lines=[];rec.setup={};rec.surgeonId=rec.surgeonId||'';rec.notes=rec.notes||'';
  if(await saveRec('cards',rec)){S.dirty=false;toast('Variation saved');navTo('#/card/'+rec.id);}
}
function remapVariant(c,fromId,toId){
  var v=c.variant;if(!v)return;
  (v.add||[]).forEach(function(l){if(l.itemId===fromId)l.itemId=toId;});
  v.remove=(v.remove||[]).map(function(i){return i===fromId?toId:i;}).filter(function(i,ix,a){return a.indexOf(i)===ix;});
  if(v.qty&&fromId in v.qty){if(!(toId in v.qty))v.qty[toId]=v.qty[fromId];delete v.qty[fromId];}
}

/* ---------- service worker + update toast ---------- */
function showUpdate(w){
  var el=$('#update');if(!el||el.innerHTML)return;
  el.innerHTML='<div class="upd" role="status"><span>Update available</span><button type="button" class="btn pri sm" id="upd-go">Reload</button></div>';
  $('#upd-go').addEventListener('click',function(){S.updating=true;try{w.postMessage({type:'SKIP_WAITING'});}catch(e){location.reload();}});
}
function setupSW(){
  if(!('serviceWorker' in navigator))return;
  var reloaded=false;
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(S.updating&&!reloaded){reloaded=true;location.reload();}});
  navigator.serviceWorker.register('sw.js').then(function(reg){
    function watch(w){if(!w)return;w.addEventListener('statechange',function(){if(w.state==='installed'&&navigator.serviceWorker.controller)showUpdate(w);});}
    if(reg.waiting&&navigator.serviceWorker.controller)showUpdate(reg.waiting);
    reg.addEventListener('updatefound',function(){watch(reg.installing);});
    setInterval(function(){try{reg.update();}catch(e){}},3600000);
  }).catch(function(e){console.warn('SW registration failed',e);});
}

/* ---------- Events ---------- */
function applyTheme(){var t=lsGet('pc.theme','auto');if(t==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);}
function onInput(e){
  var t=e.target;
  if(t.id==='tdate'){if(t.value){S.today.date=t.value;render(true);}return;}
  if(t.id==='lq'){S.listQ=t.value;var lr=$('#lres');if(lr)lr.innerHTML=listCaseResults(t.value);return;}
  var vqi=t.getAttribute&&t.getAttribute('data-vqin');
  if(vqi&&S.draft&&S.draft.variant){var vbq=varBaseQty(D.cards.get(S.draft.baseCardId),vqi),nvq=Math.max(1,parseInt(t.value,10)||1);if(nvq===vbq)delete S.draft.variant.qty[vqi];else S.draft.variant.qty[vqi]=nvq;markDirty();return;}
  if(S.cap&&t.getAttribute&&capOnInput(e,t))return;
  if(t.getAttribute&&t.getAttribute('data-tq')){tqFill(t);return;}
  var inn=t.getAttribute&&t.getAttribute('data-in');
  if(inn){var k=inn.split('.');S[k[0]][k[1]]=t.value;if(inn==='index.hosp'){S.index.loc='';S.index.vendor='';}if(t.tagName==='SELECT'&&S.refresh&&k[0]==='index'){render(true);return;}if(S.refresh)S.refresh();return;}
  if(t.id==='addq'){$('#addres').innerHTML=addResultsHtml(t.value);return;}
  var d=t.getAttribute&&t.getAttribute('data-d');
  if(d&&S.draft){
    var v=t.value;
    if(t.getAttribute('data-num'))v=Math.max(1,parseInt(v,10)||1);
    if(d==='locationId'&&v==='__new__'){
      if(e.type==='change'){t.value=S.draft.locationId||'';
        locationForm(null,hOf(S.draft)).then(function(rec){if(rec){S.draft.locationId=rec.id;markDirty();render(true);}});}
      return;
    }
    setPath(S.draft,d,v);markDirty();
    if(d==='type'){var w=$('#contentsWrap');if(w)w.hidden=v!=='tray';var pw=$('#parWrap');if(pw)pw.hidden=v!=='consumable';}
  }
}
document.addEventListener('input',onInput);
document.addEventListener('dragover',function(e){if(e.target.closest&&e.target.closest('.dropzone:not(.off)')){e.preventDefault();e.target.closest('.dropzone').classList.add('over');}});
document.addEventListener('dragleave',function(e){var z=e.target.closest&&e.target.closest('.dropzone');if(z)z.classList.remove('over');});
document.addEventListener('drop',function(e){var z=e.target.closest&&e.target.closest('.dropzone:not(.off)');if(!z)return;e.preventDefault();z.classList.remove('over');if(canPh()&&e.dataTransfer)capAddFiles(e.dataTransfer.files);});
document.addEventListener('dragover',function(e){var z=e.target.closest&&e.target.closest('.phz');if(z){e.preventDefault();z.classList.add('over');}});
document.addEventListener('dragleave',function(e){var z=e.target.closest&&e.target.closest('.phz');if(z)z.classList.remove('over');});
document.addEventListener('drop',function(e){var z=e.target.closest&&e.target.closest('.phz');if(!z)return;e.preventDefault();z.classList.remove('over');if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length){var ssel=document.getElementById('ph_sec');if(ssel)S.phSec=ssel.value;phUpload(e.dataTransfer.files,{path:'photos',mode:'view',cardId:parts()[1],section:S.phSec});}});
document.addEventListener('focusin',function(e){var t=e.target;if(t.getAttribute&&t.getAttribute('data-tq'))tqFill(t);});
document.addEventListener('focusout',function(e){var t=e.target;if(!(t.getAttribute&&t.getAttribute('data-tq')))return;var k=t.getAttribute('data-tq'),r=document.getElementById('tres-'+k);if(r&&!t.value.trim()&&!(e.relatedTarget&&r.contains(e.relatedTarget)))setTimeout(function(){var ni=document.getElementById('tq-'+k),nr=document.getElementById('tres-'+k);if(ni&&nr&&document.activeElement!==ni&&!ni.value.trim())nr.innerHTML='';},250);});
document.addEventListener('mousedown',function(e){if(e.target.closest&&e.target.closest('.results .res[data-act^="t-add"]'))e.preventDefault();});
document.addEventListener('keydown',function(e){
  var t=e.target;if(e.key!=='Enter'||!(t.getAttribute&&t.getAttribute('data-tq')))return;
  e.preventDefault();var q=t.value.trim(),k=t.getAttribute('data-tq');if(!q)return;
  var ql=q.toLowerCase(),hit=arr('items').filter(function(it){return it.name.toLowerCase()===ql;})[0];
  if(hit)tqAdd(k,hit.name,hit.id,1);else tqAdd(k,q,null,1);
});
document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.closest){var p=t.closest('.pic');if(p)p.classList.add('broken');}},true);
document.addEventListener('toggle',function(e){var t=e.target;if(t.classList&&t.classList.contains('vgrp'))S.vopen[t.getAttribute('data-b')]=t.open;},true);
document.addEventListener('change',function(e){
  var t=e.target;
  if(t.hasAttribute&&t.hasAttribute('data-lnote')){var lni=+t.getAttribute('data-lnote'),ln0=D.lists.get(parts()[1]);if(ln0){S.noRenderUntil=Date.now()+700;listSaveCases(ln0,function(rec){if(rec.cases[lni])rec.cases[lni].note=t.value.trim();},true);}return;}
  if(t.classList&&t.classList.contains('selbox')){selToggle(t);return;}
  if(t.id==='pdf_file'){var pdf0=t.files&&t.files[0];t.value='';if(pdf0)pdfUpload(pdf0);return;}
  if(t.id==='tdate'){onInput(e);return;}
  if(t.classList&&t.classList.contains('tick')&&t.getAttribute('data-lid')){listTick(t.getAttribute('data-lid'),t.getAttribute('data-key'),t.checked);updatePickUi();return;}
  if(t.hasAttribute&&t.hasAttribute('data-vqin')){varBaseRefresh();return;}
  if(t.id==='ph_file'){var pf=t.files?Array.prototype.slice.call(t.files):[];t.value='';if(pf.length&&S.phTarget)phUpload(pf,S.phTarget);return;}
  if(t.id==='cap_attach'){S.cap.attach=t.checked;return;}
  if(t.classList&&t.classList.contains('tick')){S.ticks[t.getAttribute('data-key')]=t.checked?1:0;if(!t.checked)delete S.ticks[t.getAttribute('data-key')];lsSet('pc.ticks.'+parts()[1],S.ticks);updatePickUi();return;}
  if(t.id==='cap_file'){var cf=t.files;var arrf=cf?Array.prototype.slice.call(cf):[];t.value='';capAddFiles(arrf);return;}
  if(t.id==='impfile'){var f=t.files&&t.files[0];t.value='';if(f)importFile(f);return;}
  if(t.tagName==='SELECT')onInput(e);
});
document.addEventListener('click',async function(e){
  $$('details.menu[open]').forEach(function(d){if(!d.contains(e.target))d.open=false;});
  var b=e.target.closest('[data-act]');if(!b||b.classList.contains('tick'))return;
  if(b.closest('details.menu')){var dm=b.closest('details.menu');dm.open=false;}
  var a=b.getAttribute('data-act'),v=b.getAttribute('data-v'),id=b.getAttribute('data-id');
  var cid=parts()[1];
  if(a.indexOf('cap-')===0){capAct(a,b);return;}
  if(extAct(a,b))return;
  switch(a){
    case 'setup-add':var km=b.getAttribute('data-m');if(km==='ed'){S.draft._show=S.draft._show||{};S.draft._show[v]=1;}else S.cap.showSet[v]=1;refreshSetup(km);var tf=document.querySelector('#setup-sec textarea[data-d="variant.setup.'+v+'"],#setup-sec textarea[data-d="'+(v==='__notes'?'notes':'setup.'+v)+'"],#setup-sec textarea[data-cap="'+(v==='__notes'?'notes':'setup.'+v)+'"]');if(tf)tf.focus();break;
    case 'spec':S.cards.spec=v;render(true);break;
    case 'tpl':S.cards.tpl=!S.cards.tpl;render(true);break;
    case 'verify':var vc=D.cards.get(id);if(vc){var vr=clone(vc);vr.status='verified';if(await saveRec('cards',vr))toast('Marked as verified');}break;
    case 'cards-clear':S.cards={q:'',spec:'',surgeon:'',tpl:false,lib:false};render(true);break;
    case 'cards-lib':S.cards.lib=!S.cards.lib;render(true);break;
    case 'cards-lib-on':S.cards.lib=true;render(true);break;
    case 'hsw':hospSwitcher();break;
    case 'index-scope':S.index.hosp=v;S.index.loc='';S.index.vendor='';render(true);break;
    case 'hosp-new':hospitalForm(null);break;
    case 'hosp-edit':hospitalForm(D.hospitals.get(id));break;
    case 'hosp-move':moveRecords();break;
    case 'copy-card':copyCardToActive(id);break;
    case 'itype':S.index.type=v;render(true);break;
    case 'index-clear':S.index={q:'',type:'',loc:'',vendor:'',hosp:''};render(true);break;
    case 'jump':var el=document.getElementById('L-'+v);if(el)el.scrollIntoView({block:'start'});break;
    case 'pick-toggle':S.pick=!S.pick;render(true);break;
    case 'pick-sort':S.pickSort=v;render(true);break;
    case 'pick-reset':if(await confirmDlg('Reset picks?','Untick every item on this card?','Reset')){S.ticks={};lsSet('pc.ticks.'+cid,{});render(true);}break;
    case 'print':
      var framed=true;try{framed=window.self!==window.top;}catch(e){}
      if(framed&&S.dl){
        var pc=document.querySelector('.printonly'),css=(document.querySelector('style')||{}).textContent||'',pcd=D.cards.get(cid)||{};
        var m=css.match(/@media print\{([\s\S]*?)\}\s*@media \(prefers-reduced/);var pcss=m?m[1]:'';
        var doc='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(pcd.procedure||'Card')+'</title><style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#000;background:#fff;margin:12mm}'+pcss.replace(/\.printonly\{display:block\}/,'')+'</style></head><body>'+(pc?pc.innerHTML:'')+'<script>window.onload=function(){window.print()}<\/script></body></html>';
        try{await S.dl.save({filename:(pcd.procedure||'card').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')+'.html',data:doc});toast('Saved – open the file and it will print.');}
        catch(err){toast('Print copy not saved.','err');}
      } else {try{window.print();}catch(err){toast('Printing is not available here.','err');}}
      break;
    case 'dup':
      var c0=D.cards.get(id);if(!c0)break;var d=clone(c0);d.id=newId('c');d.procedure=d.procedure+' (copy)';d.surgeonId='';d._new=true;
      S.draft=d;S.draftKey='#/card/new';S.dirty=false;navTo('#/card/new');toast('Choose the surgeon for this copy.');break;
    case 'del-card':if((X.variants.get(id)||[]).length){toast('This card has '+cnt(X.variants.get(id).length,'surgeon variation')+'. Delete those first.','err');break;}if(await confirmDlg('Delete card?','Delete “'+D.cards.get(id).procedure+'”? This cannot be undone.','Delete',true)&&await delRec('cards',id)){toast('Card deleted');navTo('#/cards');}break;
    case 'ed-cancel':if(!S.dirty||await confirmDlg('Discard changes?','You have unsaved changes. Leave without saving?','Discard',true)){discardDraftUploads();S.dirty=false;history.length>1?history.back():navTo('#/cards');}break;
    case 'ed-save':saveCard();break;
    case 'qty':var l=edLines()[+b.getAttribute('data-i')];l.qty=Math.max(1,(+l.qty||1)+(+b.getAttribute('data-n')));markDirty();var inp=b.parentNode.querySelector('input');inp.value=l.qty;break;
    case 'mv':var i=+b.getAttribute('data-i'),j=i+(+b.getAttribute('data-n')),ls=edLines();if(j>=0&&j<ls.length){var tmp=ls[i];ls[i]=ls[j];ls[j]=tmp;markDirty();renderEdLines();var nb=$('[data-act="mv"][data-i="'+j+'"][data-n="'+b.getAttribute('data-n')+'"]');if(nb&&!nb.disabled)nb.focus();}break;
    case 'rm':edLines().splice(+b.getAttribute('data-i'),1);markDirty();renderEdLines();break;
    case 'addline':addLineAny(id);var aq=$('#addq');aq&&aq.focus();break;
    case 'newitem':newItemFlow(b.getAttribute('data-q'));break;
    case 'item-save':itemSave();break;
    case 'item-merge':itemMerge();break;
    case 'item-del':
      var n=(X.useCards.get(S.draft.id)||[]).length;
      if(n){toast('Used on '+cnt(n,'card')+'. Merge it into another item instead.','err');break;}
      if(await confirmDlg('Delete item?','Delete “'+S.draft.name+'”?','Delete',true)&&await delRec('items',S.draft.id)){S.dirty=false;toast('Item deleted');navTo('#/index');}break;
    case 'show-noloc':S.index={q:'',type:'',loc:'__none',vendor:'',hosp:''};S.sel.on=false;navTo('#/index');break;
    case 'loc-new':locationForm(null);break;
    case 'loc-new-in':locationForm(null,hOf(D.locations.get(id)),{parentId:id});break;
    case 'loc-seed':seedLayout(S.active);break;
    case 'loc-reorder':S.locReorder=!S.locReorder;render(true);break;
    case 'loc-mv':moveLoc(id,+b.getAttribute('data-n'));break;
    case 'item-loc':itemLocQuick(id);break;
    case 'ed-loc':(async function(){var res=await pickLocation({h:hOf(S.draft),title:'Location for '+(S.draft.name||'this item'),current:S.draft.locationId,bin:S.draft.bin,allowNone:true});if(res&&S.draft){S.draft.locationId=res.locationId;S.draft.bin=res.bin;markDirty();render(true);}})();break;
    case 'inoloc':S.index.loc=S.index.loc==='__none'?'':'__none';render(true);break;
    case 'sel-toggle':S.sel.on=!S.sel.on;if(!S.sel.on)S.sel.ids.clear();render(true);break;
    case 'sel-all':indexMatches(false).forEach(function(it){S.sel.ids.add(it.id);});if(S.refresh)S.refresh();break;
    case 'sel-none':S.sel.ids.clear();if(S.refresh)S.refresh();break;
    case 'sel-done':S.sel.on=false;S.sel.ids.clear();render(true);break;
    case 'sel-set':selSetLocation();break;
    case 'noloc-assign':S.index={q:'',type:'',loc:'__none',vendor:'',hosp:''};S.sel.on=true;navTo('#/index');break;
    case 'pa-start':S.pa.locId=id||'';S.pa.log=[];S.pa.q='';navTo('#/putaway');break;
    case 'pa-choose':paChoose();break;
    case 'pa-shelf':paShelf();break;
    case 'pa-scan':paScan();break;
    case 'pa-item':var pit=D.items.get(id);if(pit)paAssign(pit);break;
    case 'loc-edit':locationForm(D.locations.get(id));break;
    case 'loc-del':locDelete(id);break;
    case 'moretab':navTo('#/more/'+v);break;
    case 'surg-new':var sv=await formDialog('New surgeon',SURGF,{});if(sv)saveRec('surgeons',Object.assign({id:newId('s'),hospitalId:S.active},sv));break;
    case 'surg-edit':var s0=D.surgeons.get(id),sv2=await formDialog('Edit surgeon',SURGF,s0);if(sv2)saveRec('surgeons',Object.assign({},s0,sv2));break;
    case 'surg-del':
      var sc=(X.surgCards.get(id)||[]).length;
      if(sc){toast('This surgeon has '+cnt(sc,'card')+'. Edit or delete those cards first.','err');break;}
      if(await confirmDlg('Delete surgeon?','Delete '+D.surgeons.get(id).name+'?','Delete',true)&&await delRec('surgeons',id)){toast('Surgeon deleted');navTo('#/more/surgeons');}break;
    case 'note-new':var nv=await formDialog('New note',NOTEF,{});if(nv){var nr=Object.assign({id:newId('n'),hospitalId:S.active},nv);if(await saveRec('notes',nr))navTo('#/note/'+nr.id);}break;
    case 'note-edit':var n0=D.notes.get(id),nv2=await formDialog('Edit note',NOTEF,n0);if(nv2)saveRec('notes',Object.assign({},n0,nv2));break;
    case 'note-del':if(await confirmDlg('Delete note?','Delete “'+D.notes.get(id).title+'”?','Delete',true)&&await delRec('notes',id)){toast('Note deleted');navTo('#/more/notes');}break;
    case 'export':exportAll();break;
    case 'import':$('#impfile').click();break;
    case 'theme':lsSet('pc.theme',v);applyTheme();render(true);break;
  }
});

/* ---------- Start ---------- */
(async function init(){
  applyTheme();
  var C=window.claude;
  async function use(n){try{return C&&C.use?await C.use(n):null;}catch(e){return null;}}
  S.db=await use('db');S.user=await use('user');S.dl=await use('downloads');
  S.assets=await use('assets');S.sample=null;S.aiOK=false;S.imgLim=null;
  if(S.user){try{if((await S.user.can('data.write'))===false)S.readOnly=true;}catch(e){}}
  if(!S.db){render();return;}
  try{SYNC=PCSyncFactory({store:PCStore});SYNC.onState(updateSyncUi);}catch(e){SYNC=null;console.warn('sync unavailable',e);}
  setupSW();
  render();
  COLLS.forEach(function(c){
    try{
      S.db.collection(c).onSnapshot(function(snap){
        var m=new Map();snap.docs.forEach(function(d){var o=Object.assign({},d.data());o.id=d.id;m.set(d.id,o);});
        D[c]=m;
        var first=!S.loaded[c];S.loaded[c]=true;rebuild();schedule(first&&allLoaded()&&!S.firstRendered);if(allLoaded())S.firstRendered=true;
      },function(err){
        S.loaded[c]=true;rebuild();
        toast('Could not load '+c+'.','err');
        schedule(false);
      });
    }catch(e){S.loaded[c]=true;}
  });
  if(SYNC)SYNC.init().catch(function(e){console.warn('sync init',e);updateSyncUi();});
  window.PC={S:S,D:D,X:X,render:render,saveRec:saveRec,setActive:setActive,SYNC:function(){return SYNC;}};
})();
})();
