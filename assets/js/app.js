/* ==========================================================================
   Neon Kanban — arayüz mantığı
   store.js (window.KanbanStore) üzerine kuruludur.
   ========================================================================== */
(function () {
  'use strict';

  var S = window.KanbanStore;
  if (!S) return;

  var STORAGE_KEY = 'neon-kanban:v1';
  var COLUMNS = S.STATUSES;
  var EMPTY_TEXT = {
    todo: 'Henüz görev yok. İlk adımı ekle.',
    doing: 'Şu an aktif görev yok.',
    done: 'Tamamlanan görevler burada birikir.'
  };

  var ICONS = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    remove: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M4 13h4l2 3h4l2-3h4"/></svg>'
  };

  function $(id) { return document.getElementById(id); }

  var els = {
    board: $('board'),
    lists: { todo: $('list-todo'), doing: $('list-doing'), done: $('list-done') },
    counts: { todo: $('count-todo'), doing: $('count-doing'), done: $('count-done') },
    statTotal: $('stat-total'),
    statDoing: $('stat-doing'),
    statDone: $('stat-done'),
    progressTrack: $('progress-track'),
    progressBar: $('progress-bar'),
    progressValue: $('progress-value'),
    search: $('search'),
    searchWrap: $('search-wrap'),
    searchClear: $('search-clear'),
    priorityFilter: $('priority-filter'),
    clearDone: $('clear-done'),
    newTask: $('new-task'),
    dialog: $('task-dialog'),
    dialogTitle: $('dialog-title'),
    dialogClose: $('dialog-close'),
    dialogCancel: $('dialog-cancel'),
    taskForm: $('task-form'),
    taskId: $('task-id'),
    taskTitle: $('task-title'),
    taskNote: $('task-note'),
    taskStatus: $('task-status'),
    titleError: $('title-error'),
    titleCount: $('title-count'),
    toastStack: $('toast-stack'),
    netPill: $('net-pill'),
    netLabel: $('net-label')
  };

  var state = {
    tasks: [],
    filters: { query: '', priority: 'all' }
  };
  var draggingId = null;
  var dialogMode = 'add';

  /* ------------------------------------------------------------------------
     Depolama
     ------------------------------------------------------------------------ */

  function readStorage() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return null;
    }
  }

  function loadTasks() {
    var parsed = S.parseTasks(readStorage());
    if (parsed !== null) return { tasks: parsed, fresh: false };
    return { tasks: S.seedTasks(), fresh: true };
  }

  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, S.serializeTasks(state.tasks));
    } catch (err) { /* depolama kapalı olabilir; pano yine de çalışır */ }
  }

  function commit() {
    persist();
    render();
  }

  /* ------------------------------------------------------------------------
     Yardımcılar
     ------------------------------------------------------------------------ */

  function truncate(text, max) {
    var value = String(text);
    return value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value;
  }

  function findTask(id) {
    for (var i = 0; i < state.tasks.length; i++) {
      if (state.tasks[i].id === id) return state.tasks[i];
    }
    return null;
  }

  function toast(message, options) {
    var opts = options || {};
    var variant = opts.variant || 'info';
    var node = document.createElement('div');
    node.className = 'toast toast--' + variant;
    node.setAttribute('role', variant === 'warning' ? 'alert' : 'status');

    var icon = document.createElement('span');
    icon.className = 'toast__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = variant === 'success' ? '✓' : variant === 'warning' ? '!' : 'i';

    var msg = document.createElement('span');
    msg.className = 'toast__msg';
    msg.textContent = message;

    node.appendChild(icon);
    node.appendChild(msg);

    var timer = null;
    var leaving = false;
    function dismiss() {
      if (leaving) return;
      leaving = true;
      if (timer) window.clearTimeout(timer);
      node.classList.add('is-leaving');
      window.setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 220);
    }

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      var action = document.createElement('button');
      action.type = 'button';
      action.className = 'toast__action';
      action.textContent = opts.actionLabel;
      action.addEventListener('click', function () {
        opts.onAction();
        dismiss();
      });
      node.appendChild(action);
    }

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast__close';
    close.setAttribute('aria-label', 'Bildirimi kapat');
    close.innerHTML = '&times;';
    close.addEventListener('click', dismiss);
    node.appendChild(close);

    while (els.toastStack.children.length >= 3) {
      els.toastStack.removeChild(els.toastStack.firstElementChild);
    }
    els.toastStack.appendChild(node);

    function arm(ms) {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(dismiss, ms);
    }
    arm(opts.duration || 4200);
    node.addEventListener('mouseenter', function () { if (timer) window.clearTimeout(timer); });
    node.addEventListener('mouseleave', function () { if (!leaving) arm(1800); });

    return { dismiss: dismiss };
  }

  /* ------------------------------------------------------------------------
     Kart oluşturma
     ------------------------------------------------------------------------ */

  function makeIconButton(action, icon, title, ariaLabel, extraAttrs) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn';
    button.innerHTML = icon;
    button.title = title;
    button.setAttribute('aria-label', ariaLabel);
    if (extraAttrs) {
      Object.keys(extraAttrs).forEach(function (name) { button.setAttribute(name, extraAttrs[name]); });
    }
    return button;
  }

  function buildCard(task) {
    var columnIndex = COLUMNS.indexOf(task.status);
    var card = document.createElement('article');
    card.className = 'card' + (task.status === 'done' ? ' card--done' : '');
    card.dataset.id = task.id;
    card.dataset.priority = task.priority;
    card.setAttribute('draggable', 'true');
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'listitem');
    card.setAttribute('aria-label', task.title + ' — ' + S.PRIORITY_LABELS[task.priority] + ' öncelik, ' + S.STATUS_LABELS[task.status]);

    var top = document.createElement('div');
    top.className = 'card__top';
    var prio = document.createElement('span');
    prio.className = 'prio';
    prio.textContent = S.PRIORITY_LABELS[task.priority];
    var grip = document.createElement('span');
    grip.className = 'card__grip';
    grip.setAttribute('aria-hidden', 'true');
    grip.title = 'Sürükleyerek taşı';
    grip.textContent = '⋮⋮';
    top.appendChild(prio);
    top.appendChild(grip);

    var title = document.createElement('h3');
    title.className = 'card__title';
    title.textContent = task.title;

    card.appendChild(top);
    card.appendChild(title);

    if (task.note) {
      var note = document.createElement('p');
      note.className = 'card__note';
      note.textContent = task.note;
      card.appendChild(note);
    }

    var foot = document.createElement('div');
    foot.className = 'card__foot';

    var moveGroup = document.createElement('div');
    moveGroup.className = 'card__move';
    var prev = makeIconButton('prev', ICONS.prev, columnIndex > 0 ? S.STATUS_LABELS[COLUMNS[columnIndex - 1]] + ' sütununa taşı' : 'Daha solda sütun yok',
      '"' + task.title + '" görevini bir önceki sütuna taşı', { 'data-move': 'prev' });
    prev.disabled = columnIndex <= 0;
    var next = makeIconButton('next', ICONS.next, columnIndex < COLUMNS.length - 1 ? S.STATUS_LABELS[COLUMNS[columnIndex + 1]] + ' sütununa taşı' : 'Daha sağda sütun yok',
      '"' + task.title + '" görevini bir sonraki sütuna taşı', { 'data-move': 'next' });
    next.disabled = columnIndex >= COLUMNS.length - 1;
    moveGroup.appendChild(prev);
    moveGroup.appendChild(next);

    var actionGroup = document.createElement('div');
    actionGroup.className = 'card__actions';
    actionGroup.appendChild(makeIconButton('edit', ICONS.edit, 'Düzenle', '"' + task.title + '" görevini düzenle', { 'data-action': 'edit' }));
    actionGroup.appendChild(makeIconButton('delete', ICONS.remove, 'Sil', '"' + task.title + '" görevini sil', { 'data-action': 'delete' }));

    foot.appendChild(moveGroup);
    foot.appendChild(actionGroup);
    card.appendChild(foot);

    return card;
  }

  function buildEmpty(message) {
    var empty = document.createElement('div');
    empty.className = 'empty';
    empty.innerHTML = ICONS.empty;
    var p = document.createElement('p');
    p.textContent = message;
    empty.appendChild(p);
    return empty;
  }

  /* ------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  function applyFocus(focus) {
    if (!focus || !focus.id) return;
    var card = els.board.querySelector('.card[data-id="' + focus.id + '"]');
    if (!card) return;
    var target = null;
    if (focus.action) target = card.querySelector('[data-action="' + focus.action + '"]');
    else if (focus.move) target = card.querySelector('[data-move="' + focus.move + '"]');
    if (!target || target.disabled) target = card;
    if (target && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: false }); } catch (err) { target.focus(); }
    }
  }

  function render(options) {
    var opts = options || {};
    var active = S.hasActiveFilters(state.filters);
    var visible = S.filterTasks(state.tasks, state.filters);
    var counts = S.countByStatus(state.tasks);
    var progress = S.getProgress(state.tasks);

    els.statTotal.textContent = String(progress.total);
    els.statDoing.textContent = String(counts.doing);
    els.statDone.textContent = String(progress.done);

    els.progressBar.style.width = progress.percent + '%';
    els.progressTrack.setAttribute('aria-valuenow', String(progress.percent));
    els.progressTrack.setAttribute('aria-valuetext', '%' + progress.percent + ' tamamlandı');
    els.progressValue.innerHTML = '<b>' + progress.done + '</b> / ' + progress.total + ' · <span>%' + progress.percent + '</span>';

    COLUMNS.forEach(function (status) {
      var list = els.lists[status];
      var countEl = els.counts[status];
      var items = visible.filter(function (task) { return task.status === status; });
      var totalInColumn = counts[status];

      list.textContent = '';
      list.setAttribute('role', 'list');
      list.setAttribute('aria-label', S.STATUS_LABELS[status] + ' sütunu');

      countEl.textContent = active ? items.length + '/' + totalInColumn : String(totalInColumn);
      countEl.title = active
        ? items.length + ' eşleşen görev, toplam ' + totalInColumn
        : totalInColumn + ' görev';

      if (!items.length) {
        var message = active
          ? (totalInColumn ? 'Filtreyle eşleşen görev yok.' : 'Bu sütunda henüz görev yok.')
          : EMPTY_TEXT[status];
        list.appendChild(buildEmpty(message));
      } else {
        items.forEach(function (task) { list.appendChild(buildCard(task)); });
      }
    });

    els.clearDone.disabled = counts.done === 0;
    els.searchWrap.classList.toggle('has-value', !!state.filters.query);

    if (opts.focus) applyFocus(opts.focus);
  }

  /* ------------------------------------------------------------------------
     Görev işlemleri
     ------------------------------------------------------------------------ */

  function moveByButton(id, direction) {
    var task = findTask(id);
    if (!task) return;
    var targetIndex = COLUMNS.indexOf(task.status) + (direction === 'prev' ? -1 : 1);
    if (targetIndex < 0 || targetIndex >= COLUMNS.length) return;
    var targetStatus = COLUMNS[targetIndex];
    state.tasks = S.moveTask(state.tasks, id, targetStatus);
    persist();
    render({ focus: { id: id, move: direction } });
    if (targetStatus === 'done') {
      toast('Tebrikler, görev tamamlandı! 🎉', { variant: 'success', duration: 2400 });
    }
  }

  function deleteTask(id) {
    var index = -1;
    for (var i = 0; i < state.tasks.length; i++) {
      if (state.tasks[i].id === id) { index = i; break; }
    }
    if (index === -1) return;
    var snapshot = state.tasks.slice();
    var task = state.tasks[index];
    state.tasks = S.removeTask(state.tasks, id);
    persist();
    render();

    toast('“' + truncate(task.title, 34) + '” silindi', {
      variant: 'warning',
      actionLabel: 'Geri al',
      duration: 6500,
      onAction: function () {
        if (findTask(task.id)) return;
        state.tasks = S.restoreTask(state.tasks, task, index);
        commit();
        toast('Görev geri getirildi', { variant: 'success', duration: 2400 });
      }
    });
    void snapshot;
  }

  function clearCompleted() {
    var hasDone = state.tasks.some(function (task) { return task.status === 'done'; });
    if (!hasDone) return;
    var result = S.removeCompleted(state.tasks);
    if (!result.removed.length) return;
    state.tasks = result.tasks;
    commit();

    var removed = result.removed.slice().sort(function (a, b) { return a.index - b.index; });
    toast(removed.length + ' tamamlanan görev temizlendi', {
      variant: 'warning',
      actionLabel: 'Geri al',
      duration: 7000,
      onAction: function () {
        var restored = state.tasks.slice();
        removed.forEach(function (entry) {
          restored = S.restoreTask(restored, entry.task, entry.index);
        });
        state.tasks = restored;
        commit();
        toast('Temizlenen görevler geri getirildi', { variant: 'success', duration: 2600 });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Diyalog
     ------------------------------------------------------------------------ */

  function openDialog() {
    if (typeof els.dialog.showModal === 'function') {
      if (!els.dialog.open) els.dialog.showModal();
    } else {
      els.dialog.setAttribute('open', '');
    }
  }

  function closeDialog() {
    if (typeof els.dialog.close === 'function' && els.dialog.open) els.dialog.close();
    else els.dialog.removeAttribute('open');
  }

  function clearTitleError() {
    els.titleError.hidden = true;
    els.taskTitle.classList.remove('is-invalid');
    els.taskTitle.removeAttribute('aria-invalid');
  }

  function showTitleError() {
    els.titleError.hidden = false;
    els.taskTitle.classList.add('is-invalid');
    els.taskTitle.setAttribute('aria-invalid', 'true');
    els.taskTitle.focus();
  }

  function updateTitleCount() {
    els.titleCount.textContent = String(els.taskTitle.value.length);
  }

  function openAddDialog(status) {
    dialogMode = 'add';
    els.dialogTitle.textContent = 'Yeni görev';
    els.taskId.value = '';
    els.taskForm.reset();
    els.taskStatus.value = S.isValidStatus(status) ? status : 'todo';
    var normal = els.taskForm.querySelector('input[name="priority"][value="normal"]');
    if (normal) normal.checked = true;
    els.taskNote.value = '';
    clearTitleError();
    updateTitleCount();
    openDialog();
    window.setTimeout(function () {
      els.taskTitle.focus();
      if (typeof els.taskTitle.select === 'function') els.taskTitle.select();
    }, 30);
  }

  function openEditDialog(task) {
    dialogMode = 'edit';
    els.dialogTitle.textContent = 'Görevi düzenle';
    els.taskId.value = task.id;
    els.taskTitle.value = task.title;
    els.taskNote.value = task.note;
    var radio = els.taskForm.querySelector('input[name="priority"][value="' + task.priority + '"]');
    if (radio) radio.checked = true;
    els.taskStatus.value = task.status;
    clearTitleError();
    updateTitleCount();
    openDialog();
    window.setTimeout(function () {
      els.taskTitle.focus();
      var length = els.taskTitle.value.length;
      if (typeof els.taskTitle.setSelectionRange === 'function') els.taskTitle.setSelectionRange(length, length);
    }, 30);
  }

  function syncSearchClear() {
    els.searchWrap.classList.toggle('has-value', !!els.search.value);
  }

  /* ------------------------------------------------------------------------
     Sürükle & bırak
     ------------------------------------------------------------------------ */

  function cardAfterPointer(list, y) {
    var cards = Array.prototype.slice.call(list.querySelectorAll('.card:not(.is-dragging)'));
    var closest = null;
    var closestOffset = -Infinity;
    cards.forEach(function (card) {
      var box = card.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closestOffset) {
        closestOffset = offset;
        closest = card;
      }
    });
    return closest;
  }

  function clearDragState() {
    Array.prototype.forEach.call(els.board.querySelectorAll('.card.is-dragging'), function (card) {
      card.classList.remove('is-dragging');
    });
    Array.prototype.forEach.call(els.board.querySelectorAll('.column.is-over'), function (column) {
      column.classList.remove('is-over');
    });
    Array.prototype.forEach.call(els.board.querySelectorAll('.drop-indicator'), function (indicator) {
      if (indicator.parentNode) indicator.parentNode.removeChild(indicator);
    });
  }

  function placeIndicator(list, indicator, y) {
    var after = cardAfterPointer(list, y);
    if (after) {
      if (indicator.parentNode !== list || indicator.nextElementSibling !== after) {
        list.insertBefore(indicator, after);
      }
    } else if (indicator.parentNode !== list || indicator.nextElementSibling !== null) {
      list.appendChild(indicator);
    }
  }

  function initDragAndDrop() {
    els.board.addEventListener('dragstart', function (event) {
      var card = event.target.closest ? event.target.closest('.card') : null;
      if (!card) return;
      draggingId = card.dataset.id;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try { event.dataTransfer.setData('text/plain', draggingId); } catch (err) { /* yoksay */ }
      }
      window.setTimeout(function () {
        if (draggingId === card.dataset.id) card.classList.add('is-dragging');
      }, 0);
    });

    els.board.addEventListener('dragend', function () {
      draggingId = null;
      clearDragState();
    });

    els.board.addEventListener('dragover', function (event) {
      var column = event.target.closest ? event.target.closest('.column') : null;
      if (!column || !draggingId) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

      var list = column.querySelector('.column__list');
      if (!list) return;
      var indicator = list.querySelector('.drop-indicator');
      if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'drop-indicator';
        indicator.setAttribute('aria-hidden', 'true');
      }
      placeIndicator(list, indicator, event.clientY);

      Array.prototype.forEach.call(els.board.querySelectorAll('.column.is-over'), function (other) {
        if (other === column) return;
        other.classList.remove('is-over');
        var stale = other.querySelector('.drop-indicator');
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      });
      column.classList.add('is-over');
    });

    els.board.addEventListener('dragleave', function (event) {
      var column = event.target.closest ? event.target.closest('.column') : null;
      if (!column) return;
      if (event.relatedTarget && column.contains(event.relatedTarget)) return;
      column.classList.remove('is-over');
      var indicator = column.querySelector('.drop-indicator');
      if (indicator && indicator.parentNode) indicator.parentNode.removeChild(indicator);
    });

    els.board.addEventListener('drop', function (event) {
      var column = event.target.closest ? event.target.closest('.column') : null;
      if (!column) return;
      event.preventDefault();

      var id = draggingId;
      if (!id && event.dataTransfer) {
        try { id = event.dataTransfer.getData('text/plain'); } catch (err) { id = null; }
      }
      var status = column.dataset.status;
      var list = column.querySelector('.column__list');
      var indicator = list ? list.querySelector('.drop-indicator') : null;
      var beforeId = null;
      if (indicator) {
        var next = indicator.nextElementSibling;
        while (next && !next.classList.contains('card')) next = next.nextElementSibling;
        if (next) beforeId = next.dataset.id;
      }

      clearDragState();
      draggingId = null;

      if (!id || !S.isValidStatus(status)) return;
      var task = findTask(id);
      if (!task) return;
      var previousStatus = task.status;

      var nextTasks = S.moveTask(state.tasks, id, status, beforeId);
      var unchanged = nextTasks.length === state.tasks.length && nextTasks.every(function (item, index) {
        return item.id === state.tasks[index].id && item.status === state.tasks[index].status;
      });
      if (unchanged) return;

      state.tasks = nextTasks;
      persist();
      render({ focus: { id: id } });

      if (status === 'done' && previousStatus !== 'done') {
        toast('Tebrikler, görev tamamlandı! 🎉', { variant: 'success', duration: 2400 });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Olaylar
     ------------------------------------------------------------------------ */

  function initEvents() {
    // Pano tıklamaları (taşı, düzenle, sil, ekle)
    els.board.addEventListener('click', function (event) {
      var target = event.target.closest ? event.target : null;
      if (!target) return;

      var addButton = target.closest('[data-add]');
      if (addButton) {
        openAddDialog(addButton.getAttribute('data-add'));
        return;
      }

      var card = target.closest('.card');
      if (!card) return;
      var id = card.dataset.id;

      var moveButton = target.closest('[data-move]');
      if (moveButton) {
        if (moveButton.disabled) return;
        moveByButton(id, moveButton.getAttribute('data-move'));
        return;
      }

      var actionButton = target.closest('[data-action]');
      if (actionButton) {
        var action = actionButton.getAttribute('data-action');
        if (action === 'edit') {
          var task = findTask(id);
          if (task) openEditDialog(task);
        } else if (action === 'delete') {
          deleteTask(id);
        }
      }
    });

    // Klavye: kart üzerinde Enter/Space → düzenle
    els.board.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.target.classList && event.target.classList.contains('card')) {
        event.preventDefault();
        var task = findTask(event.target.dataset.id);
        if (task) openEditDialog(task);
      }
    });

    // Araç çubuğu
    els.search.addEventListener('input', function () {
      state.filters.query = els.search.value;
      syncSearchClear();
      render();
    });
    els.search.addEventListener('search', function () {
      state.filters.query = els.search.value;
      syncSearchClear();
      render();
    });
    els.searchClear.addEventListener('click', function () {
      els.search.value = '';
      state.filters.query = '';
      syncSearchClear();
      render();
      els.search.focus();
    });
    els.priorityFilter.addEventListener('change', function () {
      state.filters.priority = els.priorityFilter.value;
      render();
    });
    els.clearDone.addEventListener('click', clearCompleted);
    els.newTask.addEventListener('click', function () { openAddDialog('todo'); });

    // Diyalog
    els.dialogClose.addEventListener('click', closeDialog);
    els.dialogCancel.addEventListener('click', closeDialog);
    els.dialog.addEventListener('click', function (event) {
      if (event.target !== els.dialog) return;
      var rect = els.dialog.getBoundingClientRect();
      var inside = event.clientX >= rect.left && event.clientX <= rect.right &&
                   event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeDialog();
    });

    els.taskTitle.addEventListener('input', function () {
      updateTitleCount();
      if (els.taskTitle.value.trim()) clearTitleError();
    });
    els.taskNote.addEventListener('input', function () { /* karakter sayacı gerekmiyor */ });

    els.taskForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var title = els.taskTitle.value.replace(/\s+/g, ' ').trim();
      if (!title) {
        showTitleError();
        return;
      }
      var note = els.taskNote.value;
      var checked = els.taskForm.querySelector('input[name="priority"]:checked');
      var priority = checked && S.isValidPriority(checked.value) ? checked.value : 'normal';
      var status = S.isValidStatus(els.taskStatus.value) ? els.taskStatus.value : 'todo';

      if (dialogMode === 'edit') {
        var id = els.taskId.value;
        var existing = findTask(id);
        if (!existing) { closeDialog(); return; }
        var next = state.tasks;
        if (existing.status !== status) next = S.moveTask(next, id, status);
        next = S.updateTask(next, id, { title: title, note: note, priority: priority });
        state.tasks = next;
        persist();
        closeDialog();
        render({ focus: { id: id, action: 'edit' } });
        toast('Görev güncellendi', { variant: 'success', duration: 2400 });
      } else {
        var created = S.createTask({ title: title, note: note, priority: priority, status: status });
        state.tasks = state.tasks.concat([created]);
        persist();
        closeDialog();
        if (status !== 'todo' && state.filters.query) {
          // Arama aktifken yeni görev görünmeyebilir; kullanıcıyı bilgilendir
        }
        render({ focus: { id: created.id } });
        toast('Görev eklendi: ' + truncate(created.title, 30), { variant: 'success', duration: 2600 });
      }
    });

    // Diğer sekmelerle senkronizasyon
    window.addEventListener('storage', function (event) {
      if (event.key !== STORAGE_KEY) return;
      var parsed = S.parseTasks(event.newValue);
      state.tasks = parsed === null ? [] : parsed;
      render();
      clearDragState();
      draggingId = null;
    });

    // Ağ durumu
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);

    initDragAndDrop();
  }

  function updateNetwork() {
    var offline = navigator.onLine === false;
    els.netPill.classList.toggle('is-off', offline);
    els.netLabel.textContent = offline ? 'Çevrimdışı' : 'Çevrimiçi';
    els.netPill.title = offline
      ? 'İnternet yok — pano çevrimdışı çalışmaya devam ediyor.'
      : 'Bağlantı var. Pano çevrimdışı da çalışabilir.';
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* yoksay */ });
    });
  }

  /* ------------------------------------------------------------------------
     Başlat
     ------------------------------------------------------------------------ */

  function init() {
    var loaded = loadTasks();
    state.tasks = loaded.tasks;
    if (loaded.fresh) persist();

    updateNetwork();
    initEvents();
    render();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
