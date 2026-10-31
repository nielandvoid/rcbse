(function () {
  const $ = (selector) => document.querySelector(selector);
  const form = $('#noticeForm');
  const message = $('#formMessage');
  let state = { pending: [], notices: [] };
  let editingId = null;

  async function api(path, options) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.error || `request failed (${res.status})`);
      error.status = res.status;
      throw error;
    }
    return data;
  }

  function say(text, bad) {
    message.textContent = text;
    message.classList.toggle('admin-bad', !!bad);
  }

  function addRow(container, kind, first, second) {
    const row = document.createElement('div');
    row.className = 'admin-row';
    const a = document.createElement('input');
    const b = document.createElement('input');
    a.placeholder = 'label';
    a.maxLength = kind === 'deadline' ? 40 : 30;
    a.value = first || '';
    b.placeholder = kind === 'deadline' ? 'oct 23rd, 2026' : 'https://';
    b.maxLength = kind === 'deadline' ? 40 : 500;
    b.value = second || '';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'admin-btn';
    remove.textContent = 'remove';
    remove.addEventListener('click', () => row.remove());
    row.append(a, b, remove);
    container.appendChild(row);
  }

  const rows = (selector) =>
    Array.from(document.querySelectorAll(`${selector} .admin-row`)).map((row) => {
      const inputs = row.querySelectorAll('input');
      return [inputs[0].value, inputs[1].value];
    });

  function fill(notice) {
    editingId = notice && notice.id ? notice.id : null;
    const n = notice || {};
    form.title.value = n.title || '';
    form.date.value = n.date || '';
    form.cbseUrl.value = n.cbseUrl || '';
    form.what.value = n.what || '';
    form.who.value = n.who || '';
    form.todo.value = n.todo || '';
    form.verified.checked = !!n.verified;
    $('#deadlineRows').replaceChildren();
    $('#linkRows').replaceChildren();
    (n.deadlines || []).forEach((d) => addRow($('#deadlineRows'), 'deadline', d.label, d.date));
    (n.links || []).forEach((l) => addRow($('#linkRows'), 'link', l.label, l.url));
    $('#formTitle').textContent = editingId ? 'Edit notice' : 'New notice';
    $('#deleteNotice').hidden = !editingId;
    say('');
  }

  function collect(status) {
    return {
      id: editingId || undefined,
      title: form.title.value,
      date: form.date.value,
      cbseUrl: form.cbseUrl.value,
      what: form.what.value,
      who: form.who.value,
      todo: form.todo.value,
      deadlines: rows('#deadlineRows').map(([label, date]) => ({ label, date })),
      links: rows('#linkRows').map(([label, url]) => ({ label, url })),
      verified: form.verified.checked,
      status,
    };
  }

  function listItem(container, title, meta, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'admin-item';
    const t = document.createElement('span');
    t.textContent = title;
    const m = document.createElement('span');
    m.className = 'admin-note';
    m.textContent = meta;
    button.append(t, m);
    button.addEventListener('click', onClick);
    container.appendChild(button);
  }

  function render() {
    const pending = $('#pendingList');
    const notices = $('#noticeList');
    pending.replaceChildren();
    notices.replaceChildren();
    $('#pendingEmpty').hidden = state.pending.length > 0;
    $('#noticesEmpty').hidden = state.notices.length > 0;
    state.pending.forEach((entry) =>
      listItem(pending, entry.title, entry.date, () => {
        fill({ title: entry.title, date: entry.date, cbseUrl: entry.url });
        form.scrollIntoView();
      })
    );
    state.notices.forEach((notice) =>
      listItem(notices, notice.title, `${notice.status} / ${notice.date}`, () => {
        fill(notice);
        form.scrollIntoView();
      })
    );
  }

  const app = ['#admin-pending', '#admin-notices', '#admin-form'];

  function showLogin(visible) {
    $('#admin-login').hidden = !visible;
    app.forEach((selector) => {
      $(selector).hidden = visible;
    });
  }

  async function load() {
    try {
      state = await api('/api/admin/state');
    } catch (e) {
      if (e.status === 403) {
        showLogin(true);
        return;
      }
      throw e;
    }
    showLogin(false);
    render();
    const wanted = new URLSearchParams(location.search).get('new');
    const entry = wanted && state.pending.find((p) => p.url === wanted);
    if (entry) fill({ title: entry.title, date: entry.date, cbseUrl: entry.url });
  }

  async function save(status) {
    say('saving');
    try {
      const { notice } = await api('/api/admin/notice', { method: 'POST', body: JSON.stringify(collect(status)) });
      editingId = notice.id;
      await load();
      fill(notice);
      say(status === 'published' ? 'published' : 'saved as draft');
    } catch (e) {
      say(e.message, true);
    }
  }

  $('#addDeadline').addEventListener('click', () => addRow($('#deadlineRows'), 'deadline'));
  $('#addLink').addEventListener('click', () => addRow($('#linkRows'), 'link'));
  $('#saveDraft').addEventListener('click', () => save('draft'));
  $('#publish').addEventListener('click', () => save('published'));
  $('#newNotice').addEventListener('click', () => fill(null));
  $('#deleteNotice').addEventListener('click', async () => {
    if (!editingId || !confirm('delete this notice?')) return;
    try {
      await api(`/api/admin/notice?id=${encodeURIComponent(editingId)}`, { method: 'DELETE' });
      fill(null);
      await load();
      say('deleted');
    } catch (e) {
      say(e.message, true);
    }
  });
  $('#checkNow').addEventListener('click', async () => {
    $('#checkResult').textContent = 'checking';
    try {
      const result = await api('/api/admin/check', { method: 'POST', body: '{}' });
      $('#checkResult').textContent = JSON.stringify(result);
      await load();
    } catch (e) {
      $('#checkResult').textContent = e.message;
    }
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  const loginForm = $('#loginForm');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const note = $('#loginMessage');
    note.classList.remove('admin-bad');
    note.textContent = 'checking';
    try {
      await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: loginForm.password.value }) });
      loginForm.password.value = '';
      note.textContent = '';
      await load();
    } catch (err) {
      note.textContent = err.message;
      note.classList.add('admin-bad');
    }
  });

  $('#logout').addEventListener('click', async () => {
    await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => {});
    showLogin(true);
  });

  fill(null);
  load().catch((e) => say(e.message, true));
})();
