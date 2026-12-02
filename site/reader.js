/* The hosted reader receives the opening key only from the visitor. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const local = window.__localLetter;
  const storagePrefix = 'night-post:v1:' + location.pathname + ':';
  const read = name => {
    try { return localStorage.getItem(storagePrefix + name); } catch { return null; }
  };
  const save = (name, value) => {
    try { localStorage.setItem(storagePrefix + name, String(value)); } catch { /* Reading also works without storage. */ }
  };
  const unpack = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  let paragraphs = [];
  let sections = [];
  let size = Math.min(28, Math.max(16, Number(read('size')) || 19));
  let current = 0;
  let bookmark = Math.max(0, Number(read('fold')) || 0);
  let envelopePromise;
  const isReading = () => document.body.dataset.state === 'reading';
  const topInset = () => $('.mast').getBoundingClientRect().height + 36;

  function appearance(mode) {
    document.documentElement.dataset.light = mode === 'night' ? 'night' : 'day';
    $('#windowLight').setAttribute('aria-pressed', String(mode === 'night'));
    $('#windowLight').textContent = mode === 'night' ? '换回日光' : '换成夜灯';
    document.documentElement.style.setProperty('--reader-size', size + 'px');
    $('#sizeValue').textContent = size + ' px';
    document.querySelectorAll('[data-light-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lightChoice === document.documentElement.dataset.light));
    });
    document.querySelectorAll('[data-delta]').forEach(button => {
      button.disabled = Number(button.dataset.delta) < 0 ? size <= 16 : size >= 28;
    });
  }
  appearance(read('light'));
  $('#windowLight').addEventListener('click', () => {
    const mode = document.documentElement.dataset.light === 'night' ? 'day' : 'night';
    appearance(mode);
    save('light', mode);
  });
  document.querySelectorAll('[data-light-choice]').forEach(button => button.addEventListener('click', () => {
    appearance(button.dataset.lightChoice);
    save('light', button.dataset.lightChoice);
  }));
  document.querySelectorAll('[data-delta]').forEach(button => button.addEventListener('click', () => {
    const anchor = paragraphs[current];
    const previousTop = anchor?.getBoundingClientRect().top;
    size = Math.max(16, Math.min(28, size + Number(button.dataset.delta)));
    appearance(document.documentElement.dataset.light);
    save('size', size);
    if (anchor && isReading()) window.scrollBy(0, anchor.getBoundingClientRect().top - previousTop);
  }));

  function dialog(id) {
    const box = $(id);
    if (box.showModal) box.showModal();
    else box.setAttribute('open', '');
  }
  function close(box) {
    if (box.close) box.close(); else box.removeAttribute('open');
  }
  $('#preferences').addEventListener('click', () => dialog('#settings'));
  $('#tocToggle').addEventListener('click', () => dialog('#mobileContents'));
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => close(button.closest('dialog'))));
  document.querySelectorAll('dialog').forEach(box => box.addEventListener('click', event => {
    if (event.target === box) close(box);
  }));

  function jump(target, focus = false) {
    if (focus) {
      target.tabIndex = -1;
      target.focus({preventScroll:true});
    }
    window.scrollTo(0, Math.max(0, scrollY + target.getBoundingClientRect().top - topInset()));
    track();
  }
  function fillReader(data) {
    document.title = data.title + ' · 夜间信箱';
    const title = $('#bookTitle');
    title.replaceChildren(...data.titleLines.map(line => element('span', line)));
    $('#dek').textContent = data.opening;
    const article = $('#letter');
    article.replaceChildren();
    for (const [index, part] of data.sections.entries()) {
      const section = element('section', '', 'movement');
      section.id = 'leaf-' + (index + 1);
      const mark = element('p', '信笺 ' + String(index + 1).padStart(2, '0'), 'section-mark');
      mark.setAttribute('aria-hidden','true');
      section.append(mark, element('h2', part.label));
      const prose = element('div', '', 'prose');
      const end = data.sections[index + 1]?.start ?? data.paragraphs.length;
      for (let i = part.start; i < end; i++) {
        const line = element('p', data.paragraphs[i], data.styles[i]);
        line.dataset.p = i;
        prose.append(line);
      }
      section.append(prose);
      article.append(section);
      for (const nav of [$('#contents'), $('#mobileNav')]) {
        const link = element('button', part.label);
        link.type = 'button';
        link.dataset.section = index;
        link.addEventListener('click', event => {
          event.preventDefault();
          if ($('#mobileContents').hasAttribute('open')) close($('#mobileContents'));
          jump(section.querySelector('h2'), true);
        });
        nav.append(link);
      }
    }
    paragraphs = [...article.querySelectorAll('[data-p]')];
    sections = [...article.querySelectorAll('.movement')];
  }

  function track() {
    if (!isReading()) return;
    const inset = topInset();
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const first = paragraphs.findIndex(p => p.getBoundingClientRect().bottom > inset);
    current = atEnd || first < 0 ? paragraphs.length - 1 : first;
    const active = paragraphs[current].closest('.movement');
    const last = Math.max(0, sections.indexOf(active));
    document.querySelectorAll('[data-section]').forEach(link => {
      if (Number(link.dataset.section) === last) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    const total = document.documentElement.scrollHeight - innerHeight;
    const progress = Math.min(100, Math.max(0, Math.round(100 * scrollY / Math.max(total,1))));
    $('#progress').value = progress;
    $('#progressLabel').textContent = progress + '%';
    bookmark = current;
  }
  let scheduled = false;
  const update = () => {
    if (scheduled || !isReading()) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; track(); });
  };
  let savedTimer;
  addEventListener('scroll', () => {
    if (!isReading()) return;
    update();
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { if (isReading()) save('fold', bookmark); }, 280);
  }, {passive:true});
  addEventListener('resize', update);
  addEventListener('pagehide', () => { if (isReading()) { track(); save('fold', bookmark); } });
  function showCover(folded, reachedSignoff = false) {
    if (isReading()) { track(); save('fold', bookmark); }
    if (reachedSignoff) { bookmark = paragraphs.length - 1; save('fold', bookmark); }
    document.body.dataset.state = folded ? 'finished' : 'cover';
    $('#cover').hidden = false;
    $('#reader').hidden = true;
    $('#progressLabel').hidden = $('#progress').hidden = $('#tocToggle').hidden = $('#preferences').hidden = true;
    $('#keyEntry').hidden = true;
    $('#openLetter').hidden = false;
    $('#resumeLetter').hidden = !(bookmark > 0 && bookmark < paragraphs.length - 1);
    $('#openLetter').textContent = folded ? '再读一次' : '拆开这封信';
    document.body.dataset.fold = folded && bookmark >= paragraphs.length - 1 ? 'complete' : 'corner';
    $('#doorStatus').textContent = folded ? '信已折好。' : '';
    window.scrollTo(0,0);
    if (folded) $('#openLetter').focus({preventScroll:true});
  }
  function unfold(fromBookmark) {
    const start = fromBookmark ? Math.min(bookmark, paragraphs.length - 1) : 0;
    document.body.dataset.state = 'reading';
    $('#cover').hidden = true;
    $('#reader').hidden = false;
    $('#preferences').hidden = $('#tocToggle').hidden = $('#progress').hidden = $('#progressLabel').hidden = false;
    if (start > 0) jump(paragraphs[start], true);
    else { window.scrollTo(0,0); $('#letter').tabIndex = -1; $('#letter').focus({preventScroll:true}); track(); }
  }
  $('#openLetter').addEventListener('click', () => unfold(false));
  $('#resumeLetter').addEventListener('click', () => unfold(true));
  $('#foldLetter').addEventListener('click', () => showCover(true, true));
  $('.brand').addEventListener('click', event => {
    event.preventDefault();
    if (isReading()) showCover(true); else window.scrollTo(0,0);
  });
  $('.skip-link').addEventListener('click',event=>{
    event.preventDefault();
    const target = isReading() ? $('#letter') : $('#main');
    target.tabIndex = -1; target.focus({preventScroll:true});
  });

  async function loadEnvelope() {
    if (local) return local.payload;
    if (!envelopePromise) {
      envelopePromise = fetch('./letter.enc.json', {credentials:'omit'}).then(response => {
        if (!response.ok) throw new Error('network');
        return response.json();
      }).catch(error => { envelopePromise = undefined; throw error; });
    }
    return envelopePromise;
  }
  let unlocking = false;
  async function unlock(keyString) {
    if (unlocking || paragraphs.length) return;
    const status = $('#doorStatus');
    if (!/^[\w-]{43}$/.test(keyString)) {
      status.textContent = '钥匙格式不完整，请粘贴完整阅读链接或钥匙。';
      return;
    }
    if (!window.crypto?.subtle) {
      status.textContent = '这个浏览器暂时无法解封，请用系统浏览器打开。';
      return;
    }
    unlocking = true;
    let payload;
    try {
      payload = await loadEnvelope();
    } catch {
      status.textContent = '信封加载失败，请检查网络后再试。';
      unlocking = false;
      return;
    }
    try {
      const key = await crypto.subtle.importKey('raw', unpack(keyString), {name:'AES-GCM'}, false, ['decrypt']);
      const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(payload.iv)}, key, unpack(payload.data));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      fillReader(data);
      $('#accessKey').value = '';
      showCover(false);
    } catch {
      status.textContent = '这把钥匙没有打开信封，请核对后再试。';
    } finally {
      unlocking = false;
    }
  }
  function keyFrom(value) {
    const input = value.trim();
    const hash = input.indexOf('#');
    return hash >= 0 ? (new URLSearchParams(input.slice(hash + 1)).get('k') || '') : input;
  }
  $('#keyForm').addEventListener('submit', event => {
    event.preventDefault();
    void unlock(keyFrom($('#accessKey').value));
  });
  $('#keyEntry').hidden = false;
  const initialKey = local?.key || keyFrom(location.hash);
  if (initialKey) void unlock(initialKey);
})(); 
