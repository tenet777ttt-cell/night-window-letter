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
  let size = Math.min(28, Math.max(16, Number(read('size')) || (innerWidth <= 640 ? 18 : 19)));
  let current = 0;
  let bookmark = Math.max(0, Number(read('fold')) || 0);
  let envelopePromise;
  const isReading = () => document.body.dataset.state === 'reading';
  const topInset = () => $('.mast').getBoundingClientRect().height + 36;

  function appearance(mode) {
    document.documentElement.dataset.light = mode === 'night' ? 'night' : 'day';
    const label = mode === 'night' ? '切换日光' : '切换夜灯';
    $('#windowLight').setAttribute('aria-label', label);
    $('#windowLight').title = label;
    $('meta[name="theme-color"]').content = mode === 'night' ? '#0b1934' : '#afcfe2';
    document.documentElement.style.setProperty('--reader-size', size + 'px');
    $('#sizeValue').textContent = size + ' px';
    document.querySelectorAll('[data-light-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lightChoice === document.documentElement.dataset.light));
    });
    document.querySelectorAll('[data-delta]').forEach(button => {
      button.disabled = Number(button.dataset.delta) < 0 ? size <= 16 : size >= 28;
    });
  }
  appearance(read('light') || 'night');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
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
    paragraphs = data.paragraphs.map((text, index) => {
      const paragraph = element('p', text, data.styles[index]);
      paragraph.dataset.p = index;
      return paragraph;
    });
    article.replaceChildren(...paragraphs);
  }

  function track() {
    if (!isReading()) return;
    const inset = topInset();
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const first = paragraphs.findIndex(p => p.getBoundingClientRect().bottom > inset);
    current = atEnd || first < 0 ? paragraphs.length - 1 : first;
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
    $('#progressLabel').hidden = $('#progress').hidden = $('#preferences').hidden = true;
    $('#keyEntry').hidden = true;
    $('#openLetter').disabled = false;
    $('#resumeLetter').hidden = !(bookmark > 0 && bookmark < paragraphs.length - 1);
    $('#action').textContent = folded ? '再读一次' : '拆开这封信';
    $('#openLetter').setAttribute('aria-label',$('#action').textContent);
    document.body.dataset.fold = folded && bookmark >= paragraphs.length - 1 ? 'complete' : 'corner';
    $('#doorStatus').textContent = folded ? '信已折好。' : '';
    window.scrollTo(0,0);
    if (folded) $('#openLetter').focus({preventScroll:true});
  }
  function unfold(fromBookmark) {
    if (!['cover','finished'].includes(document.body.dataset.state)) return;
    document.body.dataset.state = 'opening';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showLetter(fromBookmark);
      return;
    }
    const envelope = $('.envelope');
    const finish = event => {
      if (event && event.animationName !== 'unwrap') return;
      clearTimeout(fallback);
      envelope.removeEventListener('animationend', finish);
      showLetter(fromBookmark);
    };
    const fallback = setTimeout(finish, 1550);
    envelope.addEventListener('animationend', finish);
  }
  function showLetter(fromBookmark) {
    const start = fromBookmark ? Math.min(bookmark, paragraphs.length - 1) : 0;
    document.body.dataset.state = 'reading';
    $('#cover').hidden = true;
    $('#reader').hidden = false;
    $('#preferences').hidden = $('#progress').hidden = $('#progressLabel').hidden = false;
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
      envelopePromise = fetch('./letter.enc.json?v=e8046a77', {credentials:'omit'}).then(response => {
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
    void unlock(keyFrom($('#accessKey').value) || keyFrom(location.hash));
  });
  async function tryLink() {
    if (paragraphs.length) return;
    const key = local?.key || keyFrom(location.hash);
    if (key) await unlock(key);
    $('#keyEntry').hidden = paragraphs.length > 0;
  }
  addEventListener('hashchange', tryLink);
  addEventListener('online', tryLink);
  void tryLink();
})();
