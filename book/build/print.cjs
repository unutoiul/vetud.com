// Prints book/index.html and every guide it lists into one PDF (pass 1 of the book build; see build.py).
// Chrome headless shell from Playwright does the layout: CSS paged media in book.css, running heads per
// chapter, a cover page from book_cover.png, and two contents pages. Writes out/printed.pdf + out/manifest.json.
// The contents page numbers come from out/folios.json, which audit.py writes after the first print.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');

const source = path.join(__dirname, '..');
const config = __dirname;
const work = path.join(__dirname, 'out');
fs.mkdirSync(work, {recursive: true});
// The groups on the first contents page; the rest go on "Contents, continued".
const FIRST_PAGE_GROUPS = 3;
const chapters = {};
const hashes = {};
const digest = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
for (const file of fs.readdirSync(source).filter(f => /\.(html|png)$/i.test(f))) {
  const buffer = fs.readFileSync(path.join(source, file));
  hashes[file] = digest(buffer);
  if (file.endsWith('.html') && file !== 'ketamine.html') chapters[file] = buffer.toString('utf8');
}
const baseline = path.join(work, 'source-hashes.json');
if (!fs.existsSync(baseline)) fs.writeFileSync(baseline, JSON.stringify(hashes, null, 2));
if (JSON.stringify(hashes, null, 2) !== fs.readFileSync(baseline, 'utf8')) throw Error('Source files changed');

function compose(files, css, cover, folios, adjustments, split) {
  const parse = file => new DOMParser().parseFromString(files[file], 'text/html').querySelector('.page');
  const tag = (name, cls, str) => {
    const el = document.createElement(name);
    if (cls) el.className = cls;
    if (str) el.textContent = str;
    return el;
  };
  const clean = str => str.replace(/\s+/g, ' ').trim();
  function readBlocks(root) {
    const blockTags = new Set('H1 H2 H3 H4 P LI DT DD TH TD DIV SPAN'.split(' '));
    return [...root.querySelectorAll('*')].filter(el =>
      blockTags.has(el.tagName) && !el.querySelector('h1,h2,h3,h4,p,li,dt,dd,th,td,div') &&
      !el.closest('.directory')).map(el => ({t: el.tagName, s: clean(el.textContent)})).filter(x=>x.s);
  }
  document.documentElement.lang = 'en';
  document.title = 'Peptides — The Complete Guide';
  const style = tag('style', '', css);
  document.head.append(style);
  const jacket = tag('div');
  jacket.id = 'jacket';
  const picture = new Image();
  picture.src = cover;
  picture.alt = 'Peptides — The Complete Guide. Original book cover.';
  jacket.append(picture);
  document.body.replaceChildren(jacket);

  const idx = parse('index.html');
  idx.querySelector('a[href="ketamine.html"]')?.closest('li').remove();
  const groups = [];
  const originalIndexCover = idx.querySelector('.cover');
  const opening = [...originalIndexCover.children].map(el => clean(el.textContent));
  const closing = clean(idx.querySelector('footer').textContent);
  for (const heading of idx.querySelectorAll('h2')) {
    const entries = [...heading.nextElementSibling.querySelectorAll('li')].map(li => ({
      name: clean(li.querySelector('a').textContent),
      file: li.querySelector('a').getAttribute('href'),
      description: clean(li.querySelector('span').textContent)
    }));
    if (entries.length) groups.push({title: clean(heading.textContent), entries});
  }
  const directories = [tag('section', 'directory'), tag('section', 'directory')];
  directories[0].id = 'contents';
  directories[0].append(originalIndexCover);
  directories[1].id = 'contents-continued';
  directories[1].append(tag('div', 'dir-cont', 'Contents, continued'));
  for (let i=0; i<groups.length; i++) {
    const group = groups[i];
    const dir = directories[i < split ? 0 : 1];
    dir.append(tag('h2', '', group.title));
    const list = tag('ul');
    for (const entry of group.entries) {
      const key = entry.file.slice(0,-5);
      const row = tag('li');
      const link = tag('a');
      link.href = '#ch-' + key;
      link.append(tag('span','',entry.name), tag('span', 'description', entry.description),
        tag('span', 'folio', String(folios[key] || '–')));
      row.append(link); list.append(row);
    }
    dir.append(list);
  }
  directories[1].append(idx.querySelector('footer'));
  document.body.append(...directories);
  for (const group of groups) {
    for (const entry of group.entries) {
      const key = entry.file.slice(0,-5);
      const chapter = parse(entry.file);
      entry.title = clean(chapter.querySelector('h1').textContent);
      entry.blocks = readBlocks(chapter);
      entry.tables = chapter.querySelectorAll('table').length;
      chapter.id = 'ch-' + key;
      chapter.className = 'chapter';
      // Keep a CAS number on one line ("CAS 204656-20-2" otherwise breaks after its last hyphen).
      const meta = chapter.querySelector('.cover .meta');
      if (meta) meta.innerHTML = meta.innerHTML.replace(/CAS [\d-]+/g, m => '<span style="white-space:nowrap">' + m + '</span>');
      chapter.style.page = 'p-' + key;
      for (const table of chapter.querySelectorAll('table')) {
        if (table.rows[0].cells.length >= 6) table.classList.add('wide');
        if (table.rows.length <= 7 && table.textContent.length < 780) table.classList.add('short');
      }
      style.textContent += '\n@page p-' + key + ' { @top-right { content: ' +
        JSON.stringify(entry.name) + '; color: #536b70; font: 9pt Calibri, sans-serif; } }\n';
      if (adjustments[key]) chapter.classList.add('compact');
      if (adjustments[key] === 'extra') chapter.classList.add('closer');
      document.body.append(chapter);
    }
  }
  return {opening, closing, groups, split};
}

async function main() {
  // Playwright's Chrome headless shell (npx playwright install chromium-headless-shell); newest version wins.
  const browsers = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const shell = fs.existsSync(browsers) && fs.readdirSync(browsers)
    .filter(d => /^chromium_headless_shell-\d+$/.test(d)).sort((a, b) => a.split('-')[1] - b.split('-')[1]).pop();
  if (!shell) throw Error('Chrome headless shell not found in ' + browsers);
  const executable = path.join(browsers, shell, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  const chrome = spawn(executable, ['--remote-debugging-pipe','--disable-gpu','--disable-background-networking',
    '--no-first-run','--user-data-dir=' + path.join(work,'print-profile'), 'about:blank'],
    {stdio: ['ignore','ignore','pipe','pipe','pipe'], windowsHide: true});
  let serial = 0, partial = '';
  const pending = new Map();
  chrome.stderr.on('data', x => { const s = x.toString(); if (/FATAL|ERROR:.*sandbox/i.test(s)) process.stderr.write(s); });
  chrome.on('exit', (code,signal) => {
    for (const job of pending.values()) job.reject(Error('Browser exited: ' + code + ' ' + signal));
  });
  chrome.stdio[4].setEncoding('utf8');
  chrome.stdio[4].on('data', chunk => {
    partial += chunk;
    let end;
    while ((end = partial.indexOf('\0')) !== -1) {
      const msg = JSON.parse(partial.slice(0,end)); partial = partial.slice(end+1);
      const job = pending.get(msg.id);
      if (!job) continue;
      pending.delete(msg.id);
      if (msg.error) job.reject(Error(JSON.stringify(msg.error))); else job.resolve(msg.result);
    }
  });
  const call = (method, params={}, sessionId) => new Promise((resolve,reject) => {
    const id = ++serial;
    pending.set(id,{resolve,reject});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId}) + '\0');
  });
  try {
    const {targetInfos} = await call('Target.getTargets');
    const {sessionId} = await call('Target.attachToTarget',{targetId:targetInfos.find(t=>t.type==='page').targetId,flatten:true});
    const evaluate = async (expression) => {
      const result = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
      if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    const json = (dir, name) => fs.existsSync(path.join(dir,name)) ? JSON.parse(fs.readFileSync(path.join(dir,name))) : {};
    const data = [chapters, fs.readFileSync(path.join(config,'book.css'),'utf8'),
      'data:image/png;base64,' + fs.readFileSync(path.join(source,'book_cover.png')).toString('base64'),
      json(work,'folios.json'), json(config,'adjustments.json'), FIRST_PAGE_GROUPS];
    const manifest = await evaluate('(' + compose.toString() + ')(...' + JSON.stringify(data) + ')');
    await evaluate('Promise.all([document.fonts.ready, ...[...document.images].map(im=>im.decode())]).then(()=>true)');
    fs.writeFileSync(path.join(work,'manifest.json'), JSON.stringify(manifest));
    const pdf = await call('Page.printToPDF',{preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,
      generateTaggedPDF:true,generateDocumentOutline:true, transferMode:'ReturnAsBase64'},sessionId);
    fs.writeFileSync(path.join(work,'printed.pdf'),Buffer.from(pdf.data,'base64'));
    console.log('Printed ' + manifest.groups.flatMap(g=>g.entries).length + ' chapters.');
  } finally {
    chrome.kill();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
