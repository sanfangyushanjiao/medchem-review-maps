(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('markmap-data').textContent);
  const list = [...data.markdown.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)].map(m => ({label:m[1],src:data.images[m[2]] || m[2]}));
  const gallery=document.getElementById('padgallery'), select=document.getElementById('padselect'), pic=document.getElementById('padpic');
  const status=document.createElement('span'); status.id='padstatus'; status.setAttribute('role','status');
  const original=document.createElement('a'); original.textContent='查看原图'; original.target='_blank'; original.rel='noopener';
  const save=document.createElement('button');save.textContent='缓存本章图片';
  gallery.querySelector('header').append(original,save,status);
  const cachePromise = 'caches' in window ? caches.open('medchem-images-v1').catch(()=>null) : Promise.resolve(null);
  const jobs=[], pending=new Map(), ready=new Map(); let active=0,current=0,serial=0;
  function pump(){
    while(active<2 && jobs.length){
      const job=jobs.shift(); active++;
      (async()=>{
        const cache=await cachePromise, url=new URL(job.src,location.href).href;
        let response=cache && await cache.match(url); const cached=!!response;
        if(!response){ response=await fetch(url); if(!response.ok)throw Error('HTTP '+response.status); if(cache)await cache.put(url,response.clone()).catch(()=>{}); }
        const value={url:URL.createObjectURL(await response.blob()),cached}; ready.set(job.src,value); job.resolve(value);
      })().catch(error=>{pending.delete(job.src);job.reject(error)}).finally(()=>{active--;pump()});
    }
  }
  function load(src,priority=false){
    if(ready.has(src))return Promise.resolve(ready.get(src));
    if(pending.has(src)){
      if(priority){const i=jobs.findIndex(j=>j.src===src);if(i>0)jobs.unshift(jobs.splice(i,1)[0]);}
      return pending.get(src);
    }
    const promise=new Promise((resolve,reject)=>{const job={src,resolve,reject};priority?jobs.unshift(job):jobs.push(job)});
    pending.set(src,promise);pump();return promise;
  }
  function preload(i){if(list[i])load(list[i].src).catch(()=>{});}
  async function show(i){
    if(!list.length)return;
    current=(i+list.length)%list.length; const id=++serial,item=list[current]; select.value=current;
    status.onclick=null;
    original.href=item.src.replace(/fast-v1\/(photo-\d+)\.webp$/,'$1.jpg');
    status.textContent='正在读取图片…';pic.style.opacity='.3';pic.alt=item.label;
    document.getElementById('padpicbox').scrollTop=0;
    try{
      const value=await load(item.src,true); if(id!==serial)return;
      pic.src=value.url;pic.style.opacity='1';status.textContent=value.cached?'已从本机缓存读取':'图片已就绪';
      preload(current+1);preload(current+2);preload(current-1);
    }catch(e){if(id===serial){pic.style.opacity='1';status.textContent='图片加载失败，请点此重试';status.onclick=()=>show(current);}}
  }
  list.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+' / '+list.length+' '+v.label;select.append(o)});
  document.getElementById('padimages').textContent='查看图片（'+list.length+'）';
  document.getElementById('padimages').onclick=()=>{gallery.hidden=false;show(current)};
  document.getElementById('padclose').onclick=()=>gallery.hidden=true;
  document.getElementById('padprev').onclick=()=>show(current-1);
  document.getElementById('padnext').onclick=()=>show(current+1);
  select.onchange=()=>show(+select.value);
  save.onclick=async()=>{
    save.disabled=true;let completed=0,failed=0;
    await Promise.all(list.map(async item=>{
      try{await load(item.src);}catch(e){failed++;}
      completed++;save.textContent='缓存 '+completed+' / '+list.length;
    }));
    save.textContent=failed?'部分失败，点此重试':'本章图片已缓存';save.disabled=!failed;
  };
  preload(0);preload(1);
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
