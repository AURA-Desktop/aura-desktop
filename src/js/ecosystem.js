// Ayaz DE Modülü: ecosystem.js
// İlk Açılış Sihirbazı (OOBE), Telefon Bağlantısı (KDE Connect),
// Android Uygulama Desteği (Waydroid) ve Oyun & Windows Uyumluluk Merkezi
(() => {
  'use strict';

  function toast(msg, type = 'info') {
    if (typeof ReportManager !== 'undefined' && typeof ReportManager.showToast === 'function') {
      ReportManager.showToast(msg, type);
    }
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  // ============================================================================
  // 1. EVRENSEL 5 SLAYTLI ANKORA KARŞILAYICI (OOBE WIZARD)
  // ============================================================================
  const OobeWizard = {
    currentStep: 1,
    totalSteps: 5,
    _wifiSelectedSsid: null,
    _installingBundle: false,
    activeProfile: 'daily',
    desktopEnv: {
      id: 'ayaz',
      label: 'Aura Desktop',
      is_standalone: false,
      has_calamares: false,
      is_live: false
    },

    profiles: {
      daily: [
        { id: 'brave', name: 'Navegador Brave', desc: 'Navegador web rápido con bloqueador de anuncios', vendor: 'brave', deb: 'brave-browser' },
        { id: 'libreoffice', name: 'LibreOffice', desc: 'Suite ofimática completa compatible con Word, Excel y PowerPoint', deb: 'libreoffice' },
        { id: 'vlc', name: 'VLC Media Player', desc: 'Reproductor compatible con todos los formatos de audio y video', deb: 'vlc' },
        { id: 'p7zip-full', name: '7-Zip Archivo', desc: 'Herramienta para abrir y comprimir archivos ZIP, 7z y RAR', deb: '7zip' }
      ],
      student: [
        { id: 'libreoffice', name: 'LibreOffice', desc: 'Paquete ofimático para tareas, presentaciones y planillas', deb: 'libreoffice' },
        { id: 'geogebra', name: 'GeoGebra', desc: 'Herramienta de dibujo matemático y geométrico', deb: 'geogebra' },
        { id: 'anki', name: 'Anki', desc: 'Aplicación de tarjetas de estudio con repetición espaciada', deb: 'anki' },
        { id: 'evince', name: 'Evince PDF', desc: 'Lector rápido de PDF y documentos', deb: 'evince' }
      ],
      dev: [
        { id: 'git', name: 'Git', desc: 'Sistema de control de versiones distribuido', deb: 'git' },
        { id: 'geany', name: 'Geany IDE', desc: 'Editor de código ligero y rápido', deb: 'geany' },
        { id: 'python3-venv', name: 'Desarrollo Python 3', desc: 'Entorno virtual y herramientas de paquetes para Python', deb: 'python3-venv' },
        { id: 'neovim', name: 'Neovim', desc: 'Editor de código moderno para terminal', deb: 'neovim' }
      ],
      school: [
        { id: 'gcompris', name: 'GCompris', desc: 'Actividades educativas interactivas para enseñanza básica', deb: 'gcompris-qt' },
        { id: 'tuxmath', name: 'TuxMath', desc: 'Juego educativo de práctica matemática', deb: 'tuxmath' },
        { id: 'stellarium', name: 'Stellarium', desc: 'Mapa interactivo del cielo y astronomía', deb: 'stellarium' },
        { id: 'xournalpp', name: 'Xournal++', desc: 'Aplicación de pizarra interactiva y toma de notas con lápiz', deb: 'xournalpp' }
      ]
    },

    get starterPackages() {
      return this.profiles[this.activeProfile] || this.profiles.daily;
    },

    async detectDesktopEnv() {
      try {
        const info = await TauriBridge.invoke('get_desktop_environment', {});
        if (info && info.id) {
          this.desktopEnv = info;
        }
      } catch (e) {
        if (window.__AYAZ_STANDALONE_WIN__) {
          this.desktopEnv.is_standalone = true;
        }
      }
      this.applyDesktopAdaptation();
    },

    applyDesktopAdaptation() {
      const de = this.desktopEnv || { id: 'ayaz', label: 'Aura Desktop' };
      const isAyaz = de.id === 'ayaz';

      const badge = document.getElementById('welcome-de-badge');
      const nameEl = document.getElementById('welcome-de-name');
      const subEl = document.getElementById('welcome-de-subtitle');
      const descEl = document.getElementById('welcome-de-desc');
      const aiBubbleDesc = document.getElementById('welcome-ai-bubble-desc');
      const extBox = document.getElementById('welcome-external-de-appearance');
      const extLabel = document.getElementById('welcome-ext-de-label');
      const extNote = document.getElementById('welcome-ext-de-note');
      const instDesc = document.getElementById('welcome-installer-desc');

      const displayDeLabel = (de.label === 'Ayaz DE') ? 'Aura Desktop' : (de.label || 'Aura Desktop');
      if (badge) badge.textContent = displayDeLabel;
      if (nameEl) nameEl.textContent = displayDeLabel;
      if (subEl) subEl.textContent = `Bora · ${displayDeLabel}`;

      if (descEl) {
        if (de.id === 'kde') {
          descEl.textContent = 'Escritorio KDE Plasma listo con barra de tareas flotante, efectos KWin e íconos FairyWren.';
        } else if (de.id === 'xfce') {
          descEl.textContent = 'Escritorio Xfce con bajo consumo de memoria, diseño de panel inferior y funcionamiento estable con íconos FairyWren.';
        } else {
          descEl.textContent = 'Escritorio integrado Aura Desktop de bajo consumo de memoria, perfiles múltiples y acceso a herramientas en un clic.';
        }
      }

      if (aiBubbleDesc) {
        if (de.id === 'kde') {
          aiBubbleDesc.textContent = 'Haz clic en el ícono de Aura AI en el dock inferior de KDE Plasma para abrir la burbuja de chat rápido sin salir de tu ventana actual.';
        } else if (de.id === 'xfce') {
          aiBubbleDesc.textContent = 'Haz clic en el ícono de Aura AI en la barra de tareas de Xfce para abrir o cerrar la burbuja de chat rápido.';
        } else {
          aiBubbleDesc.textContent = 'Con el ícono de Aura AI en la barra de tareas de Aura Desktop puedes abrir al instante la burbuja de chat para diagnóstico del sistema y consultas diarias.';
        }
      }

      document.querySelectorAll('.wslide-ayaz-only').forEach((el) => {
        el.hidden = !isAyaz;
      });
      if (extBox) {
        extBox.hidden = isAyaz;
        if (!isAyaz) {
          if (extLabel) extLabel.textContent = `Adaptación de apariencia de ${displayDeLabel}`;
          if (extNote) {
            extNote.textContent = de.id === 'kde'
              ? 'Las aplicaciones de Aura conservan tu elección de modo claro/oscuro. Puedes administrar el panel, fondo de pantalla y ajustes de KWin desde Preferencias del Sistema de KDE.'
              : 'Las aplicaciones de Aura conservan tu elección de modo claro/oscuro. Puedes administrar el panel, fondo de pantalla y tema desde el Administrador de configuración de Xfce.';
          }
        }
      }

      if (instDesc && de.has_calamares) {
        instDesc.textContent = 'Con el asistente de instalación Calamares puedes instalar Aura Desktop 5.0 en el disco y elegir el navegador y los grupos de paquetes.';
      }
    },

    init() {
      const tabs = document.querySelectorAll('[data-oobe-step]');
      tabs.forEach((btn) => {
        btn.addEventListener('click', () => {
          const step = Number(btn.getAttribute('data-oobe-step')) || 1;
          this.goToStep(step);
        });
      });

      const prevBtn = document.getElementById('oobe-btn-prev');
      const nextBtn = document.getElementById('oobe-btn-next');
      const finishBtn = document.getElementById('oobe-btn-finish');

      if (prevBtn) prevBtn.addEventListener('click', () => this.goToStep(Math.max(1, this.currentStep - 1)));
      if (nextBtn) nextBtn.addEventListener('click', () => this.goToStep(Math.min(this.totalSteps, this.currentStep + 1)));
      if (finishBtn) finishBtn.addEventListener('click', () => this.completeWizard());

      // Klavye ok tuşlarıyla slayt geçişi
      const welcomeWin = document.getElementById('win-welcome');
      if (welcomeWin) {
        welcomeWin.addEventListener('keydown', (e) => {
          const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
          if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
          if (e.key === 'ArrowRight' && this.currentStep < this.totalSteps) {
            this.goToStep(this.currentStep + 1);
          } else if (e.key === 'ArrowLeft' && this.currentStep > 1) {
            this.goToStep(this.currentStep - 1);
          }
        });
      }

      // Slayt 1: Hızlı klavye düzeni seçimi
      document.querySelectorAll('[data-welcome-kb]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const layout = btn.getAttribute('data-welcome-kb');
          if (!layout) return;
          document.querySelectorAll('[data-welcome-kb]').forEach((b) => b.classList.toggle('active', b === btn));
          const kbStatus = document.getElementById('welcome-kb-status');
          try {
            await TauriBridge.invoke('set_keyboard_layout', { layout });
            if (kbStatus) kbStatus.textContent = `Distribución de teclado ${btn.textContent} activada.`;
            toast(`Distribución de teclado: ${btn.textContent}`, 'success');
          } catch (err) {
            if (kbStatus) kbStatus.textContent = `${btn.textContent} seleccionado (vista previa fuera de sesión).`;
          }
        });
      });

      // Slayt 2: Tema seçimi
      document.querySelectorAll('[data-oobe-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const themeId = btn.getAttribute('data-oobe-theme');
          if (themeId && typeof ThemeManager !== 'undefined' && ThemeManager.setTheme) {
            ThemeManager.setTheme(themeId);
          }
          document.querySelectorAll('[data-oobe-theme]').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      const wifiRefresh = document.getElementById('oobe-wifi-refresh');
      if (wifiRefresh) wifiRefresh.addEventListener('click', () => this.scanWifi());

      const wifiConnectBtn = document.getElementById('oobe-wifi-connect-btn');
      if (wifiConnectBtn) wifiConnectBtn.addEventListener('click', () => this.connectWifi());

      const wifiPass = document.getElementById('oobe-wifi-pass');
      if (wifiPass) {
        wifiPass.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') this.connectWifi();
        });
      }

      const wifiCancelBtn = document.getElementById('oobe-wifi-cancel-btn');
      if (wifiCancelBtn) {
        wifiCancelBtn.addEventListener('click', () => {
          const box = document.getElementById('oobe-wifi-connect-box');
          if (box) box.hidden = true;
          this._wifiSelectedSsid = null;
        });
      }

      // Slayt 4: Profil öneri düğmeleri
      document.querySelectorAll('[data-welcome-profile]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prof = btn.getAttribute('data-welcome-profile');
          if (!prof || !this.profiles[prof]) return;
          this.activeProfile = prof;
          document.querySelectorAll('[data-welcome-profile]').forEach((b) => b.classList.toggle('active', b === btn));
          this.renderStarterList();
        });
      });

      const bundleBtn = document.getElementById('oobe-btn-install-bundle');
      if (bundleBtn) bundleBtn.addEventListener('click', () => this.installStarterBundle());

      // Slayt 5: Calamares / Ayaz Kurulum Aracı akıllı yönlendirme
      const installOsBtn = document.getElementById('welcome-btn-install-os');
      if (installOsBtn) {
        installOsBtn.addEventListener('click', async () => {
          try {
            const launched = await TauriBridge.invoke('launch_calamares_installer', {});
            if (launched) {
              toast('Iniciando asistente de instalación Calamares.', 'info');
              return;
            }
          } catch (err) {}
          if (typeof WindowManager !== 'undefined') WindowManager.open('win-installer');
        });
      }

      document.querySelectorAll('[data-oobe-open]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-oobe-open');
          if (target && typeof WindowManager !== 'undefined') WindowManager.open(target);
        });
      });

      this.detectDesktopEnv();
      this.renderStarterList();
      this.goToStep(1);
    },

    goToStep(step) {
      this.currentStep = Math.max(1, Math.min(this.totalSteps, step));
      document.querySelectorAll('[data-oobe-step]').forEach((btn) => {
        const s = Number(btn.getAttribute('data-oobe-step'));
        btn.classList.toggle('active', s === this.currentStep);
        btn.classList.toggle('is-done', s < this.currentStep);
        btn.setAttribute('aria-selected', s === this.currentStep ? 'true' : 'false');
      });
      document.querySelectorAll('[data-oobe-panel]').forEach((panel) => {
        const s = Number(panel.getAttribute('data-oobe-panel'));
        panel.hidden = s !== this.currentStep;
      });

      const prevBtn = document.getElementById('oobe-btn-prev');
      const nextBtn = document.getElementById('oobe-btn-next');
      const finishBtn = document.getElementById('oobe-btn-finish');
      if (prevBtn) prevBtn.disabled = this.currentStep === 1;
      if (nextBtn) nextBtn.hidden = this.currentStep === this.totalSteps;
      if (finishBtn) finishBtn.hidden = this.currentStep !== this.totalSteps;

      if (this.currentStep === 2) {
        this.scanWifi();
      } else if (this.currentStep === 4) {
        this.renderStarterList();
      }
    },

    async scanWifi() {
      const list = document.getElementById('oobe-wifi-list');
      const status = document.getElementById('oobe-wifi-status');
      if (!list) return;
      list.textContent = '';
      if (status) status.textContent = 'Buscando redes inalámbricas cercanas...';

      try {
        const nets = await TauriBridge.invoke('scan_wifi_networks', {});
        if (!Array.isArray(nets) || nets.length === 0) {
          if (status) status.textContent = 'No se detectaron redes Wi-Fi o estás usando conexión por cable.';
          list.appendChild(makeEl('div', 'oobe-empty-note', 'No se encontraron redes. Si usas red por cable, puedes pasar directamente al siguiente paso.'));
          return;
        }
        if (status) status.textContent = `Se encontraron ${nets.length} redes inalámbricas.`;
        nets.slice(0, 8).forEach((net) => {
          const row = makeEl('div', 'oobe-wifi-row');
          const left = makeEl('div', 'oobe-wifi-info');
          const nameEl = makeEl('span', 'oobe-wifi-ssid', net.ssid || 'Red oculta');
          const metaEl = makeEl('span', 'oobe-wifi-meta', `Señal ${net.signal || 0}% · ${net.security || 'Abierta'}`);
          left.appendChild(nameEl);
          left.appendChild(metaEl);

          const btn = makeEl('button', `preview-action-btn${net.active ? ' is-connected' : ''}`, net.active ? 'Conectado' : 'Conectar');
          btn.type = 'button';
          btn.disabled = Boolean(net.active);
          btn.addEventListener('click', () => {
            if (!net.ssid) return;
            if (!net.security || String(net.security).toLowerCase() === 'open' || String(net.security) === '--' || net.saved) {
              this._wifiSelectedSsid = net.ssid;
              const passInput = document.getElementById('oobe-wifi-pass');
              if (passInput) passInput.value = '';
              this.connectWifi();
            } else {
              this._wifiSelectedSsid = net.ssid;
              const box = document.getElementById('oobe-wifi-connect-box');
              const lbl = document.getElementById('oobe-wifi-ssid-label');
              const passInput = document.getElementById('oobe-wifi-pass');
              if (lbl) lbl.textContent = `Contraseña de red: ${net.ssid}`;
              if (box) box.hidden = false;
              if (passInput) {
                passInput.value = '';
                passInput.focus();
              }
            }
          });
          row.appendChild(left);
          row.appendChild(btn);
          list.appendChild(row);
        });
      } catch (err) {
        if (status) status.textContent = 'El escaneo Wi-Fi no es compatible en este entorno; puedes omitir este paso.';
        list.appendChild(makeEl('div', 'oobe-empty-note', String((err && err.message) || err || 'No se pudo escanear la red.')));
      }
    },

    async connectWifi() {
      if (!this._wifiSelectedSsid) return;
      const passInput = document.getElementById('oobe-wifi-pass');
      const status = document.getElementById('oobe-wifi-status');
      const btn = document.getElementById('oobe-wifi-connect-btn');
      const password = passInput && passInput.value ? passInput.value : null;

      if (btn) btn.disabled = true;
      if (status) status.textContent = `Conectando a la red ${this._wifiSelectedSsid}...`;
      try {
        await TauriBridge.invoke('wifi_connect', { ssid: this._wifiSelectedSsid, password });
        const box = document.getElementById('oobe-wifi-connect-box');
        if (box) box.hidden = true;
        toast(`Conectado a la red ${this._wifiSelectedSsid}.`, 'success');
        await this.scanWifi();
      } catch (err) {
        const msg = String((err && err.message) || err || 'Error de conexión.');
        if (status) status.textContent = msg;
        toast(msg, 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    },

    renderStarterList() {
      const wrap = document.getElementById('oobe-starter-list');
      if (!wrap) return;
      wrap.textContent = '';

      const installedMap = new Map();
      if (typeof StoreManager !== 'undefined' && Array.isArray(StoreManager.packages)) {
        StoreManager.packages.forEach((p) => installedMap.set(p.id, Boolean(p.installed)));
      }

      this.starterPackages.forEach((item) => {
        const isInstalled = installedMap.get(item.id) || false;
        const row = makeEl('label', 'oobe-starter-row');

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.className = 'oobe-starter-chk';
        chk.value = item.id;
        chk.checked = !isInstalled;
        chk.disabled = isInstalled || this._installingBundle;

        const txt = makeEl('div', 'oobe-starter-text');
        txt.appendChild(makeEl('span', 'feature-name', item.name));
        txt.appendChild(makeEl('span', 'feature-desc', item.desc));

        const state = makeEl('span', `oobe-starter-badge${isInstalled ? ' is-done' : ''}`, isInstalled ? 'Instalado' : 'Seleccionado');
        state.id = `oobe-badge-${item.id}`;

        row.appendChild(chk);
        row.appendChild(txt);
        row.appendChild(state);
        wrap.appendChild(row);
      });
    },

    async installStarterBundle() {
      if (this._installingBundle) return;
      const checks = Array.from(document.querySelectorAll('.oobe-starter-chk:checked:not(:disabled)'));
      if (checks.length === 0) {
        toast('No se seleccionó ningún paquete inicial nuevo para instalar.', 'info');
        return;
      }

      this._installingBundle = true;
      const btn = document.getElementById('oobe-btn-install-bundle');
      const status = document.getElementById('oobe-bundle-status');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Instalando paquetes...';
      }

      let okCount = 0;
      let failCount = 0;
      for (const chk of checks) {
        const pkg = this.starterPackages.find((p) => p.id === chk.value);
        if (!pkg) continue;
        const badge = document.getElementById(`oobe-badge-${pkg.id}`);
        if (badge) {
          badge.className = 'oobe-starter-badge is-busy';
          badge.textContent = 'Instalando...';
        }
        if (status) status.textContent = `Instalando ${pkg.name}...`;
        try {
          if (pkg.vendor) {
            await TauriBridge.invoke('install_vendor_package', { vendor: pkg.vendor });
          } else {
            await TauriBridge.invoke('install_deb_package', { packageName: pkg.deb });
          }
          okCount++;
          chk.disabled = true;
          if (badge) {
            badge.className = 'oobe-starter-badge is-done';
            badge.textContent = 'Instalado';
          }
          if (typeof StoreManager !== 'undefined' && typeof StoreManager.syncInstalledState === 'function') {
            StoreManager.syncInstalledState(pkg.id, true);
            StoreManager.saveInstalledState();
          }
        } catch (err) {
          failCount++;
          if (badge) {
            badge.className = 'oobe-starter-badge is-err';
            badge.textContent = 'Error';
          }
        }
      }

      this._installingBundle = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Instalar paquetes seleccionados en un clic';
      }
      if (typeof XdgDesktopEngine !== 'undefined' && typeof XdgDesktopEngine.rescanXdgApps === 'function') {
        XdgDesktopEngine.rescanXdgApps(false);
      }
      const summary = `${okCount} paquete(s) instalado(s)${failCount ? `, ${failCount} omitido(s)` : ''}.`;
      if (status) status.textContent = summary;
      toast(summary, failCount ? 'info' : 'success');
    },

    async completeWizard() {
      SafeStorage.setItem('ankora_oobe_completed', 'true');
      const chkDontShow = document.getElementById('chk-welcome-dont-show');
      const chkStartup = document.getElementById('chk-show-on-startup');
      const dontShow = chkDontShow ? Boolean(chkDontShow.checked) : (chkStartup ? !chkStartup.checked : true);
      SafeStorage.setItem('ankora_show_welcome_startup', dontShow ? 'false' : 'true');
      try {
        await TauriBridge.invoke('set_first_run_completed', { dontShowAgain: dontShow });
      } catch (e) {}
      toast('Asistente de bienvenida de Aura completado.', 'success');
      if (typeof WindowManager !== 'undefined') WindowManager.close('win-welcome');
    }
  };

  // ============================================================================
  // 2. TELEFON BAĞLANTISI (KDE CONNECT TABANLI)
  // ============================================================================
  const PhoneConnectManager = {
    _busy: false,

    init() {
      const btnRefresh = document.getElementById('phone-btn-refresh');
      if (btnRefresh) btnRefresh.addEventListener('click', () => this.refresh(true));

      const btnInstall = document.getElementById('phone-btn-install');
      if (btnInstall) btnInstall.addEventListener('click', () => this.installKdeConnect());
    },

    async installKdeConnect() {
      if (this._busy) return;
      this._busy = true;
      const btn = document.getElementById('phone-btn-install');
      const statusEl = document.getElementById('phone-action-log');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Instalando KDE Connect...';
      }
      if (statusEl) statusEl.textContent = 'Descargando KDE Connect (.deb) e iniciando el servicio de emparejamiento...';
      try {
        const msg = await TauriBridge.invoke('phone_connect_setup', {});
        toast(msg || 'KDE Connect listo.', 'success');
        if (statusEl) statusEl.textContent = msg;
        if (typeof StoreManager !== 'undefined' && StoreManager.syncInstalledState) {
          StoreManager.syncInstalledState('kdeconnect', true);
          StoreManager.saveInstalledState();
        }
        await this.refresh(true);
      } catch (err) {
        const msg = String((err && err.message) || err || 'Error en la instalación.');
        if (statusEl) statusEl.textContent = msg;
        toast(msg, 'error');
      } finally {
        this._busy = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Instalar KDE Connect';
        }
      }
    },

    async refresh(activeRefresh = false) {
      const pill = document.getElementById('phone-status-pill');
      const banner = document.getElementById('phone-install-banner');
      const list = document.getElementById('phone-devices-list');
      const logEl = document.getElementById('phone-action-log');
      if (!list) return;

      try {
        if (activeRefresh) {
          await TauriBridge.invoke('phone_connect_action', { action: 'refresh' }).catch(() => {});
        }
        const st = await TauriBridge.invoke('phone_connect_status', {});
        if (banner) banner.hidden = Boolean(st && st.installed);
        if (pill) {
          if (st && st.demo) {
            pill.textContent = 'Modo vista previa';
          } else if (st && st.installed) {
            pill.textContent = st.daemon_running ? 'Servicio activo' : 'Servicio listo';
          } else {
            pill.textContent = 'No instalado';
          }
        }

        list.textContent = '';
        const devices = (st && Array.isArray(st.devices)) ? st.devices : [];
        if (!st || !st.installed) {
          list.appendChild(makeEl('div', 'eco-empty-card', 'Para comenzar, haz clic arriba en "Instalar KDE Connect" e instala KDE Connect en tu teléfono desde Android Play Store / F-Droid o iOS App Store.'));
          return;
        }
        if (devices.length === 0) {
          list.appendChild(makeEl('div', 'eco-empty-card', 'Buscando dispositivos en la misma red Wi-Fi. Abre KDE Connect en tu teléfono y selecciona este equipo en "Agregar nuevo dispositivo".'));
          return;
        }

        devices.forEach((dev) => {
          const card = makeEl('article', 'eco-device-card');
          const head = makeEl('div', 'eco-device-head');
          const titleWrap = makeEl('div', 'eco-device-titles');
          titleWrap.appendChild(makeEl('strong', 'eco-device-name', dev.name || dev.id));
          titleWrap.appendChild(makeEl('span', 'eco-device-sub', `${dev.paired ? 'Emparejado' : 'Esperando emparejamiento'} · ${dev.reachable ? 'En línea' : 'Inalcanzable'}`));

          const badge = makeEl('span', `eco-state-chip${dev.reachable ? ' is-ready' : ''}`, dev.reachable ? 'Conectado' : 'Desconectado');
          head.appendChild(titleWrap);
          head.appendChild(badge);
          card.appendChild(head);

          const actions = makeEl('div', 'eco-device-actions');
          const addBtn = (label, act, payloadFn) => {
            const b = makeEl('button', 'btn-pkg-sm', label);
            b.type = 'button';
            b.addEventListener('click', async () => {
              const payload = typeof payloadFn === 'function' ? payloadFn() : null;
              if (payloadFn && payload === null) return;
              b.disabled = true;
              try {
                const res = await TauriBridge.invoke('phone_connect_action', {
                  action: act,
                  deviceId: dev.id,
                  payload
                });
                if (logEl) logEl.textContent = res || `${label} enviado.`;
                toast(`${dev.name || 'Dispositivo'}: ${label} completado.`, 'success');
                if (act === 'pair' || act === 'unpair') this.refresh(false);
              } catch (err) {
                const errStr = String((err && err.message) || err || 'La operación falló.');
                if (logEl) logEl.textContent = errStr;
                toast(errStr, 'error');
              } finally {
                b.disabled = false;
              }
            });
            actions.appendChild(b);
          };

          if (dev.paired) {
            addBtn('Enviar ping', 'ping');
            addBtn('Hacer sonar teléfono', 'ring');
            addBtn('Enviar portapapeles', 'send-clipboard');
            addBtn('Desvincular', 'unpair');
          } else {
            addBtn('Enviar solicitud de emparejamiento', 'pair');
          }
          card.appendChild(actions);

          if (dev.paired) {
            const shareRow = makeEl('div', 'eco-share-row');
            const txtInput = document.createElement('input');
            txtInput.type = 'text';
            txtInput.className = 'eco-input';
            txtInput.placeholder = 'Enviar texto o enlace al teléfono...';
            const btnTxt = makeEl('button', 'btn-pkg-sm', 'Enviar texto');
            btnTxt.type = 'button';
            btnTxt.addEventListener('click', async () => {
              const val = txtInput.value.trim();
              if (!val) return;
              btnTxt.disabled = true;
              try {
                await TauriBridge.invoke('phone_connect_action', {
                  action: 'send-text',
                  deviceId: dev.id,
                  payload: val
                });
                txtInput.value = '';
                toast('Texto enviado al teléfono.', 'success');
              } catch (err) {
                toast(String((err && err.message) || err), 'error');
              } finally {
                btnTxt.disabled = false;
              }
            });

            const fileInput = document.createElement('input');
            fileInput.type = 'text';
            fileInput.className = 'eco-input';
            fileInput.placeholder = 'Ruta del archivo (/home/ankora/...)';
            const btnFile = makeEl('button', 'btn-pkg-sm', 'Enviar archivo');
            btnFile.type = 'button';
            btnFile.addEventListener('click', async () => {
              const val = fileInput.value.trim();
              if (!val) return;
              btnFile.disabled = true;
              try {
                await TauriBridge.invoke('phone_connect_action', {
                  action: 'send-file',
                  deviceId: dev.id,
                  payload: val
                });
                toast('Transferencia de archivo iniciada.', 'success');
              } catch (err) {
                toast(String((err && err.message) || err), 'error');
              } finally {
                btnFile.disabled = false;
              }
            });

            shareRow.appendChild(txtInput);
            shareRow.appendChild(btnTxt);
            shareRow.appendChild(fileInput);
            shareRow.appendChild(btnFile);
            card.appendChild(shareRow);
          }

          list.appendChild(card);
        });
      } catch (err) {
        if (logEl) logEl.textContent = String((err && err.message) || err);
      }
    }
  };

  // ============================================================================
  // 3. ANKORA WEB MAĞAZASI (WEBAPP KURULUM VE YÖNETİMİ)
  // ============================================================================
  const WebAppStoreManager = {
    _busy: false,
    _activeCat: 'all',
    _searchQuery: '',
    _installedApps: [],
    _defaultEngine: 'brave-browser',

    presets: [
      { slug: 'instagram', name: 'Instagram', url: 'https://www.instagram.com', category: 'Sosyal', desc: 'WebApp de Instagram en ventana independiente para fotos, Reels y mensajes' },
      { slug: 'whatsapp-web', name: 'WhatsApp Web', url: 'https://web.whatsapp.com', category: 'Sosyal', desc: 'Ventana de chat de WhatsApp fluida desde el escritorio con código QR' },
      { slug: 'x-twitter', name: 'X (Twitter)', url: 'https://x.com', category: 'Sosyal', desc: 'Aplicación de escritorio dedicada para el feed en vivo y tendencias de X' },
      { slug: 'telegram-web', name: 'Telegram Web', url: 'https://web.telegram.org', category: 'Sosyal', desc: 'Cliente rápido de Telegram basado en navegador sin necesidad de instalación' },
      { slug: 'discord-web', name: 'Discord Web', url: 'https://discord.com/app', category: 'Sosyal', desc: 'Ventana para canales de voz y comunidad de Discord desde el navegador' },
      { slug: 'youtube', name: 'YouTube', url: 'https://www.youtube.com', category: 'Medya', desc: 'Aplicación independiente de YouTube con sensación de pantalla completa sin distracciones' },
      { slug: 'youtube-music', name: 'YouTube Music', url: 'https://music.youtube.com', category: 'Medya', desc: 'Reproductor de música ligero de escritorio para listas y álbumes' },
      { slug: 'spotify-web', name: 'Spotify Web Player', url: 'https://open.spotify.com', category: 'Medya', desc: 'Ventana de escritorio para música y podcasts de Spotify sin instalar Flatpak' },
      { slug: 'netflix', name: 'Netflix', url: 'https://www.netflix.com', category: 'Medya', desc: 'Ventana de escritorio aislada para ver series y películas' },
      { slug: 'twitch', name: 'Twitch', url: 'https://www.twitch.tv', category: 'Medya', desc: 'Aplicación de escritorio para transmisiones en vivo y seguimiento del chat' },
      { slug: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com', category: 'Yapay Zekâ', desc: 'Acceso en un clic al chat y asistente de código de OpenAI ChatGPT' },
      { slug: 'gemini', name: 'Google Gemini', url: 'https://gemini.google.com', category: 'Yapay Zekâ', desc: 'Espacio de trabajo WebApp de escritorio para Google Gemini' },
      { slug: 'claude', name: 'Claude AI', url: 'https://claude.ai', category: 'Yapay Zekâ', desc: 'Ventana de chat y análisis de inteligencia artificial Anthropic Claude' },
      { slug: 'eba', name: 'EBA (Red de Educación)', url: 'https://www.eba.gov.tr', category: 'Okul & MEB', desc: 'Acceso directo en el escritorio a contenidos educativos para docentes y estudiantes' },
      { slug: 'e-okul-vbs', name: 'e-Okul VBS', url: 'https://eokulyd.meb.gov.tr', category: 'Okul & MEB', desc: 'Aplicación del sistema de información escolar para apoderados y estudiantes' },
      { slug: 'canva', name: 'Canva Diseño', url: 'https://www.canva.com', category: 'Ofis & Tasarım', desc: 'Aplicación de escritorio para presentaciones, afiches y diseño para redes sociales' },
      { slug: 'figma', name: 'Figma', url: 'https://www.figma.com', category: 'Ofis & Tasarım', desc: 'Ventana aislada de Figma para interfaces y diseño colaborativo' },
      { slug: 'notion', name: 'Notion', url: 'https://www.notion.so', category: 'Ofis & Tasarım', desc: 'Ventana de escritorio de Notion para notas, seguimiento de proyectos y documentos' },
      { slug: 'google-docs', name: 'Documentos de Google', url: 'https://docs.google.com', category: 'Ofis & Tasarım', desc: 'Acceso directo en el escritorio para el editor de documentos en la nube' },
      { slug: 'gmail', name: 'Gmail', url: 'https://mail.google.com', category: 'Ofis & Tasarım', desc: 'Mantén tu bandeja de correo en una ventana separada de las pestañas del navegador' }
    ],

    init() {
      const form = document.getElementById('webapp-custom-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          this.handleCustomInstall();
        });
      }

      const searchEl = document.getElementById('webapp-search-input');
      if (searchEl) {
        searchEl.addEventListener('input', () => {
          this._searchQuery = searchEl.value.trim().toLowerCase();
          this.renderGrid();
        });
      }

      const pillsWrap = document.getElementById('webapp-cat-pills');
      if (pillsWrap) {
        pillsWrap.querySelectorAll('[data-webapp-cat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this._activeCat = btn.getAttribute('data-webapp-cat') || 'all';
            pillsWrap.querySelectorAll('[data-webapp-cat]').forEach((b) => {
              b.classList.toggle('active', b === btn);
            });
            this.renderGrid();
          });
        });
      }

      const btnRefresh = document.getElementById('webapp-btn-refresh');
      if (btnRefresh) btnRefresh.addEventListener('click', () => this.refresh());

      this.syncEngineSelect(['brave-browser', 'chromium', 'firefox-esr'], 'brave-browser');
      this.renderGrid();
    },

    syncEngineSelect(engines, defaultEngine) {
      this._defaultEngine = defaultEngine || 'brave-browser';
      const sel = document.getElementById('webapp-engine-select');
      const pill = document.getElementById('webapp-engine-pill');
      const labels = {
        'brave-browser': 'Brave (Modo App)',
        'chromium': 'Chromium (Modo App)',
        'google-chrome': 'Google Chrome',
        'firefox-esr': 'Firefox ESR',
        'firefox': 'Firefox',
        'xdg-open': 'Navegador del sistema'
      };
      if (sel && Array.isArray(engines) && engines.length > 0) {
        const prev = sel.value;
        sel.textContent = '';
        engines.forEach((eng) => {
          const opt = document.createElement('option');
          opt.value = eng;
          opt.textContent = labels[eng] || eng;
          sel.appendChild(opt);
        });
        if (prev && engines.includes(prev)) {
          sel.value = prev;
        } else if (engines.includes(this._defaultEngine)) {
          sel.value = this._defaultEngine;
        }
      }
      if (pill) {
        pill.textContent = labels[this._defaultEngine] || this._defaultEngine;
      }
    },

    normalizeUrl(raw) {
      let val = String(raw || '').trim();
      if (!val) return '';
      if (!/^https?:\/\//i.test(val)) {
        val = `https://${val}`;
      }
      try {
        const u = new URL(val);
        if (!['http:', 'https:'].includes(u.protocol) || !u.hostname) return '';
        return u.toString();
      } catch (e) {
        return '';
      }
    },

    async handleCustomInstall() {
      const nameEl = document.getElementById('webapp-custom-name');
      const urlEl = document.getElementById('webapp-custom-url');
      const catEl = document.getElementById('webapp-custom-cat');
      if (!nameEl || !urlEl) return;

      const name = nameEl.value.trim();
      const normalizedUrl = this.normalizeUrl(urlEl.value);
      const category = (catEl && catEl.value) ? catEl.value : 'Web';

      if (!name) {
        toast('Ingresa un nombre de aplicación para la WebApp.', 'error');
        nameEl.focus();
        return;
      }
      if (!normalizedUrl) {
        toast('Ingresa una dirección http:// o https:// válida.', 'error');
        urlEl.focus();
        return;
      }

      const ok = await this.installApp({ name, url: normalizedUrl, category });
      if (ok) {
        nameEl.value = '';
        urlEl.value = '';
      }
    },

    async installApp(item) {
      if (this._busy) return false;
      this._busy = true;
      const logEl = document.getElementById('webapp-status-log');
      const isoEl = document.getElementById('webapp-opt-isolated');
      const deskEl = document.getElementById('webapp-opt-desktop');
      const engEl = document.getElementById('webapp-engine-select');

      const isolated = isoEl ? isoEl.checked : true;
      const addDesktop = deskEl ? deskEl.checked : true;
      const engine = (engEl && engEl.value) ? engEl.value : this._defaultEngine;

      if (logEl) logEl.textContent = `Instalando ${item.name} como WebApp de escritorio...`;
      try {
        await TauriBridge.invoke('webapp_install', {
          name: item.name,
          url: item.url,
          category: item.category || 'Web',
          engine,
          isolated,
          addDesktop
        });
        toast(`${item.name} se instaló como WebApp y se agregó al menú.`, 'success');
        if (logEl) logEl.textContent = `${item.name} listo (${item.url}).`;
        if (typeof XdgDesktopEngine !== 'undefined' && typeof XdgDesktopEngine.rescanXdgApps === 'function') {
          XdgDesktopEngine.rescanXdgApps(false);
        }
        await this.refresh();
        return true;
      } catch (err) {
        const msg = String((err && err.message) || err || 'Error al instalar la WebApp.');
        if (logEl) logEl.textContent = msg;
        toast(msg, 'error');
        return false;
      } finally {
        this._busy = false;
      }
    },

    async removeApp(slug, name) {
      if (this._busy) return;
      this._busy = true;
      const logEl = document.getElementById('webapp-status-log');
      if (logEl) logEl.textContent = `Desinstalando ${name}...`;
      try {
        const msg = await TauriBridge.invoke('webapp_remove', { slug });
        toast(msg || `${name} desinstalada.`, 'success');
        if (logEl) logEl.textContent = msg || `${name} desinstalada.`;
        if (typeof XdgDesktopEngine !== 'undefined' && typeof XdgDesktopEngine.rescanXdgApps === 'function') {
          XdgDesktopEngine.rescanXdgApps(true);
        }
        await this.refresh();
      } catch (err) {
        const msg = String((err && err.message) || err || 'No se pudo desinstalar.');
        if (logEl) logEl.textContent = msg;
        toast(msg, 'error');
      } finally {
        this._busy = false;
      }
    },

    async launchApp(slug, name) {
      const logEl = document.getElementById('webapp-status-log');
      try {
        const msg = await TauriBridge.invoke('webapp_launch', { slug });
        toast(`${name} iniciada.`, 'success');
        if (logEl) logEl.textContent = msg || `${name} abierta.`;
      } catch (err) {
        const msg = String((err && err.message) || err || 'No se pudo iniciar.');
        if (logEl) logEl.textContent = msg;
        toast(msg, 'error');
      }
    },

    mergedCatalog() {
      const installedBySlug = new Map();
      const installedByUrl = new Map();
      this._installedApps.forEach((app) => {
        if (!app) return;
        if (app.slug) installedBySlug.set(app.slug, app);
        if (app.url) installedByUrl.set(app.url.replace(/\/+$/, '').toLowerCase(), app);
      });

      const list = [];
      const seenSlugs = new Set();
      this.presets.forEach((p) => {
        const normUrl = p.url.replace(/\/+$/, '').toLowerCase();
        const match = installedBySlug.get(p.slug) || installedByUrl.get(normUrl);
        if (match) seenSlugs.add(match.slug);
        list.push({
          slug: match ? match.slug : p.slug,
          name: p.name,
          url: p.url,
          category: p.category,
          desc: p.desc,
          installed: Boolean(match),
          engine: match ? match.engine : this._defaultEngine
        });
      });

      this._installedApps.forEach((app) => {
        if (!app || !app.slug || seenSlugs.has(app.slug)) return;
        list.unshift({
          slug: app.slug,
          name: app.name || app.slug,
          url: app.url,
          category: app.category || 'Sitio personalizado',
          desc: app.url,
          installed: true,
          custom: true,
          engine: app.engine || this._defaultEngine
        });
      });
      return list;
    },

    renderGrid() {
      const grid = document.getElementById('webapp-catalog-grid');
      if (!grid) return;
      grid.textContent = '';

      const items = this.mergedCatalog().filter((item) => {
        if (this._activeCat === 'installed' && !item.installed) return false;
        if (this._activeCat !== 'all' && this._activeCat !== 'installed' && item.category !== this._activeCat) return false;
        if (this._searchQuery) {
          const hay = `${item.name} ${item.url} ${item.category} ${item.desc}`.toLowerCase();
          if (!hay.includes(this._searchQuery)) return false;
        }
        return true;
      });

      if (items.length === 0) {
        grid.appendChild(makeEl('div', 'eco-empty-card', 'No se encontraron WebApps que coincidan con este filtro. Puedes agregar directamente cualquier dirección web desde el formulario superior.'));
        return;
      }

      const catLabels = {
        'Sosyal': 'Social',
        'Medya': 'Multimedia',
        'Yapay Zekâ': 'Inteligencia Artificial',
        'Okul & MEB': 'Educación',
        'Ofis & Tasarım': 'Oficina y Diseño'
      };

      items.forEach((item) => {
        const card = makeEl('article', 'eco-gaming-card webapp-card');
        const top = makeEl('div', 'eco-gaming-top');
        const titles = makeEl('div', 'eco-gaming-titles');
        titles.appendChild(makeEl('strong', 'eco-gaming-name', item.name));
        titles.appendChild(makeEl('span', 'eco-gaming-cat', catLabels[item.category] || item.category));
        const pill = makeEl('span', `eco-state-chip${item.installed ? ' is-ready' : ''}`, item.installed ? 'Instalado' : 'WebApp');
        top.appendChild(titles);
        top.appendChild(pill);

        const desc = makeEl('p', 'eco-gaming-desc', item.desc);
        const hostEl = makeEl('div', 'webapp-url-tag', item.url);
        const footer = makeEl('div', 'eco-gaming-footer');

        if (item.installed) {
          const btnOpen = makeEl('button', 'btn-pkg btn-pkg-open', 'Abrir');
          btnOpen.type = 'button';
          btnOpen.addEventListener('click', () => this.launchApp(item.slug, item.name));

          const btnDel = makeEl('button', 'btn-pkg installed', 'Desinstalar');
          btnDel.type = 'button';
          btnDel.disabled = this._busy;
          btnDel.addEventListener('click', () => this.removeApp(item.slug, item.name));

          footer.appendChild(btnOpen);
          footer.appendChild(btnDel);
        } else {
          const btnInst = makeEl('button', 'btn-pkg', 'Instalar app');
          btnInst.type = 'button';
          btnInst.disabled = this._busy;
          btnInst.addEventListener('click', () => this.installApp(item));
          footer.appendChild(btnInst);
        }

        card.appendChild(top);
        card.appendChild(desc);
        card.appendChild(hostEl);
        card.appendChild(footer);
        grid.appendChild(card);
      });
    },

    async refresh() {
      const logEl = document.getElementById('webapp-status-log');
      try {
        const st = await TauriBridge.invoke('webapp_list', {});
        this._installedApps = (st && Array.isArray(st.apps)) ? st.apps : [];
        if (st && Array.isArray(st.available_engines)) {
          this.syncEngineSelect(st.available_engines, st.default_engine || 'brave-browser');
        }
        const pill = document.getElementById('webapp-engine-pill');
        if (pill && st && st.demo) {
          pill.textContent = 'Modo vista previa';
        }
        this.renderGrid();
      } catch (err) {
        if (logEl) logEl.textContent = String((err && err.message) || err);
      }
    }
  };

  // ============================================================================
  // 4. OYUN & WİNDOWS UYUMLULUK MERKEZİ
  // ============================================================================
  const GamingHubManager = {
    _busy: false,

    catalog: [
      { key: 'steam', storeId: 'steam', name: 'Steam (Proton)', flatpak: 'com.valvesoftware.Steam', cat: 'Plataforma de juegos', desc: 'Cliente oficial de Valve y capa Proton para juegos de Windows' },
      { key: 'heroic', storeId: 'flatpak-heroic', name: 'Heroic Games Launcher', flatpak: 'com.heroicgameslauncher.hgl', cat: 'Epic & GOG', desc: 'Lanzador de código abierto para bibliotecas de Epic Games y GOG' },
      { key: 'lutris', storeId: 'flatpak-lutris', name: 'Lutris', flatpak: 'net.lutris.Lutris', cat: 'Universal', desc: 'Administra todas tus bibliotecas de juegos y emuladores desde un solo lugar' },
      { key: 'bottles', storeId: 'flatpak-bottles', name: 'Bottles', flatpak: 'com.usebottles.bottles', cat: 'Contenedor Windows', desc: 'Ejecuta programas y juegos .exe en botellas Wine aisladas' },
      { key: 'wine', storeId: 'wine', name: 'Wine', deb: 'wine', cat: 'Compatibilidad', desc: 'Ejecuta directamente archivos binarios de Windows (.exe / .msi)', exec: 'winecfg' },
      { key: 'winetricks', storeId: 'winetricks', name: 'Winetricks', deb: 'winetricks', cat: 'Componente adicional', desc: 'Instala DirectX, VC++ Runtime y utilidades de .NET' },
      { key: 'gamemode', storeId: 'gamemode', name: 'Feral GameMode', deb: 'gamemode', cat: 'Rendimiento', desc: 'Aumenta automáticamente la prioridad de CPU y E/S durante los juegos' },
      { key: 'win_fonts', storeId: 'fonts-liberation', name: 'Fuentes básicas de Windows', debs: ['fonts-liberation', 'fonts-crosextra-carlito', 'fonts-crosextra-caladea'], cat: 'Compatibilidad tipográfica', desc: 'Fuentes libres con métricas compatibles con Calibri, Cambria y Arial' },
      { key: 'vulkan_tools', storeId: 'vulkan-tools', name: 'Herramientas Vulkan', deb: 'vulkan-tools', cat: 'API gráfica', desc: 'Verifica la compatibilidad de hardware con Proton/DXVK y el soporte de Vulkan' }
    ],

    profiles: {
      gamer: { label: 'Paquete Gamer Estándar', keys: ['steam', 'gamemode', 'vulkan_tools'] },
      epic: { label: 'Paquete Epic / GOG y Lutris', keys: ['heroic', 'lutris', 'gamemode'] },
      windows: { label: 'Paquete de compatibilidad Windows', keys: ['bottles', 'wine', 'winetricks', 'win_fonts'] }
    },

    init() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };
      bind('gaming-btn-refresh', () => this.refresh());
      bind('gaming-prof-gamer', () => this.installProfile('gamer'));
      bind('gaming-prof-epic', () => this.installProfile('epic'));
      bind('gaming-prof-windows', () => this.installProfile('windows'));
      this.renderCatalog({});
    },

    async installEntry(item) {
      if (item.flatpak) {
        await TauriBridge.invoke('install_flatpak_app', { appId: item.flatpak });
      } else if (Array.isArray(item.debs)) {
        for (const pkg of item.debs) {
          await TauriBridge.invoke('install_deb_package', { packageName: pkg });
        }
      } else if (item.deb) {
        await TauriBridge.invoke('install_deb_package', { packageName: item.deb });
      }
      if (typeof StoreManager !== 'undefined' && StoreManager.syncInstalledState && item.storeId) {
        StoreManager.syncInstalledState(item.storeId, true);
        StoreManager.saveInstalledState();
      }
    },

    async installProfile(profileKey) {
      const prof = this.profiles[profileKey];
      if (!prof || this._busy) return;
      this._busy = true;
      const statusEl = document.getElementById('gaming-status-log');
      if (statusEl) statusEl.textContent = `Instalando ${prof.label}...`;

      let ok = 0;
      let errCount = 0;
      for (const k of prof.keys) {
        const item = this.catalog.find((c) => c.key === k);
        if (!item) continue;
        if (statusEl) statusEl.textContent = `${prof.label}: instalando ${item.name}...`;
        try {
          await this.installEntry(item);
          ok++;
        } catch (err) {
          errCount++;
        }
      }

      this._busy = false;
      if (typeof XdgDesktopEngine !== 'undefined' && XdgDesktopEngine.rescanXdgApps) {
        XdgDesktopEngine.rescanXdgApps(false);
      }
      const msg = `${prof.label}: ${ok} componente(s) instalado(s)${errCount ? `, ${errCount} con error` : ''}.`;
      if (statusEl) statusEl.textContent = msg;
      toast(msg, errCount ? 'info' : 'success');
      await this.refresh();
    },

    renderCatalog(itemsState = {}) {
      const grid = document.getElementById('gaming-items-grid');
      const statusEl = document.getElementById('gaming-status-log');
      if (!grid) return;

      grid.textContent = '';
      this.catalog.forEach((item) => {
        const isInstalled = Boolean(itemsState[item.key]);
        const card = makeEl('article', 'eco-gaming-card');

        const top = makeEl('div', 'eco-gaming-top');
        const titles = makeEl('div', 'eco-gaming-titles');
        titles.appendChild(makeEl('strong', 'eco-gaming-name', item.name));
        titles.appendChild(makeEl('span', 'eco-gaming-cat', item.cat));
        const pill = makeEl('span', `eco-state-chip${isInstalled ? ' is-ready' : ''}`, isInstalled ? 'Instalado' : 'Disponible');
        top.appendChild(titles);
        top.appendChild(pill);

        const desc = makeEl('p', 'eco-gaming-desc', item.desc);
        const footer = makeEl('div', 'eco-gaming-footer');

        if (isInstalled && (item.flatpak || item.exec)) {
          const btnOpen = makeEl('button', 'btn-pkg btn-pkg-open', 'Abrir');
          btnOpen.type = 'button';
          btnOpen.addEventListener('click', () => {
            const execCmd = item.flatpak ? `flatpak run ${item.flatpak}` : item.exec;
            TauriBridge.invoke('launch_application', { exec: execCmd }).catch((err) => {
              toast(String((err && err.message) || err), 'error');
            });
          });
          footer.appendChild(btnOpen);
        }

        if (!isInstalled) {
          const btnInstall = makeEl('button', 'btn-pkg', 'Instalar en un clic');
          btnInstall.type = 'button';
          btnInstall.disabled = this._busy;
          btnInstall.addEventListener('click', async () => {
            if (this._busy) return;
            this._busy = true;
            btnInstall.disabled = true;
            btnInstall.textContent = 'Instalando...';
            if (statusEl) statusEl.textContent = `Instalando ${item.name}...`;
            try {
              await this.installEntry(item);
              toast(`${item.name} instalado.`, 'success');
              if (statusEl) statusEl.textContent = `${item.name} instalado correctamente.`;
              if (typeof XdgDesktopEngine !== 'undefined' && XdgDesktopEngine.rescanXdgApps) {
                XdgDesktopEngine.rescanXdgApps(false);
              }
            } catch (err) {
              const msg = String((err && err.message) || err || 'Error en la instalación.');
              if (statusEl) statusEl.textContent = msg;
              toast(msg, 'error');
            } finally {
              this._busy = false;
              await this.refresh();
            }
          });
          footer.appendChild(btnInstall);
        } else {
          footer.appendChild(makeEl('span', 'eco-ready-note', 'Listo para usar'));
        }

        card.appendChild(top);
        card.appendChild(desc);
        card.appendChild(footer);
        grid.appendChild(card);
      });
    },

    async refresh() {
      const grid = document.getElementById('gaming-items-grid');
      const vulkanBadge = document.getElementById('gaming-vulkan-pill');
      const statusEl = document.getElementById('gaming-status-log');
      if (!grid) return;

      if (grid.childElementCount === 0) {
        this.renderCatalog({});
      }

      try {
        const st = await TauriBridge.invoke('gaming_hub_status', {});
        const itemsState = (st && st.items) ? st.items : {};
        if (vulkanBadge) {
          if (st && st.demo) {
            vulkanBadge.textContent = 'Modo vista previa';
          } else {
            vulkanBadge.className = `eco-state-chip${st && st.vulkan_ready ? ' is-ready' : ''}`;
            vulkanBadge.textContent = (st && st.vulkan_ready) ? 'Vulkan ICD listo' : 'Vulkan no verificado';
          }
        }
        this.renderCatalog(itemsState);
      } catch (err) {
        if (statusEl) statusEl.textContent = String((err && err.message) || err);
      }
    }
  };

  Object.assign(window, { OobeWizard, PhoneConnectManager, WebAppStoreManager, GamingHubManager });
})();
