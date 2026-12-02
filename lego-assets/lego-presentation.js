'use strict';
(() => {
const $=id=>document.getElementById(id);
const slides=[...document.querySelectorAll('.slide-wrap')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let current=Math.max(0,Math.min(slides.length-1,parseInt(location.hash.replace('#slide-',''),10)-1||0));
const initial=current;
let presenting=false,ready=false;
let toastTimeout;
function fit(){slides.forEach(slide=>slide.querySelector('.canvas').style.setProperty('--slide-scale',slide.querySelector('.slide-frame').clientWidth/1600));}
function sync(){
  slides.forEach((slide,index)=>{slide.classList.toggle('active',index===current);slide.toggleAttribute('inert',presenting&&index!==current);});
  $('counter').textContent=`${String(current+1).padStart(2,'0')} / ${slides.length}`;
  $('progress').style.width=`${(current+1)/slides.length*100}%`;
  $('present').textContent=presenting?'Pārskats':'Prezentēt';
  $('present').setAttribute('aria-pressed',String(presenting));
  $('previous').disabled=current===0;$('next').disabled=current===slides.length-1;
  requestAnimationFrame(fit);
}
function go(index,scroll=true){
  current=Math.max(0,Math.min(slides.length-1,index));
  history.replaceState(history.state,'',`#slide-${current+1}`);
  sync();
  if(!presenting&&scroll)slides[current].scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});
}
function present(value){presenting=value;document.body.classList.toggle('presenting',value);sync();if(!value)requestAnimationFrame(()=>slides[current].scrollIntoView({block:'start',behavior:'instant'}));}
function notes(){const on=document.body.classList.toggle('notes-on');$('notes').setAttribute('aria-pressed',String(on));requestAnimationFrame(fit);}
function toast(message){clearTimeout(toastTimeout);$('toast').textContent=message;$('toast').hidden=false;toastTimeout=setTimeout(()=>$('toast').hidden=true,5500);}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else{present(true);await document.documentElement.requestFullscreen();}}catch{toast('Pilnekrānu vari ieslēgt arī ar pārlūka taustiņu F11.');}}
async function print(){
  $('print').disabled=true;
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img=>img.getAttribute('src')).map(img=>img.decode().catch(()=>{})));
    window.print();
  }catch{toast('Atver pārlūka drukas logu ar Ctrl+P un izvēlies Saglabāt kā PDF.');}
  finally{$('print').disabled=false;}
}
$('previous').addEventListener('click',()=>go(current-1));$('next').addEventListener('click',()=>go(current+1));
$('present').addEventListener('click',()=>present(!presenting));$('notes').addEventListener('click',notes);
$('full').addEventListener('click',fullscreen);$('print').addEventListener('click',print);
$('help').addEventListener('click',()=>{const box=$('help-box');box.hidden=!box.hidden;$('help').setAttribute('aria-expanded',String(!box.hidden));});
document.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||event.target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))return;
  if(event.key===' '&&event.target.closest('button,a'))return;
  if(['ArrowRight','PageDown',' '].includes(event.key)){event.preventDefault();go(current+1);}
  if(['ArrowLeft','PageUp'].includes(event.key)){event.preventDefault();go(current-1);}
  if(event.key==='Home'){event.preventDefault();go(0);}if(event.key==='End'){event.preventDefault();go(slides.length-1);}
  if(event.key.toLowerCase()==='p')present(!presenting);if(event.key.toLowerCase()==='n')notes();if(event.key.toLowerCase()==='f')fullscreen();
  if(event.key==='Escape'){present(false);$('help-box').hidden=true;$('help').setAttribute('aria-expanded','false');}
});
const resizeObserver=new ResizeObserver(fit);slides.forEach(slide=>resizeObserver.observe(slide.querySelector('.slide-frame')));
const observer=new IntersectionObserver(entries=>{if(!ready||presenting)return;const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(visible){current=slides.indexOf(visible.target);sync();}},{threshold:[.45,.65,.85]});slides.forEach(slide=>observer.observe(slide));
window.addEventListener('hashchange',()=>{const next=parseInt(location.hash.replace('#slide-',''),10)-1;if(Number.isInteger(next)&&next>=0&&next<slides.length)go(next);});
window.addEventListener('beforeprint',()=>slides.forEach(slide=>slide.removeAttribute('inert')));
window.addEventListener('afterprint',sync);
window.addEventListener('pageshow',()=>{if(document.documentElement.hasAttribute('data-study-access'))requestAnimationFrame(fit);});
document.fonts.ready.then(()=>{fit();current=initial;sync();slides[current].scrollIntoView({block:'start',behavior:'instant'});requestAnimationFrame(()=>ready=true);});sync();
})();
