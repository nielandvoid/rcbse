(function () {
  const $ = (selector) => document.querySelector(selector);
  const toIso = (dmy) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dmy.trim());
    return m ? `${m[3]}-${m[2]}-${m[1]}` : dmy;
  };
  const fromIso = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
  };
  const form = $('#noticeForm');
  const message = $('#formMessage');
  function themedSelect(select) {
    const wrap = document.createElement('div');
    wrap.className = 'cselect';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cselect-button';
    button.setAttribute('aria-haspopup', 'listbox');
    const menu = document.createElement('ul');
    menu.className = 'cselect-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    select.classList.add('cselect-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.after(wrap);
    wrap.append(button, menu);

    const close = () => {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    };
    const sync = () => {
      button.textContent = select.options[select.selectedIndex].textContent;
      Array.from(menu.children).forEach((li, i) => li.setAttribute('aria-selected', String(i === select.selectedIndex)));
    };
    const choose = (i) => {
      select.selectedIndex = Math.max(0, Math.min(select.options.length - 1, i));
      sync();
    };

    Array.from(select.options).forEach((option, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.textContent = option.textContent;
      li.addEventListener('click', () => {
        choose(i);
        close();
        button.focus();
      });
      menu.appendChild(li);
    });

    button.addEventListener('click', () => {
      menu.hidden = !menu.hidden;
      button.setAttribute('aria-expanded', String(!menu.hidden));
    });
    button.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        choose(select.selectedIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        choose(select.selectedIndex - 1);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) close();
    });

    sync();
    return sync;
  }

  let state = { notices: [] };
  let editingId = null;
  let current = null;
  const syncType = themedSelect(form.type);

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
    b.placeholder = kind === 'deadline' ? '23/10/2026' : 'https://';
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
    form.type.value = n.type || 'notice';
    syncType();
    form.title.value = n.title || '';
    form.date.value = fromIso(n.date);
    form.cbseUrl.value = n.cbseUrl || '';
    form.source.value = n.source || 'https://cbse.gov.in/';
    form.what.value = n.what || '';
    form.who.value = n.who || '';
    form.todo.value = n.todo || '';
    form.verified.checked = !!n.verified;
    form.deadlinesTitle.value = n.deadlinesTitle || '';
    $('#deadlineRows').replaceChildren();
    $('#linkRows').replaceChildren();
    (n.deadlines || []).forEach((d) => addRow($('#deadlineRows'), 'deadline', d.label, d.date));
    (n.links || []).forEach((l) => addRow($('#linkRows'), 'link', l.label, l.url));
    $('#formTitle').textContent = editingId ? 'Edit notice' : 'New notice';
    $('#deleteNotice').hidden = !editingId;
    current = n && n.id ? n : null;
    $('#announceRow').hidden = !(current && current.status === 'published');
    say(current && current.announcedAt ? `posted to Discord on ${fromIso(current.announcedAt.slice(0, 10))}` : '');
  }

  function collect(status) {
    return {
      id: editingId || undefined,
      type: form.type.value,
      title: form.title.value,
      date: toIso(form.date.value),
      cbseUrl: form.cbseUrl.value,
      source: form.source.value,
      what: form.what.value,
      who: form.who.value,
      todo: form.todo.value,
      deadlinesTitle: form.deadlinesTitle.value,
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
    const notices = $('#noticeList');
    notices.replaceChildren();
    $('#noticesEmpty').hidden = state.notices.length > 0;
    state.notices.forEach((notice) =>
      listItem(notices, notice.title, `${notice.status} / ${fromIso(notice.date)}`, () => {
        fill(notice);
        form.scrollIntoView();
      })
    );
  }

  const app = ['#admin-notices', '#admin-form'];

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
        $('#adminLoading').hidden = true;
        showLogin(true);
        return;
      }
      $('#adminLoading').textContent = e.message;
      throw e;
    }
    $('#adminLoading').hidden = true;
    showLogin(false);
    render();
    const params = new URLSearchParams(location.search);
    const editing = params.get('edit');
    const existing = editing && state.notices.find((n) => n.id === editing);
    if (existing) fill(existing);
  }

  async function save(status) {
    say('saving');
    try {
      const { notice, alert } = await api('/api/admin/notice', { method: 'POST', body: JSON.stringify(collect(status)) });
      editingId = notice.id;
      await load();
      fill(notice);
      if (status !== 'published') say('saved as draft');
      else if (alert === 'failed') say('published, but the discord post failed', true);
      else if (alert === 'sent') say('published and posted to discord');
      else say('published');
    } catch (e) {
      say(e.message, true);
    }
  }

  $('#addDeadline').addEventListener('click', () => addRow($('#deadlineRows'), 'deadline'));
  $('#addLink').addEventListener('click', () => addRow($('#linkRows'), 'link'));
  $('#saveDraft').addEventListener('click', () => save('draft'));
  $('#publish').addEventListener('click', () => save('published'));
  $('#newNotice').addEventListener('click', () => fill(null));
  $('#announce').addEventListener('click', async () => {
    if (!editingId) return;
    const ping = $('#pingRole').checked;
    const again = !!(current && current.announcedAt);
    const question = `${again ? 'this was already posted. post it again' : 'post this to the r/CBSE Discord'}${ping ? ', with the role ping' : ''}?`;
    if (!confirm(question)) return;
    say('posting');
    try {
      const result = await api('/api/admin/announce', { method: 'POST', body: JSON.stringify({ id: editingId, ping, again }) });
      await load();
      const fresh = state.notices.find((n) => n.id === editingId);
      if (fresh) fill(fresh);
      say(`posted to Discord (${result.messages} message${result.messages > 1 ? 's' : ''}${result.pinged ? ', role pinged' : ''})`);
    } catch (e) {
      say(e.message, true);
    }
  });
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
