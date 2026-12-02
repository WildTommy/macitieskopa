'use strict';
(() => {
const $ = id => document.getElementById(id);
const slides = [...document.querySelectorAll('.slide-wrap')];
const prompts = JSON.parse($('prompt-data').textContent);
const promptNames = {banner:'Sākotnējā uzvedne ainai',character:'Sākotnējā uzvedne tēlam',revisions:'Precīzie korekciju teksti un pēdējās izmaiņas'};
const promptFiles = {banner:'uzvedne-banerim.txt',character:'uzvedne-telam.txt',revisions:'korekcijas.txt'};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let current = Math.max(0, Math.min(slides.length-1, parseInt(location.hash.replace('#slide-',''),10)-1 || 0));
const initial = current;
let presenting = false;
let ready = false;
let activePrompt = 'banner';
let toastTimeout;
function fit() {
  slides.forEach(s => s.querySelector('.canvas').style.setProperty('--slide-scale',s.querySelector('.slide-frame').clientWidth/1600));
}
function sync() {
  slides.forEach((s,i) => {s.classList.toggle('active',i===current);s.toggleAttribute('inert',presenting && i!==current);});
  $('counter').textContent = `${String(current+1).padStart(2,'0')} / ${slides.length}`;
  $('progress').style.width = `${(current+1)/slides.length*100}%`;
  $('present').textContent = presenting ? 'Pārskats' : 'Prezentēt';
  $('present').setAttribute('aria-pressed',String(presenting));
  $('previous').disabled = current===0;
  $('next').disabled = current===slides.length-1;
  $('slide-select').value = String(current);
  requestAnimationFrame(fit);
}
function go(index,scroll=true) {
  current=Math.max(0,Math.min(slides.length-1,index));
  // Keep the existing access grant when changing the slide fragment.
  history.replaceState(history.state,'',`#slide-${current+1}`);
  sync();
  if(!presenting&&scroll)slides[current].scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});
}
function present(value) {
  presenting=value;document.body.classList.toggle('presenting',value);sync();
  if(!value)requestAnimationFrame(()=>slides[current].scrollIntoView({block:'start',behavior:'instant'}));
}
function notes() {
  const on=document.body.classList.toggle('notes-on');$('notes').setAttribute('aria-pressed',String(on));requestAnimationFrame(fit);
}
function toast(message) {
  clearTimeout(toastTimeout);$('toast').textContent=message;$('toast').hidden=false;toastTimeout=setTimeout(()=>$('toast').hidden=true,5500);
}
async function fullscreen() {
  try {if(document.fullscreenElement)await document.exitFullscreen();else{present(true);await document.documentElement.requestFullscreen();}}
  catch {toast('Pilnekrānu vari ieslēgt arī ar pārlūka taustiņu F11.');}
}
async function print() {
  const button=$('print');button.disabled=true;
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img=>img.getAttribute('src')).map(img=>img.decode().catch(()=>{})));
    window.print();
  } catch {toast('Atver pārlūka drukas logu ar Ctrl+P un izvēlies Saglabāt kā PDF.');}
  finally {button.disabled=false;}
}
function toggleBox(id,buttonId) {
  const box=$(id);box.hidden=!box.hidden;$(buttonId).setAttribute('aria-expanded',String(!box.hidden));
  if(!box.hidden&&id==='contents-box')$('slide-select').focus();
}
function download(blob,name) {
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
function blobDataURL(blob) {return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});}
async function fetchResource(url) {const response=await fetch(url);if(!response.ok)throw new Error(`Neizdevās ielādēt resursu: ${response.status}`);return response;}
async function exportHTML() {
  const button=$('export-html');button.disabled=true;const old=button.textContent;button.textContent='Sagatavo…';
  try {
    const clone=document.documentElement.cloneNode(true);
    const cache=new Map();
    async function embed(url){const absolute=new URL(url,location.href).href;if(!cache.has(absolute))cache.set(absolute,(async()=>blobDataURL(await(await fetchResource(absolute)).blob()))());return cache.get(absolute);}
    for(const link of [...clone.querySelectorAll('link[rel=stylesheet]')]){
      const cssURL=new URL(link.getAttribute('href'),location.href);let css=await(await fetchResource(cssURL)).text();
      const matches=[...css.matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g)];
      for(const match of matches){if(!match[1].startsWith('data:'))css=css.replace(match[0],`url('${await embed(new URL(match[1],cssURL).href)}')`);}
      const style=document.createElement('style');style.textContent=css;link.replaceWith(style);
    }
    clone.querySelectorAll('#embedded-image-data,#embedded-image-loader').forEach(element=>element.remove());
    const imageAssets={},imageKeys=new Map();
    async function packImage(url){
      const absolute=new URL(url,location.href).href;
      if(!imageKeys.has(absolute)){
        const key=`image-${imageKeys.size}`;imageKeys.set(absolute,key);imageAssets[key]=await embed(absolute);
      }
      return imageKeys.get(absolute);
    }
    for(const img of [...clone.querySelectorAll('img[src]')]){
      const src=img.getAttribute('src');if(!src)continue;
      img.setAttribute('data-embedded-src',await packImage(src));img.removeAttribute('src');
    }
    for(const element of [...clone.querySelectorAll('[data-image]')]){
      element.setAttribute('data-embedded-image',await packImage(element.getAttribute('data-image')));element.removeAttribute('data-image');
    }
    for(const script of [...clone.querySelectorAll('script[src]')]){script.textContent=await(await fetchResource(new URL(script.getAttribute('src'),location.href))).text();script.removeAttribute('src');}
    const runtime=clone.querySelector('body > script:last-child');
    const assetData=document.createElement('script');assetData.type='application/json';assetData.id='embedded-image-data';assetData.textContent=JSON.stringify(imageAssets);
    const loader=document.createElement('script');loader.id='embedded-image-loader';
    loader.textContent="(()=>{const assets=JSON.parse(document.getElementById('embedded-image-data').textContent);document.querySelectorAll('[data-embedded-src]').forEach(img=>img.src=assets[img.dataset.embeddedSrc]);document.querySelectorAll('[data-embedded-image]').forEach(button=>button.dataset.image=assets[button.dataset.embeddedImage]);})();";
    runtime.before(assetData,loader);
    clone.querySelector('body').classList.remove('presenting','notes-on');
    clone.querySelectorAll('[inert]').forEach(s=>s.removeAttribute('inert'));
    clone.querySelectorAll('dialog[open]').forEach(d=>d.removeAttribute('open'));
    ['contents-box','help-box','toast'].forEach(id=>clone.querySelector(`#${id}`).hidden=true);
    const exportedButton=clone.querySelector('#export-html');exportedButton.disabled=false;exportedButton.textContent=old;
    clone.querySelector('#present').textContent='Prezentēt';clone.querySelector('#present').setAttribute('aria-pressed','false');
    clone.querySelector('#notes').setAttribute('aria-pressed','false');
    clone.querySelector('.home-link').setAttribute('href','https://macitieskopa.vercel.app/');
    download(new Blob(['<!doctype html>\n',clone.outerHTML],{type:'text/html;charset=utf-8'}),'LEGO-Ziemassvetki-gaisa-prezentacija.html');
    toast('Sagatavots viens HTML fails ar attēliem, fontiem un visām uzvednēm.');
  } catch {toast('HTML kopiju neizdevās sagatavot. Pamēģini no tiešsaistes lapas vai saglabā PDF.');}
  finally {button.disabled=false;button.textContent=old;}
}
$('previous').addEventListener('click',()=>go(current-1));$('next').addEventListener('click',()=>go(current+1));
$('present').addEventListener('click',()=>present(!presenting));$('notes').addEventListener('click',notes);
$('full').addEventListener('click',fullscreen);$('print').addEventListener('click',print);$('export-html').addEventListener('click',exportHTML);
$('help').addEventListener('click',()=>toggleBox('help-box','help'));$('contents').addEventListener('click',()=>toggleBox('contents-box','contents'));
$('slide-select').addEventListener('change',()=>{go(Number($('slide-select').value));$('contents-box').hidden=true;$('contents').setAttribute('aria-expanded','false');$('contents').focus();});
document.querySelectorAll('[data-image]').forEach(button=>button.addEventListener('click',()=>{
  $('large-image').src=button.dataset.image;$('large-image').alt=button.querySelector('img').alt;$('image-dialog').showModal();
}));
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{
  activePrompt=button.dataset.prompt;$('prompt-title').textContent=promptNames[activePrompt];$('full-prompt').textContent=prompts[activePrompt];$('prompt-dialog').showModal();$('full-prompt').scrollTop=0;
}));
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}}));
$('copy-prompt').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(prompts[activePrompt]);toast('Teksts nokopēts.');}catch{toast('Tekstu vari iezīmēt logā vai lejupielādēt kā TXT.');}});
$('download-prompt').addEventListener('click',()=>download(new Blob([prompts[activePrompt]],{type:'text/plain;charset=utf-8'}),promptFiles[activePrompt]));
document.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]'))return;
  if(event.ctrlKey||event.metaKey||event.altKey||event.target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))return;
  if(event.key===' '&&event.target.closest('button,a'))return;
  if(['ArrowRight','PageDown',' '].includes(event.key)){event.preventDefault();go(current+1);}
  if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();go(current-1);}
  if(event.key==='Home'){event.preventDefault();go(0);}if(event.key==='End'){event.preventDefault();go(slides.length-1);}
  if(event.key.toLowerCase()==='p')present(!presenting);if(event.key.toLowerCase()==='n')notes();if(event.key.toLowerCase()==='f')fullscreen();
  if(event.key==='Escape'){present(false);['help-box','contents-box'].forEach(id=>$(id).hidden=true);['help','contents'].forEach(id=>$(id).setAttribute('aria-expanded','false'));}
});
const resizeObserver=new ResizeObserver(fit);slides.forEach(s=>resizeObserver.observe(s.querySelector('.slide-frame')));
const observer=new IntersectionObserver(entries=>{
  if(!ready||presenting)return;
  const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
  if(visible){current=slides.indexOf(visible.target);sync();}
},{threshold:[.45,.65,.85]});slides.forEach(s=>observer.observe(s));
window.addEventListener('hashchange',()=>{const n=parseInt(location.hash.replace('#slide-',''),10)-1;if(Number.isInteger(n)&&n>=0&&n<slides.length)go(n);});
window.addEventListener('beforeprint',()=>slides.forEach(s=>s.removeAttribute('inert')));window.addEventListener('afterprint',sync);
window.addEventListener('pageshow',()=>{if(document.documentElement.hasAttribute('data-study-access'))requestAnimationFrame(fit);});
document.fonts.ready.then(()=>{fit();current=initial;sync();slides[current].scrollIntoView({block:'start',behavior:'instant'});requestAnimationFrame(()=>ready=true);});sync();
})();
