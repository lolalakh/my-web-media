(() => {
'use strict';
const $ = id => document.getElementById(id);
const state = { all: [], filtered: [], type: 'all', query: '', sort: 'newest', shown: 30, current: -1, accessVersion: null, pinMode: 'verify' };
const els = {
  gate:$('accessGate'), app:$('app'), accessForm:$('accessForm'), accessCode:$('accessCode'), gateError:$('gateError'), gateMessage:$('gateMessage'),
  gallery:$('gallery'), status:$('status'), search:$('searchInput'), sort:$('sortSelect'), reload:$('reloadBtn'),
  videoCount:$('videoCount'), pictureCount:$('pictureCount'), totalCount:$('totalCount'), loadMore:$('loadMoreBtn'),
  viewer:$('viewer'), stage:$('viewerStage'), title:$('viewerTitle'), download:$('downloadItem'),
  pinDialog:$('pinDialog'), pinForm:$('pinForm'), pinInput:$('pinInput'), pinTitle:$('pinTitle'), pinDescription:$('pinDescription'), pinError:$('pinError')
};
const sha256 = async value => {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
};
const safePath = path => {
  if (typeof path !== 'string' || !path.trim()) return null;
  const clean = path.trim().replace(/^\/+/, '');
  if (clean.split('/').includes('..')) return null;
  return clean;
};
async function verifyAccess(code) {
  const response = await fetch(`data/access.json?t=${Date.now()}`, {cache:'no-store'});
  if (!response.ok) throw new Error('Cannot load data/access.json. Check that the website files are uploaded.');
  const config = await response.json();
  if (!config.code_sha256 || !Number.isInteger(config.version)) throw new Error('Access configuration is invalid.');
  const valid = (await sha256(code)) === config.code_sha256;
  if (!valid) return {valid:false, config};
  state.accessVersion = config.version;
  localStorage.setItem('gallery_access_version', String(config.version));
  sessionStorage.setItem('gallery_unlocked', 'yes');
  return {valid:true, config};
}
async function checkSavedSession() {
  // Recheck the server-side config version on every page load. A changed version forces code entry.
  if (sessionStorage.getItem('gallery_unlocked') !== 'yes') return false;
  try {
    const r = await fetch(`data/access.json?t=${Date.now()}`, {cache:'no-store'});
    if (!r.ok) return false;
    const config = await r.json();
    if (String(config.version) !== localStorage.getItem('gallery_access_version')) {
      sessionStorage.removeItem('gallery_unlocked');
      return false;
    }
    state.accessVersion = config.version;
    return true;
  } catch (_) { return false; }
}
function showApp() { els.gate.classList.add('hidden'); els.app.classList.remove('hidden'); loadMedia(); }
els.accessForm.addEventListener('submit', async e => {
  e.preventDefault(); els.gateError.textContent = 'Checking…';
  try {
    const result = await verifyAccess(els.accessCode.value);
    if (!result.valid) { els.gateError.textContent = 'Incorrect access code. Try again.'; els.accessCode.select(); return; }
    els.gateMessage.textContent = result.config.message || 'Access granted.';
    els.gateError.textContent = ''; showApp();
  } catch(err) { els.gateError.textContent = err.message; }
});
async function loadManifest(path, type) {
  const response = await fetch(`${path}?t=${Date.now()}`, {cache:'no-store'});
  if (!response.ok) throw new Error(`Could not load ${path}`);
  const data = await response.json();
  const items = Array.isArray(data) ? data : data.items;
  if (!Array.isArray(items)) throw new Error(`${path} must contain an "items" array.`);
  return items.map((item, index) => {
    const src = safePath(item.src || item.url);
    if (!src) return null;
    const date = item.date || item.createdAt || '';
    return {
      id: `${type}-${index}-${src}`, type, src,
      title: String(item.title || src.split('/').pop()),
      date: date && !Number.isNaN(Date.parse(date)) ? new Date(date).getTime() : 0,
      dateLabel: date || 'Date not set',
      thumbnail: safePath(item.thumbnail) || (type === 'pictures' ? src : ''),
    };
  }).filter(Boolean);
}
async function loadMedia() {
  els.status.textContent = 'Loading pictures and videos…';
  els.gallery.replaceChildren(); els.loadMore.classList.add('hidden');
  try {
    const [videos, pictures] = await Promise.all([
      loadManifest('data/videos/media.json','videos'),
      loadManifest('data/pictures/media.json','pictures')
    ]);
    state.all = [...videos,...pictures];
    els.videoCount.textContent = videos.length;
    els.pictureCount.textContent = pictures.length;
    els.totalCount.textContent = state.all.length;
    applyFilters();
    els.status.textContent = state.all.length ? `${state.all.length} items available` : 'No media yet. Add files and update the two media.json manifests.';
  } catch(err) {
    els.status.textContent = `${err.message}. Check the data folder and JSON format.`;
    els.gallery.innerHTML = '<div class="empty">Gallery could not load. See the message above.</div>';
  }
}
function applyFilters() {
  const q = state.query.toLowerCase();
  state.filtered = state.all.filter(item =>
    (state.type === 'all' || item.type === state.type) &&
    (!q || `${item.title} ${item.src} ${item.dateLabel}`.toLowerCase().includes(q))
  );
  state.filtered.sort((a,b) => state.sort === 'name'
    ? a.title.localeCompare(b.title)
    : state.sort === 'oldest' ? a.date-b.date : b.date-a.date);
  state.shown = 30; render();
}
function render() {
  els.gallery.replaceChildren();
  const visible = state.filtered.slice(0,state.shown);
  if (!visible.length) {
    els.gallery.innerHTML = '<div class="empty">No matching media found.</div>';
  } else {
    const fragment = document.createDocumentFragment();
    visible.forEach((item,index) => {
      const button = document.createElement('button');
      button.className = 'media-card'; button.type = 'button';
      button.setAttribute('aria-label',`Open ${item.type}: ${item.title}`);
      if (item.type === 'pictures' && item.thumbnail) {
        const img = document.createElement('img'); img.loading='lazy'; img.alt=item.title; img.src=item.thumbnail;
        img.onerror=()=>{img.remove();};
        button.append(img);
      } else {
        const fallback=document.createElement('span'); fallback.className='fallback'; fallback.textContent=item.type==='videos'?'▶':'♡'; button.append(fallback);
      }
      const chip=document.createElement('span'); chip.className='type-chip'; chip.textContent=item.type==='videos'?'VIDEO':'PHOTO';
      const shade=document.createElement('span'); shade.className='shade'; shade.textContent=`${item.title} · ${item.dateLabel}`;
      button.append(chip,shade); button.addEventListener('click',()=>openViewer(state.filtered.indexOf(item)));
      fragment.append(button);
    });
    els.gallery.append(fragment);
  }
  els.loadMore.classList.toggle('hidden',state.shown>=state.filtered.length);
}
function openViewer(index) {
  if(index<0 || index>=state.filtered.length) return;
  state.current=index; const item=state.filtered[index];
  els.stage.replaceChildren();
  let media;
  if(item.type==='videos') {
    media=document.createElement('video'); media.controls=true; media.autoplay=true; media.playsInline=true; media.preload='metadata';
  } else {
    media=document.createElement('img'); media.alt=item.title;
  }
  media.src=item.src; els.stage.append(media);
  els.title.textContent=`${item.title} · ${item.dateLabel}`;
  els.download.href=item.src; els.download.download=item.title;
  els.viewer.classList.remove('hidden');
  history.pushState({galleryViewer:true},'','#media');
}
function closeViewer() {
  if(!els.viewer.classList.contains('hidden')) {
    const media=els.stage.querySelector('video'); if(media) media.pause();
    els.viewer.classList.add('hidden'); els.stage.replaceChildren(); state.current=-1;
    if(location.hash==='#media') history.back();
  }
}
function moveViewer(step) {
  if(!state.filtered.length) return;
  openViewer((state.current+step+state.filtered.length)%state.filtered.length);
}
$('closeViewer').addEventListener('click',closeViewer);
$('previousItem').addEventListener('click',()=>moveViewer(-1));
$('nextItem').addEventListener('click',()=>moveViewer(1));
window.addEventListener('popstate',()=>{if(!els.viewer.classList.contains('hidden')){els.viewer.classList.add('hidden');els.stage.replaceChildren();state.current=-1;}});
window.addEventListener('keydown',e=>{
  if(els.viewer.classList.contains('hidden')) return;
  if(e.key==='Escape') closeViewer(); if(e.key==='ArrowLeft') moveViewer(-1); if(e.key==='ArrowRight') moveViewer(1);
});
document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>{
  document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
  button.classList.add('active'); state.type=button.dataset.type; applyFilters();
}));
els.search.addEventListener('input',e=>{state.query=e.target.value;applyFilters();});
els.sort.addEventListener('change',e=>{state.sort=e.target.value;applyFilters();});
els.reload.addEventListener('click',loadMedia);
els.loadMore.addEventListener('click',()=>{state.shown+=30;render();});

// Optional local PIN: a convenience lock for this browser/device, not a replacement for server authentication.
function openPinDialog(mode) {
  state.pinMode=mode; els.pinInput.value=''; els.pinError.textContent='';
  const hasPin=!!localStorage.getItem('gallery_pin_hash');
  els.pinTitle.textContent=mode==='set'?'Set a gallery PIN':'Enter your gallery PIN';
  els.pinDescription.textContent=mode==='set'?'Create a 4–12 digit PIN for this device.':'The gallery is locked on this device.';
  if(mode==='set' && hasPin) els.pinTitle.textContent='Change gallery PIN';
  els.pinDialog.classList.remove('hidden'); els.pinInput.focus();
}
$('pinLockBtn').addEventListener('click',()=>{
  if(localStorage.getItem('gallery_pin_hash')) lockGallery();
  else openPinDialog('set');
});
function lockGallery() {
  sessionStorage.setItem('gallery_pin_locked','yes'); els.app.classList.add('hidden');
  openPinDialog('verify');
}
els.pinForm.addEventListener('submit',async e=>{
  e.preventDefault(); const pin=els.pinInput.value;
  if(!/^\d{4,12}$/.test(pin)){els.pinError.textContent='Use 4–12 digits.';return;}
  const hash=await sha256(pin);
  if(state.pinMode==='set') {
    localStorage.setItem('gallery_pin_hash',hash); els.pinDialog.classList.add('hidden'); els.app.classList.remove('hidden');
    $('pinLockBtn').title='Lock with PIN';
  } else if(hash===localStorage.getItem('gallery_pin_hash')) {
    els.pinDialog.classList.add('hidden'); els.app.classList.remove('hidden'); sessionStorage.removeItem('gallery_pin_locked');
  } else { els.pinError.textContent='Incorrect PIN.'; els.pinInput.select(); }
});
$('cancelPin').addEventListener('click',()=>{
  if(state.pinMode==='verify' && sessionStorage.getItem('gallery_pin_locked')==='yes') return;
  els.pinDialog.classList.add('hidden');
});
$('themeBtn').addEventListener('click',()=>{
  const dark=!document.documentElement.classList.contains('dark');
  document.documentElement.classList.toggle('dark',dark); localStorage.setItem('gallery_theme',dark?'dark':'light');
});
if(localStorage.getItem('gallery_theme')==='dark') document.documentElement.classList.add('dark');

// Detect an administrator's access-code version change while the gallery is open.
setInterval(async () => {
  if (els.app.classList.contains('hidden') || state.accessVersion === null) return;
  try {
    const response = await fetch(`data/access.json?t=${Date.now()}`, {cache:'no-store'});
    if (!response.ok) return;
    const latest = await response.json();
    if (latest.version !== state.accessVersion) {
      sessionStorage.removeItem('gallery_unlocked');
      sessionStorage.removeItem('gallery_pin_locked');
      els.app.classList.add('hidden');
      els.gate.classList.remove('hidden');
      els.accessCode.value = '';
      els.gateMessage.textContent = 'The access code was updated. Enter the new code to continue.';
      els.gateError.textContent = '';
      state.accessVersion = null;
    }
  } catch (_) { /* Retry on the next check; keep already-loaded gallery available. */ }
}, 30000);

(async()=>{
  if(await checkSavedSession()) {
    if(sessionStorage.getItem('gallery_pin_locked')==='yes' && localStorage.getItem('gallery_pin_hash')) openPinDialog('verify');
    else showApp();
  } else {
    sessionStorage.removeItem('gallery_unlocked'); els.gate.classList.remove('hidden');
  }
})();
})();
