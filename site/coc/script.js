document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('themeToggle');
  const asideToggle = document.getElementById('asideToggle');
  const sidebar = document.getElementById('sidebar');
  const menuLink = document.getElementById('menuLink');
  const sidenav = document.getElementById('sidenav');

  const SUN_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
  const MOON_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="butt" stroke-linejoin="miter"><rect x="9" y="9" width="13" height="13"></rect><path d="M5 15H2V2h13v3"></path></svg>';
  const CHECK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="butt" stroke-linejoin="miter"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  function getTheme() {
    return document.documentElement.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  }

  function renderTheme(theme) {
    if (!themeToggle) return;
    themeToggle.innerHTML = theme === 'light' ? MOON_ICON : SUN_ICON;
    themeToggle.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`);
  }

  renderTheme(getTheme());

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = getTheme() === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('cbse-theme', next); } catch (e) {}
      renderTheme(next);
    });
  }

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    try {
      if (!localStorage.getItem('cbse-theme')) {
        const next = e.matches ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        renderTheme(next);
      }
    } catch (err) {}
  });

  function setAside(open) {
    document.body.classList.toggle('aside-open', open);
    if (asideToggle) {
      asideToggle.classList.toggle('active', open);
      asideToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  try {
    const saved = localStorage.getItem('cbse-aside');
    setAside(saved === 'open' || (saved === null && window.innerWidth >= 1200));
  } catch (e) {
    if (window.innerWidth >= 1200) setAside(true);
  }

  const sidebarToggle = document.getElementById('sidebarToggle');

  function setSidebarCollapsed(collapsed) {
    document.documentElement.classList.toggle('sidebar-collapsed', collapsed);
    if (sidebarToggle) {
      sidebarToggle.classList.toggle('active', !collapsed);
      sidebarToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }
  }

  setSidebarCollapsed(document.documentElement.classList.contains('sidebar-collapsed'));

  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', () => {
      const next = !document.documentElement.classList.contains('sidebar-collapsed');
      setSidebarCollapsed(next);
      try { localStorage.setItem('cbse-sidebar', next ? 'closed' : 'open'); } catch (e) {}
    });
  }

  if (asideToggle) {
    asideToggle.addEventListener('click', () => {
      const next = !document.body.classList.contains('aside-open');
      setAside(next);
      try { localStorage.setItem('cbse-aside', next ? 'open' : 'closed'); } catch (e) {}
    });
  }

  if (menuLink && sidebar) {
    menuLink.addEventListener('click', () => {
      const open = sidebar.classList.toggle('open');
      menuLink.textContent = open ? '[close]' : '[menu]';
      menuLink.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('menu-open', open);
    });
  }

  if (sidenav && sidebar) {
    sidenav.addEventListener('click', (e) => {
      if (e.target.closest('a') && window.innerWidth <= 880) {
        sidebar.classList.remove('open');
        if (menuLink) {
          menuLink.textContent = '[menu]';
          menuLink.setAttribute('aria-expanded', 'false');
        }
        document.body.classList.remove('menu-open');
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('open')) {
      sidebar.classList.remove('open');
      if (menuLink) {
        menuLink.textContent = '[menu]';
        menuLink.setAttribute('aria-expanded', 'false');
      }
      document.body.classList.remove('menu-open');
    }
  });

  const links = Array.from(document.querySelectorAll('#sidenav a[href^="#"]'));
  const allDetails = Array.from(document.querySelectorAll('#sidenav details'));
  const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);

  let activeId = null;

  function setActive(id) {
    if (!id || id === activeId) return;
    activeId = id;

    let active = null;
    links.forEach((a) => {
      const on = a.getAttribute('href') === `#${id}`;
      a.classList.toggle('active', on);
      if (on) active = a;
    });

    const searchEl = document.getElementById('rulesSearch');
    if (searchEl && searchEl.value.trim()) return;

    const parent = active ? active.closest('details') : null;
    allDetails.forEach((d) => {
      d.open = d === parent;
    });
  }

  const sections = Array.from(document.querySelectorAll('.content > section[id]'));
  const linkItems2 = links
    .map((a) => ({ a, t: document.getElementById(a.getAttribute('href').slice(1)) }))
    .filter((item) => item.t)
    .map((item) => ({ ...item, section: item.t.closest('.content > section') }));

  function scrollCheck() {
    if (!sections.length || !linkItems2.length) return;

    const nav = document.querySelector('.nav');
    const edge = (nav ? nav.getBoundingClientRect().bottom : 0) + 1;

    const scroller = window.innerWidth > 880 ? document.querySelector('.content') : null;
    const atBottom = scroller
      ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 30
      : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 30;

    let idx = 0;
    if (atBottom) {
      idx = sections.length - 1;
    } else {
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= edge) idx = i;
        else break;
      }
    }

    let pick = null;
    for (let i = idx; i >= 0 && !pick; i--) {
      const cands = linkItems2.filter((item) => item.section === sections[i]);
      if (!cands.length) continue;
      pick = cands[0];
      if (i === idx) {
        cands.forEach((item) => {
          if (item.t.getBoundingClientRect().top <= edge + 120) pick = item;
        });
      }
    }

    if (atBottom && pick === null) pick = linkItems2[linkItems2.length - 1];
    if (pick) setActive(pick.t.id);
  }

  let ticking = false;
  const onPageScroll = () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        scrollCheck();
        ticking = false;
      });
      ticking = true;
    }
  };
  window.addEventListener('scroll', onPageScroll, { passive: true });
  const contentScroller = document.querySelector('.content');
  if (contentScroller) contentScroller.addEventListener('scroll', onPageScroll, { passive: true });

  window.addEventListener('resize', scrollCheck);
  scrollCheck();

  function jumpToHash() {
    if (location.hash.length < 2) return;
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch (e) {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    scrollCheck();
  }

  const jumpScroller = window.innerWidth > 880 ? document.querySelector('.content') : null;
  const jumpPos = () => (jumpScroller ? jumpScroller.scrollTop : window.scrollY);

  jumpToHash();
  const jumpedAt = jumpPos();
  window.addEventListener(
    'load',
    () => {
      if (jumpPos() === jumpedAt) jumpToHash();
    },
    { once: true }
  );

  function formatSnippetHeading(heading) {
    if (!heading) return '';
    const numEl = heading.querySelector('.num');
    if (numEl) {
      const num = numEl.textContent.trim();
      const rest = Array.from(heading.childNodes)
        .filter((n) => n !== numEl && (!n.classList || !n.classList.contains('anchor')))
        .map((n) => n.textContent)
        .join('')
        .replace(/^[\s:-]+/, '')
        .trim();
      return `${num}: ${rest}`;
    }
    const raw = Array.from(heading.childNodes)
      .filter((n) => !n.classList || !n.classList.contains('anchor'))
      .map((n) => n.textContent)
      .join('')
      .trim();
    return raw.replace(/^Rule\s+(\d+)\s*[-:]\s*/i, 'Rule $1: ');
  }

  function extractQuotedLines(container) {
    const lines = [];
    const numEl = container.querySelector ? container.querySelector(':scope > h3 .num') : null;
    const ruleLabel = numEl ? numEl.textContent.trim() : '';
    container.childNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (['h2', 'h3', 'header', 'footer', 'article'].includes(tag)) return;

      if (tag === 'div' && node.classList.contains('panel')) {
        const inner = extractQuotedLines(node);
        if (inner.length) {
          if (lines.length) lines.push('>');
          lines.push(...inner);
        }
        return;
      }

      if (lines.length) lines.push('>');

      if (tag === 'p' || tag === 'blockquote') {
        const text = node.textContent.trim().replace(/\s+/g, ' ');
        if (text) lines.push(`> ${text}`);
      } else if (tag === 'ol') {
        Array.from(node.querySelectorAll(':scope > li')).forEach((li, i) => {
          const marker = ruleLabel ? `${ruleLabel}.${i + 1}` : `${i + 1}.`;
          lines.push(`> ${marker} ${li.textContent.trim().replace(/\s+/g, ' ')}`);
        });
      } else if (tag === 'ul') {
        Array.from(node.querySelectorAll(':scope > li')).forEach((li) => {
          lines.push(`> - ${li.textContent.trim().replace(/\s+/g, ' ')}`);
        });
      }
    });
    return lines;
  }

  function getRuleSnippet(el) {
    const heading = el.querySelector(':scope > h2, :scope > h3');
    const title = formatSnippetHeading(heading);

    const baseUrl = (window.location.origin && window.location.origin !== 'null')
      ? `${window.location.origin}${window.location.pathname}`
      : window.location.href.split('#')[0];
    const url = `${baseUrl}#${el.id}`;

    const articles = Array.from(el.querySelectorAll(':scope > article'));

    if (articles.length > 0) {
      const parts = [];
      if (title) parts.push(title);

      const directLines = extractQuotedLines(el);
      if (directLines.length) parts.push(directLines.join('\n'));

      const subBlocks = articles.map((art) => {
        const artHeading = art.querySelector(':scope > h3');
        const artTitle = formatSnippetHeading(artHeading);
        const artLines = extractQuotedLines(art);
        const seg = [];
        if (artTitle) seg.push(artTitle);
        if (artLines.length) seg.push(artLines.join('\n'));
        return seg.join('\n');
      }).filter(Boolean);

      if (subBlocks.length) parts.push(subBlocks.join('\n\n'));
      parts.push(`source: ${url}`);
      return parts.join('\n\n');
    }

    const lines = extractQuotedLines(el);
    const parts = [];
    if (title) parts.push(title);
    if (lines.length) parts.push(lines.join('\n'));
    parts.push(`source: ${url}`);

    return parts.join('\n');
  }

  document.querySelectorAll('.content article').forEach((art) => {
    const num = art.querySelector(':scope > h3 .num');
    if (!num) return;
    const label = num.textContent.trim();
    art.querySelectorAll(':scope > ol').forEach((ol) => {
      ol.style.setProperty('--rule', JSON.stringify(`${label}.`));
    });
  });

  document.querySelectorAll('.content section[id], .content article[id]').forEach((el) => {
    const heading = el.querySelector('h2, h3');
    if (!heading || el.closest('.admin')) return;
    const a = document.createElement('a');
    a.className = 'anchor';
    a.href = `#${el.id}`;
    a.setAttribute('aria-label', 'Copy rule and link');
    a.textContent = '#';
    a.addEventListener('click', () => {
      const snippet = getRuleSnippet(el);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(snippet).then(() => {
          a.textContent = '[copied]';
          a.classList.add('copied');
          setTimeout(() => {
            a.textContent = '#';
            a.classList.remove('copied');
          }, 1100);
        }).catch(() => {});
      }
    });
    heading.appendChild(a);
  });

  const contentEl = document.querySelector('.content');

  function clearHighlights(root) {
    if (!root) return;
    const marks = Array.from(root.querySelectorAll('mark'));
    marks.forEach((mark) => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent), mark);
      }
    });
    root.normalize();
  }

  function applyHighlights(root, rawQuery) {
    clearHighlights(root);
    const q = rawQuery ? rawQuery.trim() : '';
    if (!q || !root) return;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const testRegex = new RegExp(escaped, 'i');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest('.anchor') || ['SCRIPT', 'STYLE'].includes(parent.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        return testRegex.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });

    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);

    const matchRegex = new RegExp(escaped, 'gi');
    nodes.forEach((node) => {
      const text = node.nodeValue;
      const parent = node.parentNode;
      if (!parent) return;
      const fragment = document.createDocumentFragment();
      let lastIndex = 0;
      matchRegex.lastIndex = 0;
      let match;
      while ((match = matchRegex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }
        const mark = document.createElement('mark');
        mark.textContent = match[0];
        fragment.appendChild(mark);
        lastIndex = matchRegex.lastIndex;
      }
      if (lastIndex < text.length) {
        fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
      }
      parent.replaceChild(fragment, node);
    });
  }

  const rulesSearch = document.getElementById('rulesSearch');
  if (rulesSearch) {
    const allLinks = Array.from(document.querySelectorAll('#sidenav a[href^="#"]'));
    const linkItems = allLinks.map((a) => {
      const target = document.getElementById(a.getAttribute('href').slice(1));
      return {
        link: a,
        details: a.closest('details'),
        text: (a.textContent + ' ' + (target ? target.textContent : '')).toLowerCase()
      };
    });

    const searchBox = rulesSearch.parentElement;
    const countEl = document.createElement('span');
    countEl.className = 'search-count';
    countEl.setAttribute('aria-live', 'polite');

    function makeNavBtn(label, aria) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'search-nav';
      b.textContent = label;
      b.setAttribute('aria-label', aria);
      return b;
    }

    const prevBtn = makeNavBtn('', 'Previous match');
    const nextBtn = makeNavBtn('', 'Next match');
    prevBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 15 12 9 18 15" stroke-linecap="round" stroke-linejoin="round"></polyline></svg>';
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" stroke-linecap="round" stroke-linejoin="round"></polyline></svg>';
    searchBox.append(countEl, prevBtn, nextBtn);

    let marks = [];
    let cur = -1;

    function updateCount() {
      const n = marks.length;
      prevBtn.disabled = n === 0;
      nextBtn.disabled = n === 0;
      if (!rulesSearch.value.trim()) {
        countEl.textContent = '';
      } else if (n === 0) {
        countEl.textContent = '0';
      } else {
        countEl.textContent = `${cur >= 0 ? cur + 1 : '-'}/${n}`;
      }
    }

    function refreshMatches() {
      marks = Array.from(contentEl.querySelectorAll('mark'));
      cur = -1;
      updateCount();
    }

    function goMatch(delta) {
      if (!marks.length) return;
      if (cur >= 0) marks[cur].classList.remove('current');
      if (cur < 0) {
        cur = delta > 0 ? 0 : marks.length - 1;
      } else {
        cur = (cur + delta + marks.length) % marks.length;
      }
      marks[cur].classList.add('current');
      marks[cur].scrollIntoView({ block: 'center', behavior: 'smooth' });
      updateCount();
    }

    prevBtn.addEventListener('click', () => goMatch(-1));
    nextBtn.addEventListener('click', () => goMatch(1));
    updateCount();

    rulesSearch.addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      const q = raw.toLowerCase();
      if (!q) {
        linkItems.forEach((item) => {
          item.link.style.display = '';
          if (item.details) item.details.style.display = '';
        });
        clearHighlights(contentEl);
        refreshMatches();
        scrollCheck();
        return;
      }

      const activeDetails = new Set();
      linkItems.forEach((item) => {
        const matches = item.text.includes(q);
        item.link.style.display = matches ? '' : 'none';
        if (matches && item.details) activeDetails.add(item.details);
      });

      allDetails.forEach((d) => {
        if (activeDetails.has(d)) {
          d.style.display = '';
          d.open = true;
        } else {
          d.style.display = 'none';
        }
      });

      applyHighlights(contentEl, raw);
      refreshMatches();
    });

    rulesSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        goMatch(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === 'Escape') {
        rulesSearch.value = '';
        rulesSearch.dispatchEvent(new Event('input'));
        rulesSearch.blur();
      }
    });

    window.addEventListener('keydown', (e) => {
      const isCtrlF = (e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F');
      const isSlash = e.key === '/' && document.activeElement !== rulesSearch && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if (isCtrlF || isSlash) {
        e.preventDefault();
        if (sidebar && !sidebar.classList.contains('open') && window.innerWidth <= 880) {
          sidebar.classList.add('open');
          if (menuLink) {
            menuLink.textContent = '[close]';
            menuLink.setAttribute('aria-expanded', 'true');
          }
          document.body.classList.add('menu-open');
        }
        if (window.innerWidth > 880 && document.documentElement.classList.contains('sidebar-collapsed')) {
          setSidebarCollapsed(false);
          try { localStorage.setItem('cbse-sidebar', 'open'); } catch (e) {}
        }
        rulesSearch.focus();
        rulesSearch.select();
      }
    });
  }

  document.querySelectorAll('pre.md').forEach((pre) => {
    const code = pre.querySelector('code');
    if (!code) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.innerHTML = COPY_ICON;
    btn.setAttribute('aria-label', 'Copy template');
    btn.addEventListener('click', () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(code.textContent).then(() => {
        btn.innerHTML = CHECK_ICON;
        btn.classList.add('done');
        setTimeout(() => {
          btn.innerHTML = COPY_ICON;
          btn.classList.remove('done');
        }, 1100);
      }).catch(() => {});
    });
    const head = pre.closest('article') ? pre.closest('article').querySelector(':scope > h3') : null;
    (head || pre).appendChild(btn);
  });

  function formatNum(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return n.toString();
  }

  const redditStat = document.getElementById('redditStat');
  if (redditStat) {
    fetch('https://www.reddit.com/r/CBSE/about.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        const subs = data && data.data && data.data.subscribers;
        if (subs) redditStat.textContent = formatNum(subs);
      })
      .catch(() => {});
  }

  const discordStat = document.getElementById('discordStat');
  const discordOnline = document.getElementById('discordOnline');
  if (discordStat) {
    fetch('https://discord.com/api/v9/invites/zkphtqqSdG?with_counts=true', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        const total = data && data.approximate_member_count;
        const online = data && data.approximate_presence_count;
        if (total) discordStat.textContent = formatNum(total);
        if (online && discordOnline) {
          discordOnline.textContent = `${online} online`;
          discordOnline.hidden = false;
        }
      })
      .catch(() => {});
  }

  const twitterStat = document.getElementById('twitterStat');
  if (twitterStat) {
    fetch('https://api.fxtwitter.com/redditCBSE', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        const followers = data && data.user && data.user.followers;
        if (followers) twitterStat.textContent = formatNum(followers);
      })
      .catch(() => {});
  }

  function formatDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }

  const escapeHtml = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const INFO_ICON =
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4"/><path d="M8 4.7v.1"/></svg>';

  const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  function discordText(n) {
    const quote = (text) =>
      text
        .split('\n')
        .map((line) => `> ${line}`.trimEnd())
        .join('\n');
    const date = formatDate(n.date);
    const parts = [`${n.label} ${n.title}`, ''];
    if (date) parts.push(`-# ${date}`);
    parts.push(n.what.trim());
    if (n.who) parts.push('', 'Applicable to:', quote(n.who.trim()));
    if (n.todo) parts.push('', 'What to do:', quote(n.todo.trim()));
    if (n.deadlines.length) {
      parts.push('', `${n.deadlinesTitle || 'Deadlines'}:`, quote(n.deadlines.map((d) => `${d.label} / ${d.date}`).join('\n')));
    }
    parts.push('', 'Link to the official notice:', quote(`<${n.cbseUrl}>`));
    n.links.forEach((l) => parts.push('', `${capitalise(l.label)}:`, quote(`<${l.url}>`)));
    parts.push(`source: <${n.source}>`);
    parts.push('', 'Read on rcbse.com:', quote(`<https://rcbse.com/noticeboard/#${n.id}>`));
    return parts.join('\n');
  }

  function noticeHtml(n) {
    const group = (label, body) =>
      `<div class="notice-group"><p class="notice-label">${label}</p><blockquote class="notice-quote">${body}</blockquote></div>`;
    const link = (url) =>
      `<p class="notice-line"><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a></p>`;

    const parts = [n.html.what];
    if (n.html.who) parts.push(group('Applicable to:', n.html.who));
    if (n.html.todo) parts.push(group('What to do:', n.html.todo));
    if (n.deadlines.length) {
      parts.push(
        group(
          `${escapeHtml(n.deadlinesTitle || 'Deadlines')}:`,
          '<dl class="notice-deadlines">' +
            n.deadlines.map((d) => `<dt>${escapeHtml(d.label)}</dt><dd>${escapeHtml(d.date)}</dd>`).join('') +
            '</dl>'
        )
      );
    }
    parts.push(group('Link to the official notice:', link(n.cbseUrl)));
    n.links.forEach((l) => parts.push(group(`${escapeHtml(capitalise(l.label))}:`, link(l.url))));
    parts.push(`<p class="notice-source">source: <a href="${escapeHtml(n.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(n.source)}</a></p>`);

    return (
      `<h3 class="notice-head"><span><span class="notice-type">${escapeHtml(n.label)}</span> ${escapeHtml(n.title)}</span>` +
      `<time datetime="${escapeHtml(n.date)}">${formatDate(n.date)}</time></h3>` +
      `<div class="notice-body">${parts.join('')}</div>` +
      '<div class="notice-foot">' +
      `<button type="button" class="notice-copy" aria-label="Copy as a Discord post" title="Copy as a Discord post">${COPY_ICON}</button>` +
      `<time class="foot-date" datetime="${escapeHtml(n.updated.slice(0, 10))}">${formatDate(n.updated.slice(0, 10))}</time>` +
      '<span class="verified" tabindex="0" role="img" aria-label="Verified against official sources" data-tip="verified against official sources.">' +
      INFO_ICON +
      '</span>' +
      '</div>'
    );
  }

  const noticesReady = fetch('/api/notices')
    .then((res) => {
      if (!res.ok) throw new Error();
      return res.json();
    })
    .catch(() => null);

  const noticeMount = document.getElementById('noticeMount');
  if (noticeMount) {
    noticesReady.then((list) => {
      if (!list) {
        noticeMount.innerHTML =
          '<p class="notice-status">couldn\'t load notices right now, check <a href="https://www.cbse.gov.in" target="_blank" rel="noopener noreferrer">cbse.gov.in</a></p>';
        return;
      }
      if (!list.length) {
        noticeMount.innerHTML = '<p class="notice-status">no notices yet</p>';
        return;
      }
      noticeMount.replaceChildren();
      list.forEach((n) => {
        const article = document.createElement('article');
        article.id = n.id;
        article.innerHTML = noticeHtml(n);
        const copy = article.querySelector('.notice-copy');
        copy.addEventListener('click', () => {
          if (!navigator.clipboard) return;
          navigator.clipboard
            .writeText(discordText(n))
            .then(() => {
              copy.innerHTML = CHECK_ICON;
              setTimeout(() => {
                copy.innerHTML = COPY_ICON;
              }, 1100);
            })
            .catch(() => {});
        });
        noticeMount.appendChild(article);
      });
      const nav = document.getElementById('sidenav');
      if (nav) {
        nav.replaceChildren(
          ...list.map((n) => {
            const a = document.createElement('a');
            a.className = 'nav-link';
            a.href = `#${n.id}`;
            a.textContent = n.title;
            return a;
          })
        );
      }
      jumpToHash();
    });
  }

  const recentNotices = document.getElementById('recentNotices');
  if (recentNotices) {
    noticesReady.then((list) => {
      if (!list || !list.length) return;
      list.slice(0, 3).forEach((n) => {
        const a = document.createElement('a');
        a.href = `/noticeboard/#${n.id}`;
        a.textContent = n.title;
        recentNotices.appendChild(a);
      });
      const board = document.createElement('a');
      board.href = '/noticeboard/';
      board.textContent = 'Noticeboard';
      recentNotices.appendChild(board);
      recentNotices.hidden = false;
    });
  }
});
