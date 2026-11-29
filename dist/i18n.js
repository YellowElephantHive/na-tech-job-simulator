import {ENGLISH, PATTERNS} from './locale-en.js';

// Presentation-only localization: keep source text so switching never resets a
// form, replaces a result object, dispatches an input event, or starts a run.
const STORAGE_KEY = 'na-tech-language';
let language = 'zh-Hant';
const originals = new WeakMap();
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const phrases = Object.keys(ENGLISH).sort((a,b)=>b.length-a.length);
const phrasePattern = new RegExp(phrases.map(escape).join('|'), 'g');
export const getLanguage = () => language;
export function translateText(text, locale=language) {
  if(locale !== 'en' || !/[\u3400-\u9fff，。；（）／、：]/u.test(text)) return text;
  const trimmed=text.trim();
  if(Object.hasOwn(ENGLISH,trimmed)) return text.replace(trimmed,ENGLISH[trimmed]);
  let result=text;
  for(const [pattern,replacement] of PATTERNS) result=result.replace(pattern,replacement);
  result=result.replace(phrasePattern,match=>ENGLISH[match]);
  return result.replace(/（/g,' (').replace(/）/g,')').replace(/：/g,': ').replace(/；/g,'; ').replace(/。/g,'. ').replace(/、/g,', ').replace(/／/g,' / ').replace(/，/g,', ');
}
function applyValue(node,key,read,write) {
  const value=read(), saved=originals.get(node)??{};
  const entry=saved[key];
  const source=entry && value===entry.rendered ? entry.source : value;
  const rendered=translateText(source);
  saved[key]={source,rendered}; originals.set(node,saved);
  if(value!==rendered) write(rendered);
}
export function sourceText(element) {
  return Array.from(element.childNodes).map(node=>{if(node.nodeType!==3)return sourceText(node);const entry=originals.get(node)?.text;return entry&&node.data===entry.rendered?entry.source:node.data;}).join('');
}
export function initLanguage({document:doc=globalThis.document,storage,onChange=()=>{}}={}) {
  try { storage??=globalThis.localStorage;language=storage?.getItem(STORAGE_KEY)==='en'?'en':'zh-Hant'; } catch { language='zh-Hant'; }
  const skip=node=>node.parentElement?.closest('script,style,[data-no-translate]');
  function translateNode(root) {
    if(root.nodeType===3) { if(!skip(root)) applyValue(root,'text',()=>root.data,value=>{root.data=value;}); return; }
    if(root.nodeType!==1 || root.matches('script,style,[data-no-translate]')) return;
    for(const attr of ['aria-label','title','placeholder',...(root.matches('meta[name=description]')?['content']:[])]) if(root.hasAttribute(attr)) applyValue(root,attr,()=>root.getAttribute(attr),value=>root.setAttribute(attr,value));
    for(const child of root.childNodes) translateNode(child);
  }
  const observer=new MutationObserver(records=>{
    // Disconnect while translating to avoid observing our own text mutations.
    observer.disconnect();
    for(const record of records) {
      if(record.type==='childList') for(const node of record.addedNodes) translateNode(node);
      else translateNode(record.target);
    }
    observe();
  });
  const observe=()=>observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});
  function refresh() {
    observer.disconnect(); translateNode(doc.documentElement);
    doc.documentElement.lang=language;
    doc.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===language)));
    const readme=doc.querySelector('#readmeLink');
    if(readme) readme.href=`https://github.com/YellowElephantHive/na-tech-job-simulator/blob/main/${language==='en'?'README.en.md':'README.md'}`;
    const download=doc.querySelector('#browserComputeHint a');
    if(download) download.href=language==='en'?'https://github.com/YellowElephantHive/na-tech-job-simulator/blob/main/README.en.md#local-metal-acceleration':'https://github.com/YellowElephantHive/na-tech-job-simulator#本機-metal-加速版';
    observe();
  }
  function setLanguage(value) {
    if(!['zh-Hant','en'].includes(value)) return;
    language=value; try { storage?.setItem(STORAGE_KEY,language); } catch {}
    onChange(language); refresh();
  }
  doc.querySelectorAll('[data-language]').forEach(button=>button.addEventListener('click',()=>setLanguage(button.dataset.language)));
  onChange(language); refresh();
  return {refresh,setLanguage,disconnect:()=>observer.disconnect()};
}
