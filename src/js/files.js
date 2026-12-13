// Ayaz DE Modülü: files.js
// Uçbirim, Dosya Yöneticisi, Ofis PDF görüntüleyici ve .deb/AppImage paket yükleyici
(() => {
  'use strict';

  const TERMINAL_COMMANDS = [
    'help', 'clear', 'sync',
    'uname', 'whoami', 'uptime', 'date', 'hostname', 'id', 'arch', 'w', 'who',
    'ls', 'pwd', 'cat', 'echo', 'head', 'tail', 'grep', 'wc',
    'free', 'df', 'ps', 'top', 'which', 'lscpu', 'lsblk', 'cal',
    'apt-get', 'apt-cache',
  ];

  const TERMINAL_HELP = [
    'La salida proviene directamente del shell del sistema. Comandos permitidos:',
    '',
    'Sistema  uname -a, uptime, whoami, hostname, id, date, arch, w, who, lscpu',
    'Memoria  free -h, ps aux, top -b -n 1, sync',
    'Disco    df -h, ls, ls -la, lsblk',
    'Archivo  cat/head/tail/grep/wc — ruta absoluta solo archivos de telemetría permitidos, pwd',
    'Paquete  apt-get update, apt-get clean, apt-cache search <nombre>',
    'Shell    echo, clear, help',
    '',
    'Tab completa el nombre del comando, ↑ ↓ navega por el historial, "Terminal del sistema" abre xterm.',
    'Se rechazan los metacaracteres de shell (; | & > ` $) y binarios fuera de la lista.',
  ];

  // ============================================================================
  // 4. GERÇEK WEBKIT BASH TERMİNALİ (LIVE SHELL ENGINE)
  // ============================================================================
  const Terminal = {
    input: null,
    logs: null,
    viewport: null,
    history: [],
    hIndex: -1,

    init() {
      this.input = document.getElementById('term-input');
      this.logs = document.getElementById('term-logs');
      this.viewport = document.getElementById('term-viewport');

      // Kalıcı terminal geçmişini yükle
      try {
        const cached = SafeStorage.getItem('ankora_term_history');
        if (cached) {
          this.history = JSON.parse(cached);
          this.hIndex = this.history.length;
        }
      } catch (e) {
        this.history = [];
      }

      if (!this.input) return;

      this.input.addEventListener('keydown', async (e) => {
        if (e.key === 'Enter') {
          const raw = this.input.value.trim();
          if (!raw) return;
          this.input.value = '';
          await this.runCommand(raw);
        } else if (e.key === 'ArrowUp') {
          if (this.hIndex > 0) {
            this.hIndex--;
            this.input.value = this.history[this.hIndex];
          }
        } else if (e.key === 'ArrowDown') {
          if (this.hIndex < this.history.length - 1) {
            this.hIndex++;
            this.input.value = this.history[this.hIndex];
          } else {
            this.hIndex = this.history.length;
            this.input.value = '';
          }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          this.complete();
        }
      });

      // Terminal hızlı komut çipleri
      document.querySelectorAll('.term-chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const cmd = btn.getAttribute('data-cmd');
          if (cmd) this.runCommand(cmd);
        });
      });

      const btnClearLogs = document.getElementById('btn-term-clear-logs');
      if (btnClearLogs) {
        btnClearLogs.addEventListener('click', () => {
          if (this.logs) this.logs.replaceChildren();
        });
      }

      const btnSysTerm = document.getElementById('btn-sys-term');
      if (btnSysTerm) {
        btnSysTerm.addEventListener('click', () => {
          this.openSystemTerminal();
        });
      }
    },

    saveHistory() {
      try {
        if (this.history.length > 100) {
          this.history = this.history.slice(-100);
        }
        SafeStorage.setItem('ankora_term_history', JSON.stringify(this.history));
      } catch (e) {}
    },

    // Yazılan ilk kelimeyi izinli komut listesinden ve geçmişten tamamlar.
    complete() {
      if (!this.input) return;
      const typed = this.input.value;
      if (/\s/.test(typed)) return;
      const fromHistory = this.history.map(h => h.split(/\s+/)[0]);
      const words = Array.from(new Set(TERMINAL_COMMANDS.concat(fromHistory)));
      const hits = words.filter(w => w.startsWith(typed) && w !== typed).sort();
      if (hits.length === 1) {
        this.input.value = hits[0] + ' ';
      } else if (hits.length > 1) {
        this.log(`ankora@ankora-os:~$ ${typed}`, 'cmd');
        this.log(hits.join('  '), 'muted');
      }
    },

    // Sistemde kurulu terminal emülatörünü bulup ayrı pencerede açar.
    async openSystemTerminal() {
      try {
        await TauriBridge.invoke('launch_interactive_terminal', { command: null });
        this.log('La terminal del sistema se abrió en una ventana activa (xterm / x-terminal-emulator).', 'success');
        return 'xterm';
      } catch (e) {
        this.log(`No se pudo abrir la terminal del sistema: ${e.message || e}`, 'error');
        return null;
      }
    },

    async runCommand(command) {
      const clean = (command || '').trim();
      if (!clean) return '';

      this.log(`ankora@ankora-os:~$ ${clean}`, 'cmd');
      this.history.push(clean);
      this.hIndex = this.history.length;
      this.saveHistory();

      const parts = clean.split(/\s+/);
      let verb = parts[0].toLowerCase();
      let targetVerb = verb;
      if (verb === 'sudo' && parts.length > 1) {
        targetVerb = parts[1].toLowerCase();
      }

      if (clean.toLowerCase() === 'clear') {
        if (this.logs) this.logs.replaceChildren();
        return '';
      }

      // `help` Rust beyaz listesinde değil, kabuk tarafında karşılanır.
      if (verb === 'help') {
        TERMINAL_HELP.forEach(line => this.log(line, 'muted'));
        return '';
      }

      // Etkileşimli TUI programları (nano, vim, htop vb.) otomatik olarak gerçek sistem terminalinde çalıştırılır
      const interactiveCmds = [
        'nano', 'vim', 'vi', 'emacs', 'htop', 'top', 'btop', 'iotop',
        'less', 'more', 'man', 'alsamixer', 'nmtui', 'mc', 'ranger',
        'watch', 'journalctl', 'gdb', 'ssh', 'tmux', 'screen', 'python3', 'python',
        'bash', 'sh'
      ];

      if (interactiveCmds.includes(targetVerb)) {
        this.log(`Se detectó una herramienta TUI interactiva (${targetVerb}). Abriendo en la terminal interactiva del sistema...`, 'cmd');
        try {
          await TauriBridge.invoke('launch_interactive_terminal', { command: clean });
          this.log(`✓ '${clean}' se abrió correctamente en la ventana de terminal externa del sistema.`, 'success');
          return '';
        } catch (e) {
          this.log(`No se pudo iniciar la terminal: ${e.message || e}`, 'error');
          return '';
        }
      }

      try {
        const out = await TauriBridge.invoke('run_terminal_command', { command: clean });
        if (out) this.log(out, 'muted');
        return out;
      } catch (err) {
        this.log(String(err), 'error');
        throw err;
      }
    },

    log(text, type = 'muted') {
      if (!this.logs) return;
      // DOM eleman sayısını 150 ile sınırla (Bellek sızıntısı önleme)
      while (this.logs.children.length >= 150) {
        this.logs.removeChild(this.logs.firstChild);
      }
      const row = document.createElement('div');
      row.className = `term-row ${type}`;
      row.textContent = text;
      this.logs.appendChild(row);
      if (this.viewport) this.viewport.scrollTop = this.viewport.scrollHeight;
    }
  };

  // ============================================================================
  // ANKORA DOSYA YÖNETİCİSİ (NATIVE FILE MANAGER ENGINE)
  // ============================================================================
  const FileManager = {
    currentPath: '',
    userHome: '',
    items: [],
    selectedItem: null,
    // Ctrl + tık ile çoklu seçim (pano işlemleri bunu kullanır).
    selectedItems: [],
    // Gerçek XDG kullanıcı dizinleri (yerel ad/Türkçe ad farkını kapatır).
    xdgDirs: null,
    // Kopyala/kes panosu: [{path, name, is_dir}] + op ('copy' | 'cut')
    clipboard: [],
    clipboardOp: null,
    // Görünüm durumu: simge/liste/sıkı; sıralama; gizli dosyalar; zoom (-2..+3)
    viewMode: 'icons',
    sortKey: 'name',
    sortDir: 'asc',
    showHidden: false,
    zoom: 0,

    // UI dillerine uygun insan-tarih biçimi.
    formatTimestamp(ts) {
      if (!ts) return '-';
      try {
        return new Date(ts * 1000).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' });
      } catch (e) { return String(ts); }
    },

    // Boyutu okunur biçimde biçimler (byte -> KB/MB/GB).
    formatBytes(b) {
      if (!b && b !== 0) return '-';
      if (b < 1024) return `${b} B`;
      if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
      if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
      if (b < 1024 * 1024 * 1024 * 1024) return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
      return `${(b / 1024 / 1024 / 1024 / 1024).toFixed(2)} TB`;
    },

    // Mevcut sıralama/görünüm tercihini uygulayarak görünür ögeleri döndürür.
    visibleSorted(items) {
      let list = this.showHidden ? items.slice() : items.filter(it => !it.is_hidden);
      const dir = this.sortDir === 'desc' ? -1 : 1;
      const key = this.sortKey;
      list.sort((a, b) => {
        if (a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
        let r = 0;
        if (key === 'size') r = (a.size_bytes || 0) - (b.size_bytes || 0);
        else if (key === 'mtime') r = (a.mtime || 0) - (b.mtime || 0);
        else if (key === 'ext') r = String(a.ext || '').localeCompare(String(b.ext || ''), 'es-CL');
        else r = String(a.name || '').localeCompare(String(b.name || ''), 'es-CL', { sensitivity: 'base' });
        return r * dir;
      });
      return list;
    },

    applyViewMode() {
      const grid = document.getElementById('files-grid');
      if (!grid) return;
      grid.classList.toggle('files-mode-list', this.viewMode === 'list');
      grid.classList.toggle('files-mode-compact', this.viewMode === 'compact');
      const scale = 1 + this.zoom * 0.15;
      grid.style.setProperty('--files-card-scale', String(scale));
      const content = document.getElementById('files-content-area');
      if (content) content.style.fontSize = `${Math.round(100 * scale)}%`;
    },

    toggleHiddenFiles() {
      this.showHidden = !this.showHidden;
      this.refresh();
      ReportManager?.showToast(this.showHidden ? 'Mostrando archivos ocultos.' : 'Archivos ocultos ocultados.');
    },

    setSort(key) {
      if (this.sortKey === key) {
        this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        this.sortKey = key;
        this.sortDir = 'asc';
      }
      this.refresh();
    },

    zoomFiles(delta) {
      this.zoom = Math.max(-2, Math.min(3, this.zoom + delta));
      this.applyViewMode();
    },

    resetZoom() {
      this.zoom = 0;
      this.applyViewMode();
    },

    setViewMode(mode) {
      this.viewMode = mode;
      this.applyViewMode();
    },

    init() {
      // Gerçek klasör adları önden çözülür (İndirilenler/Downloads farkı).
      this.prefetchXdgDirs();
      const btnUp = document.getElementById('btn-files-up');
      const btnRefresh = document.getElementById('btn-files-refresh');
      const btnNewFolder = document.getElementById('btn-files-new-folder');
      const btnOpenTerm = document.getElementById('btn-files-open-term');

      if (btnUp) btnUp.addEventListener('click', () => this.navigateUp());
      if (btnRefresh) btnRefresh.addEventListener('click', () => this.refresh());
      if (btnNewFolder) btnNewFolder.addEventListener('click', () => this.promptNewFolder());
      if (btnOpenTerm) btnOpenTerm.addEventListener('click', () => this.openTerminalHere());

      document.querySelectorAll('.files-sidebar-item').forEach(item => {
        item.addEventListener('click', () => {
          document.querySelectorAll('.files-sidebar-item').forEach(i => i.classList.remove('active'));
          item.classList.add('active');
          const p = item.getAttribute('data-path');
          if (p === 'home') this.loadDirectory('');
          else if (p === 'trash') this.loadTrash();
          else if (p === 'network') this.promptNetworkShare();
          else if (['desktop', 'downloads', 'docs', 'pics', 'music', 'videos'].includes(p)) {
            // XDG dizinleri backend'den okunur; sistem dili İngilizce de olsa
            // Türkçe de olsa kenar çubuğu gerçek klasöre gider.
            const key = { desktop: 'desktop', downloads: 'download', docs: 'documents', pics: 'pictures', music: 'music', videos: 'videos' }[p];
            const hit = this.xdgDirs && this.xdgDirs[key];
            if (hit) {
              this.loadDirectory(hit);
              return;
            }
            const trMap = {
              desktop: 'Masaüstü',
              downloads: 'İndirilenler',
              docs: 'Belgeler',
              pics: 'Resimler',
              music: 'Müzik',
              videos: 'Videolar'
            };
            this.loadDirectory(this.userHome ? `${this.userHome}/${trMap[p]}` : trMap[p]);
          } else if (p) {
            this.loadDirectory(p);
          }
        });
      });

      this.initFileMenus();
      this.initEmptyAreaMenu();
      this.initPathBarEditor();
      this.initKeyboardShortcuts();
      this.initProgressListener();
      this.loadDirectory('');
    },

    initPathBarEditor() {
      const bar = document.getElementById('files-path-bar');
      if (!bar) return;
      bar.addEventListener('click', (e) => {
        if (e.target.closest('.files-crumb') || e.target.closest('.files-path-input')) return;
        this.openPathEditor();
      });
    },

    openPathEditor() {
      const bar = document.getElementById('files-path-bar');
      const crumbs = document.getElementById('files-breadcrumbs');
      if (!bar || !crumbs) return;
      if (bar.querySelector('.files-path-input')) {
        bar.querySelector('.files-path-input').select();
        return;
      }
      crumbs.style.display = 'none';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'files-path-input';
      inp.value = this.currentPath || this.userHome || '/';
      inp.style.cssText = 'flex:1;min-width:120px;background:transparent;border:none;outline:none;color:inherit;font-size:12.5px;font-family:inherit;';
      const close = () => {
        inp.remove();
        crumbs.style.display = '';
      };
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          let target = inp.value.trim().replace(/\\+/g, '/');
          if (target === '~' || target.startsWith('~/')) {
            const h = this.userHome || '/home/ankora';
            target = target === '~' ? h : `${h}${target.slice(1)}`;
          }
          close();
          if (target) this.loadDirectory(target);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      });
      inp.addEventListener('blur', close);
      bar.appendChild(inp);
      inp.focus();
      inp.select();
    },

    getSelectedTargets() {
      if (Array.isArray(this.selectedItems) && this.selectedItems.length > 0) {
        return this.selectedItems.slice();
      }
      return this.selectedItem ? [this.selectedItem] : [];
    },

    selectAllVisible() {
      const cards = Array.from(document.querySelectorAll('#files-grid .files-item-card'));
      if (!cards.length) return;
      const visible = this.visibleSorted(this.items || []);
      this.selectedItems = visible.slice();
      this.selectedItem = visible[visible.length - 1] || null;
      cards.forEach(c => c.classList.add('selected'));
      const statusSelected = document.getElementById('files-status-selected');
      if (statusSelected) {
        statusSelected.textContent = `${this.selectedItems.length} elementos seleccionados`;
      }
    },

    async trashSelected() {
      const picks = this.getSelectedTargets();
      if (!picks.length) {
        ReportManager?.showToast('Selecciona un elemento primero.', 'error');
        return;
      }
      if (this.isTrashView) {
        await this.permanentDeleteSelected();
        return;
      }
      let okCount = 0;
      for (const it of picks) {
        try {
          await TauriBridge.invoke('move_to_trash', { path: it.path });
          okCount++;
        } catch (e) {
          ReportManager?.showToast(`No se pudo mover a la papelera (${it.name}): ${e.message || e}`, 'error');
        }
      }
      if (okCount > 0) {
        ReportManager?.showToast(okCount > 1 ? `${okCount} elementos movidos a la papelera.` : 'Elemento movido a la papelera.');
        this.refresh();
        DesktopFiles?.refresh?.();
      }
    },

    async permanentDeleteSelected() {
      const picks = this.getSelectedTargets();
      if (!picks.length) {
        ReportManager?.showToast('Selecciona un elemento primero.', 'error');
        return;
      }
      const msg = picks.length > 1
        ? `¿Eliminar permanentemente los ${picks.length} elementos seleccionados? ¡Esta acción no se puede deshacer!`
        : `¿Eliminar permanentemente '${picks[0].name}'? ¡Esta acción no se puede deshacer!`;
      if (!confirm(msg)) return;
      let okCount = 0;
      for (const it of picks) {
        try {
          await TauriBridge.invoke('delete_file', { path: it.path });
          okCount++;
        } catch (e) {
          ReportManager?.showToast(`No se pudo eliminar (${it.name}): ${e.message || e}`, 'error');
        }
      }
      if (okCount > 0) {
        ReportManager?.showToast(okCount > 1 ? `${okCount} elementos eliminados permanentemente.` : 'Elemento eliminado permanentemente.');
        if (this.isTrashView) this.loadTrash();
        else this.refresh();
        DesktopFiles?.refresh?.();
      }
    },

    initKeyboardShortcuts() {
      if (this._keysBound) return;
      this._keysBound = true;
      document.addEventListener('keydown', (e) => {
        const winFiles = document.getElementById('win-files');
        if (!winFiles || !winFiles.classList.contains('open') || !winFiles.classList.contains('active')) return;
        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) return;

        const key = (e.key || '').toLowerCase();
        if (e.ctrlKey && e.shiftKey && key === 'n') {
          e.preventDefault();
          this.promptNewFolder();
        } else if (e.ctrlKey && !e.altKey && key === 'h') {
          e.preventDefault();
          this.toggleHiddenFiles();
        } else if ((e.ctrlKey && !e.altKey && key === 'l') || (e.altKey && key === 'd')) {
          e.preventDefault();
          this.openPathEditor();
        } else if (e.ctrlKey && !e.altKey && key === 'a') {
          e.preventDefault();
          this.selectAllVisible();
        } else if (e.ctrlKey && !e.altKey && key === 'c') {
          e.preventDefault();
          this.clipboardAdd('copy');
        } else if (e.ctrlKey && !e.altKey && key === 'x') {
          e.preventDefault();
          this.clipboardAdd('cut');
        } else if (e.ctrlKey && !e.altKey && key === 'v') {
          e.preventDefault();
          this.pasteClipboard();
        } else if (e.key === 'F2') {
          e.preventDefault();
          if (this.selectedItem && !this.isTrashView) this.promptRename(this.selectedItem);
        } else if (e.key === 'Delete') {
          e.preventDefault();
          if (e.shiftKey) this.permanentDeleteSelected();
          else this.trashSelected();
        } else if (e.key === 'F5' || (e.ctrlKey && key === 'r')) {
          e.preventDefault();
          this.refresh();
        } else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowUp')) {
          e.preventDefault();
          this.navigateUp();
        } else if (e.key === 'Enter' && this.selectedItem && !this.isTrashView) {
          e.preventDefault();
          this.openItem(this.selectedItem);
        }
      });
    },

    // Üst menü çubuğu (Dosya / Düzenle / Görünüm / Hakkında).
    initFileMenus() {
      const bar = document.getElementById('files-menubar');
      if (!bar) return;
      bar.querySelectorAll('.files-menu-trigger').forEach(trigger => {
        trigger.addEventListener('click', () => {
          const name = trigger.getAttribute('data-menu');
          bar.querySelectorAll('.files-menu-trigger').forEach(t => t.classList.toggle('open-menu', t === trigger));
          this.showTopMenu(name, trigger);
        });
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.files-menubar')) {
          bar.querySelectorAll('.files-menu-trigger.open-menu').forEach(t => t.classList.remove('open-menu'));
          document.getElementById('files-top-menu')?.remove();
        }
      });
    },

    // Menü çubuğu açılır menüsü: Öğeleri sırala vs. içerik dinamik kurulu.
    showTopMenu(name, trigger) {
      const old = document.getElementById('files-top-menu');
      if (old) old.remove();
      const rect = trigger.getBoundingClientRect();
      const menu = document.createElement('div');
      menu.id = 'files-top-menu';
      menu.className = 'desktop-context-menu files-top-menu open';
      let items = '';
      if (name === 'file') {
        items = `
          <div class="ctx-item" data-act="new-folder"><span>Crear carpeta</span></div>
          <div class="ctx-item" data-act="new-doc"><span>Crear documento</span></div>
          <div class="ctx-item" data-act="new-file"><span>Crear archivo</span></div>
          <div class="ctx-item" data-act="term"><span>Abrir terminal aquí</span></div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-act="props-here"><span>Propiedades</span></div>
          <div class="ctx-item" data-act="close"><span>Cerrar</span></div>
        `;
      } else if (name === 'edit') {
        items = `
          <div class="ctx-item" data-act="copy"><span>Copiar</span></div>
          <div class="ctx-item" data-act="paste"><span>Pegar</span></div>
          <div class="ctx-item" data-act="cut"><span>Cortar</span></div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-act="trash"><span>Mover a la papelera</span></div>
          <div class="ctx-item" data-act="delete"><span>Eliminar permanentemente</span></div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-act="shortcut"><span>Crear acceso directo</span></div>
        `;
      } else if (name === 'view') {
        items = `
          <div class="context-menu-category">Ordenar elementos</div>
          <div class="ctx-item" data-act="sort-name"><span>Nombre</span></div>
          <div class="ctx-item" data-act="sort-size"><span>Tamaño</span></div>
          <div class="ctx-item" data-act="sort-ext"><span>Tipo</span></div>
          <div class="ctx-item" data-act="sort-mtime"><span>Fecha</span></div>
          <div class="ctx-item" data-act="sort-dir-toggle"><span>Ascendente / Descendente (${this.sortDir === 'asc' ? 'ascendente' : 'descendente'})</span></div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-act="zoom-in"><span>Acercar</span></div>
          <div class="ctx-item" data-act="zoom-out"><span>Alejar</span></div>
          <div class="ctx-item" data-act="zoom-reset"><span>Tamaño normal</span></div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-act="view-icons"><span>Vista de íconos</span></div>
          <div class="ctx-item" data-act="view-list"><span>Vista de lista</span></div>
          <div class="ctx-item" data-act="view-compact"><span>Vista compacta</span></div>
          <div class="ctx-item" data-act="hidden"><span>Mostrar archivos ocultos (Ctrl+H)</span></div>
        `;
      } else if (name === 'about') {
        items = `
          <div class="ctx-item" data-act="about"><span>Acerca de Aura Desktop</span></div>
        `;
      }
      menu.innerHTML = items;
      document.body.appendChild(menu);
      const w = menu.offsetWidth || 220;
      menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - w - 10))}px`;
      menu.style.top = `${rect.bottom + 4}px`;

      menu.querySelectorAll('.ctx-item').forEach(el => {
        el.addEventListener('click', () => {
          menu.remove();
          document.querySelectorAll('.files-menu-trigger.open-menu').forEach(t => t.classList.remove('open-menu'));
          const act = el.getAttribute('data-act');
          this.handleMenuAction(act);
        });
      });
    },

    handleMenuAction(act) {
      switch (act) {
        case 'new-folder': this.promptNewFolder(); break;
        case 'new-doc': this.promptCreateFile('Nuevo documento', 'doc'); break;
        case 'new-file': this.promptCreateFile('Nuevo archivo', 'file'); break;
        case 'term': this.openTerminalHere(); break;
        case 'props-here': this.promptProperties(this.selectedItem || { name: this.currentPath || '/', path: this.currentPath || '/', is_dir: true }); break;
        case 'close': WindowManager.close('win-files'); break;
        case 'copy': this.clipboardAdd('copy'); break;
        case 'cut': this.clipboardAdd('cut'); break;
        case 'paste': this.pasteClipboard(); break;
        case 'trash':
          this.trashSelected();
          break;
        case 'delete':
          this.permanentDeleteSelected();
          break;
        case 'shortcut': this.createShortcut(this.selectedItem); break;
        case 'sort-name': this.setSort('name'); break;
        case 'sort-size': this.setSort('size'); break;
        case 'sort-ext': this.setSort('ext'); break;
        case 'sort-mtime': this.setSort('mtime'); break;
        case 'sort-dir-toggle': this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; this.refresh(); break;
        case 'zoom-in': this.zoomFiles(1); break;
        case 'zoom-out': this.zoomFiles(-1); break;
        case 'zoom-reset': this.resetZoom(); break;
        case 'view-icons': this.setViewMode('icons'); break;
        case 'view-list': this.setViewMode('list'); break;
        case 'view-compact': this.setViewMode('compact'); break;
        case 'hidden': this.toggleHiddenFiles(); break;
        case 'about':
          WindowManager.open('win-settings');
          document.querySelector('.settings-nav-item[data-pane="pane-set-about"]')?.click();
          break;
      }
    },

    nextUniqueLeaf(baseName) {
      const existing = new Set((this.items || []).map(it => String(it.name || '').toLocaleLowerCase('es-CL')));
      if (!existing.has(baseName.toLocaleLowerCase('es-CL'))) return baseName;
      const dotIdx = baseName.lastIndexOf('.');
      const hasExt = dotIdx > 0;
      const stem = hasExt ? baseName.slice(0, dotIdx) : baseName;
      const ext = hasExt ? baseName.slice(dotIdx) : '';
      for (let n = 2; n <= 99; n++) {
        const cand = `${stem} (${n})${ext}`;
        if (!existing.has(cand.toLocaleLowerCase('es-CL'))) return cand;
      }
      return `${stem} (${Date.now().toString().slice(-4)})${ext}`;
    },

    // Klasör/belge oluştur: hem boş-alan sağ tığı hem Dosya menüsünden.
    async promptCreateFile(kind, what) {
      if (this.isTrashView) {
        ReportManager?.showToast('No se pueden crear archivos nuevos dentro de la papelera.', 'error');
        return;
      }
      const defName = this.nextUniqueLeaf(what === 'doc' ? 'Nuevo documento.md' : 'Nuevo archivo.txt');
      const name = prompt(what === 'doc' ? 'Nombre del documento: (ej. Notas.md)' : 'Nombre del archivo:', defName);
      if (!name || !name.trim()) return;
      const clean = this.nextUniqueLeaf(name.trim().replace(/[\\/:*?"<>|\0]/g, '-'));
      let content = '';
      const baseDir = this.currentPath || this.userHome || '/home/ankora';
      const target = `${baseDir === '/' ? '' : baseDir}/${clean}`;
      if (what === 'doc') {
        if (clean.toLowerCase().endsWith('.md')) content = `# ${clean.replace(/\.[^.]+$/, '')}\n\n`;
        else if (clean.toLowerCase().endsWith('.html')) content = '<!DOCTYPE html>\n<html lang="es">\n<head><meta charset="utf-8"><title>Documento</title></head>\n<body>\n\n</body>\n</html>\n';
        else content = '';
      }
      try {
        await TauriBridge.invoke('write_text_file', { path: target, content });
        ReportManager?.showToast(`'${clean}' creado.`);
        this.refresh();
      } catch (e) {
        // write_text_file yoksa fallback: dosya üstünde touch benzeri create_folder mekanizması kullanılamaz; hata göster.
        ReportManager?.showToast(`No se pudo crear: ${e.message || e}`, 'error');
      }
    },

    // Seçili ögeyi(leri) panoya ekler ('copy' | 'cut').
    clipboardAdd(op) {
      const picks = (Array.isArray(this.selectedItems) && this.selectedItems.length > 1)
        ? this.selectedItems.slice()
        : (this.selectedItem ? [this.selectedItem] : []);
      if (!picks.length) {
        ReportManager?.showToast('Selecciona un elemento primero.', 'error');
        return;
      }
      this.clipboard = picks;
      this.clipboardOp = op;
      ReportManager?.showToast(op === 'cut'? `${this.clipboard.length} elementos cortados (esperando para pegar).` : `${this.clipboard.length} elementos copiados al portapapeles.`);
      this.updateClipboardStatus();
    },

    updateClipboardStatus() {
      const el = document.getElementById('files-status-selected');
      if (!el) return;
      if (!this.clipboard.length) {
        el.textContent = '';
        return;
      }
      const suffix = this.clipboardOp === 'cut' ? 'cortado(s)' : 'copiado(s)';
      el.textContent = `${this.clipboard.length} elementos ${suffix}`;
    },

    async pasteClipboard() {
      if (!this.clipboard.length) {
        ReportManager?.showToast('No hay elementos en el portapapeles.', 'error');
        return;
      }
      if (this.isTrashView) {
        ReportManager?.showToast('No se puede pegar dentro de la papelera.', 'error');
        return;
      }
      const wasCut = this.clipboardOp === 'cut';
      for (const entry of this.clipboard) {
        try {
          // Çöp kutusu görünümümce currentPath güncellenmez; o durumda ev
          // dizini hedeflenir, pano taşıma hedefi buzdolabı olmasın.
          const res = await TauriBridge.invoke('copy_path_c', {
            sourcePath: entry.path,
            destPath: this.currentPath || this.userHome,
            moveOp: wasCut
          });
          ReportManager?.showToast(res || 'Operación completada.');
        } catch (e) {
          ReportManager?.showToast(`Operación fallida: ${e.message || e}`, 'error');
        }
      }
      if (wasCut) { this.clipboard = []; this.clipboardOp = null; }
      this.updateClipboardStatus();
      this.refresh();
    },

    async createShortcut(item) {
      if (!item || this.isTrashView) {
        ReportManager?.showToast('Selecciona primero un elemento para crear el acceso directo.', 'error');
        return;
      }
      // Masaüstü XDG adı İngilizce olabilir: gerçek dizin adı XDG'den alınır.
      const deskDir = (this.xdgDirs && this.xdgDirs.desktop) || `${this.userHome}/Masaüstü`;
      const base = item.name.replace(/\s+/g, ' ').trim();
      const candidates = [base, `${base} (enlace)`, `${base} (enlace)2`, `${base} (enlace)3`];
      for (const leaf of candidates) {
        const link = `${deskDir}/${leaf}`;
        try {
          await TauriBridge.invoke('create_symlink', { sourcePath: item.path, linkPath: link });
          ReportManager?.showToast(`Acceso directo creado: ${link}`);
          DesktopFiles?.refresh?.();
          return;
        } catch (e) {
          // Aynı adlı kısayol var: sonraki adı dene.
        }
      }
      ReportManager?.showToast('No se pudo crear el acceso directo: no hay un nombre disponible.', 'error');
    },

    async permanentDelete(item) {
      if (!item) return;
      if (!confirm(`¿Eliminar permanentemente '${item.name}'? ¡Esta acción no se puede deshacer!`)) return;
      try {
        await TauriBridge.invoke('delete_file', { path: item.path });
        ReportManager?.showToast('Elemento eliminado permanentemente.');
        if (this.isTrashView) this.loadTrash();
        else this.refresh();
      } catch (e) {
        ReportManager?.showToast(`No se pudo eliminar: ${e.message || e}`, 'error');
      }
    },

    // Boş alana sağ tık: klasör/belge oluştur, yapıştır, sırala, zoom, görünüm,
    // terminal, özellikler. (Kullanıcı istek listesi: klasör-boş-alan menüsü.)
    initEmptyAreaMenu() {
      const area = document.getElementById('files-content-area');
      if (!area) return;
      area.addEventListener('click', (e) => {
        if (e.target.closest('.files-item-card')) return;
        document.querySelectorAll('#files-grid .files-item-card.selected').forEach(c => c.classList.remove('selected'));
        this.selectedItem = null;
        this.selectedItems = [];
        const statusSelected = document.getElementById('files-status-selected');
        if (statusSelected) statusSelected.textContent = this.clipboard.length ? '' : 'Ningún elemento seleccionado';
      });
      area.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.files-item-card')) return;
        e.preventDefault();
        this.showEmptyAreaContextMenu(e);
      });
    },

    showEmptyAreaContextMenu(e) {
      let menu = document.getElementById('files-empty-context-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'files-empty-context-menu';
        menu.className = 'desktop-context-menu file-context-menu';
        document.body.appendChild(menu);
      }
      menu.innerHTML = `
        <div class="ctx-item" data-act="new-folder"><svg class="glyph"><use href="#ico-folder"></use></svg><span>Crear carpeta</span></div>
        <div class="ctx-item" data-act="new-doc"><svg class="glyph"><use href="#ico-file-text"></use></svg><span>Crear documento</span></div>
        <div class="ctx-item" data-act="new-file"><svg class="glyph"><use href="#ico-file"></use></svg><span>Crear archivo</span></div>
        <div class="ctx-divider"></div>
        <div class="ctx-item" data-act="paste"><svg class="glyph"><use href="#ico-copy"></use></svg><span>Pegar</span></div>
        <div class="ctx-divider"></div>
        <div class="context-menu-category">Ordenar elementos</div>
        <div class="ctx-item" data-act="sort-name"><span>Nombre</span></div>
        <div class="ctx-item" data-act="sort-size"><span>Tamaño</span></div>
        <div class="ctx-item" data-act="sort-ext"><span>Tipo</span></div>
        <div class="ctx-item" data-act="sort-mtime"><span>Fecha</span></div>
        <div class="ctx-item" data-act="sort-dir-toggle"><span>Ascendente / Descendente (${this.sortDir === 'asc' ? 'ascendente' : 'descendente'})</span></div>
        <div class="ctx-divider"></div>
        <div class="ctx-item" data-act="zoom-in"><span>Acercar</span></div>
        <div class="ctx-item" data-act="zoom-out"><span>Alejar</span></div>
        <div class="ctx-item" data-act="zoom-reset"><span>Tamaño normal</span></div>
        <div class="ctx-divider"></div>
        <div class="ctx-item" data-act="view-icons"><span>Vista de íconos</span></div>
        <div class="ctx-item" data-act="view-list"><span>Vista de lista</span></div>
        <div class="ctx-item" data-act="view-compact"><span>Vista compacta</span></div>
        <div class="ctx-item" data-act="hidden"><span>Archivos ocultos</span></div>
        <div class="ctx-divider"></div>
        <div class="ctx-item" data-act="term"><svg class="glyph"><use href="#ico-terminal"></use></svg><span>Abrir terminal aquí</span></div>
        <div class="ctx-item" data-act="props-here"><svg class="glyph"><use href="#ico-settings"></use></svg><span>Propiedades</span></div>
      `;
      const x = Math.min(e.clientX, window.innerWidth - 250);
      const y = Math.min(e.clientY, window.innerHeight - 400);
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      menu.classList.add('open');
      const closeMenu = () => {
        menu.classList.remove('open');
        document.removeEventListener('click', closeMenu);
      };
      setTimeout(() => document.addEventListener('click', closeMenu), 10);
      menu.querySelectorAll('.ctx-item').forEach(btn => {
        btn.addEventListener('click', () => {
          closeMenu();
          this.handleMenuAction(btn.getAttribute('data-act'));
        });
      });
    },

    // Kopyalama/taşıma canlı ilerleme: "0.4 MB / 12.0 MB — 3 sn" (hata listesi #5).
    initProgressListener() {
      // Tauri olay dinleyicisi (fs-progress)
      TauriBridge.listen('fs-progress', (event) => {
        const now = Date.now();
        // 5 saniye sessizlik yeni işlem sayılır: süre sayacı sıfırlanır.
        if (!this._progLast || now - this._progLast > 5000) this._progStart = now;
        this._progLast = now;
        const p = event.payload || {};
        if (!p.op) return;
        const elapsed = Math.round((now - this._progStart) / 1000);
        const msg = p.op === 'print'
          ? p.current
          : `${this.formatBytes(p.bytes_done)} / ${this.formatBytes(p.total_bytes)} — ${p.files_done}/${p.total_files} elementos — ${elapsed} s`;
        const el = document.getElementById('files-status-count');
        if (el) el.textContent = msg;
      });
    },

    // XDG dizinlerini önden çeker; Dosyalar açılmadan hazır olur.
    prefetchXdgDirs() {
      if (this.xdgDirs) return Promise.resolve(this.xdgDirs);
      return TauriBridge.invoke('get_xdg_user_dirs', {})
        .then(d => {
          if (d && d.home) {
            this.xdgDirs = d;
            this.userHome = d.home;
          }
          return this.xdgDirs;
        })
        .catch(() => null);
    },

    async loadDirectory(dirPath) {
      this.isTrashView = false;
      const breadcrumbs = document.getElementById('files-breadcrumbs');
      const grid = document.getElementById('files-grid');
      const statusCount = document.getElementById('files-status-count');
      const statusSelected = document.getElementById('files-status-selected');

      try {
        const res = await TauriBridge.invoke('list_directory', { path: dirPath });
        if (!res) return;

        if (res.home_dir) this.userHome = res.home_dir;
        this.currentPath = res.current_path || dirPath;
        this.items = res.items || [];
        // Gizli (nokta ile başlayan) ögeler dosya yöneticisinde listelenmez;
        // gizli yapılandırma dosyaları "boş/gereksiz" satırlar gibi görünüyordu.
        const visibleItems = this.visibleSorted(this.items);
        this.selectedItem = null;
        this.selectedItems = [];

        if (breadcrumbs) {
          breadcrumbs.replaceChildren();
          const parts = this.currentPath.split('/').filter(Boolean);
          
          const rootCrumb = document.createElement('span');
          rootCrumb.className = `files-crumb ${parts.length === 0 ? 'active' : ''}`;
          rootCrumb.textContent = '/';
          rootCrumb.title = 'Directorio raíz (/)';
          rootCrumb.addEventListener('click', () => this.loadDirectory('/'));
          breadcrumbs.appendChild(rootCrumb);

          let builtPath = '';
          parts.forEach((part, idx) => {
            builtPath += '/' + part;
            const targetPath = builtPath;

            const sep = document.createElement('span');
            sep.className = 'files-crumb-sep';
            sep.textContent = '›';
            breadcrumbs.appendChild(sep);

            const crumb = document.createElement('span');
            crumb.className = `files-crumb ${idx === parts.length - 1 ? 'active' : ''}`;
            crumb.textContent = part;
            crumb.title = targetPath;
            crumb.addEventListener('click', () => this.loadDirectory(targetPath));
            breadcrumbs.appendChild(crumb);
          });
        }

        if (statusCount) {
          statusCount.textContent = `${visibleItems.length} elementos`;
        }
        if (statusSelected) {
          statusSelected.textContent = 'Ningún elemento seleccionado';
        }

        if (grid) {
          grid.replaceChildren();
          if (visibleItems.length === 0) {
            const emptyNotice = document.createElement('div');
            emptyNotice.className = 'files-empty-state';
            emptyNotice.innerHTML = `
              <div style="font-size: 38px; opacity: 0.5; margin-bottom: 8px;"><svg class="glyph" aria-hidden="true"><use href="#ico-folder-open"></use></svg></div>
              <div style="font-size: 13px; font-weight: 600; color: var(--text-secondary);">Esta carpeta está vacía</div>
              <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 4px;">Puedes agregar un nuevo directorio usando el botón "Nueva carpeta".</div>
            `;
            grid.appendChild(emptyNotice);
            return;
          }

          const frag = document.createDocumentFragment();
          visibleItems.forEach(item => {
            const card = document.createElement('div');
            card.className = 'files-item-card';
            card.title = `${item.name} (${item.size_str || '-'})`;
            card.draggable = true;

            let icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-file"></use></svg>';
            let badge = '';
            if (item.is_dir) {
              icon = '<img class="files-native-folder-icon" src="icons/linux/folder.svg" width="38" height="38" alt="" draggable="false">';
            } else if (item.ext === 'deb') {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-package"></use></svg>';
              badge = '<span class="file-card-badge deb">PAQUETE DEB</span>';
            } else if (item.ext === 'exe' || item.ext === 'msi') {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-package"></use></svg>';
              badge = '<span class="file-card-badge" style="background:rgba(59,130,246,0.18);color:#60a5fa;border-color:rgba(59,130,246,0.3);">APP WIN</span>';
            } else if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-image"></use></svg>';
            } else if (['pdf', 'doc', 'docx', 'odt'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-file-text"></use></svg>';
            } else if (['txt', 'md', 'csv', 'json', 'xml', 'toml', 'js', 'ts', 'tsx', 'jsx', 'py', 'sh', 'css', 'html', 'c', 'cpp', 'h', 'rs', 'go', 'java', 'sql'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-edit"></use></svg>';
            } else if (['zip', 'tar', 'gz', 'xz', '7z', 'bz2'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-archive"></use></svg>';
              badge = '<span class="file-card-badge" style="background:rgba(234,179,8,0.2);color:#fde047;border-color:rgba(234,179,8,0.3);">ARCHIVO</span>';
            } else if (['mp3', 'ogg', 'wav', 'flac'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-music"></use></svg>';
            } else if (['mp4', 'mkv', 'avi', 'webm', 'mov'].includes(item.ext)) {
              icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-film"></use></svg>';
            }

            card.innerHTML = safeHtml`
              <div class="files-item-icon">${trustedHtml(icon)}</div>
              <div class="files-item-name">${item.name}</div>
              <div class="files-item-size">${item.size_str || (item.is_dir ? 'Carpeta' : '-')}</div>
              ${trustedHtml(badge)}
            `;

            // Sürükle-Bırak (Drag & Drop)
            card.addEventListener('dragstart', (e) => {
              e.dataTransfer.setData('text/plain', item.path);
            });

            if (item.is_dir) {
              card.addEventListener('dragover', (e) => {
                e.preventDefault();
                card.classList.add('drag-over');
              });
              card.addEventListener('dragleave', () => {
                card.classList.remove('drag-over');
              });
              card.addEventListener('drop', async (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                const srcPath = e.dataTransfer.getData('text/plain');
                if (srcPath && srcPath !== item.path) {
                  await this.moveItem(srcPath, item.path);
                }
              });
            }

            card.addEventListener('click', (e) => {
              e.stopPropagation();
              if (e.ctrlKey || e.metaKey) {
                // Ctrl ile çoklu seçim: seçili listede varsa çıkar, yoksa ekle.
                this.selectedItems = this.selectedItems || [];
                const exists = this.selectedItems.findIndex(i => i.path === item.path);
                if (exists === -1) {
                  this.selectedItems.push(item);
                  card.classList.add('selected');
                } else {
                  this.selectedItems.splice(exists, 1);
                  card.classList.remove('selected');
                }
                this.selectedItem = item;
                if (statusSelected) {
                  statusSelected.textContent = this.selectedItems.length > 1
                    ? `${this.selectedItems.length} elementos seleccionados`
                    : `${item.name} (${item.is_dir ? 'Carpeta' : item.size_str})`;
                }
                return;
              }
              document.querySelectorAll('.files-item-card').forEach(c => c.classList.remove('selected'));
              card.classList.add('selected');
              this.selectedItem = item;
              this.selectedItems = [item];
              if (statusSelected) {
                statusSelected.textContent = `${item.name} (${item.is_dir ? 'Carpeta' : item.size_str})`;
              }
            });

            card.addEventListener('dblclick', (e) => {
              e.stopPropagation();
              this.openItem(item);
            });

            // Sağ Tık Özel Dosya Bağlam Menüsü
            card.addEventListener('contextmenu', (e) => {
              e.preventDefault();
              e.stopPropagation();
              this.showFileContextMenu(e, item);
            });

            frag.appendChild(card);
          });
          grid.appendChild(frag);
        }
        this.applyViewMode();

      } catch (err) {
        Terminal.log(`[ERROR DE ARCHIVO] No se pudo leer el directorio: ${err}`, 'error');
        // Dizin bulunamadığında arka planda sessizce ev dizinine düşülüyordu;
        // kullanıcı her klasörde aynı dosyaları görüyordu.
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(`No se pudo abrir la carpeta: ${err.message || err}`, 'error');
        }
      }
    },

    async openItem(item) {
      if (item.is_dir) {
        this.loadDirectory(item.path);
        return;
      }

      // 1. Paket Dosyaları (.deb ve .AppImage): Görsel Paket Yükleyici penceresini aç
      if (item.ext === 'deb' || item.ext === 'appimage') {
        if (typeof PackageInstallerManager !== 'undefined') {
          PackageInstallerManager.open(item.path);
          return;
        }
      }

      // 1b. Windows Çalıştırılabilirleri (.exe / .msi): Wine yönlendirmesi
      if (item.ext === 'exe' || item.ext === 'msi') {
        await this.promptWindowsExecutable(item);
        return;
      }

      // 2. Metin, Kod ve Konfigürasyon Dosyaları
      const codeExts = ['txt', 'md', 'csv', 'json', 'xml', 'toml', 'js', 'ts', 'tsx', 'jsx', 'py', 'sh', 'css', 'html', 'log', 'conf', 'ini', 'yml', 'yaml', 'c', 'cpp', 'h', 'rs', 'go', 'java', 'sql'];
      if (codeExts.includes(item.ext)) {
        try {
          const doc = await TauriBridge.invoke('read_document_file', { filePath: item.path });
          // Arka uç {file_name, file_type, content} nesnesi döndürür; nesnenin
          // kendisi textarea'ya yazılsaydı içerik "[object Object]" görünüyordu.
          const text = (doc && typeof doc === 'object') ? doc.content : doc;
          if (text !== undefined && text !== null && typeof NotepadManager !== 'undefined' && NotepadManager.textarea) {
            NotepadManager.textarea.value = String(text);
            NotepadManager.updateCounts();
            WindowManager.open('win-notepad');
            Terminal.log(`[BLOC DE NOTAS] '${item.name}' abierto.`, 'muted');
            return;
          }
        } catch (e) {
          Terminal.log(`[BLOC DE NOTAS] No se pudo abrir el archivo: ${e}`, 'error');
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast(`No se pudo abrir el archivo: ${e.message || e}`, 'error');
          }
          return;
        }
      }

      // 3. Görsel Dosyalar — Office çerçevesinde data URI olarak gösterilir
      if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(item.ext)) {
        try {
          const doc = await TauriBridge.invoke('read_document_file', { filePath: item.path });
          if (doc && doc.file_type === 'image') {
            OfficeManager.renderDocument(doc);
            WindowManager.open('win-office');
            Terminal.log(`[IMAGEN] '${item.name}' mostrada.`, 'muted');
          } else if (doc && typeof doc === 'object') {
            OfficeManager.renderDocument(doc);
            WindowManager.open('win-office');
          }
        } catch (e) {
          Terminal.log(`[IMAGEN] No se pudo abrir el archivo: ${e}`, 'error');
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast(`No se pudo abrir la imagen: ${e.message || e}`, 'error');
          }
        }
        return;
      }

      // 4. PDF Dosyaları — yola bağlı harici açıcı yerine Office çerçevesinde
      //    gömülü olarak render edilir (dış açıcı ISO'da kurulu değil).
      if (item.ext === 'pdf') {
        try {
          const doc = await TauriBridge.invoke('read_document_file', { filePath: item.path });
          if (doc && typeof doc === 'object') {
            OfficeManager.renderDocument(doc);
            WindowManager.open('win-office');
            Terminal.log(`[OFICINA] '${item.name}' abierto con Office.`, 'success');
          }
        } catch (e) {
          Terminal.log(`[OFICINA] No se pudo abrir el PDF: ${e}`, 'error');
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast(`No se pudo abrir el PDF: ${e.message || e}`, 'error');
          }
        }
        return;
      }

      // 5. Diğer dosyalar
      Terminal.log(`[ABRIENDO] ${item.name}...`, 'cmd');
      try {
        await TauriBridge.invoke('open_path', { path: item.path });
        Terminal.log(`[ÉXITO] ${item.name} abierto.`, 'success');
      } catch (e) {
        Terminal.log(`[ERROR] No se pudo abrir el archivo: ${e}`, 'error');
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(`No se pudo abrir el archivo: ${e.message || e}`, 'error');
        }
      }
    },

    async promptWindowsExecutable(item) {
      if (!item || !item.path) return;
      try {
        await TauriBridge.invoke('launch_application', { exec: `wine "${item.path}"` });
        ReportManager?.showToast(`Iniciando '${item.name}' con Wine...`);
      } catch (e) {
        const msg = String(e && (e.message || e) || '');
        const installWine = confirm(
          `'${item.name}' es un archivo de Windows (.${item.ext || 'exe'}).\n\n` +
          `No funciona directamente en Linux, pero puedes ejecutarlo con la capa de compatibilidad Wine desde la Tienda de Aura Desktop.\n\n` +
          `(${msg || 'Wine no está instalado'})\n\n` +
          `¿Deseas abrir la página de Wine en la Tienda de Aura Desktop?`
        );
        if (installWine) {
          WindowManager.open('win-store');
          const winePkg = (typeof StoreManager !== 'undefined' && Array.isArray(StoreManager.packages))
            ? StoreManager.packages.find(p => p.id === 'wine')
            : null;
          if (winePkg && typeof StoreManager.openDetail === 'function') {
            StoreManager.openDetail(winePkg);
          } else {
            const sInput = document.getElementById('store-search');
            if (sInput) {
              sInput.value = 'wine';
              if (typeof StoreManager !== 'undefined') StoreManager.render('wine');
            }
          }
        }
      }
    },

    async promptNewFolder() {
      if (this.isTrashView) {
        ReportManager?.showToast('No se puede crear una carpeta nueva dentro de la papelera.', 'error');
        return;
      }
      const defName = this.nextUniqueLeaf('Nueva carpeta');
      const folderName = prompt('Nombre de la nueva carpeta:', defName);
      if (!folderName || !folderName.trim()) return;

      const cleanName = folderName.trim().replace(/[\\/:*?"<>|\0]/g, '');
      if (!cleanName) {
        ReportManager?.showToast('Nombre de carpeta inválido.', 'error');
        return;
      }
      const existing = (this.items || []).some(it => String(it.name || '').toLocaleLowerCase('es-CL') === cleanName.toLocaleLowerCase('es-CL'));
      const finalName = existing ? this.nextUniqueLeaf(cleanName) : cleanName;

      const baseDir = this.currentPath || this.userHome || '/home/ankora';
      const targetPath = (baseDir.endsWith('/') ? baseDir : baseDir + '/') + finalName;
      Terminal.log(`[CARPETA] Creando '${targetPath}'...`, 'cmd');

      try {
        await TauriBridge.invoke('create_folder', { path: targetPath });
        Terminal.log(`[CARPETA] '${finalName}' creada correctamente.`, 'success');
        if (finalName !== cleanName) {
          ReportManager?.showToast(`'${cleanName}' ya existía, así que se creó '${finalName}'.`);
        } else {
          ReportManager?.showToast(`Carpeta '${finalName}' creada.`);
        }
        await this.refresh();
        DesktopFiles?.refresh?.();
      } catch (err) {
        Terminal.log(`[ERROR] No se pudo crear la carpeta: ${err}`, 'error');
        ReportManager?.showToast(`No se pudo crear la carpeta: ${err}`, 'error');
      }
    },

    navigateUp() {
      if (!this.currentPath || this.currentPath === '/' || this.currentPath === '') return;
      const parts = this.currentPath.split('/').filter(Boolean);
      parts.pop();
      const parentPath = parts.length === 0 ? '/' : '/' + parts.join('/');
      this.loadDirectory(parentPath);
    },

    refresh() {
      if (this.isTrashView) {
        this.loadTrash();
      } else {
        this.loadDirectory(this.currentPath || this.userHome || '/home/ankora');
      }
    },

    openTerminalHere(dirOverride) {
      const targetDir = dirOverride || this.currentPath || this.userHome || '/home/ankora';
      TauriBridge.invoke('launch_interactive_terminal', { command: null, cwd: targetDir })
        .then(() => {
          Terminal.log(`[TERMINAL] Terminal del sistema abierta en '${targetDir}'.`, 'success');
          ReportManager?.showToast(`Terminal abierta: ${targetDir}`);
        })
        .catch(() => {
          WindowManager.open('win-terminal');
          Terminal.log(`[TERMINAL] Directorio de trabajo: ${targetDir}`, 'muted');
        });
    },

    async loadTrash() {
      this.isTrashView = true;
      const breadcrumbs = document.getElementById('files-breadcrumbs');
      const grid = document.getElementById('files-grid');
      const statusCount = document.getElementById('files-status-count');
      const statusSelected = document.getElementById('files-status-selected');

      if (breadcrumbs) {
        clearEl(breadcrumbs);
        const crumb = document.createElement('span');
        crumb.className = 'files-crumb active';
        crumb.textContent = 'Papelera';
        breadcrumbs.appendChild(crumb);
      }

      if (grid) {
        clearEl(grid);
        const loading = document.createElement('div');
        loading.style.cssText = 'padding:20px;text-align:center;color:var(--text-muted);font-size:13px;';
        loading.textContent = 'Cargando papelera...';
        grid.appendChild(loading);
      }

      try {
        const items = await TauriBridge.invoke('list_trash') || [];
        this.items = items;
        this.selectedItem = null;

        if (statusCount) statusCount.textContent = `${items.length} elementos`;
        if (statusSelected) statusSelected.textContent = 'Ningún elemento seleccionado';

        if (!grid) return;
        grid.replaceChildren();

        const banner = document.createElement('div');
        banner.className = 'trash-banner';
        banner.innerHTML = safeHtml`
          <span><strong>Papelera</strong> (${items.length} elementos): Los archivos eliminados se guardan aquí.</span>
          <button class="btn-pkg" id="btn-empty-trash-action" style="background:#ef4444;border:none;color:#fff;padding:4px 12px;border-radius:4px;cursor:pointer;font-size:11.5px;font-weight:600;">Vaciar papelera</button>
        `;
        banner.querySelector('#btn-empty-trash-action').addEventListener('click', () => this.emptyTrash());
        grid.appendChild(banner);

        if (items.length === 0) {
          const emptyNotice = document.createElement('div');
          emptyNotice.className = 'files-empty-state';
          emptyNotice.innerHTML = `
            <div style="opacity: 0.45; margin-bottom: 10px;"><svg class="glyph" style="width:32px;height:32px;" aria-hidden="true"><use href="#ico-trash"></use></svg></div>
            <div style="font-size: 13px; font-weight: 600; color: var(--text-secondary);">La papelera está vacía</div>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 4px;">Tus archivos eliminados se guardan aquí de forma segura.</div>
          `;
          grid.appendChild(emptyNotice);
          return;
        }

        const frag = document.createDocumentFragment();
        items.forEach(item => {
          const card = document.createElement('div');
          card.className = 'files-item-card';
          card.title = `${item.name} (${item.size_str || '-'})`;

          let icon = '<svg class="glyph" aria-hidden="true"><use href="#ico-file"></use></svg>';
          if (item.is_dir) {
            icon = '<img class="files-native-folder-icon" src="icons/linux/folder.svg" width="38" height="38" alt="" draggable="false">';
          }

          card.innerHTML = safeHtml`
            <div class="files-item-icon">${trustedHtml(icon)}</div>
            <div class="files-item-name">${item.name}</div>
            <div class="files-item-size">${item.size_str || (item.is_dir ? 'Carpeta' : '-')}</div>
            <button class="btn-restore-item" style="margin-top:6px;font-size:10.5px;padding:3px 8px;background:rgba(37,99,235,0.2);color:#93c5fd;border:1px solid rgba(59,130,246,0.3);border-radius:4px;cursor:pointer;">Restaurar</button>
          `;

          card.querySelector('.btn-restore-item').addEventListener('click', (e) => {
            e.stopPropagation();
            this.restoreTrashItem(item.name);
          });

          card.addEventListener('click', (e) => {
            e.stopPropagation();
            document.querySelectorAll('.files-item-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            this.selectedItem = item;
            if (statusSelected) {
              statusSelected.textContent = `${item.name} (${item.is_dir ? 'Carpeta' : item.size_str})`;
            }
          });

          card.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.showFileContextMenu(e, item);
          });

          frag.appendChild(card);
        });
        grid.appendChild(frag);

      } catch (err) {
        Terminal.log(`[ERROR DE PAPELERA] ${err}`, 'error');
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast('No se pudo listar la papelera: ' + err, 'error');
        }
      }
    },

    async emptyTrash() {
      if (!confirm('¿Estás seguro de que quieres eliminar permanentemente todos los archivos de la papelera?')) return;
      try {
        const res = await TauriBridge.invoke('empty_trash');
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(res || 'Papelera vaciada.');
        }
        this.loadTrash();
      } catch (e) {
        alert('No se pudo vaciar la papelera: ' + e);
      }
    },

    async restoreTrashItem(fileName) {
      try {
        const res = await TauriBridge.invoke('restore_trash_item', { fileName });
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(res || 'Archivo restaurado.');
        }
        this.loadTrash();
      } catch (e) {
        alert('No se pudo restaurar: ' + e);
      }
    },

    async moveToTrash(filePath) {
      try {
        await TauriBridge.invoke('move_to_trash', { path: filePath });
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast('Elemento movido a la papelera.');
        }
        this.refresh();
      } catch (e) {
        alert('No se pudo mover a la papelera: ' + e);
      }
    },

    async moveItem(srcPath, destDir) {
      try {
        await TauriBridge.invoke('move_path', { sourcePath: srcPath, destPath: destDir });
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast('Elemento movido.');
        }
        this.refresh();
      } catch (e) {
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast('No se pudo mover: ' + e, 'error');
        }
      }
    },

    async extractArchive(archivePath) {
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast('Extrayendo archivo...');
      }
      try {
        const res = await TauriBridge.invoke('extract_archive', { archivePath });
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(res || 'Archivo extraído.');
        }
        this.refresh();
      } catch (e) {
        alert('No se pudo extraer el archivo: ' + e);
      }
    },

    async createArchive(sourcePath, type = 'zip') {
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast('Creando archivo comprimido...');
      }
      try {
        const res = await TauriBridge.invoke('create_archive', { sourcePath, archiveType: type });
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(res || 'Archivo comprimido creado.');
        }
        this.refresh();
      } catch (e) {
        alert('No se pudo crear el archivo comprimido: ' + e);
      }
    },

    promptNetworkShare() {
      const uri = prompt(
        'Conectar a recurso compartido de red (SMB / SFTP / FTP / NFS):\nEjemplo:\n  smb://192.168.1.100/compartido\n  sftp://usuario@servidor/var/www\n\nDirección:',
        'smb://192.168.1.'
      );
      if (!uri || !uri.trim()) return;
      const cleanUri = uri.trim();
      Terminal.log(`[CONEXIÓN DE RED] Conectando a ${cleanUri}...`, 'cmd');
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast(`Conectando al recurso de red: ${cleanUri}`);
      }
      TauriBridge.invoke('open_path', { path: cleanUri })
        .then(() => {
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast('Conexión de red abierta.');
          }
        })
        .catch(err => {
          Terminal.log(`[ERROR DE RED] ${err}`, 'error');
          alert('No se pudo conectar al recurso de red: ' + err);
        });
    },

    showFileContextMenu(e, item) {
      let menu = document.getElementById('file-context-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'file-context-menu';
        menu.className = 'desktop-context-menu file-context-menu';
        document.body.appendChild(menu);
      }

      const isArchive = ['zip', 'tar', 'gz', 'xz', '7z', 'bz2', 'tgz', 'txz'].includes(item.ext);
      const isTrash = this.isTrashView;
      const isImage = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(item.ext);
      const isDesktopEntry = (!item.is_dir && item.ext === 'desktop');
      const isExecutableFile = (!item.is_dir && item.ext === 'sh');
      let menuHtml = '';

      if (isTrash) {
        menuHtml = `
          <div class="ctx-item" data-action="restore">
            <svg class="glyph"><use href="#ico-refresh"></use></svg>
            <span>Restaurar elemento</span>
          </div>
          <div class="ctx-divider"></div>
          <div class="ctx-item ctx-danger" data-action="permanent-delete">
            <svg class="glyph"><use href="#ico-x"></use></svg>
            <span>Eliminar permanentemente</span>
          </div>
        `;
      } else {
        menuHtml = `
          <div class="ctx-item" data-action="open">
            <svg class="glyph"><use href="#ico-folder-open"></use></svg>
            <span>${item.is_dir ? 'Abrir' : 'Abrir (Aplicación predeterminada)'}</span>
          </div>
          ${!item.is_dir ? `
          <div class="ctx-item" data-action="open-with">
            <svg class="glyph"><use href="#ico-settings"></use></svg>
            <span>Abrir con...</span>
          </div>
          ` : ''}
          ${isDesktopEntry ? `
          <div class="ctx-item" data-action="set-default-app">
            <svg class="glyph"><use href="#ico-package"></use></svg>
            <span>Establecer como aplicación predeterminada</span>
          </div>
          ` : ''}
          ${isImage ? `
          <div class="ctx-item" data-action="set-wallpaper">
            <svg class="glyph"><use href="#ico-image"></use></svg>
            <span>Establecer como fondo de escritorio</span>
          </div>
          ` : ''}
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-action="cut">
            <svg class="glyph"><use href="#ico-x"></use></svg>
            <span>Cortar</span>
          </div>
          <div class="ctx-item" data-action="fps-copy">
            <svg class="glyph"><use href="#ico-copy"></use></svg>
            <span>Copiar</span>
          </div>
          <div class="ctx-item" data-action="copy-to">
            <svg class="glyph"><use href="#ico-inbox"></use></svg>
            <span>Copiar a...</span>
          </div>
          <div class="ctx-item" data-action="shortcut">
            <svg class="glyph"><use href="#ico-zap"></use></svg>
            <span>Crear acceso directo</span>
          </div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-action="rename">
            <svg class="glyph"><use href="#ico-edit"></use></svg>
            <span>Renombrar</span>
          </div>
          ${isArchive ? `
          <div class="ctx-item" data-action="extract">
            <svg class="glyph"><use href="#ico-archive"></use></svg>
            <span>Extraer archivo aquí</span>
          </div>
          ` : ''}
          <div class="ctx-item" data-action="archive-zip">
            <svg class="glyph"><use href="#ico-archive"></use></svg>
            <span>Crear archivo (ZIP)</span>
          </div>
          <div class="ctx-item" data-action="archive-tar">
            <svg class="glyph"><use href="#ico-archive"></use></svg>
            <span>Crear archivo (TAR.GZ)</span>
          </div>
          <div class="ctx-divider"></div>
          <div class="ctx-item ctx-danger" data-action="trash">
            <svg class="glyph"><use href="#ico-trash"></use></svg>
            <span>Mover a la papelera</span>
          </div>
          <div class="ctx-item ctx-danger" data-action="permanent-delete">
            <svg class="glyph"><use href="#ico-x"></use></svg>
            <span>Eliminar permanentemente</span>
          </div>
          ${!item.is_dir ? `
          <div class="ctx-item" data-action="print">
            <svg class="glyph"><use href="#ico-file-text"></use></svg>
            <span>Imprimir archivo</span>
          </div>
          <div class="ctx-item" data-action="email">
            <svg class="glyph"><use href="#ico-inbox"></use></svg>
            <span>Enviar por correo</span>
          </div>
          ` : `
          <div class="ctx-item" data-action="email">
            <svg class="glyph"><use href="#ico-inbox"></use></svg>
            <span>Enviar por correo</span>
          </div>
          <div class="ctx-item" data-action="open-term-here-inside">
            <svg class="glyph"><use href="#ico-terminal"></use></svg>
            <span>Abrir terminal aquí</span>
          </div>
          `}
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-action="open-term-here">
            <svg class="glyph"><use href="#ico-terminal"></use></svg>
            <span>Abrir terminal aquí</span>
          </div>
          <div class="ctx-item" data-action="copy-path">
            <svg class="glyph"><use href="#ico-copy"></use></svg>
            <span>Copiar ruta del archivo</span>
          </div>
          <div class="ctx-divider"></div>
          <div class="ctx-item" data-action="properties">
            <svg class="glyph"><use href="#ico-settings"></use></svg>
            <span>Propiedades</span>
          </div>
        `;
      }

      menu.innerHTML = menuHtml;

      const x = Math.min(e.clientX, window.innerWidth - 250);
      const y = Math.min(e.clientY, window.innerHeight - 400);
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      menu.classList.add('open');

      const closeMenu = () => {
        menu.classList.remove('open');
        document.removeEventListener('click', closeMenu);
      };
      setTimeout(() => document.addEventListener('click', closeMenu), 10);

      menu.querySelectorAll('.ctx-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-action');
          closeMenu();
          switch (act) {
            case 'open': this.openItem(item); break;
            case 'open-with': this.promptOpenWith(item); break;
            case 'set-default-app':
              TauriBridge.invoke('set_as_default_app', { appPath: item.path })
                .then(msg => ReportManager?.showToast(msg || 'Aplicación predeterminada asignada.'))
                .catch(err => ReportManager?.showToast(`No se pudo asignar: ${err.message || err}`, 'error'));
              break;
            case 'set-wallpaper':
              TauriBridge.invoke('set_desktop_wallpaper', { filePath: item.path })
                .then(msg => {
                  if (typeof ThemeManager !== 'undefined' && ThemeManager.setCustomWallpaper) {
                    ThemeManager.setCustomWallpaper(item.path);
                  }
                  ReportManager?.showToast(msg || 'Fondo de pantalla actualizado.');
                })
                .catch(err => ReportManager?.showToast(`Error: ${err.message || err}`, 'error'));
              break;
            case 'cut':
              this.selectedItem = item;
              this.clipboardAdd('cut');
              break;
            case 'fps-copy':
              this.selectedItem = item;
              this.clipboardAdd('copy');
              break;
            case 'copy-to': this.promptCopyTo(item); break;
            case 'shortcut': this.createShortcut(item); break;
            case 'rename': this.promptRename(item); break;
            case 'open-term-here': {
              const targetDir = item.is_dir ? item.path : (item.path.substring(0, item.path.lastIndexOf('/')) || '/');
              this.openTerminalHere(targetDir);
              break;
            }
            case 'open-term-here-inside':
              this.openTerminalHere(item.path);
              break;
            case 'restore': this.restoreTrashItem(item.name); break;
            case 'extract': this.extractArchive(item.path); break;
            case 'archive-zip': this.createArchive(item.path, 'zip'); break;
            case 'archive-tar': this.createArchive(item.path, 'tar.gz'); break;
            case 'copy-path':
              navigator.clipboard.writeText(item.path).then(() => {
                ReportManager?.showToast('Ruta del archivo copiada al portapapeles.');
              });
              break;
            case 'trash': this.moveToTrash(item.path); break;
            case 'permanent-delete': this.permanentDelete(item); break;
            case 'print':
              TauriBridge.invoke('print_file', { path: item.path })
                .then(msg => ReportManager?.showToast(msg || 'Imprimiendo...'))
                .catch(err => ReportManager?.showToast(`No se pudo imprimir: ${err.message || err}`, 'error'));
              break;
            case 'email':
              TauriBridge.invoke('email_file', { path: item.path })
                .then(msg => ReportManager?.showToast(msg || 'Aplicación de correo abierta.'))
                .catch(err => ReportManager?.showToast(`No se pudo abrir el correo: ${err.message || err}`, 'error'));
              break;
            case 'properties': this.promptProperties(item); break;
          }
        });
      });
    },

    // Yeniden adlandır: masaüstü dosyalarındaki move_path yolu kullanılır.
    async promptRename(item) {
      if (!item) return;
      const name = prompt('Nuevo nombre:', item.name);
      if (!name || !name.trim() || name.trim() === item.name) return;
      const clean = name.trim().replace(/[\\/:*?"<>|\0]/g, '-');
      const dir = item.path.substring(0, item.path.lastIndexOf('/')) || '/';
      const dest = `${dir}/${clean}`;
      try {
        await TauriBridge.invoke('move_path', { sourcePath: item.path, destPath: dest });
        ReportManager?.showToast(`'${item.name}' → '${clean}'`);
        this.refresh();
        DesktopFiles?.refresh?.();
      } catch (e) {
        ReportManager?.showToast(`No se pudo renombrar: ${e.message || e}`, 'error');
      }
    },

    // "Şuraya Kopyala": küçük dizin seçici (masaüstü/ana dizin/USB/dizin dolaş).
    async promptCopyTo(item) {
      const prev = document.getElementById('modal-copy-to');
      if (prev) prev.remove();

      const overlay = document.createElement('div');
      overlay.id = 'modal-copy-to';
      overlay.className = 'modal-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:99990;';
      overlay.innerHTML = safeHtml`
        <div style="background:var(--bg-panel,#16181d);border:1px solid rgba(255,255,255,0.12);border-radius:12px;min-width:440px;max-width:560px;max-height:70vh;display:flex;flex-direction:column;overflow:hidden;">
          <div style="padding:14px 16px 8px;font-weight:700;font-size:14px;">Copiar a — ${item.name}</div>
          <div id="copyto-quick" style="display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 8px;"></div>
          <div id="copyto-crumb" style="padding:0 16px 8px;font-size:12px;color:var(--text-secondary,#9aa3b2);"></div>
          <div id="copyto-list" style="flex:1;overflow-y:auto;padding:4px 8px;"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;padding:10px 14px;border-top:1px solid rgba(255,255,255,0.08);">
            <button id="copyto-cancel" style="padding:6px 14px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);background:transparent;color:inherit;cursor:pointer;">Cancelar</button>
            <button id="copyto-ok" style="padding:6px 14px;border-radius:6px;border:none;background:#2563eb;color:#fff;cursor:pointer;font-weight:600;">Copiar aquí</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      let currentDir = this.currentPath || this.userHome || '/';
      const listEl = overlay.querySelector('#copyto-list');
      const crumbEl = overlay.querySelector('#copyto-crumb');
      const close = () => overlay.remove();

      // Hızlı hedefler: XDG klasörleri + bağlı diskler (USB ve dahili bölümler).
      // Aksi hâlde iletişim yalnız mevcut dizinin altına bakar; masaüstü,
      // USB ve ikinci disk hiç görünmez.
      const quickEl = overlay.querySelector('#copyto-quick');
      const quickTargets = [];
      const xdg = this.xdgDirs || {};
      [['Escritorio', xdg.desktop], ['Documentos', xdg.documents], ['Imágenes', xdg.pictures], ['Descargas', xdg.download]]
        .forEach(([label, dir]) => { if (dir) quickTargets.push([label, dir]); });
      try {
        const drives = await TauriBridge.invoke('get_removable_drives');
        (drives || []).forEach(d => {
          if (d.mountpoint) quickTargets.push([d.label || d.name || 'Disco', d.mountpoint]);
        });
      } catch (e) {}
      quickTargets.forEach(([label, dir]) => {
        const chip = document.createElement('button');
        chip.className = 'copyto-quick-chip';
        chip.textContent = label;
        chip.title = dir;
        chip.addEventListener('click', () => browse(dir));
        quickEl.appendChild(chip);
      });

      const browse = async (dir) => {
        currentDir = dir;
        crumbEl.textContent = dir;
        clearEl(listEl);
        const loadingDiv = document.createElement('div');
        loadingDiv.style.cssText = 'padding:10px;color:var(--text-muted);font-size:12px;';
        loadingDiv.textContent = 'Cargando...';
        listEl.appendChild(loadingDiv);
        try {
          const res = await TauriBridge.invoke('list_directory', { path: dir });
          clearEl(listEl);
          const dirs = (res.items || []).filter(it => it.is_dir && !it.is_hidden).sort((a, b) => a.name.localeCompare(b.name, 'es-CL'));
          if (dir !== '/') {
            const up = document.createElement('div');
            up.className = 'copyto-row';
            const upSpan = document.createElement('span');
            upSpan.style.cssText = 'padding:6px 8px;font-size:12.5px;cursor:pointer;';
            upSpan.textContent = '↩ Directorio superior';
            up.appendChild(upSpan);
            up.addEventListener('click', () => browse(dir.split('/').slice(0, -1).join('/') || '/'));
            listEl.appendChild(up);
          }
          dirs.forEach(d => {
            const row = document.createElement('div');
            row.className = 'copyto-row';
            row.innerHTML = safeHtml`<span style="padding:6px 8px;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg class="glyph" style="width:14px;height:14px;" aria-hidden="true"><use href="#ico-folder"></use></svg>${d.name}</span>`;
            row.addEventListener('click', () => browse(d.path));
            listEl.appendChild(row);
          });
          if (!dirs.length && dir === '/') {
            const noSub = document.createElement('div');
            noSub.style.cssText = 'padding:10px;color:var(--text-muted);font-size:12px;';
            noSub.textContent = 'No hay subcarpetas.';
            listEl.appendChild(noSub);
          }
        } catch (err) {
          clearEl(listEl);
          const errDiv = document.createElement('div');
          errDiv.style.cssText = 'padding:10px;color:#f87171;font-size:12px;';
          errDiv.textContent = `No se pudo leer la carpeta: ${String(err.message || err)}`;
          listEl.appendChild(errDiv);
        }
      };

      overlay.querySelector('#copyto-cancel').addEventListener('click', close);
      overlay.addEventListener('click', (ev) => { if (ev.target === overlay) close(); });
      overlay.querySelector('#copyto-ok').addEventListener('click', async () => {
        close();
        try {
          await TauriBridge.invoke('copy_path_c', { sourcePath: item.path, destPath: currentDir, moveOp: false });
          ReportManager?.showToast(`'${item.name}' copiado a: ${currentDir}`);
          this.refresh();
        } catch (err) {
          ReportManager?.showToast(`No se pudo copiar: ${err.message || err}`, 'error');
        }
      });
      browse(currentDir);
    },

    // "Özellikler" iletşim penceresi: Genel + Simge + İzinler sekmeleri.
    async promptProperties(item) {
      if (!item || !item.path) return;
      const prev = document.getElementById('modal-file-props');
      if (prev) prev.remove();
      const overlay = document.createElement('div');
      overlay.id = 'modal-file-props';
      overlay.className = 'modal-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:99990;';
      overlay.innerHTML = safeHtml`
        <div style="background:var(--bg-panel,#16181d);border:1px solid rgba(255,255,255,0.12);border-radius:12px;width:520px;max-height:76vh;display:flex;flex-direction:column;overflow:hidden;">
          <div style="padding:14px 16px;font-weight:700;font-size:14px;display:flex;align-items:center;gap:8px;">
            <svg class="glyph"><use href="#ico-file"></use></svg><span>Propiedades: ${item.name}</span>
          </div>
          <div class="props-tabs" style="display:flex;gap:4px;padding:0 16px;border-bottom:1px solid rgba(255,255,255,0.08);">
            <button class="props-tab active" data-tab="general" style="padding:8px 14px;background:none;border:none;border-bottom:2px solid #2563eb;color:inherit;font-size:12.5px;font-weight:600;cursor:pointer;">General</button>
            <button class="props-tab" data-tab="icon" style="padding:8px 14px;background:none;border:none;border-bottom:2px solid transparent;color:var(--text-secondary);font-size:12.5px;cursor:pointer;">Ícono</button>
            <button class="props-tab" data-tab="perms" style="padding:8px 14px;background:none;border:none;border-bottom:2px solid transparent;color:var(--text-secondary);font-size:12.5px;cursor:pointer;">Permisos</button>
          </div>
          <div id="props-body" style="flex:1;overflow-y:auto;padding:14px 16px;font-size:12.5px;line-height:1.7;">Cargando...</div>
          <div style="display:flex;gap:8px;justify-content:flex-end;padding:10px 14px;border-top:1px solid rgba(255,255,255,0.08);">
            <button id="props-cancel" style="padding:6px 14px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);background:transparent;color:inherit;cursor:pointer;">Cerrar</button>
            <button id="props-save" style="padding:6px 14px;border-radius:6px;border:none;background:#2563eb;color:#fff;cursor:pointer;font-weight:600;">Guardar</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const bodyEl = overlay.querySelector('#props-body');
      const close = () => overlay.remove();
      overlay.querySelector('#props-cancel').addEventListener('click', close);
      overlay.addEventListener('click', (ev) => { if (ev.target === overlay) close(); });
      overlay.querySelectorAll('.props-tab').forEach(tb => {
        tb.addEventListener('click', () => {
          overlay.querySelectorAll('.props-tab').forEach(o => {
            o.classList.remove('active');
            o.style.borderBottomColor = 'transparent';
          });
          tb.classList.add('active');
          tb.style.borderBottomColor = '#2563eb';
          this.renderPropsTab(tb.getAttribute('data-tab'), overlay, item);
        });
      });

      let stat = null;
      try {
        stat = await TauriBridge.invoke('file_stat', { path: item.path });
      } catch (e) {
        clearEl(bodyEl);
        const errDiv = document.createElement('div');
        errDiv.style.color = '#f87171';
        errDiv.textContent = `No se pudo leer la información del elemento: ${String(e.message || e)}`;
        bodyEl.appendChild(errDiv);
        return;
      }
      let usage = null;
      try {
        usage = item.is_dir ? await TauriBridge.invoke('path_fs_usage', { path: item.path }) : null;
      } catch (e) { usage = null; }

      overlay._stat = stat;
      overlay._usage = usage;
      overlay.querySelector('#props-save').addEventListener('click', async () => {
        try {
          const access = overlay.querySelector('input[name="props-access"]:checked')
            || overlay.querySelector('#props-body input[name="props-access"]:checked');
          const execBoxEl = overlay.querySelector('#props-executable');
          const promises = [];
          if (access) {
            // Sahibin izin hanesi değişir; grup/öteki basamaklar korunur.
            const digit = access.value === 'none' ? '0' : access.value === 'read' ? '4' : access.value === 'write' ? '2' : '6';
            const perms = String(stat.perms || '600').padStart(3, '0').slice(-3);
            const newMode = digit + perms.slice(1);
            if (newMode !== perms) {
              promises.push(TauriBridge.invoke('set_file_permissions', { path: item.path, mode: newMode }));
            }
          }
          if (execBoxEl && !item.is_dir) {
            const wantExec = execBoxEl.checked;
            if (wantExec !== !!stat.executable) {
              promises.push(TauriBridge.invoke('set_file_executable', { path: item.path, executable: wantExec }));
            }
          }
          const results = await Promise.all(promises);
          results.forEach(r => ReportManager?.showToast(r || 'Actualizado.'));
          close();
          this.refresh();
        } catch (e) {
          ReportManager?.showToast(`No se pudo guardar: ${e.message || e}`, 'error');
        }
      });
      this.renderPropsTab('general', overlay, item);
    },

    // Özellikler sekmelerinin gövdesi: Genel / Simge / İzinler.
    renderPropsTab(tab, overlay, item) {
      const close_prop = () => overlay.remove();
      const stat = overlay._stat || {};
      const bodyEl = overlay.querySelector('#props-body');
      if (tab === 'general') {
        const rows = [
          ['Nombre', stat.name || item.name],
          ['Tipo', stat.is_dir ? (stat.child_count ? `Carpeta (${stat.child_count} elementos)` : 'Carpeta') : (stat.kind || 'Archivo')],
          ['Ubicación', (item.path || '').substring(0, item.path.lastIndexOf('/')) || '/'],
          ['Fecha de creación', this.formatTimestamp(stat.ctime)],
          ['Fecha de modificación', this.formatTimestamp(stat.mtime)],
          ['Tamaño de archivo', `${this.formatBytes(stat.size)} (${stat.size} bytes)`],
        ];
        if (!item.is_dir) {
          rows.push(['Contenido', `1 archivo`]);
        }
        const rowParts = rows.map(([k, v]) => safeHtml`<tr><td style="padding:4px 10px 4px 0;color:var(--text-secondary);white-space:nowrap;width:150px;">${k}</td><td style="padding:4px 0;word-break:break-all;">${String(v ?? '-')}</td></tr>`);
        const fsSection = (item.is_dir || !item.path || item.path === '/')
          ? safeHtml`<div style="margin-top:10px;padding:8px 10px;background:rgba(255,255,255,0.05);border-radius:8px;">
            <div style="font-weight:600;margin-bottom:4px;">Disco donde reside</div>
            <div id="props-fs" style="color:var(--text-secondary);">Leyendo...</div>
          </div>`
          : '';
        bodyEl.innerHTML = safeHtml`<table style="width:100%;border-collapse:collapse;">${rowParts}</table>${fsSection}`;
        if (item.is_dir) {
          TauriBridge.invoke('path_fs_usage', { path: item.path })
            .then(u => {
              const el = document.getElementById('props-fs');
              if (el) el.innerHTML = safeHtml`Capacidad: <b>${this.formatBytes(u.total)}</b> — Uso: <b>${this.formatBytes(u.used)} usado</b>, <b>${this.formatBytes(u.free)} libre</b>`;
            })
            .catch(() => {});
        }
      } else if (tab === 'icon') {
        bodyEl.innerHTML = `
          <div style="margin-bottom:8px;">Elige un ícono personalizado para este elemento (válido en el gestor de archivos):</div>
          <div id="props-icon-grid" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
        `;
        const choices = ['ico-folder', 'ico-file', 'ico-file-text', 'ico-image', 'ico-music', 'ico-film', 'ico-archive', 'ico-package', 'ico-trash', 'ico-terminal'];
        const iconStoreKey = 'ankora_file_icons';
        const grid = bodyEl.querySelector('#props-icon-grid');
        choices.forEach(c => {
          const b = document.createElement('button');
          b.title = c;
          b.style.cssText = 'width:42px;height:42px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.05);cursor:pointer;display:flex;align-items:center;justify-content:center;';
          b.innerHTML = safeHtml`<svg class="glyph" style="width:20px;height:20px;"><use href="#${c}"></use></svg>`;
          b.addEventListener('click', () => {
            const store = JSON.parse(SafeStorage.getItem(iconStoreKey) || '{}');
            store[item.path] = c;
            SafeStorage.setItem(iconStoreKey, JSON.stringify(store));
            ReportManager?.showToast('Ícono actualizado.');
            this.refresh();
            close_prop();
          });
          grid.appendChild(b);
        });
        const clearBtn = document.createElement('button');
        clearBtn.textContent = 'Restablecer predeterminado';
        clearBtn.style.cssText = 'margin-top:10px;padding:6px 12px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);background:transparent;color:inherit;cursor:pointer;';
        clearBtn.addEventListener('click', () => {
          const store = JSON.parse(SafeStorage.getItem(iconStoreKey) || '{}');
          delete store[item.path];
          SafeStorage.setItem(iconStoreKey, JSON.stringify(store));
          ReportManager?.showToast('Ícono restablecido.');
          this.refresh();
          close_prop();
        });
        bodyEl.appendChild(clearBtn);
      } else {
        const perms = stat.perms || '';
        const ownerPerms = (perms[0] || '0');
        const exec = !!stat.executable;
        const modeMap = { '0': 'none', '4': 'read', '2': 'write', '6': 'rw' };
        const curAccess = modeMap[ownerPerms] || 'rw';
        const accessRadios = [['none', 'Ninguno'], ['read', 'Solo lectura'], ['write', 'Solo escritura'], ['rw', 'Lectura y escritura']]
          .map(([v, lbl]) => safeHtml`
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="radio" name="props-access" value="${v}" ${trustedHtml(curAccess === v ? 'checked' : '')}>
              <span>${lbl}</span>
            </label>
          `);
        const execBlock = !item.is_dir ? safeHtml`
          <label style="display:flex;align-items:center;gap:8px;margin-top:12px;cursor:pointer;">
            <input type="checkbox" id="props-executable" ${trustedHtml(exec ? 'checked' : '')}>
            <span>Permitir que este archivo se ejecute como programa</span>
          </label>
        ` : '';
        bodyEl.innerHTML = safeHtml`
          <div style="margin-bottom:8px;"><span style="color:var(--text-secondary);">Propietario:</span> <b>${stat.owner || '-'}</b></div>
          <div style="margin-bottom:6px;font-weight:600;">Acceso</div>
          <div id="props-perms-group" style="display:flex;flex-direction:column;gap:6px;">
            ${accessRadios}
          </div>
          ${execBlock}
        `;
        bodyEl._curAccess = curAccess;
      }
    },

    async promptOpenWith(item) {
      const modal = document.getElementById('modal-open-with');
      const listEl = document.getElementById('open-with-apps-list');
      const titleEl = document.getElementById('open-with-title');
      const subEl = document.getElementById('open-with-subtitle');
      const inputCustom = document.getElementById('open-with-custom-cmd');
      const btnCustom = document.getElementById('btn-open-with-custom');
      const btnClose = document.getElementById('btn-close-open-with');

      if (!modal || !listEl) return;

      if (titleEl) titleEl.textContent = `Abrir con — ${item.name}`;
      if (subEl) subEl.textContent = `Selecciona una aplicación para abrir '${item.name}':`;
      if (inputCustom) inputCustom.value = '';

      modal.style.display = 'flex';

      const closeModal = () => {
        modal.style.display = 'none';
        btnClose?.removeEventListener('click', closeModal);
      };
      btnClose?.addEventListener('click', closeModal);

      const showOpenWithMsg = (msg) => {
        clearEl(listEl);
        const msgEl = document.createElement('div');
        msgEl.style.cssText = 'color:var(--text-muted);font-size:12px;padding:8px 0;';
        msgEl.textContent = msg;
        listEl.appendChild(msgEl);
      };
      showOpenWithMsg('Buscando aplicaciones...');

      try {
        const apps = await TauriBridge.invoke('get_open_with_apps', { filePath: item.path });
        clearEl(listEl);

        if (!Array.isArray(apps) || apps.length === 0) {
          showOpenWithMsg('No se encontraron aplicaciones asociadas para este tipo de archivo. Puedes escribir un comando personalizado abajo.');
        } else {
          apps.forEach(app => {
            const row = document.createElement('div');
            row.className = 'open-with-app-row';
            const nameDiv = document.createElement('div');
            nameDiv.className = 'open-with-app-name';
            nameDiv.textContent = app.name || '';
            row.appendChild(nameDiv);
            if (app.is_default) {
              const badge = document.createElement('span');
              badge.className = 'open-with-app-badge';
              badge.textContent = 'Predeterminada';
              row.appendChild(badge);
            }
            row.addEventListener('click', () => {
              closeModal();
              const cmd = `${app.exec} "${item.path}"`;
              TauriBridge.invoke('launch_application', { exec: cmd })
                .then(() => ReportManager?.showToast(`Abierto con ${app.name}.`))
                .catch(err => ReportManager?.showToast(`No se pudo abrir: ${err.message || err}`, 'error'));
            });
            listEl.appendChild(row);
          });
        }
      } catch (err) {
        showOpenWithMsg('No se pudo obtener la lista de aplicaciones.');
      }

      if (btnCustom && inputCustom) {
        btnCustom.onclick = () => {
          const val = inputCustom.value.trim();
          if (!val) return;
          closeModal();
          const cmd = val.includes('%f') ? val.replace('%f', `"${item.path}"`) : `${val} "${item.path}"`;
          TauriBridge.invoke('launch_application', { exec: cmd })
            .then(() => ReportManager?.showToast('Iniciado con comando personalizado.'))
            .catch(err => ReportManager?.showToast(`No se pudo iniciar: ${err.message || err}`, 'error'));
        };
      }
    }
  };

  // ============================================================================
  // 5. ANKORA OFFICE (GERÇEK PDF & BELGE GÖRÜNTÜLEYİCİ)
  // ============================================================================
  const OfficeManager = {
    pdfFrame: null,
    textFrame: null,
    filePicker: null,
    metaFilename: null,
    metaFilesize: null,

    init() {
      this.pdfFrame = document.getElementById('office-pdf-frame');
      this.textFrame = document.getElementById('office-text-frame');
      this.filePicker = document.getElementById('office-file-picker');
      this.metaFilename = document.getElementById('office-filename');
      this.metaFilesize = document.getElementById('office-filesize');

      const btnOpen = document.getElementById('btn-office-open');
      const btnSamplePdf = document.getElementById('btn-office-sample-pdf');
      const btnSampleDoc = document.getElementById('btn-office-sample-doc');
      const btnPrint = document.getElementById('btn-office-print');

      if (btnOpen && this.filePicker) {
        btnOpen.addEventListener('click', () => this.filePicker.click());
        this.filePicker.addEventListener('change', (e) => this.handleLocalFile(e.target.files[0]));
      }

      if (btnSamplePdf) {
        btnSamplePdf.addEventListener('click', () => this.loadSamplePdf());
      }

      if (btnSampleDoc) {
        btnSampleDoc.addEventListener('click', () => this.loadSampleText());
      }

      if (btnPrint && this.pdfFrame) {
        btnPrint.addEventListener('click', () => {
          try {
            this.pdfFrame.contentWindow.print();
          } catch (e) {
            window.print();
          }
        });
      }

      const btnCloseDoc = document.getElementById('btn-office-close-doc');
      if (btnCloseDoc) {
        btnCloseDoc.addEventListener('click', () => {
          this.clearFrame();
          const winOffice = document.getElementById('win-office');
          if (winOffice && typeof WindowManager !== 'undefined') {
            WindowManager.close(winOffice);
          }
          Terminal.log('[OFICINA] Documento y ventana cerrados, búfer de memoria WebKit liberado.', 'cmd');
        });
      }

      // Başlangıçta örnek PDF yükle
      this.loadSamplePdf();
    },

    clearFrame() {
      if (this.pdfFrame) {
        this.pdfFrame.src = 'about:blank';
        this.pdfFrame.style.display = 'none';
      }
      if (this.textFrame) {
        this.textFrame.textContent = '';
        this.textFrame.style.display = 'none';
      }
      if (this.metaFilename) this.metaFilename.textContent = 'Documento cerrado';
      if (this.metaFilesize) this.metaFilesize.textContent = '0 KB';
    },

    async loadSamplePdf() {
      const candidates = [];
      try {
        const dirs = await TauriBridge.invoke('get_xdg_user_dirs');
        if (dirs && dirs.documents) {
          candidates.push(`${dirs.documents.replace(/\/+$/, '')}/ankora-sistem-rehberi.pdf`);
        }
        if (dirs && dirs.home) {
          candidates.push(`${dirs.home.replace(/\/+$/, '')}/Belgeler/ankora-sistem-rehberi.pdf`);
        }
      } catch (e) {}
      candidates.push('/home/ankora/Belgeler/ankora-sistem-rehberi.pdf');
      candidates.push('/root/Belgeler/ankora-sistem-rehberi.pdf');
      const seen = new Set();
      for (const filePath of candidates) {
        if (seen.has(filePath)) continue;
        seen.add(filePath);
        try {
          const doc = await TauriBridge.invoke('read_document_file', { filePath });
          if (doc) {
            this.renderDocument(doc);
            return;
          }
        } catch (err) {}
      }
    },

    loadSampleText() {
      const doc = {
        file_name: 'kiosk-ayarlari.md',
        file_type: 'text',
        file_size: 1420,
        content: `# Reporte de Configuración del Sistema Aura Desktop 5.0\n\n- Sistema: Aura Desktop 5.0 "Bora" (SysVinit)\n- Kernel: Linux 6.12 LTS\n- Motor de ventanas: Tauri 2 + WebKitGTK 4.1\n- Escritorio: Aura Desktop / KDE Plasma / Xfce\n- Brillo de hardware: control de hardware xrandr\n- Memoria: Jerarquía ZRAM + Swap en disco\n\nEste documento se abre directamente desde el sistema mediante el visor local Aura Office.`
      };
      this.renderDocument(doc);
    },

    handleLocalFile(file) {
      if (!file) return;

      const ext = file.name.split('.').pop().toLowerCase();
      const reader = new FileReader();

      if (ext === 'pdf') {
        reader.onload = () => {
          this.renderDocument({
            file_name: file.name,
            file_type: 'pdf',
            file_size: file.size,
            content: reader.result
          });
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = () => {
          this.renderDocument({
            file_name: file.name,
            file_type: 'text',
            file_size: file.size,
            content: reader.result
          });
        };
        reader.readAsText(file);
      }
    },

    renderDocument(doc) {
      if (!doc || typeof doc !== 'object') return;
      if (this.metaFilename) this.metaFilename.textContent = doc.file_name;
      if (this.metaFilesize) this.metaFilesize.textContent = `${((doc.file_size || 0) / 1024).toFixed(1)} KB`;

      if (doc.file_type === 'pdf') {
        if (this.pdfFrame) {
          this.pdfFrame.style.display = 'block';
          this.pdfFrame.src = doc.content;
        }
        if (this.textFrame) this.textFrame.style.display = 'none';
      } else if (doc.file_type === 'image') {
        // Görsel data URI olarak aynı çerçevede gösterilir; WebKit URI'yi
        // tek başına görüntüleyerek açar.
        if (this.pdfFrame) {
          this.pdfFrame.style.display = 'block';
          this.pdfFrame.src = doc.content;
        }
        if (this.textFrame) this.textFrame.style.display = 'none';
      } else {
        if (this.pdfFrame) this.pdfFrame.style.display = 'none';
        if (this.textFrame) {
          this.textFrame.style.display = 'block';
          this.textFrame.textContent = doc.content;
        }
      }
    },

    openDocumentByName(name) {
      if (!name) return;
      if (name.endsWith('.pdf')) {
        this.loadSamplePdf();
      } else if (name === 'kiosk-ayarlari.md') {
        this.loadSampleText();
      } else {
        this.renderDocument({
          file_name: name,
          file_type: 'text',
          file_size: 4096,
          content: `# Aura Desktop 5.0 - Notas de la versión (Bora)\n\n- Distribución: Aura Desktop 5.0 "Bora"\n- Sistema Init: SysVinit (sin systemd)\n- Escritorio: Soporte para Aura Desktop, KDE Plasma y Xfce\n- Kernel: Linux 6.12 LTS\n\nEl estado del sistema y el uso de recursos se supervisan desde Ajustes > Acerca de.`
        });
      }
    }
  };

  // ============================================================================
  // AYAZ PAKET YÜKLEYİCİ (.deb ve .AppImage Grafiksel Kurulum Yöneticisi)
  // ============================================================================
  const PackageInstallerManager = {
    currentPath: null,
    currentMeta: null,
    appimageInstalled: false,

    async open(filePath) {
      if (!filePath) return;
      this.currentPath = filePath;
      this.currentMeta = null;
      this.appimageInstalled = false;

      WindowManager.open('win-pkg-installer');

      const nameEl = document.getElementById('pkg-inst-name');
      const verEl = document.getElementById('pkg-inst-version');
      const sizeEl = document.getElementById('pkg-inst-size');
      const dependsEl = document.getElementById('pkg-inst-depends');
      const descEl = document.getElementById('pkg-inst-desc');
      const progWrap = document.getElementById('pkg-inst-progress-wrap');
      const btnAction = document.getElementById('btn-pkg-inst-action');
      const errBox = document.getElementById('pkg-inst-error');

      const fn = filePath.split('/').pop() || 'paket';
      if (nameEl) nameEl.textContent = fn;
      if (verEl) verEl.textContent = 'Inspeccionando paquete...';
      if (sizeEl) sizeEl.textContent = '';
      if (dependsEl) dependsEl.textContent = '';
      if (errBox) {
        errBox.hidden = true;
        errBox.textContent = '';
      }
      if (descEl) descEl.textContent = 'Leyendo estructura y dependencias del paquete, por favor espera...';
      if (progWrap) progWrap.style.display = 'none';
      if (btnAction) {
        btnAction.disabled = true;
        btnAction.textContent = 'Preparando...';
      }

      try {
        const meta = await TauriBridge.invoke('inspect_package_file', { filePath });
        this.currentMeta = meta;

        if (nameEl) nameEl.textContent = meta.name || fn;
        if (verEl) verEl.textContent = `Versión: ${meta.version} · Arquitectura: ${meta.arch}`;
        if (sizeEl) sizeEl.textContent = `Tamaño del archivo: ${meta.size_human}`;
        if (dependsEl) {
          dependsEl.textContent = meta.depends ? `Dependencias: ${meta.depends}` : '';
          dependsEl.title = meta.depends || '';
          dependsEl.hidden = !meta.depends;
        }
        if (descEl) descEl.textContent = meta.description || 'Sin descripción disponible.';

        if (btnAction) {
          btnAction.disabled = false;
          if (meta.pkg_type === 'appimage') {
            btnAction.textContent = 'Instalar y agregar al menú';
          } else {
            btnAction.textContent = 'Instalar paquete';
          }
        }
      } catch (err) {
        if (verEl) verEl.textContent = 'No se pudo leer el paquete';
        if (descEl) descEl.textContent = `No se pudo obtener la información del paquete: ${err.message || err}`;
        if (btnAction) {
          btnAction.disabled = true;
          btnAction.textContent = 'Paquete inválido';
        }
      }

      if (btnAction) {
        btnAction.onclick = () => this.executeAction();
      }
    },

    showError(err) {
      const box = document.getElementById('pkg-inst-error');
      if (!box) return;
      const raw = err && err.message ? err.message : String(err);
      box.textContent = raw;
      box.hidden = false;
    },

    async executeAction() {
      if (!this.currentPath || !this.currentMeta) return;
      const btnAction = document.getElementById('btn-pkg-inst-action');
      const btnCancel = document.getElementById('btn-pkg-inst-cancel');
      const progWrap = document.getElementById('pkg-inst-progress-wrap');
      const progLabel = document.getElementById('pkg-inst-status-label');
      const progPct = document.getElementById('pkg-inst-status-pct');
      const errBox = document.getElementById('pkg-inst-error');

      if (this.currentMeta.pkg_type === 'appimage') {
        // Kurulduysa ikinci tıklama uygulamayı başlatır.
        if (this.appimageInstalled) {
          try {
            await TauriBridge.invoke('open_path', { path: this.currentPath });
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast('Aplicación AppImage iniciada.', 'success');
            }
            WindowManager.close('win-pkg-installer');
          } catch (e) {
            this.showError(e);
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast(`No se pudo ejecutar: ${e.message || e}`, 'error');
            }
          }
          return;
        }

        if (errBox) errBox.hidden = true;
        if (btnAction) {
          btnAction.disabled = true;
          btnAction.textContent = 'Instalando...';
        }
        if (btnCancel) btnCancel.disabled = true;
        if (progWrap) progWrap.style.display = 'flex';
        if (progLabel) progLabel.textContent = 'Copiando AppImage en ~/.local/bin...';
        if (progPct) progPct.textContent = 'Preparando menú de aplicaciones';

        try {
          const msg = await TauriBridge.invoke('install_appimage', { filePath: this.currentPath });
          this.appimageInstalled = true;
          if (progLabel) progLabel.textContent = '¡Instalación completada!';
          if (progPct) progPct.textContent = 'Agregado al menú';
          if (btnAction) {
            btnAction.disabled = false;
            btnAction.textContent = 'Iniciar aplicación';
          }
          if (btnCancel) btnCancel.disabled = false;
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast(msg || 'AppImage instalado.', 'success');
          }
          if (typeof XdgDesktopEngine !== 'undefined' && XdgDesktopEngine.rescanXdgApps) {
            XdgDesktopEngine.rescanXdgApps(false);
          }
        } catch (err) {
          if (progLabel) progLabel.textContent = 'La instalación falló.';
          if (progPct) progPct.textContent = 'Error';
          if (btnAction) {
            btnAction.disabled = false;
            btnAction.textContent = 'Reintentar';
          }
          if (btnCancel) btnCancel.disabled = false;
          this.showError(err);
          if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
            ReportManager.showToast('Falló la instalación de AppImage.', 'error');
          }
        }
        return;
      }

      // .deb kurulum akışı
      if (errBox) errBox.hidden = true;
      if (btnAction) {
        btnAction.disabled = true;
        btnAction.textContent = 'Instalando...';
      }
      if (btnCancel) btnCancel.disabled = true;
      if (progWrap) progWrap.style.display = 'flex';
      if (progLabel) progLabel.textContent = 'Ejecutando gestor de paquetes del sistema...';
      if (progPct) progPct.textContent = 'Configurando dependencias';

      try {
        await TauriBridge.invoke('install_local_deb_package', { filePath: this.currentPath });
        if (progLabel) progLabel.textContent = '¡Instalación completada!';
        if (progPct) progPct.textContent = 'Listo';

        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(`¡${this.currentMeta.name} instalado correctamente!`, 'success');
        }
        if (typeof XdgDesktopEngine !== 'undefined' && XdgDesktopEngine.scanApplications) {
          XdgDesktopEngine.scanApplications();
        }

        setTimeout(() => {
          WindowManager.close('win-pkg-installer');
          if (btnCancel) btnCancel.disabled = false;
          if (btnAction) btnAction.disabled = false;
        }, 1200);
      } catch (err) {
        if (progLabel) progLabel.textContent = 'La instalación falló.';
        if (progPct) progPct.textContent = 'Error';
        if (btnAction) {
          btnAction.disabled = false;
          btnAction.textContent = 'Reintentar';
        }
        if (btnCancel) btnCancel.disabled = false;
        this.showError(err);
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast(`Error de instalación: ${err.message || err}`, 'error');
        }
      }
    }
  };

  Object.assign(window, { TERMINAL_COMMANDS, TERMINAL_HELP, Terminal, FileManager, OfficeManager, PackageInstallerManager });
})();
