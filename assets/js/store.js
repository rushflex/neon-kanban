/* ==========================================================================
   Neon Kanban — durum yönetimi (saf fonksiyonlar)
   UMD · bağımlılık yok · tarayıcı + Node (test)
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KanbanStore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STATUSES = ['todo', 'doing', 'done'];
  var PRIORITIES = ['low', 'normal', 'high'];
  var STATUS_LABELS = { todo: 'Yapılacak', doing: 'Devam Ediyor', done: 'Tamamlandı' };
  var PRIORITY_LABELS = { low: 'Düşük', normal: 'Normal', high: 'Yüksek' };
  var TITLE_MAX = 80;
  var NOTE_MAX = 240;

  function isValidStatus(value) {
    return STATUSES.indexOf(value) !== -1;
  }

  function isValidPriority(value) {
    return PRIORITIES.indexOf(value) !== -1;
  }

  function makeId() {
    return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function cleanText(value, max) {
    return String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function cleanNote(value) {
    return String(value === null || value === undefined ? '' : value).trim().slice(0, NOTE_MAX);
  }

  /** Yeni görev nesnesi üretir; başlık boşsa hata fırlatır. */
  function createTask(input, now) {
    var data = input || {};
    var title = cleanText(data.title, TITLE_MAX);
    if (!title) throw new TypeError('Görev başlığı boş olamaz.');
    var status = isValidStatus(data.status) ? data.status : 'todo';
    var timestamp = Number.isFinite(now) ? now : Date.now();
    return {
      id: typeof data.id === 'string' && data.id ? data.id : makeId(),
      title: title,
      note: cleanNote(data.note),
      priority: isValidPriority(data.priority) ? data.priority : 'normal',
      status: status,
      createdAt: timestamp,
      completedAt: status === 'done' ? timestamp : null
    };
  }

  function findIndex(tasks, id) {
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === id) return i;
    }
    return -1;
  }

  /** Listeye yeni görev ekler (diziyi değiştirmez). */
  function addTask(tasks, input) {
    return (tasks || []).concat([createTask(input)]);
  }

  /** Görevin alanlarını günceller. Başlık boşaltılamaz. */
  function updateTask(tasks, id, patch) {
    var changes = patch || {};
    return (tasks || []).map(function (task) {
      if (task.id !== id) return task;
      var next = Object.assign({}, task);
      if (Object.prototype.hasOwnProperty.call(changes, 'title')) {
        var title = cleanText(changes.title, TITLE_MAX);
        if (!title) throw new TypeError('Görev başlığı boş olamaz.');
        next.title = title;
      }
      if (Object.prototype.hasOwnProperty.call(changes, 'note')) {
        next.note = cleanNote(changes.note);
      }
      if (Object.prototype.hasOwnProperty.call(changes, 'priority') && isValidPriority(changes.priority)) {
        next.priority = changes.priority;
      }
      return next;
    });
  }

  function removeTask(tasks, id) {
    return (tasks || []).filter(function (task) { return task.id !== id; });
  }

  /**
   * Görevi hedef sütuna taşır. beforeId verilirse (ve hedef sütundaysa) onun önüne,
   * aksi halde hedef sütunun sonuna yerleştirir. Tamamlanan sütununa girerken
   * completedAt atanır, çıkarken temizlenir.
   */
  function moveTask(tasks, id, toStatus, beforeId) {
    if (!isValidStatus(toStatus)) throw new TypeError('Geçersiz durum: ' + toStatus);
    var list = tasks || [];
    var index = findIndex(list, id);
    if (index === -1) return list.slice();

    var task = list[index];
    var rest = list.slice(0, index).concat(list.slice(index + 1));
    var moved = Object.assign({}, task, { status: toStatus });
    if (toStatus === 'done') {
      if (task.status !== 'done') moved.completedAt = Date.now();
    } else {
      moved.completedAt = null;
    }

    var insertAt = -1;
    if (beforeId && beforeId !== id) {
      var beforeIndex = findIndex(rest, beforeId);
      if (beforeIndex !== -1 && rest[beforeIndex].status === toStatus) insertAt = beforeIndex;
    }
    if (insertAt === -1) {
      var lastIndex = -1;
      for (var i = rest.length - 1; i >= 0; i--) {
        if (rest[i].status === toStatus) { lastIndex = i; break; }
      }
      insertAt = lastIndex === -1 ? rest.length : lastIndex + 1;
    }
    return rest.slice(0, insertAt).concat([moved], rest.slice(insertAt));
  }

  /** Silinen görevi eski konumuna geri koyar (geri al için). */
  function restoreTask(tasks, task, index) {
    var list = (tasks || []).slice();
    var existing = findIndex(list, task.id);
    if (existing !== -1) list.splice(existing, 1);
    var at = Number.isInteger(index) ? Math.max(0, Math.min(index, list.length)) : list.length;
    list.splice(at, 0, task);
    return list;
  }

  /** Tamamlanan görevleri kaldırır; kaldırılanları da döndürür. */
  function removeCompleted(tasks) {
    var kept = [];
    var removed = [];
    (tasks || []).forEach(function (task, index) {
      if (task.status === 'done') removed.push({ task: task, index: index });
      else kept.push(task);
    });
    return { tasks: kept, removed: removed };
  }

  /** Arama ve öncelik filtresi. query Türkçe büyük/küçük harf duyarsızdır. */
  function filterTasks(tasks, filters) {
    var options = filters || {};
    var query = String(options.query || '').trim().toLocaleLowerCase('tr');
    var priority = isValidPriority(options.priority) ? options.priority : 'all';
    return (tasks || []).filter(function (task) {
      if (priority !== 'all' && task.priority !== priority) return false;
      if (!query) return true;
      var haystack = (task.title + ' ' + task.note).toLocaleLowerCase('tr');
      return haystack.indexOf(query) !== -1;
    });
  }

  function countByStatus(tasks) {
    var counts = { todo: 0, doing: 0, done: 0 };
    (tasks || []).forEach(function (task) {
      if (isValidStatus(task.status)) counts[task.status] += 1;
    });
    return counts;
  }

  /** { total, done, percent } — percent 0..100 arası tam sayı. */
  function getProgress(tasks) {
    var list = tasks || [];
    var total = list.length;
    var done = list.filter(function (task) { return task.status === 'done'; }).length;
    return { total: total, done: done, percent: total ? Math.round((done / total) * 100) : 0 };
  }

  function hasActiveFilters(filters) {
    var options = filters || {};
    return !!String(options.query || '').trim() || isValidPriority(options.priority);
  }

  function parseTasks(json, now) {
    if (typeof json !== 'string' || !json.trim()) return null;
    var parsed;
    try {
      parsed = JSON.parse(json);
    } catch (err) {
      return null;
    }
    if (!Array.isArray(parsed)) return null;

    var timestamp = Number.isFinite(now) ? now : Date.now();
    var seen = {};
    var result = [];
    parsed.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      var title = cleanText(raw.title, TITLE_MAX);
      if (!title) return;
      var id = typeof raw.id === 'string' && raw.id ? raw.id : makeId();
      if (seen[id]) id = makeId();
      seen[id] = true;
      var status = isValidStatus(raw.status) ? raw.status : 'todo';
      var createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : timestamp;
      result.push({
        id: id,
        title: title,
        note: cleanNote(raw.note),
        priority: isValidPriority(raw.priority) ? raw.priority : 'normal',
        status: status,
        createdAt: createdAt,
        completedAt: status === 'done'
          ? (Number.isFinite(raw.completedAt) ? raw.completedAt : createdAt)
          : null
      });
    });
    return result;
  }

  function serializeTasks(tasks) {
    return JSON.stringify(tasks || []);
  }

  /** İlk açılışta panoyu dolduran örnek görevler. */
  function seedTasks(now) {
    var base = Number.isFinite(now) ? now : Date.now();
    var hour = 3600000;
    return [
      {
        id: 'seed-1',
        title: 'Corenya UI dokümantasyonunu gözden geçir',
        note: 'Yeni bileşen örneklerini ve Türkçe açıklamaları kontrol et.',
        priority: 'high',
        status: 'doing',
        createdAt: base - 5 * hour,
        completedAt: null
      },
      {
        id: 'seed-2',
        title: 'Portfolyo sitesine proje kartları ekle',
        note: '13 proje, filtreler ve canlı demo bağlantıları.',
        priority: 'normal',
        status: 'todo',
        createdAt: base - 4 * hour,
        completedAt: null
      },
      {
        id: 'seed-3',
        title: 'Corenya Gradient testlerini çalıştır',
        note: 'node --test tests/ — 17 testin tamamı yeşil olmalı.',
        priority: 'normal',
        status: 'done',
        createdAt: base - 9 * hour,
        completedAt: base - 2 * hour
      },
      {
        id: 'seed-4',
        title: 'Neon Kanban PWA ikonlarını üret',
        note: '192 ve 512 piksel PNG ikonlar.',
        priority: 'low',
        status: 'todo',
        createdAt: base - 3 * hour,
        completedAt: null
      },
      {
        id: 'seed-5',
        title: 'README dosyalarına ekran görüntüsü koy',
        note: 'Her depoya ekran-goruntusu.png ekle.',
        priority: 'low',
        status: 'doing',
        createdAt: base - 2 * hour,
        completedAt: null
      },
      {
        id: 'seed-6',
        title: 'Hafta sonu için MiniMessage duyuru fikirleri yaz',
        note: 'Sunucu etkinlikleri için gradient başlıklar.',
        priority: 'low',
        status: 'todo',
        createdAt: base - hour,
        completedAt: null
      }
    ];
  }

  return {
    STATUSES: STATUSES,
    PRIORITIES: PRIORITIES,
    STATUS_LABELS: STATUS_LABELS,
    PRIORITY_LABELS: PRIORITY_LABELS,
    TITLE_MAX: TITLE_MAX,
    NOTE_MAX: NOTE_MAX,
    isValidStatus: isValidStatus,
    isValidPriority: isValidPriority,
    makeId: makeId,
    createTask: createTask,
    addTask: addTask,
    updateTask: updateTask,
    removeTask: removeTask,
    moveTask: moveTask,
    restoreTask: restoreTask,
    removeCompleted: removeCompleted,
    filterTasks: filterTasks,
    countByStatus: countByStatus,
    getProgress: getProgress,
    hasActiveFilters: hasActiveFilters,
    parseTasks: parseTasks,
    serializeTasks: serializeTasks,
    seedTasks: seedTasks
  };
});
