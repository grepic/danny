/* Local QA instrumentation. Disabled until explicit developer opt-in. No network, storage, PII or purchase events. */
(function(root){
  'use strict';
  const allowedBrands=new Set(['aloha','rent-boats']);
  const allowedRoutes=new Set(['index','about','accessibility','arrival','boat-and-dine','booking-calendar','calendar','compare','components','contact','cookies','crab-island','double-decker','faq','fishing','fleet','gallery','guide','operator-disclosure','plan','policies','pontoon','privacy','rates','reviews','safety','search','website-terms','404']);
  const phones={'8502693333':'aloha','18502693333':'aloha','8509103636':'rent-boats','18509103636':'rent-boats','8506540005':'black-diamond','18506540005':'black-diamond'};
  const operators={'alohapontoonrentals':'aloha','doublefunwatersports-dockside':'double-fun','fishingboatsdestin':'black-diamond'};
  function classify(raw){
    if(typeof raw!=='string')return null;
    if(/^tel:/i.test(raw)){const n=raw.slice(4).replace(/[^\d]/g,'');return phones[n]?{event:'phone_click',operator:phones[n]}:null;}
    if(/^mailto:/i.test(raw)){return raw.slice(7).split('?')[0].toLowerCase()==='destinmarine@gmail.com'?{event:'email_draft_open',operator:'rent-boats'}:null;}
    let u;try{u=new URL(raw);}catch(e){return null;}
    if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
    if(u.hostname==='fareharbor.com'){
      const m=u.pathname.match(/^\/embeds\/book\/([a-z0-9-]+)(?:\/|$)/);
      if(m&&operators[m[1]])return {event:'booking_handoff_click',operator:operators[m[1]]};
    }
    if(['www.google.com','maps.google.com'].includes(u.hostname)&&(/^\/maps(?:\/|$)/.test(u.pathname)))return {event:'directions_click',operator:'unspecified'};
    if(u.hostname==='marinacafe.com'&&u.pathname==='/')return {event:'dining_referral_click',operator:'marina-cafe'};
    return null;
  }
  function makeEvent(raw,brand,route){const e=classify(raw);return e&&allowedBrands.has(brand)&&allowedRoutes.has(route)?Object.freeze({event:e.event,brand,page:route,operator:e.operator}):null;}
  if(typeof module==='object'&&module.exports)module.exports={classify,makeEvent};
  if(!root||!root.document)return;
  let enabled=false,records=[];
  function route(){const page=root.document.querySelector('main[data-page]')?.dataset.page;return allowedRoutes.has(page)?page:(root.document.body.dataset.measurementPage||'index');}
  function capture(e){if(!enabled||e.defaultPrevented)return;const a=e.target?.closest?.('a[href]');if(!a)return;const rec=makeEvent(a.getAttribute('href'),root.document.body.dataset.brand,route());if(rec){records.push(rec);if(records.length>100)records.shift();}}
  root.document.addEventListener('click',capture);
  root.DestinMeasurement=Object.freeze({enableLocalDebug(){records=[];enabled=true;},disableLocalDebug(){enabled=false;records=[];},getLocalEvents(){return records.map(e=>({...e}));}});
})(typeof window==='undefined'?null:window);
