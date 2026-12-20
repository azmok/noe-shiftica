import { BACK_TTL, KEY, OPEN_TTL } from "./shared"

/**
 * Runs in the article page before its first frame (inline, so it is there when `pagereveal` fires,
 * before React). Plain ES2017, no imports: it is sent as text. Mirrors `arrivedFromCard` in shared.ts.
 *
 * - pagereveal: arriving from the list's open card → the hero and title take the shared names
 *   (html[data-lj-vt] in transition.css), so the browser morphs the card into them. Anything else:
 *   no transition (plain navigation).
 * - pageswap: going back to that list → the same names, so the article shrinks into the card;
 *   the list then lays the card back into the stack. Any other way out: no transition.
 */
export const ARTICLE_SCRIPT = `(function(){
var K=${JSON.stringify(KEY)},OPEN=${OPEN_TTL},BACK=${BACK_TTL},H=document.documentElement,link=false;
function p(u){try{return new URL(u,location.href).pathname.replace(/\\/+$/,"")||"/"}catch(e){return null}}
function rd(){try{return JSON.parse(sessionStorage.getItem(K)||"null")}catch(e){return null}}
function wr(h){try{sessionStorage.setItem(K,JSON.stringify(h))}catch(e){}}
function mine(h){return h&&typeof h.at==="number"&&Date.now()-h.at<OPEN&&p(h.to)===p(location.href)}
function seen(el){if(!el)return false;var r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.width>0}
function clear(){H.removeAttribute("data-lj-vt")}
addEventListener("pagereveal",function(e){
  var vt=e.viewTransition;clear();link=false;if(!vt)return;
  var h=rd(),a=window.navigation&&navigation.activation,from=a&&a.from?a.from.url:(document.referrer||null);
  var t=a&&a.navigationType;
  if(mine(h)&&(t?t==="push"||t==="replace":true)&&(!from||p(from)===p(h.list))){
    H.setAttribute("data-lj-vt","pic title");vt.finished.finally(clear);
  }else vt.skipTransition();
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
})();`
