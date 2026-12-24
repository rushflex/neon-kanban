'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../assets/js/store.js');

const NOW = 1_700_000_000_000;

function sample() {
  let tasks = [];
  tasks = S.addTask(tasks, { id: 'a', title: 'Birinci görev', priority: 'high', status: 'todo', createdAt: NOW });
  tasks = S.addTask(tasks, { id: 'b', title: 'İkinci görev', note: 'Not var', priority: 'normal', status: 'todo', createdAt: NOW + 1 });
  tasks = S.addTask(tasks, { id: 'c', title: 'Üçüncü görev', priority: 'low', status: 'doing', createdAt: NOW + 2 });
  return tasks;
}

test('createTask alanları temizler ve varsayılanları uygular', () => {
  const task = S.createTask({ title: '  Merhaba   dünya  ', note: '  not  ' });
  assert.match(task.id, /^t-/);
  assert.equal(task.title, 'Merhaba dünya');
  assert.equal(task.note, 'not');
  assert.equal(task.priority, 'normal');
  assert.equal(task.status, 'todo');
  assert.equal(task.completedAt, null);
  assert.equal(typeof task.createdAt, 'number');

  const done = S.createTask({ title: 'Bitti', status: 'done', id: 'x' }, NOW);
  assert.equal(done.id, 'x');
  assert.equal(done.completedAt, NOW);
  assert.equal(done.createdAt, NOW);

  const fallback = S.createTask({ title: 'Tuhaf', priority: 'acil', status: 'bilinmiyor' }, NOW);
  assert.equal(fallback.priority, 'normal');
  assert.equal(fallback.status, 'todo');
});

test('createTask boş başlığı reddeder ve uzun alanları kırpar', () => {
  assert.throws(() => S.createTask({ title: '   ' }), TypeError);
  assert.throws(() => S.createTask({}), TypeError);
  const long = S.createTask({ title: 'a'.repeat(200), note: 'n'.repeat(400) });
  assert.equal(long.title.length, S.TITLE_MAX);
  assert.equal(long.note.length, S.NOTE_MAX);
});

test('addTask diziyi değiştirmeden yeni görev ekler', () => {
  const before = sample();
  const after = S.addTask(before, { title: 'Dördüncü', priority: 'high' });
  assert.equal(before.length, 3);
  assert.equal(after.length, 4);
  assert.equal(after[3].title, 'Dördüncü');
  assert.equal(after[3].priority, 'high');
  assert.notEqual(after, before);
});

test('addTask farklı kimlikler üretir', () => {
  let tasks = [];
  for (let i = 0; i < 30; i++) tasks = S.addTask(tasks, { title: 'Görev ' + i });
  assert.equal(new Set(tasks.map((t) => t.id)).size, 30);
});

test('updateTask başlık, not ve önceliği günceller', () => {
  const tasks = sample();
  const next = S.updateTask(tasks, 'b', { title: '  Yeni başlık ', note: 'Yeni not', priority: 'high' });
  const b = next.find((t) => t.id === 'b');
  assert.equal(b.title, 'Yeni başlık');
  assert.equal(b.note, 'Yeni not');
  assert.equal(b.priority, 'high');
  assert.equal(tasks[1].title, 'İkinci görev');
  // Bilinmeyen kimlik ve geçersiz öncelik zararsız
  assert.deepEqual(S.updateTask(tasks, 'yok', { title: 'X' }), tasks);
  assert.equal(S.updateTask(tasks, 'a', { priority: 'acil' })[0].priority, 'high');
  // Boş başlık reddedilir
  assert.throws(() => S.updateTask(tasks, 'a', { title: '  ' }), TypeError);
  // Not temizlenebilir
  assert.equal(S.updateTask(tasks, 'b', { note: '' })[1].note, '');
});

test('removeTask görevi siler, diziyi değiştirmez', () => {
  const tasks = sample();
  const next = S.removeTask(tasks, 'b');
  assert.deepEqual(next.map((t) => t.id), ['a', 'c']);
  assert.equal(tasks.length, 3);
  assert.deepEqual(S.removeTask(tasks, 'yok').map((t) => t.id), ['a', 'b', 'c']);
});

test('moveTask sütun değiştirir ve hedef sütunun sonuna ekler', () => {
  const tasks = sample();
  const next = S.moveTask(tasks, 'a', 'doing');
  const a = next.find((t) => t.id === 'a');
  assert.equal(a.status, 'doing');
  assert.equal(a.completedAt, null);
  // doing sütunu: c, a
  assert.deepEqual(next.filter((t) => t.status === 'doing').map((t) => t.id), ['c', 'a']);
  // orijinal dizi değişmedi
  assert.equal(tasks[0].status, 'todo');
});

test('moveTask beforeId ile hedef sütunda istenen konuma girer', () => {
  const tasks = sample();
  const next = S.moveTask(tasks, 'b', 'todo', 'a');
  assert.deepEqual(next.filter((t) => t.status === 'todo').map((t) => t.id), ['b', 'a']);
  // aynı sütun içinde yeniden sıralama
  const reordered = S.moveTask(next, 'a', 'todo', 'b');
  assert.deepEqual(reordered.filter((t) => t.status === 'todo').map((t) => t.id), ['a', 'b']);
  // başka sütundaki beforeId yok sayılır → hedef sütunun sonu
  const ignored = S.moveTask(tasks, 'a', 'doing', 'b');
  assert.deepEqual(ignored.filter((t) => t.status === 'doing').map((t) => t.id), ['c', 'a']);
  // kendini referans vermek zararsız
  const self = S.moveTask(tasks, 'a', 'todo', 'a');
  assert.deepEqual(self.filter((t) => t.status === 'todo').map((t) => t.id), ['b', 'a']);
});

test('moveTask tamamlanan sütununa girerken completedAt atar, çıkarken temizler', () => {
  const tasks = sample();
  const done = S.moveTask(tasks, 'a', 'done');
  const a = done.find((t) => t.id === 'a');
  assert.equal(typeof a.completedAt, 'number');
  assert.ok(a.completedAt > 0);
  const back = S.moveTask(done, 'a', 'todo');
  const aBack = back.find((t) => t.id === 'a');
  assert.equal(aBack.completedAt, null);
  // zaten done olan görevde tekrar taşıma completedAt'i değiştirmez
  const again = S.moveTask(done, 'a', 'done', 'a');
  assert.equal(again.find((t) => t.id === 'a').completedAt, a.completedAt);
});

test('moveTask geçersiz durumda hata fırlatır, bilinmeyen kimlikte kopya döndürür', () => {
  const tasks = sample();
  assert.throws(() => S.moveTask(tasks, 'a', 'arsiv'), TypeError);
  const same = S.moveTask(tasks, 'yok', 'doing');
  assert.deepEqual(same, tasks);
  assert.notEqual(same, tasks);
});

test('restoreTask görevi eski konumuna geri koyar', () => {
  const tasks = sample();
  const removed = tasks[1];
  const afterDelete = S.removeTask(tasks, 'b');
  const restored = S.restoreTask(afterDelete, removed, 1);
  assert.deepEqual(restored.map((t) => t.id), ['a', 'b', 'c']);
  // Zaten var olan görev tekrar eklenmez, taşınır
  const moved = S.restoreTask(restored, removed, 0);
  assert.equal(moved.filter((t) => t.id === 'b').length, 1);
  assert.deepEqual(moved.map((t) => t.id), ['b', 'a', 'c']);
  // Sınır dışı indeksler güvenli
  assert.equal(S.restoreTask(afterDelete, removed, 999).at(-1).id, 'b');
  assert.equal(S.restoreTask(afterDelete, removed, -5)[0].id, 'b');
});

test('removeCompleted tamamlananları kaldırır ve listesini döndürür', () => {
  let tasks = sample();
  tasks = S.moveTask(tasks, 'a', 'done');
  const result = S.removeCompleted(tasks);
  assert.deepEqual(result.tasks.map((t) => t.id), ['b', 'c']);
  assert.equal(result.removed.length, 1);
  assert.equal(result.removed[0].task.id, 'a');
  assert.equal(result.removed[0].index, 2); // a, done sütununun sonuna taşınmıştı
  assert.equal(tasks.length, 3);

  const none = S.removeCompleted(sample());
  assert.equal(none.removed.length, 0);
  assert.equal(none.tasks.length, 3);
});

test('filterTasks arama ve öncelik filtresini birlikte uygular', () => {
  const tasks = sample();
  assert.deepEqual(S.filterTasks(tasks, {}).map((t) => t.id), ['a', 'b', 'c']);
  assert.deepEqual(S.filterTasks(tasks, { query: 'İKİNCİ' }).map((t) => t.id), ['b']);
  assert.deepEqual(S.filterTasks(tasks, { query: 'ikinci' }).map((t) => t.id), ['b']);
  assert.deepEqual(S.filterTasks(tasks, { query: 'not' }).map((t) => t.id), ['b']);
  assert.deepEqual(S.filterTasks(tasks, { priority: 'high' }).map((t) => t.id), ['a']);
  assert.deepEqual(S.filterTasks(tasks, { priority: 'high', query: 'üçüncü' }), []);
  assert.deepEqual(S.filterTasks(tasks, { priority: 'all', query: '' }).length, 3);
  assert.equal(S.hasActiveFilters({}), false);
  assert.equal(S.hasActiveFilters({ query: '  ' }), false);
  assert.equal(S.hasActiveFilters({ query: 'x' }), true);
  assert.equal(S.hasActiveFilters({ priority: 'low' }), true);
});

test('Türkçe büyük/küçük harf duyarsız arama', () => {
  const tasks = S.addTask([], { id: 'tr', title: 'Işık hızında İLERLEME', note: 'GÜNEŞ doğuyor' });
  assert.deepEqual(S.filterTasks(tasks, { query: 'ilerleme' }).map((t) => t.id), ['tr']);
  assert.deepEqual(S.filterTasks(tasks, { query: 'güneş' }).map((t) => t.id), ['tr']);
  assert.deepEqual(S.filterTasks(tasks, { query: 'IŞIK' }).map((t) => t.id), ['tr']);
});

test('countByStatus ve getProgress doğru hesaplar', () => {
  const tasks = sample();
  assert.deepEqual(S.countByStatus(tasks), { todo: 2, doing: 1, done: 0 });
  assert.deepEqual(S.getProgress(tasks), { total: 3, done: 0, percent: 0 });

  const withDone = S.moveTask(tasks, 'a', 'done');
  assert.deepEqual(S.countByStatus(withDone), { todo: 1, doing: 1, done: 1 });
  assert.deepEqual(S.getProgress(withDone), { total: 3, done: 1, percent: 33 });

  assert.deepEqual(S.getProgress([]), { total: 0, done: 0, percent: 0 });
  const allDone = S.moveTask(S.moveTask(withDone, 'b', 'done'), 'c', 'done');
  assert.equal(S.getProgress(allDone).percent, 100);
});

test('parseTasks geçersiz JSON ve bozuk kayıtları güvenle işler', () => {
  assert.equal(S.parseTasks(''), null);
  assert.equal(S.parseTasks('   '), null);
  assert.equal(S.parseTasks('{bozuk'), null);
  assert.equal(S.parseTasks('{"a":1}'), null);
  assert.equal(S.parseTasks('null'), null);

  const parsed = S.parseTasks(JSON.stringify([
    { id: 'x', title: ' Geçerli ', status: 'done', priority: 'high', createdAt: NOW, completedAt: NOW + 5, note: 'n' },
    { title: 'Kimliksiz', status: 'tuhaf', priority: 'acil' },
    { title: '   ' },
    null,
    'metin',
    { id: 'x', title: 'Çift kimlik', createdAt: NOW }
  ]), NOW);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].title, 'Geçerli');
  assert.equal(parsed[0].completedAt, NOW + 5);
  assert.equal(parsed[1].status, 'todo');
  assert.equal(parsed[1].priority, 'normal');
  assert.equal(parsed[1].completedAt, null);
  assert.notEqual(parsed[2].id, 'x');
  assert.equal(new Set(parsed.map((t) => t.id)).size, 3);

  const doneNoTime = S.parseTasks(JSON.stringify([{ id: 'd', title: 'Bitti', status: 'done', createdAt: NOW }]), NOW + 99);
  assert.equal(doneNoTime[0].completedAt, NOW);
  assert.deepEqual(S.parseTasks(S.serializeTasks(sample())).map((t) => t.id), ['a', 'b', 'c']);
});

test('seedTasks geçerli, benzersiz ve üç sütunu da kapsayan görevler üretir', () => {
  const seeds = S.seedTasks(NOW);
  assert.ok(seeds.length >= 5);
  assert.equal(new Set(seeds.map((t) => t.id)).size, seeds.length);
  seeds.forEach((task) => {
    assert.ok(S.isValidStatus(task.status));
    assert.ok(S.isValidPriority(task.priority));
    assert.ok(task.title.length > 0 && task.title.length <= S.TITLE_MAX);
    assert.equal(task.status === 'done', typeof task.completedAt === 'number');
  });
  const counts = S.countByStatus(seeds);
  assert.ok(counts.todo > 0 && counts.doing > 0 && counts.done > 0);
  assert.deepEqual(S.seedTasks(NOW), seeds);
});
