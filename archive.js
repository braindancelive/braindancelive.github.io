'use strict';
const github = 'https://github.com/braindancelive/';
const api = 'https://api.github.com/';
const snapshot = [
  ['vicebnb','ViceBnB','Manage vacation rentals from your phone with Leonida Local.'],
  ['Moses-Courtesy-Ride','Moses Courtesy Ride','Find a fresh Sanchez by the tires after dropping off a car at Moses.'],
  ['vsif-vise-fork-larp','VISF for VISE (18+)','Native VISE adaptation of VISF for LARP, based on FrouDump’s port.']
];
const releases = {
  "vicebnb": {
    "tag": "v0.3.0",
    "files": [
      "https://github.com/braindancelive/vicebnb/releases/download/v0.3.0/ViceBnB-v0.3.0-runtime.zip"
    ]
  },
  "Moses-Courtesy-Ride": {
    "tag": "v1.0.0",
    "files": [
      "https://github.com/braindancelive/Moses-Courtesy-Ride/releases/download/v1.0.0/Moses-Courtesy-Ride-1.0.0.zip"
    ]
  },
  "vsif-vise-fork-larp": {
    "tag": "v0.1.25-native.5",
    "files": [
      "https://github.com/braindancelive/vsif-vise-fork-larp/releases/download/v0.1.25-native.5/VISF-Native-VISE-0.1.25-native.5.zip"
    ]
  }
};
const known = snapshot.map(([name,title,description]) => ({name,title,description,...releases[name]}));
const grid = document.querySelector('#mods');
const summary = document.querySelector('#summary');
const query = document.querySelector('#query');
let mods = known;
let state = 'Saved catalog';

function element(type, text, className) {
  const item = document.createElement(type);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function link(text, href) {
  const anchor = element('a',text);
  anchor.href = href;
  return anchor;
}
function render() {
  const term = query.value.trim().toLowerCase();
  const matches = mods.filter(m => [m.name,m.title,m.description,m.tag].join(' ').toLowerCase().includes(term));
  grid.replaceChildren();
  summary.textContent = matches.length + (matches.length === 1 ? ' mod' : ' mods') + ' · ' + state;
  if (!matches.length) grid.append(element('p',term ? 'No matches. Try another name.' : 'No public mods listed.'));
  for (const mod of matches) {
    const url = github + mod.name;
    const row = element('article');
    const info = element('div');
    const title = element('h3', mod.title);
    if (mod.tag) title.append(element('span',mod.tag,'tag'));
    info.append(title,element('p',mod.description));
    const links = element('div',null,'links');
    links.append(link('Source',url),link('Releases',url+'/releases'));
    for (const file of mod.files || []) {
      links.append(link(mod.files.length === 1 ? 'Download ZIP' : decodeURIComponent(file.split('/').pop()),file));
    }
    row.append(info,links);
    grid.append(row);
  }
}
async function get(path) {
  const response = await fetch(api+path,{signal:AbortSignal.timeout(6000)});
  if (!response.ok) throw Error(response.status);
  return response.json();
}
async function refresh() {
  const repos = [];
  for (let page=1; page<=10; page++) {
    const batch = await get('users/braindancelive/repos?per_page=100&page='+page);
    if (!Array.isArray(batch)) throw Error('Invalid catalog');
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const eligible = repos.filter(r => !r.fork && !r.archived && r.topics?.includes('braindance-mod'));
  eligible.sort((a,b) => Number(b.name === 'vicebnb') - Number(a.name === 'vicebnb') || a.name.localeCompare(b.name));
  const next = await Promise.all(eligible.map(async r => {
    const prior = known.find(m => m.name === r.name);
    const mod = prior ? {...prior} : {name:r.name,title:r.name,description:r.description};
    try {
      const release = await get('repos/braindancelive/'+r.name+'/releases/latest');
      const files = release.assets.map(a => a.browser_download_url)
        .filter(url => url.startsWith(github+r.name+'/releases/download/') && /\.zip$/i.test(url));
      return {...mod,tag:release.tag_name,files};
    } catch { return {...mod,partial:true}; }
  }));
  mods = next;
  state = next.some(m => m.partial) ? 'Some releases unverified' : 'Live archive';
  render();
}
query.disabled = false;
query.addEventListener('input',render);
render();
refresh().catch(() => { /* Keep the bundled catalog searchable. */ });
