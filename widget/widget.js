// Chat widget. Drop <script src="widget.js"></script> on a page, then call
// ChatWidget.init({ apiUrl: '...' }). No build step, no dependencies except
// SignalR, which is pulled from a CDN lazily so this file stays small.
(function () {
  const vidKey = 'chat-widget-visitor-id';
  const nameKey = 'chat-widget-visitor-name';
  const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="24" height="24" fill="currentColor"><path d="M203.7 512.9s0 0 0 0l-37.8 26.7c-7.3 5.2-16.9 5.8-24.9 1.7S128 529 128 520l0-72-32 0c-53 0-96-43-96-96L0 128C0 75 43 32 96 32l320 0c53 0 96 43 96 96l0 224c0 53-43 96-96 96l-120.4 0-91.9 64.9zm64.3-104.1c8.1-5.7 17.8-8.8 27.7-8.8L416 400c26.5 0 48-21.5 48-48l0-224c0-26.5-21.5-48-48-48L96 80c-26.5 0-48 21.5-48 48l0 224c0 26.5 21.5 48 48 48l56 0c10.4 0 19.3 6.6 22.6 15.9 .9 2.5 1.4 5.2 1.4 8.1l0 49.7c32.7-23.1 63.3-44.7 91.9-64.9z"/></svg>';

  function visitorId() {
    let id = localStorage.getItem(vidKey);
    if (!id) {
      id = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(vidKey, id);
    }
    return id;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function loadSignalR() {
    if (window.signalR) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/microsoft-signalr/8.0.0/signalr.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('SignalR failed to load'));
      document.head.appendChild(s);
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    .cw-bubble { position: fixed; bottom: 24px; right: 24px; width: 56px; height: 56px;
      background: #a8461f; color: #fff; border-radius: 16px; display: flex;
      align-items: center; justify-content: center; cursor: pointer;
      box-shadow: 0 6px 16px rgba(0,0,0,.25); z-index: 999999; }
    .cw-window { position: fixed; bottom: 92px; right: 24px; width: 360px; height: 520px;
      background: #fff; border: 1px solid #e3ddd1; border-radius: 14px;
      box-shadow: 0 10px 28px rgba(0,0,0,.2); display: none; flex-direction: column;
      overflow: hidden; z-index: 999999; font: 14px -apple-system, sans-serif; color: #221e1a; }
    .cw-window.open { display: flex; }
    .cw-header { background: #211d19; color: #fff; padding: 14px 16px;
      display: flex; justify-content: space-between; align-items: center; }
    .cw-close { background: none; border: 0; color: #fff; font-size: 20px; cursor: pointer; }
    .cw-name { padding: 10px 14px; border-bottom: 1px solid #e3ddd1; }
    .cw-name input, .cw-input input { width: 100%; padding: 8px; border: 1px solid #d8d0c2;
      border-radius: 6px; font: inherit; box-sizing: border-box; }
    .cw-messages { flex: 1; padding: 14px; overflow-y: auto; background: #faf8f4;
      display: flex; flex-direction: column; gap: 8px; }
    .cw-msg { max-width: 78%; padding: 8px 12px; border-radius: 10px; }
    .cw-msg.me { align-self: flex-end; background: #a8461f; color: #fff; }
    .cw-msg.them { align-self: flex-start; background: #fff; border: 1px solid #e3ddd1; }
    .cw-msg small { display: block; opacity: .7; font-size: 11px; margin-top: 4px; }
    .cw-input { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #e3ddd1; }
    .cw-input input { flex: 1; }
    .cw-input button { background: #a8461f; color: #fff; border: 0; border-radius: 6px;
      padding: 8px 14px; cursor: pointer; }
    .cw-status { text-align: center; font-size: 12px; color: #7c7266; padding: 4px; }
  `;
  document.head.appendChild(style);

  async function init(opts) {
    const apiUrl = (opts && opts.apiUrl) || 'http://localhost:5000';
    const vid = visitorId();
    let name = localStorage.getItem(nameKey) || '';
    let hub, open = false, greeted = true;

    const bubble = document.createElement('div');
    bubble.className = 'cw-bubble';
    bubble.innerHTML = icon;
    document.body.appendChild(bubble);

    const win = document.createElement('div');
    win.className = 'cw-window';
    win.innerHTML = `
      <div class="cw-header"><strong>Chat with us</strong><button class="cw-close">×</button></div>
      <div class="cw-name" style="${name ? 'display:none' : ''}">
        <input placeholder="Your name (optional)" value="${esc(name)}">
      </div>
      <div class="cw-messages">
        <div style="text-align:center;color:#7c7266;padding:24px 20px;">
          Hey there — send us a message and we'll get back to you.
        </div>
      </div>
      <div class="cw-input">
        <input placeholder="Type a message…">
        <button>Send</button>
      </div>
      <div class="cw-status"></div>
    `;
    document.body.appendChild(win);

    const messages = win.querySelector('.cw-messages');
    const nameInput = win.querySelector('.cw-name input');
    const textInput = win.querySelector('.cw-input input');
    const status = win.querySelector('.cw-status');

    const toggle = () => {
      open = !open;
      win.classList.toggle('open', open);
      if (open) { textInput.focus(); messages.scrollTop = messages.scrollHeight; }
    };
    bubble.onclick = toggle;
    win.querySelector('.cw-close').onclick = toggle;

    nameInput.onchange = () => {
      name = nameInput.value.trim();
      if (name) localStorage.setItem(nameKey, name);
    };

    function addMessage(m) {
      if (greeted) { messages.innerHTML = ''; greeted = false; }
      const time = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const el = document.createElement('div');
      el.className = 'cw-msg ' + (m.sender === 'visitor' ? 'me' : 'them');
      el.innerHTML = `${esc(m.content)}<small>${esc(m.senderName)} · ${time}</small>`;
      messages.appendChild(el);
      messages.scrollTop = messages.scrollHeight;
    }

    async function send() {
      const text = textInput.value.trim();
      if (!text || !hub) return;
      textInput.value = '';
      try {
        await hub.invoke('SendVisitorMessage', {
          visitorId: vid, visitorName: name || 'Anonymous', content: text, pageUrl: location.href,
        });
      } catch (e) {
        console.error('[ChatWidget] send failed', e);
      }
    }
    win.querySelector('.cw-input button').onclick = send;
    textInput.onkeydown = e => { if (e.key === 'Enter') send(); };

    // Connect and load any open conversation this visitor already has.
    // A closed conversation is not restored — the next message starts a new one.
    try {
      await loadSignalR();
      status.textContent = 'Connecting…';
      hub = new signalR.HubConnectionBuilder().withUrl(apiUrl + '/hubs/chat').withAutomaticReconnect().build();
      hub.on('ReceiveMessage', m => {
        addMessage(m);
        if (!open && m.sender === 'agent') {
          bubble.style.background = '#4a7a4e';
          setTimeout(() => bubble.style.background = '#a8461f', 2000);
        }
      });
      await hub.start();
      await hub.invoke('JoinAsVisitor', vid);
      status.textContent = '';
    } catch (e) {
      status.textContent = 'Could not connect. Try again later.';
      console.error('[ChatWidget] connect failed', e);
    }

    try {
      const res = await fetch(apiUrl + '/api/conversations/by-visitor/' + vid);
      const data = res.ok ? await res.json() : null;
      if (data && data.conversation && data.conversation.status === 'open') {
        (data.messages || []).forEach(addMessage);
      }
    } catch (e) {
      console.warn('[ChatWidget] could not load history', e);
    }
  }

  window.ChatWidget = { init };
})();
