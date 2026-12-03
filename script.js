 /* ================= HELPERS ================= */
var $=function(i){return document.getElementById(i)};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function load(){try{var v=JSON.parse(localStorage.getItem("snip_links")||"[]");return Array.isArray(v)?v:[]}catch(e){return []}}
function persist(){try{localStorage.setItem("snip_links",JSON.stringify(links))}catch(e){}}
function say(m){var t=$("toast");t.textContent=m;t.hidden=false;clearTimeout(say.t);say.t=setTimeout(function(){t.hidden=true},2000)}
function fmtDate(t){return new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}
var links=load();

/* ================= LOCAL SHORT LINKS =================
   Local links look like  yoursite.com/index.html?go=abc123  and redirect
   on this site. They are stored in this browser only. */
function base(){return /^https?:$/.test(location.protocol)?location.origin+location.pathname:location.href.split(/[?#]/)[0]}
function randCode(){var s="",a="abcdefghijkmnpqrstuvwxyz23456789";for(var i=0;i<6;i++)s+=a[Math.floor(Math.random()*a.length)];return s}
function findCode(c){return links.filter(function(l){return l.via==="local"&&l.code===c})[0]}
(function redirect(){
  var c=(new URLSearchParams(location.search)).get("go");if(!c)return;
  var l=findCode(c);
  if(l){l.clicks++;persist();location.replace(l.url)}
})();

/* ================= URL CHECK ================= */
function clean(raw){
  raw=String(raw||"").trim();if(!raw)return {err:"Please paste a link first."};
  if(/\s/.test(raw))return {err:"Links can’t contain spaces."};
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw))raw="https://"+raw;
  var u;try{u=new URL(raw)}catch(e){return {err:"That doesn’t look like a valid link."}}
  if(u.protocol!=="http:"&&u.protocol!=="https:")return {err:"Only http and https links are allowed."};
  if(u.hostname.indexOf(".")<0&&u.hostname!=="localhost")return {err:"That doesn’t look like a valid web address."};
  if(u.href.length>2000)return {err:"That link is too long."};
  return {url:u.href};
}

/* ================= SHORTEN ================= */
function showResult(l,note){
  $("result").hidden=false;$("short").href=l.short;$("short").textContent=l.short.replace(/^https?:\/\//,"");$("note").textContent=note||"";
  $("copy").textContent="Copy";
}
function publicShorten(url,alias){
  var ctl=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ctl)ctl.abort()},8000);
  var q="https://is.gd/create.php?format=json&url="+encodeURIComponent(url)+(alias?"&shorturl="+encodeURIComponent(alias):"");
  return fetch(q,ctl?{signal:ctl.signal}:{}).then(function(r){return r.json()}).then(function(d){clearTimeout(tm);return d});
}
function addLink(l){links.unshift(l);persist();render()}
$("form").addEventListener("submit",function(e){
  e.preventDefault();$("err").textContent="";
  var c=clean($("url").value);if(c.err)return $("err").textContent=c.err;
  var alias=$("alias").value.trim();
  if(alias&&!/^[A-Za-z0-9_-]{1,30}$/.test(alias))return $("err").textContent="Custom names can only use letters, numbers, - and _.";
  var dup=!alias&&links.filter(function(l){return l.url===c.url&&l.via==="public"})[0];
  if(dup){$("url").value=c.url;showResult(dup,"You’ve already shortened this link.");return}
  $("go").disabled=true;$("go").textContent="Shortening…";$("result").hidden=true;
  publicShorten(c.url,alias).then(function(d){
    if(d&&d.shorturl){
      var l={id:Date.now(),via:"public",url:c.url,short:d.shorturl,code:d.shorturl.split("/").pop(),clicks:0,created:Date.now()};
      addLink(l);showResult(l,"Public short link. It works for anyone, anywhere.");
    }else{
      $("err").textContent=(d&&d.errormessage)||"The shortening service couldn’t create that link."; 
    }
  }).catch(function(){
    /* service unreachable: make a local link instead */
    var code=alias||randCode();
    if(findCode(code)){$("err").textContent="That custom name is already used on this device.";return}
    var l={id:Date.now(),via:"local",url:c.url,short:base()+"?go="+code,code:code,clicks:0,created:Date.now()};
    addLink(l);showResult(l,"Couldn’t reach the public service, so this is a local link. It only works on this site and device.");
  }).then(function(){$("go").disabled=false;$("go").textContent="Shorten"});
});
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).then(function(){say("Copied!")},function(){say("Couldn’t copy")});
  var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");say("Copied!")}catch(e){say("Couldn’t copy")}a.remove();
}
$("copy").onclick=function(){copyText($("short").href);$("copy").textContent="Copied ✓"};

/* ================= MY LINKS ================= */
function render(){
  var q=$("search").value.trim().toLowerCase();
  var l=links.filter(function(x){return !q||(x.url+" "+x.short).toLowerCase().indexOf(q)>-1});
  $("list").innerHTML=l.length?l.map(function(x){
    return '<div class="lk"><div class="m"><a class="s" href="'+esc(x.short)+'" target="_blank" rel="noopener" data-open="'+x.id+'">'+esc(x.short.replace(/^https?:\/\//,""))+'</a><span class="tag'+(x.via==="local"?' l':'')+'">'+(x.via==="local"?"LOCAL":"PUBLIC")+'</span>'+
      '<div class="o" title="'+esc(x.url)+'">'+esc(x.url)+'</div><small>'+fmtDate(x.created)+' · '+(x.via==="local"?x.clicks+' click'+(x.clicks===1?'':'s'):'clicks not tracked')+'</small></div>'+
      '<div class="acts"><button class="btn sm alt" data-copy="'+x.id+'">Copy</button><button class="btn sm alt" data-del="'+x.id+'">Delete</button></div></div>';
  }).join(""):'<div class="empty">'+(q?"No links match your search.":"No links yet. Shorten your first one on the home page.")+'</div>';
  $("sTotal").textContent=links.length;
  $("sClicks").textContent=links.reduce(function(s,x){return s+(x.via==="local"?x.clicks:0)},0);
  $("sPub").textContent=links.filter(function(x){return x.via==="public"}).length;
}
function byId(id){return links.filter(function(l){return String(l.id)===String(id)})[0]}
$("list").addEventListener("click",function(e){
  var b=e.target.closest("[data-copy],[data-del],[data-open]");if(!b)return;
  if(b.dataset.copy){copyText(byId(b.dataset.copy).short)}
  if(b.dataset.del){if(!confirm("Delete this link from your list?"))return;links=links.filter(function(l){return String(l.id)!==b.dataset.del});persist();render()}
  if(b.dataset.open){var l=byId(b.dataset.open);if(l&&l.via==="local"){e.preventDefault();l.clicks++;persist();render();window.open(l.url,"_blank","noopener")}}
});
$("search").addEventListener("input",render);
$("csv").onclick=function(){
  if(!links.length)return say("No links to export yet");
  var rows=[["Short link","Original link","Type","Clicks (local only)","Created"]].concat(links.map(function(l){return [l.short,l.url,l.via,l.via==="local"?l.clicks:"",new Date(l.created).toISOString()]}));
  var t=rows.map(function(r){return r.map(function(c){c=String(c);return /[",\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(",")}).join("\n");
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/csv"}));a.download="my-links.csv";document.body.appendChild(a);a.click();a.remove();
};

/* ================= CONTACT ================= */
$("cs").onclick=function(){
  location.href="mailto:hello@snip.example?subject="+encodeURIComponent("Message from "+($("cn").value||"website"))+"&body="+encodeURIComponent($("ct").value);
};

/* ================= IMAGE FALLBACK ================= */
document.addEventListener("error",function(e){
  var im=e.target;if(im.tagName!=="IMG"||im.dataset.failed)return;im.dataset.failed=1;
  im.src="data:image/svg+xml;utf8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#e5e3fa"/><text x="200" y="175" font-size="90" text-anchor="middle">'+(im.dataset.e||"🔗")+'</text></svg>');
},true);

/* ================= HAMBURGER + ROUTING ================= */
var bg=$("bg"),nav=$("nav");
function closeNav(){nav.classList.remove("open");bg.classList.remove("open");bg.setAttribute("aria-expanded","false")}
bg.onclick=function(){var o=nav.classList.toggle("open");bg.classList.toggle("open",o);bg.setAttribute("aria-expanded",o)};
function route(){
  var p=(location.hash||"#home").slice(1);if(["home","links","about","contact"].indexOf(p)<0)p="home";
  document.body.dataset.page=p;document.querySelectorAll("nav.links a").forEach(function(a){a.classList.toggle("on",a.dataset.p===p)});
  closeNav();window.scrollTo(0,0);
}
window.addEventListener("hashchange",route);
$("yr").textContent=new Date().getFullYear();
render();route();