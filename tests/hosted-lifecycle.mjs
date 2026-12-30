// Test-only browser journey. All writes use the verified disposable identity.
export async function lifecycle({services, id, pass, wait, fill, check}) {
  const {supabase: db, loadCloudPortfolio} = services;
  const byText = (root, name, partial = false) => [...root.querySelectorAll('button')].find(el =>
    !el.disabled && (partial ? el.innerText.trim().startsWith(name) : el.innerText.trim() === name));
  const click = async (name, root = document, partial = false) =>
    (await wait('UI ' + name, () => byText(root, name, partial))).click();
  const nav = async (name) => {
    const skip = byText(document, 'Skip for now');
    if (skip) skip.click();
    await click(name, document.querySelector('nav[aria-label="Primary"]') || document);
  };
  const form = async (title) => wait('form ' + title, () =>
    [...document.querySelectorAll('form')].find(f => f.querySelector('h2')?.textContent === title));
  const enter = (f, name, value) => fill(f.elements.namedItem(name), value);
  const submit = async (f) => {
    await new Promise(resolve => setTimeout(resolve, 80));
    f.requestSubmit();
  };
  const cloud = async (label, predicate) => wait(label, async () => {
    const data = (await loadCloudPortfolio(id))?.data;
    return data && predicate(data);
  });
  const card = (name) => [...document.querySelectorAll('article')].find(el => el.querySelector('strong')?.textContent === name);
  const confirmed = async (expected, action) => {
    const original = window.confirm;
    let seen = false;
    window.confirm = message => (seen = message === expected);
    try { await action(); check(seen); } finally { window.confirm = original; }
  };
  const bytes = async (path, file) => {
    check(path.startsWith(id + '/'));
    const {data, error} = await db.storage.from('documents').createSignedUrl(path, 60);
    check(!error && new URL(data.signedUrl).origin === db.supabaseUrl);
    const response = await fetch(data.signedUrl);
    check(response.ok);
    check(await response.text() === await file.text());
  };
  // Actual UI actions, including confirmation dialogs; persistence is observed independently.
  await nav('Properties');
  await click('Property');
  let f = await form('Add Property');
  enter(f,'name','QA Empty Property'); enter(f,'address','Synthetic lane'); enter(f,'city','Louisville');
  await submit(f);
  const empty = await cloud('empty property persisted', d => d.properties.find(p => p.name === 'QA Empty Property'));
  const emptyCard = await wait('empty property visible', () => card(empty.name));
  await confirmed('Delete this property? This cannot be undone.', () => emptyCard.querySelector('[aria-label="Delete property"]').click());
  await cloud('empty property deletion persisted', d => !d.properties.some(p => p.id === empty.id));
  pass('UI empty property deletion and cloud read-back');

  const main = await wait('duplex visible', () => card('QA Duplex'));
  await click('Open Passport', main);
  await click('Equipment & systems');
  await click('Equipment');
  f = await form('Add equipment'); enter(f,'name','QA furnace');
  await submit(f);
  const asset = await cloud('equipment persisted', d => d.assets?.find(a => a.name === 'QA furnace'));
  await click('Edit equipment'); f = await form('Edit equipment'); enter(f,'name','QA furnace edited');
  await submit(f);
  await cloud('equipment edit persisted', d => d.assets?.some(a => a.id === asset.id && a.name === 'QA furnace edited'));
  pass('UI equipment edit and cloud read-back');

  await click('Create task'); f = await form('New Task');
  enter(f,'title','QA recurring filter'); enter(f,'dueDate','2027-01-15');
  const repeat = f.elements.namedItem('repeat');
  const setSelect = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;
  setSelect.call(repeat,'1m'); repeat.dispatchEvent(new Event('change',{bubbles:true}));
  await submit(f);
  const task = await cloud('recurring task persisted', d => d.tasks.find(t => t.title === 'QA recurring filter' && t.assetId === asset.id && t.repeat === '1m'));
  await click('QA recurring filter',document,true);
  await click('Edit / reschedule'); f = await form('Edit Task'); enter(f,'dueDate','2027-02-15');
  await submit(f);
  await cloud('task reschedule persisted', d => d.tasks.some(t => t.id === task.id && t.dueDate === '2027-02-15' && t.repeat === '1m'));
  pass('UI recurring task reschedule and cloud read-back');
  await nav('Tasks');
  const taskList = await wait('task list', () => document.querySelector('[aria-label="Task list"]'));
  const deleteTask = await wait('pending task delete control', () => [...taskList.querySelectorAll('[aria-label="Delete task"]')].find(b => b.parentElement.parentElement.innerText.includes(task.title)));
  await confirmed('Delete this task? This cannot be undone.', () => deleteTask.click());
  await cloud('pending task cancellation persisted', d => !d.tasks.some(t => t.id === task.id));
  pass('UI pending task cancellation and cloud read-back');

  await nav('Properties');
  await click('Open Passport',await wait('duplex visible again',()=>card('QA Duplex')));
  await click('Equipment & systems'); await click('QA furnace edited',document,true);
  await click('Upload document'); f = await form('Upload Document');
  const attach = (form, file) => {
    const dt = new DataTransfer(); dt.items.add(file);
    const input = form.elements.namedItem('file');
    input.files = dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
    enter(form,'name','QA binary receipt');
  };
  const first = new File(['%PDF-1.4\n% synthetic original\n%%EOF'],'qa-original.pdf',{type:'application/pdf'});
  attach(f,first); await submit(f);
  const doc = await cloud('binary document persisted', d => d.docs.find(x=>x.name==='QA binary receipt' && x.assetId===asset.id && x.fileName===first.name && x.filePath));
  await bytes(doc.filePath,first);
  pass('UI binary upload and exact signed byte read-back');
  await click('QA binary receipt',document,true);
  // Exercise the actual download handler; capture the signed destination rather than
  // allowing the test harness to navigate away or attempting OS-level file saving.
  const anchorClick = HTMLAnchorElement.prototype.click;
  let signed;
  HTMLAnchorElement.prototype.click = function(){signed = this.href;};
  try {
    await click('Download');
    await wait('signed download destination',()=>signed);
    check(new URL(signed).origin === db.supabaseUrl);
    const response = await fetch(signed);
    const disposition = response.headers.get('content-disposition');
    check(response.ok && new URL(signed).searchParams.get('download') === first.name);
    if (disposition) check(disposition.includes(first.name));
    check(await response.text() === await first.text());
  } finally { HTMLAnchorElement.prototype.click = anchorClick; }
  pass('UI signed binary download and exact bytes');
  await click('Edit details'); f = await form('Edit Document');
  const second = new File(['%PDF-1.4\n% synthetic replacement\n%%EOF'],'qa-replacement.pdf',{type:'application/pdf'});
  attach(f,second); await submit(f);
  const replaced = await cloud('binary replacement persisted', d=>d.docs.find(x=>x.id===doc.id && x.fileName===second.name && x.filePath!==doc.filePath));
  await bytes(replaced.filePath,second);
  pass('UI binary replacement and exact signed byte read-back');
  await confirmed('Remove this record? The uploaded file will remain in private storage.',()=>click('Remove document record'));
  await cloud('document metadata removal persisted',d=>!d.docs.some(x=>x.id===doc.id));
  await bytes(doc.filePath,first); await bytes(replaced.filePath,second);
  pass('UI document removal with intended private file retention');
  await wait('equipment detail restored',()=>byText(document,'Edit equipment'));
  const manage = await wait('manage equipment',()=>[...document.querySelectorAll('summary')].find(s=>s.innerText==='Manage equipment'));
  manage.parentElement.open = true;
  await confirmed('Archive this equipment and keep its history?',()=>click('Archive equipment'));
  await cloud('equipment archive persisted',d=>d.assets?.some(a=>a.id===asset.id&&a.status==='Archived'));
  pass('UI equipment archive and retained cloud record');
}
