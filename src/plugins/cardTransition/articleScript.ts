import { BACK_ATTR, READER_CLASS, READER_STATE } from "../shared/readerBridge"
import { BACK_TTL, KEY, OPEN_TTL, PIC_KEY } from "./shared"

/**
 * Runs in the article page before its first frame (inline, so it is there when `pagereveal` fires,
 * before React). Plain ES2017, no imports: it is sent as text. Mirrors `arrivedFromCard` in shared.ts.
 *
 * - pagereveal: arriving from the list's open card → the hero and title take the shared names
 *   (html[data-lj-vt] in transition.css), so the browser morphs the card into them. Anything else:
 *   no transition (plain navigation). The card's picture (a small copy, PIC_KEY) sits under the hero
 *   until the hero's own picture has loaded, which then fades in over it (no blank box). The
 *   under-picture is used on any arrival from the card, morph or not (a browser that skips the
 *   morph still gets it), and stays a few seconds after the fade (Safari can paint late).
 * - pageswap: going back to that list → the same names, so the article shrinks into the card;
 *   the list then lays the card back into the stack. Any other way out: no transition.
 * - popstate onto an article that was read in the list (READER_STATE), after a reload: Next leaves
 *   that entry alone, so the page loads what the address says (not while the wave goes back: it does that).
 */
export const ARTICLE_SCRIPT = `(function(){
var K=${JSON.stringify(KEY)},PK=${JSON.stringify(PIC_KEY)},OPEN=${OPEN_TTL},BACK=${BACK_TTL},H=document.documentElement,link=false;
function p(u){try{return new URL(u,location.href).pathname.replace(/\\/+$/,"")||"/"}catch(e){return null}}
function rd(){try{return JSON.parse(sessionStorage.getItem(K)||"null")}catch(e){return null}}
function wr(h){try{sessionStorage.setItem(K,JSON.stringify(h))}catch(e){}}
function mine(h){return h&&typeof h.at==="number"&&Date.now()-h.at<OPEN&&p(h.to)===p(location.href)}
function seen(el){if(!el)return false;var r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.width>0}
function clear(){H.removeAttribute("data-lj-vt")}
function under(h){
  var c=null;try{c=JSON.parse(sessionStorage.getItem(PK)||"null")}catch(e){}
  if(!c||c.slug!==h.slug||typeof c.src!=="string"||/["\\\\\\n]/.test(c.src))return;
  var st=document.createElement("style");st.id="lj-under";
  st.textContent='#article-page [data-lj-hero]::before{content:"";position:absolute;inset:0;background:url("'+c.src+'") center/contain no-repeat'+(c.baked?'':';filter:var(--cr-duo)')+'}'
    +'#article-page [data-lj-hero] img{transition:opacity .6s cubic-bezier(.25,.1,.25,1)}html[data-lj-wait] #article-page [data-lj-hero] img{opacity:0}';
  document.head.appendChild(st);H.setAttribute("data-lj-wait","");
  var t0=Date.now(),end=function(){H.removeAttribute("data-lj-wait");setTimeout(function(){st.remove()},4000)};
  (function look(){
    var im=document.querySelector("#article-page [data-lj-hero] img");
    if(!im){if(document.readyState==="loading"&&Date.now()-t0<8000)return setTimeout(look,50);return end()}
    var ok=function(){(im.decode?im.decode():Promise.resolve()).catch(function(){}).then(function(){requestAnimationFrame(end)})};
    if(im.complete&&im.naturalWidth>0)ok();else{im.addEventListener("load",ok,{once:true});im.addEventListener("error",end,{once:true});setTimeout(end,8000)}
  })();
}
addEventListener("pagereveal",function(e){
  var vt=e.viewTransition;clear();link=false;
  var h=rd(),a=window.navigation&&navigation.activation,from=a&&a.from?a.from.url:(document.referrer||null);
  var t=a&&a.navigationType;
  var card=mine(h)&&(t?t==="push"||t==="replace":true)&&(!from||p(from)===p(h.list));
  if(card&&!document.getElementById("lj-under"))under(h);
  if(!vt)return;
  if(card){H.setAttribute("data-lj-vt","pic title");vt.finished.finally(clear)}
  else vt.skipTransition();
});
document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest("a[href],area[href]"))link=true},true);
addEventListener("pageswap",function(e){
  var vt=e.viewTransition;if(!vt)return;
  var h=rd(),a=e.activation,back=false;
  if(mine(h)){
    if(a&&a.entry)back=a.navigationType==="traverse"&&p(a.entry.url)===p(h.list);
    else back=!link;
  }
  link=false;
  if(!back){vt.skipTransition();return}
  var pic=seen(document.querySelector("#article-page [data-lj-hero]")),ti=seen(document.querySelector("#article-page .cr-title"));
  h.back=Date.now();h.pic=pic;h.title=ti;wr(h);
  var n=(pic?"pic ":"")+(ti?"title":"");if(n)H.setAttribute("data-lj-vt",n);
});
addEventListener("pageshow",function(e){if(e.persisted){clear();link=false}});
addEventListener("popstate",function(e){if(e.state===${JSON.stringify(READER_STATE)}&&!document.querySelector(".${READER_CLASS}")&&!H.hasAttribute("${BACK_ATTR}"))location.reload()});
})();`
