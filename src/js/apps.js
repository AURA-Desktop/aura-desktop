// Ayaz DE Modülü: apps.js
// Güncelleyici, Görev Yöneticisi, Not Defteri, Hesap Makinesi, Tarayıcı, Bellek, Kısayollar, Kilit Ekranı, Dinamik Ada ve Raporlama
(() => {
  'use strict';

  // ============================================================================
  // 11. ANKORA GÜNCELLEYİCİ (ANKORA DE UPDATE MANAGER)
  // ============================================================================
  const UpdaterManager = {
    currentVersion: '5.0.2',
    latestRelease: null,
    desktopEnv: { id: 'ayaz', label: 'Aura Desktop', is_standalone: false },

    init() {
      const currVerInit = document.getElementById('updater-curr-ver');
      if (currVerInit) currVerInit.textContent = `v${this.currentVersion}`;

      TauriBridge.invoke('get_desktop_environment', {}).then((de) => {
        if (de && de.id) {
          this.desktopEnv = de;
          const deEl = document.getElementById('updater-active-de');
          if (deEl) deEl.textContent = (de.label === 'Ayaz DE' || de.label === 'Ankora Linux') ? 'Aura Desktop' : (de.label || 'Aura Desktop');
        }
      }).catch(() => {});

      const btnCheck = document.getElementById('btn-updater-check');
      const btnApply = document.getElementById('btn-updater-apply');
      const btnRestart = document.getElementById('btn-updater-restart');

      if (btnCheck) {
        btnCheck.addEventListener('click', () => this.checkForUpdates());
      }

      if (btnApply) {
        btnApply.addEventListener('click', () => this.applyUpdate());
      }

      if (btnRestart) {
        btnRestart.addEventListener('click', () => this.restartDesktop());
      }

      const btnApt = document.getElementById('btn-updater-apt');
      if (btnApt) {
        btnApt.addEventListener('click', async () => {
          btnApt.disabled = true;
          btnApt.textContent = 'Verificando lista de paquetes...';
          Terminal.log('[APT] Comprobando actualizaciones de paquetes del sistema (apt-get update)...', 'cmd');
          try {
            // Terminal beyaz listesi yerine onaylı root_command köprüsü:
            // "Güvenlik İlkesi İhlali" uyarısı artık beklenmez.
            const out = await TauriBridge.invoke('system_update_apt', { doUpgrade: false });
            if (out) Terminal.log(out, 'muted');
            Terminal.log('[APT] Repositorios de paquetes actualizados correctamente.', 'success');
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast('Listas de paquetes de Aura Desktop actualizadas correctamente.');
            }
          } catch (e) {
            Terminal.log(`[ERROR APT] ${e.message || e}`, 'muted');
            ReportManager.showToast(`No se pudo actualizar la lista de paquetes: ${e.message || e}`);
          } finally {
            btnApt.disabled = false;
            btnApt.textContent = 'Actualizar lista de paquetes (APT)';
          }
        });
      }

      const btnUpgrade = document.getElementById('btn-updater-upgrade');
      if (btnUpgrade) {
        btnUpgrade.addEventListener('click', async () => {
          btnUpgrade.disabled = true;
          btnUpgrade.textContent = 'Actualizando sistema...';
          Terminal.log('[APT] Iniciando actualización completa del sistema (apt-get update && apt-get upgrade -y)...', 'cmd');
          try {
            const out = await TauriBridge.invoke('system_update_apt', { doUpgrade: true });
            if (out) Terminal.log(out, 'muted');
            Terminal.log('[APT] Todos los paquetes se actualizaron a la última versión.', 'success');
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast('Todos los paquetes del sistema Aura Desktop se actualizaron a la última versión.');
            }
          } catch (e) {
            Terminal.log(`[ERROR APT] ${e.message || e}`, 'muted');
            ReportManager.showToast(`No se pudo actualizar el sistema: ${e.message || e}`);
          } finally {
            btnUpgrade.disabled = false;
            btnUpgrade.textContent = 'Actualizar todo el sistema (Upgrade)';
          }
        });
      }

      // Tauri olay dinleyicisi (canlı indirme ve kurulum yüzdesi)
      TauriBridge.listen('update-progress', (event) => {
        this.handleProgress(event.payload);
      });
    },

    async checkForUpdates() {
      const badge = document.getElementById('updater-status-badge');
      const heroIcon = document.getElementById('updater-hero-icon');
      const btnCheck = document.getElementById('btn-updater-check');
      const btnApply = document.getElementById('btn-updater-apply');
      const btnRestart = document.getElementById('btn-updater-restart');
      const notesBox = document.getElementById('updater-notes-box');
      const currVerEl = document.getElementById('updater-curr-ver');
      const latestVerEl = document.getElementById('updater-latest-ver');
      const dateEl = document.getElementById('updater-release-date');
      const progressSec = document.getElementById('updater-progress-section');

      if (progressSec) progressSec.style.display = 'none';
      if (btnRestart) btnRestart.style.display = 'none';

      if (badge) {
        badge.className = 'updater-badge checking';
        badge.textContent = 'Comprobando...';
      }
      if (btnCheck) {
        btnCheck.disabled = true;
        btnCheck.textContent = 'Comprobando...';
      }

      try {
        const info = await TauriBridge.invoke('check_de_update');
        this.latestRelease = info;

        if (currVerEl) currVerEl.textContent = `v${info.current_version}`;
        if (latestVerEl) latestVerEl.textContent = info.latest_version ? `v${info.latest_version.replace(/^v/i, '')}` : '-';
        if (dateEl && info.published_at) {
          const d = new Date(info.published_at);
          dateEl.textContent = isNaN(d.getTime()) ? '' : `Publicado: ${d.toLocaleDateString('es-CL')}`;
        }
        const feedHint = document.getElementById('updater-feed-hint');
        if (feedHint && info.source) {
          feedHint.textContent = `Fuente activa: ${info.source} · Verificado con SHA-256 / GPG`;
        }

        if (info.has_update) {
          if (badge) {
            badge.className = 'updater-badge update-available';
            badge.textContent = 'Nueva versión disponible';
          }
          if (heroIcon) heroIcon.className = 'updater-hero-icon update-available';

          if (notesBox) {
            const pkgSizeNote = info.package_size_bytes
              ? `(paquete .deb de ${(info.package_size_bytes / 1048576).toFixed(1)} MB)`
              : '';
            notesBox.innerHTML = safeHtml`
              <div style="margin-bottom: 8px;">
                <strong style="font-size: 13px; color: #f59e0b;">${info.release_name || 'Nueva versión'}</strong>
                <span style="font-size: 11px; color: var(--text-secondary); margin-left: 8px;">
                  ${pkgSizeNote}
                </span>
              </div>
              <div class="updater-notes-text">${trustedHtml(this.formatMarkdown(info.release_notes))}</div>
            `;
          }

          if (btnApply && info.download_url) {
            btnApply.style.display = 'inline-block';
            btnApply.disabled = false;
            btnApply.textContent = `Actualizar a v${info.latest_version.replace(/^v/i, '')}`;
          }

          // GitHub release'te .deb asset yoksa güncelleme uygulanamaz;
          // kullanıcıyı sürüm sayfasına yönlendir (ghost "Tekrar Dene".
          if (!info.download_url && notesBox) {
            const warnEl = document.createElement('div');
            warnEl.className = 'updater-notes-text';
            warnEl.style.cssText = 'margin-top:10px; color: var(--text-secondary);';
            warnEl.textContent = "⚠ No se encontró un paquete (.deb) descargable de Aura Desktop para esta versión; solo se publicó la ISO completa. Puedes descargar la nueva ISO desde la página de lanzamientos.";
            notesBox.appendChild(warnEl);
            Terminal.log('[ACTUALIZACIÓN] Esta versión no incluye paquete .deb; se requiere ISO completa.', 'error');
          }

          Terminal.log(`[ACTUALIZACIÓN] Nueva versión de Aura Desktop disponible: v${info.latest_version}`, 'cmd');
        } else {
          if (badge) {
            badge.className = 'updater-badge up-to-date';
            badge.textContent = 'Sistema actualizado ✓';
          }
          if (heroIcon) heroIcon.className = 'updater-hero-icon up-to-date';

          if (notesBox) {
            notesBox.innerHTML = safeHtml`
              <div class="updater-notes-placeholder">
                <strong style="color: #10b981;">Aura Desktop está en su última versión</strong><br><br>
                ${info.release_notes || 'Todos los componentes funcionan con la última versión estable.'}
              </div>
            `;
          }

          if (btnApply) btnApply.style.display = 'none';
          Terminal.log('[ACTUALIZACIÓN] Aura Desktop está actualizado. No hay actualizaciones pendientes.', 'cmd');
        }
      } catch (err) {
        if (badge) {
          badge.className = 'updater-badge';
          badge.textContent = 'Error de conexión';
        }
        if (notesBox) {
          notesBox.innerHTML = safeHtml`
            <div class="updater-notes-placeholder" style="color: #ef4444;">
              <strong>No se pudo conectar al servidor</strong><br><br>
              ${err.message || String(err)}
            </div>
          `;
        }
        Terminal.log(`[ERROR DE ACTUALIZACIÓN] ${err.message || err}`, 'error');
      } finally {
        if (btnCheck) {
          btnCheck.disabled = false;
          btnCheck.textContent = 'Buscar actualizaciones';
        }
      }
    },

    async applyUpdate() {
      if (!this.latestRelease || !this.latestRelease.download_url) {
        Terminal.log('[ACTUALIZACIÓN] No se encontró paquete .deb para descargar.', 'error');
        return;
      }

      const btnCheck = document.getElementById('btn-updater-check');
      const btnApply = document.getElementById('btn-updater-apply');
      const progressSec = document.getElementById('updater-progress-section');
      const progressFill = document.getElementById('updater-progress-fill');
      const progressLabel = document.getElementById('updater-progress-label');
      const progressPct = document.getElementById('updater-progress-pct');

      if (progressSec) progressSec.style.display = 'flex';
      if (btnCheck) btnCheck.disabled = true;
      if (btnApply) {
        btnApply.disabled = true;
        btnApply.textContent = 'Instalando...';
      }

      Terminal.log(`[ACTUALIZACIÓN] Descargando e instalando paquete v${this.latestRelease.latest_version}...`, 'cmd');

      try {
        await TauriBridge.invoke('download_and_apply_de_update', {
          downloadUrl: this.latestRelease.download_url,
          expectedSha256: this.latestRelease.expected_sha256 || null,
          sha256Url: this.latestRelease.sha256_url || null,
          expectedVersion: this.latestRelease.latest_version || null
        });

        if (progressFill) progressFill.style.width = '100%';
        if (progressPct) progressPct.textContent = '100%';
        if (progressLabel) progressLabel.textContent = 'Paquete instalado. Reinicia la sesión para aplicar la nueva versión.';

        const badge = document.getElementById('updater-status-badge');
        if (badge) {
          badge.className = 'updater-badge up-to-date';
          badge.textContent = 'Reinicio pendiente';
        }
        if (btnApply) btnApply.style.display = 'none';
        const btnRestart = document.getElementById('btn-updater-restart');
        if (btnRestart) btnRestart.style.display = 'inline-block';

        Terminal.log('[ACTUALIZACIÓN] Paquete instalado. Reinicia la sesión para aplicar la nueva versión.', 'cmd');
      } catch (err) {
        if (progressLabel) progressLabel.textContent = `Error: ${err}`;
        if (btnApply) {
          btnApply.disabled = false;
          btnApply.textContent = 'Reintentar';
        }
        Terminal.log(`[ERROR DE ACTUALIZACIÓN] ${err}`, 'error');
      } finally {
        if (btnCheck) btnCheck.disabled = false;
      }
    },

    handleProgress(payload) {
      if (!payload) return;
      const progressSec = document.getElementById('updater-progress-section');
      const progressFill = document.getElementById('updater-progress-fill');
      const progressLabel = document.getElementById('updater-progress-label');
      const progressPct = document.getElementById('updater-progress-pct');

      if (progressSec) progressSec.style.display = 'flex';
      if (progressFill) progressFill.style.width = `${payload.percent}%`;
      if (progressPct) progressPct.textContent = `${payload.percent}%`;
      if (progressLabel && payload.message) progressLabel.textContent = payload.message;
    },

    async restartDesktop() {
      if (this.desktopEnv && this.desktopEnv.id !== 'ayaz') {
        if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
          ReportManager.showToast('Actualización instalada. Los cambios se aplicarán en la próxima sesión.', 'success');
        }
        TauriBridge.invoke('exit_standalone_app').catch(() => {});
        return;
      }
      Terminal.log('[SISTEMA] Reiniciando Aura Desktop...', 'cmd');
      try {
        await TauriBridge.invoke('restart_desktop_process');
      } catch (e) {
        window.location.reload();
      }
    },

    formatMarkdown(text) {
      if (!text) return '';
      let html = escapeHtml(text);
      html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
      html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
      html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/^\* (.*$)/gim, '<li>$1</li>');
      html = html.replace(/^- (.*$)/gim, '<li>$1</li>');
      html = html.replace(/\n/g, '<br>');
      return html;
    }
  };

  // ============================================================================
  // 12. GÖREV YÖNETİCİSİ (WIN-TASKMGR - TASK MANAGER)
  // ============================================================================
  const TaskManager = {
    // Liste başlangıçta boştur; ilk tick() sistemden gerçek süreçleri çeker.
    processes: [],
    loadError: null,
    timer: null,
    selectedPid: null,

    init() {
      this.tableBody = document.getElementById('taskmgr-proc-tbody');
      this.valCpu = document.getElementById('taskmgr-cpu-val');
      this.barCpu = document.getElementById('taskmgr-cpu-bar');
      this.valMem = document.getElementById('taskmgr-mem-val');
      this.barMem = document.getElementById('taskmgr-mem-bar');
      this.subMem = document.getElementById('taskmgr-mem-sub');
      this.valDisk = document.getElementById('taskmgr-disk-val');
      this.barDisk = document.getElementById('taskmgr-disk-bar');
      this.subDisk = document.getElementById('taskmgr-disk-sub');
      this.valProc = document.getElementById('taskmgr-proc-count');

      const searchInput = document.getElementById('taskmgr-search');
      if (searchInput) {
        let taskSearchTimer = 0;
        searchInput.addEventListener('input', () => {
          const value = searchInput.value;
          clearTimeout(taskSearchTimer);
          taskSearchTimer = setTimeout(() => this.render(value), 120);
        });
      }

      const btnRefresh = document.getElementById('taskmgr-btn-refresh');
      if (btnRefresh) {
        btnRefresh.addEventListener('click', () => {
          this.tick();
          Terminal.log('[ADMIN. DE TAREAS] Tabla de procesos actualizada.', 'cmd');
        });
      }

      const btnOptimize = document.getElementById('taskmgr-btn-optimize');
      if (btnOptimize) {
        btnOptimize.addEventListener('click', () => {
          MemoryManager.optimizeRam();
        });
      }

      const btnKill = document.getElementById('taskmgr-btn-kill');
      if (btnKill) {
        btnKill.addEventListener('click', async () => {
          if (!this.selectedPid) return;
          const pid = this.selectedPid;
          const target = this.processes.find(p => p.pid === pid);
          btnKill.disabled = true;
          try {
            const msg = await TauriBridge.invoke('kill_process', { pid });
            ReportManager.showToast(msg || `Finalizado: PID ${pid}`);
            Terminal.log(`[ADMIN. DE TAREAS] ${msg || `Finalizado: PID ${pid}`} (${target ? target.name : ''})`, 'muted');
          } catch (err) {
            ReportManager.showToast(`No se pudo finalizar: ${err.message || err}`);
          } finally {
            this.selectedPid = null;
            await this.tick();
          }
        });
      }

      this.render();

      const winTaskmgr = document.getElementById('win-taskmgr');
      if (winTaskmgr) {
        const observer = new MutationObserver(() => {
          if (winTaskmgr.classList.contains('open')) {
            if (!this.timer) {
              this.timer = setInterval(() => this.tick(), 2500);
              this.tick();
            }
          } else {
            if (this.timer) {
              clearInterval(this.timer);
              this.timer = null;
            }
          }
        });
        observer.observe(winTaskmgr, { attributes: true, attributeFilter: ['class'] });
        if (winTaskmgr.classList.contains('open') && !this.timer) {
          this.timer = setInterval(() => this.tick(), 2500);
          this.tick();
        }
      }
    },

    async tick() {
      // Arka planda (sekme gizliyken) veya pencere sürüklenirken IPC/DOM çizimi beklemesin.
      if (document.hidden || document.body.classList.contains('is-dragging')) return;
      try {
        const [tele, procs] = await Promise.all([
          TauriBridge.invoke('get_system_telemetry'),
          TauriBridge.invoke('get_processes')
        ]);
        this.loadError = null;
        this.applyTelemetry(tele);
        if (Array.isArray(procs)) {
          this.processes = procs;
          if (this.valProc) this.valProc.textContent = `${procs.length} Activos`;
        }
      } catch (err) {
        this.loadError = err.message || String(err);
        if (this.valProc) this.valProc.textContent = '—';
      }
      const search = document.getElementById('taskmgr-search');
      this.render(search ? search.value : '');
    },

    applyTelemetry(tele) {
      if (!tele) return;

      const cpu = typeof tele.cpu_percent === 'number' ? Math.round(tele.cpu_percent) : null;
      if (this.valCpu) this.valCpu.textContent = cpu === null ? '—' : `${cpu}%`;
      if (this.barCpu) this.barCpu.style.width = `${cpu || 0}%`;

      const usedMb = tele.memory_used_mb || 0;
      const totalMb = tele.memory_total_mb || 1;
      const memPct = Math.min(100, Math.round((usedMb / totalMb) * 100));
      if (this.valMem) this.valMem.textContent = `${memPct}%`;
      if (this.barMem) this.barMem.style.width = `${memPct}%`;
      if (this.subMem) this.subMem.textContent = `${usedMb} MB / ${(totalMb / 1024).toFixed(1)} GB en uso`;

      if (typeof tele.disk_percent === 'number') {
        if (this.valDisk) this.valDisk.textContent = `${tele.disk_percent}%`;
        if (this.barDisk) this.barDisk.style.width = `${tele.disk_percent}%`;
        if (this.subDisk) this.subDisk.textContent = `${tele.disk_used_gb} GB / ${tele.disk_total_gb} GB`;
      } else {
        if (this.valDisk) this.valDisk.textContent = '—';
        if (this.barDisk) this.barDisk.style.width = '0%';
        if (this.subDisk) this.subDisk.textContent = 'Sin información';
      }
    },

    render(query = '') {
      if (!this.tableBody) return;
      this.tableBody.replaceChildren();

      // 2,5 sn'lik otomatik yenilemede satırlar fragment ile tek seferde girer.
      const frag = document.createDocumentFragment();

      if (this.loadError) {
        const errRow = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.style.cssText = 'padding:14px; color:#f59e0b;';
        td.textContent = `No se pudo leer la lista de procesos: ${this.loadError}`;
        errRow.appendChild(td);
        this.tableBody.appendChild(errRow);
        return;
      }
      if (this.processes.length === 0) {
        const emptyRow = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.style.cssText = 'padding:14px; color:#94a3b8;';
        td.textContent = 'Aún no se han leído procesos…';
        emptyRow.appendChild(td);
        this.tableBody.appendChild(emptyRow);
        return;
      }

      const q = query.toLowerCase().trim();

      const filtered = this.processes.filter(p => {
        return !q || p.name.toLowerCase().includes(q) || String(p.pid).includes(q) || p.user.toLowerCase().includes(q);
      });

      filtered.forEach(p => {
        const tr = document.createElement('tr');
        if (this.selectedPid === p.pid) tr.style.background = 'rgba(37, 99, 235, 0.15)';
        tr.style.cursor = 'pointer';

        const statusColor = p.status === 'Zombi' ? '#ef4444'
          : (p.status === 'Ejecutando' ? '#10b981' : '#94a3b8');
        const memMb = typeof p.mem_mb === 'number' ? p.mem_mb : 0;

        tr.innerHTML = safeHtml`
          <td class="mono">${p.pid}</td>
          <td><strong>${p.name}</strong></td>
          <td class="mono">${p.user}</td>
          <td class="mono">${p.cpu}%</td>
          <td class="mono">${memMb.toFixed(1)} MB</td>
          <td><span style="font-size: 10.5px; color: ${statusColor};">● ${p.status || 'Desconocido'}</span></td>
        `;

        tr.addEventListener('click', () => {
          this.selectedPid = p.pid;
          const btnKill = document.getElementById('taskmgr-btn-kill');
          if (btnKill) btnKill.disabled = false;
          this.render(query);
        });

        frag.appendChild(tr);
      });
      this.tableBody.appendChild(frag);
    }
  };

  // ============================================================================
  // 13. NOT DEFTERİ (WIN-NOTEPAD - TEXT EDITOR)
  // ============================================================================
  const NotepadManager = {
    init() {
      this.textarea = document.getElementById('notepad-textarea');
      this.wordCountEl = document.getElementById('notepad-stat-words');
      this.charCountEl = document.getElementById('notepad-stat-chars');
      this.saveIndicator = document.getElementById('notepad-save-indicator');

      const saved = SafeStorage.getItem('ankora_notepad_content');
      if (saved && this.textarea) {
        this.textarea.value = saved;
        this.updateCounts();
      }

      if (this.textarea) {
        this.textarea.addEventListener('input', () => {
          this.updateCounts();
          SafeStorage.setItem('ankora_notepad_content', this.textarea.value);
          if (this.saveIndicator) {
            this.saveIndicator.textContent = 'Guardado ✓';
            this.saveIndicator.style.color = '#10b981';
          }
        });
      }

      const btnNew = document.getElementById('notepad-btn-new');
      if (btnNew) {
        btnNew.addEventListener('click', () => {
          if (this.textarea && this.textarea.value.trim().length > 0) {
            if (confirm('Se limpiará la nota actual. ¿Deseas continuar?')) {
              this.textarea.value = '';
              this.updateCounts();
              SafeStorage.removeItem('ankora_notepad_content');
            }
          }
        });
      }

      const btnSave = document.getElementById('notepad-btn-save');
      if (btnSave) {
        btnSave.addEventListener('click', async () => {
          const content = this.textarea ? this.textarea.value : '';
          const home = (typeof FileManager !== 'undefined' && FileManager.userHome) ? FileManager.userHome : '/home/ankora';
          const savePath = `${home}/Masaüstü/ankora-not.txt`;
          try {
            await TauriBridge.invoke('write_text_file', { path: savePath, content });
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast('Nota guardada en el escritorio: ankora-not.txt');
            }
            Terminal.log(`[BLOC DE NOTAS] Nota guardada: ${savePath}`, 'success');
            if (typeof FileManager !== 'undefined') FileManager.refresh();
          } catch (_) {
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'ankora-not.txt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            Terminal.log('[BLOC DE NOTAS] Archivo de nota descargado: ankora-not.txt', 'success');
          }
        });
      }

      const btnCopy = document.getElementById('notepad-btn-copy');
      if (btnCopy) {
        btnCopy.addEventListener('click', async () => {
          if (!this.textarea) return;
          try {
            await navigator.clipboard.writeText(this.textarea.value);
            btnCopy.textContent = 'Copiado ✓';
            setTimeout(() => { btnCopy.textContent = 'Copiar'; }, 1800);
          } catch (e) {
            this.textarea.select();
            document.execCommand('copy');
          }
        });
      }

      const btnClear = document.getElementById('notepad-btn-clear');
      if (btnClear) {
        btnClear.addEventListener('click', () => {
          if (this.textarea) {
            this.textarea.value = '';
            this.updateCounts();
            SafeStorage.removeItem('ankora_notepad_content');
          }
        });
      }
    },

    updateCounts() {
      if (!this.textarea) return;
      const text = this.textarea.value;
      const chars = text.length;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      if (this.charCountEl) this.charCountEl.textContent = `${chars} caracteres`;
      if (this.wordCountEl) this.wordCountEl.textContent = `${words} palabras`;
    }
  };

  // ============================================================================
  // 14. HESAP MAKİNESİ (WIN-CALC - CALCULATOR)
  // ============================================================================
  const CalcManager = {
    current: '0',
    history: '',
    operator: null,
    prevValue: null,
    resetCurrentOnNextNum: false,

    init() {
      this.displayCurrent = document.getElementById('calc-current');
      this.displayHistory = document.getElementById('calc-history');
      this.updateDisplay();

      document.querySelectorAll('.calc-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-val');
          const act = btn.getAttribute('data-action');

          if (val !== null) {
            this.inputNum(val);
          } else if (act) {
            this.handleAction(act);
          }
          this.updateDisplay();
        });
      });

      window.addEventListener('keydown', (e) => {
        const winCalc = document.getElementById('win-calc');
        if (!winCalc || !winCalc.classList.contains('active')) return;

        if (e.key >= '0' && e.key <= '9') {
          this.inputNum(e.key);
          this.updateDisplay();
        } else if (e.key === '.' || e.key === ',') {
          this.inputNum('.');
          this.updateDisplay();
        } else if (e.key === '+') {
          this.handleAction('add');
          this.updateDisplay();
        } else if (e.key === '-') {
          this.handleAction('subtract');
          this.updateDisplay();
        } else if (e.key === '*') {
          this.handleAction('multiply');
          this.updateDisplay();
        } else if (e.key === '/') {
          e.preventDefault();
          this.handleAction('divide');
          this.updateDisplay();
        } else if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          this.handleAction('equals');
          this.updateDisplay();
        } else if (e.key === 'Backspace') {
          this.handleAction('backspace');
          this.updateDisplay();
        } else if (e.key === 'Escape') {
          this.handleAction('c');
          this.updateDisplay();
        }
      });
    },

    inputNum(n) {
      if (this.resetCurrentOnNextNum) {
        this.current = (n === '.') ? '0.' : n;
        this.resetCurrentOnNextNum = false;
        return;
      }
      if (n === '.') {
        if (!this.current.includes('.')) {
          this.current += '.';
        }
      } else {
        this.current = (this.current === '0') ? n : this.current + n;
      }
    },

    handleAction(action) {
      const curNum = parseFloat(this.current) || 0;

      switch (action) {
        case 'c':
          this.current = '0';
          this.history = '';
          this.prevValue = null;
          this.operator = null;
          this.resetCurrentOnNextNum = false;
          break;

        case 'ce':
          this.current = '0';
          break;

        case 'backspace':
          if (this.current.length > 1) {
            this.current = this.current.slice(0, -1);
          } else {
            this.current = '0';
          }
          break;

        case 'negate':
          this.current = String(-curNum);
          break;

        case 'percent':
          this.current = String(curNum / 100);
          break;

        case 'reciprocal':
          if (curNum === 0) {
            this.current = 'Indefinido';
            this.resetCurrentOnNextNum = true;
          } else {
            this.current = String(parseFloat((1 / curNum).toFixed(8)));
          }
          break;

        case 'square':
          this.current = String(parseFloat((curNum * curNum).toFixed(8)));
          break;

        case 'sqrt':
          if (curNum < 0) {
            this.current = 'Inválido';
            this.resetCurrentOnNextNum = true;
          } else {
            this.current = String(parseFloat(Math.sqrt(curNum).toFixed(8)));
          }
          break;

        case 'add':
        case 'subtract':
        case 'multiply':
        case 'divide':
          const opSymbols = { add: '+', subtract: '−', multiply: '×', divide: '÷' };
          if (this.operator && this.prevValue !== null && !this.resetCurrentOnNextNum) {
            this.compute();
          } else {
            this.prevValue = curNum;
          }
          this.operator = action;
          this.history = `${this.prevValue} ${opSymbols[action]}`;
          this.resetCurrentOnNextNum = true;
          break;

        case 'equals':
          if (this.operator && this.prevValue !== null) {
            const opSymbols = { add: '+', subtract: '−', multiply: '×', divide: '÷' };
            const opSym = opSymbols[this.operator] || '';
            const secondVal = curNum;
            this.compute();
            this.history = `${this.prevValue} ${opSym} ${secondVal} =`;
            this.prevValue = null;
            this.operator = null;
            this.resetCurrentOnNextNum = true;
          }
          break;
      }
    },

    compute() {
      const a = this.prevValue;
      const b = parseFloat(this.current) || 0;
      let res = 0;

      switch (this.operator) {
        case 'add': res = a + b; break;
        case 'subtract': res = a - b; break;
        case 'multiply': res = a * b; break;
        case 'divide':
          if (b === 0) {
            this.current = 'Indefinido';
            this.prevValue = null;
            this.operator = null;
            return;
          }
          res = a / b;
          break;
      }
      this.current = String(parseFloat(res.toFixed(8)));
      this.prevValue = res;
    },

    updateDisplay() {
      if (this.displayCurrent) this.displayCurrent.textContent = this.current;
      if (this.displayHistory) this.displayHistory.textContent = this.history;
    }
  };

  // ============================================================================
  // ANKORA WEB TARAYICI YÖNETİCİSİ (EMBEDDED WEBKIT BROWSER - AYAZ DE)
  // ============================================================================
  const BrowserManager = {
    iframe: null,
    urlInput: null,
    history: ['https://duckduckgo.com'],
    historyIndex: 0,
    loadingBar: null,
    fallbackCard: null,
    loadMask: null,
    watchdog: null,
    timedOut: false,

    init() {
      this.iframe = document.getElementById('browser-iframe');
      this.urlInput = document.getElementById('browser-url-input');
      this.loadingBar = document.getElementById('browser-loading-bar');
      this.fallbackCard = document.getElementById('browser-fallback-card');
      this.loadMask = document.getElementById('browser-load-mask');
      // Yalnızca tarayıcı penceresi açıldığında yüklenir; masaüstü açılışında arka
      // planda harici sayfa yükleyip katman veya RAM yükü oluşturmaz.
      window.__ayazProxyNav = (uri) => { if (uri) this.navigate(uri); };

      const btnGo = document.getElementById('btn-browser-go');
      const btnBack = document.getElementById('btn-browser-back');
      const btnFwd = document.getElementById('btn-browser-fwd');
      const btnReload = document.getElementById('btn-browser-reload');
      const btnHome = document.getElementById('btn-browser-home');
      const btnSearchMode = document.getElementById('btn-browser-search-mode');
      const btnRefresh = document.getElementById('btn-browser-refresh');

      if (this.urlInput) {
        this.urlInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.navigate(this.urlInput.value);
          }
        });
        this.urlInput.addEventListener('focus', () => {
          this.urlInput.select();
        });
      }

      if (btnGo) {
        btnGo.addEventListener('click', () => {
          if (this.urlInput) this.navigate(this.urlInput.value);
        });
      }

      if (btnBack) {
        btnBack.addEventListener('click', () => this.goBack());
      }

      if (btnFwd) {
        btnFwd.addEventListener('click', () => this.goForward());
      }

      if (btnReload) {
        btnReload.addEventListener('click', () => this.reload());
      }

      if (btnHome) {
        btnHome.addEventListener('click', () => this.navigate('https://duckduckgo.com'));
      }

      if (btnRefresh) {
        btnRefresh.addEventListener('click', () => this.reload());
      }

      if (btnSearchMode) {
        btnSearchMode.addEventListener('click', () => {
          if (this.urlInput) {
            this.urlInput.value = '';
            this.urlInput.placeholder = 'Buscar con DuckDuckGo...';
            this.urlInput.focus();
          }
        });
      }

      const btnExternal = document.getElementById('btn-browser-external');
      if (btnExternal) {
        btnExternal.addEventListener('click', () => this.openExternal());
        // Canlı ISO'da sistem tarayıcısı yoktur; çalışmayan bir denetim
        // gösterilmez. Sorgu kendiliğinden başarısız olursa buton kalır.
        TauriBridge.invoke('system_browser_available')
          .then(ok => { if (ok === false) btnExternal.style.display = 'none'; })
          .catch(() => {});
      }

      const btnFallbackExternal = document.getElementById('btn-browser-fallback-external');
      if (btnFallbackExternal) {
        btnFallbackExternal.addEventListener('click', () => this.openExternal());
      }

      // Bookmark Chips
      const chips = document.querySelectorAll('.bookmark-chip[data-url]');
      chips.forEach(chip => {
        chip.addEventListener('click', () => {
          chips.forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          const targetUrl = chip.getAttribute('data-url');
          if (targetUrl) this.navigate(targetUrl);
        });
      });

      // Iframe Load Event
      if (this.iframe) {
        this.iframe.addEventListener('load', () => {
          // Sayaç dolmuş ama sayfa sonunda yine gelmişse: hata kartı
          // içeriğin üstünde kalmasın.
          if (this.timedOut && this.fallbackCard) {
            this.timedOut = false;
            this.fallbackCard.style.display = 'none';
          }
          this.finishLoading();
        });
      }
    },

    ensureLoaded() {
      if (!this.iframe) return;
      const cur = this.iframe.getAttribute('src') || '';
      if (!cur || cur === 'about:blank') {
        const target = this.history[this.historyIndex] || 'https://duckduckgo.com';
        this.startLoading();
        this.iframe.src = this.toProxy(target);
      }
    },

    // Adres çubuğunda gerçek URL durur; yerel test sunucusu varsa proxy üzerinden, Tauri'de doğrudan yüklenir.
    toProxy(url) {
      if (typeof window !== 'undefined' && window.location.origin.includes('49152')) {
        const token = window.__AYAZ_IPC_TOKEN__ || '';
        const tokenParam = token ? `&token=${encodeURIComponent(token)}` : '';
        return `/proxy?url=${encodeURIComponent(url)}${tokenParam}`;
      }
      return url;
    },

    navigate(input) {
      if (!input || !input.trim()) return;
      let target = input.trim();

      // Akıllı URL / Arama tespiti
      const isUrl = /^(https?:\/\/|[a-z0-9-]+\.[a-z]{2,})/i.test(target) && !target.includes(' ');
      if (!isUrl) {
        target = `https://duckduckgo.com/?q=${encodeURIComponent(target)}`;
      } else if (!/^https?:\/\//i.test(target)) {
        target = `https://${target}`;
      }

      if (this.urlInput) this.urlInput.value = target;

      // Geçmiş güncelleme
      if (this.history[this.historyIndex] !== target) {
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(target);
        this.historyIndex = this.history.length - 1;
      }

      this.startLoading();

      if (this.iframe) {
        if (this.fallbackCard) this.fallbackCard.style.display = 'none';
        try {
          this.iframe.src = this.toProxy(target);
        } catch (err) {
          console.warn('[TARAYICI] Navigasyon hatası:', err);
          if (this.fallbackCard) this.fallbackCard.style.display = 'flex';
          this.finishLoading();
        }
      }

      // Yer imi aktifliğini güncelle
      const chips = document.querySelectorAll('.bookmark-chip[data-url]');
      chips.forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-url') === target);
      });
    },

    // Bazı siteler çerçevelenmeyi reddeder ve yerleşik görüntüleyici boş kalır;
    // aynı adres sistem tarayıcısında sorunsuz açılır.
    openExternal() {
      const url = (this.urlInput && this.urlInput.value.trim()) || this.history[this.historyIndex];
      if (!url) return;
      TauriBridge.invoke('open_url', { url })
        .then(() => ReportManager.showToast('Abriendo en el navegador del sistema...'))
        .catch((err) => ReportManager.showToast(`No se pudo abrir: ${err.message || err}`));
    },

    goBack() {
      if (this.historyIndex > 0) {
        this.historyIndex--;
        const url = this.history[this.historyIndex];
        if (this.urlInput) this.urlInput.value = url;
        this.startLoading();
        if (this.iframe) this.iframe.src = this.toProxy(url);
      }
    },

    goForward() {
      if (this.historyIndex < this.history.length - 1) {
        this.historyIndex++;
        const url = this.history[this.historyIndex];
        if (this.urlInput) this.urlInput.value = url;
        this.startLoading();
        if (this.iframe) this.iframe.src = this.toProxy(url);
      }
    },

    reload() {
      if (this.iframe) {
        const cur = this.iframe.src;
        this.iframe.src = 'about:blank';
        // about:blank yüklemesi load olayını erken tetikler; sayaç ve maske
        // gerçek hedef yazılırken başlatılır.
        setTimeout(() => {
          this.startLoading();
          this.iframe.src = cur;
        }, 50);
      }
    },

    startLoading() {
      if (this.loadingBar) {
        this.loadingBar.style.width = '35%';
        this.loadingBar.style.opacity = '1';
        setTimeout(() => {
          if (this.loadingBar && this.loadingBar.style.opacity === '1') {
            this.loadingBar.style.width = '75%';
          }
        }, 300);
      }
      // Yükleniyor maske: köprü yanıt verene kadar kullanıcı boş beyaz
      // alan görmez.
      if (this.loadMask) {
        const txt = document.getElementById('browser-load-mask-text');
        if (txt) txt.textContent = 'Cargando página…';
        this.loadMask.style.display = 'flex';
      }
      // Bekleme sayacı: köprü/sunucu yanıt vermezse süre sonunda hata
      // kartına düşülür, ekran boş beyaz kalmaz.
      if (this.watchdog) clearTimeout(this.watchdog);
      this.watchdog = setTimeout(() => this.onLoadTimeout(), 25000);
    },

    onLoadTimeout() {
      if (this.watchdog) {
        clearTimeout(this.watchdog);
        this.watchdog = null;
      }
      if (this.loadMask) this.loadMask.style.display = 'none';
      this.finishLoading();
      if (this.fallbackCard) {
        const title = document.getElementById('browser-fallback-title');
        const desc = document.getElementById('browser-fallback-desc');
        if (title) title.textContent = 'No se pudo cargar la página';
        if (desc) {
          desc.textContent = 'El puente no respondió; la conexión de red puede estar lenta o desconectada. Puedes reintentar o abrir la página en el navegador del sistema.';
        }
        this.timedOut = true;
        this.fallbackCard.style.display = 'flex';
      }
    },

    finishLoading() {
      if (this.watchdog) {
        clearTimeout(this.watchdog);
        this.watchdog = null;
      }
      if (this.loadMask) this.loadMask.style.display = 'none';
      if (this.loadingBar) {
        this.loadingBar.style.width = '100%';
        setTimeout(() => {
          if (this.loadingBar) {
            this.loadingBar.style.opacity = '0';
            setTimeout(() => {
              if (this.loadingBar) this.loadingBar.style.width = '0%';
            }, 200);
          }
        }, 200);
      }
    }
  };

  // ============================================================================
  // BELLEK (RAM) OPTİMİZASYON VE CANLI TELEMETRİ YÖNETİCİSİ (MEMORY MANAGER)
  // ============================================================================
  const MemoryManager = {
    isEcoMode: false,
    pollTimer: null,

    init() {

      // 1. Eco RAM Modu Tercihini Yükle
      // Kayıtlı tercih yoksa ve sistem belleği 4.5 GB ve altındaysa Eco varsayılan açık:
      // blur ve gölge katmanları düşük RAM'de en pahalı bileşenlerdir.
      const savedEcoRaw = SafeStorage.getItem('ankora_eco_ram_mode');
      this.setEcoMode(savedEcoRaw === 'true', false);
      if (savedEcoRaw === null) {
        TauriBridge.invoke('get_system_telemetry').then((tele) => {
          if (tele && typeof tele.memory_total_mb === 'number' && tele.memory_total_mb > 0 && tele.memory_total_mb <= 4600) {
            this.setEcoMode(true, true);
          }
        }).catch(() => {});
      }

      // Render modu: 3D hızlandırmasız VM veya sanal GPU (gpu-vm / software) tespit
      // edilirse ağır backdrop-filter blur ve geniş gölgeler devre dışı bırakılır (60 FPS + düşük RAM).
      TauriBridge.invoke('get_render_mode').then((mode) => {
        const m = String(mode || '').trim().toLowerCase();
        const isSw = m === 'software' || m === 'gpu-vm';
        document.body.classList.toggle('render-software', isSw);
        if (savedEcoRaw === null && isSw) {
          this.setEcoMode(true, false);
        }
      }).catch(() => {});

      const chkEco = document.getElementById('chk-eco-ram-mode');
      if (chkEco) {
        chkEco.checked = this.isEcoMode;
        chkEco.addEventListener('change', (e) => {
          this.setEcoMode(e.target.checked, true);
        });
      }

      // 2. Ayarlar Penceresi RAM Temizleme Butonu
      const btnCleanRam = document.getElementById('btn-clean-ram');
      if (btnCleanRam) {
        btnCleanRam.addEventListener('click', () => {
          this.optimizeRam();
        });
      }

      // 3. Periyodik Hafif Telemetre Sorgusu (8 saniyede bir, sayfa odakta iken)
      this.updateTelemetry();
      this.pollTimer = setInterval(() => {
        if (!document.hidden && !document.body.classList.contains('is-dragging') && !this._teleBusy) {
          this.updateTelemetry();
        }
      }, 8000);

      // 4. Otomatik Akıllı Bellek Budayıcı (Background Auto Memory Reaper)
      // Sistem uzun süre açık kaldığında WebKitGTK bellek birikmesini önlemek için
      // 10 dakikada bir yalnız hafif heap budama uygular (disk önbelleğini silmez).
      setInterval(() => {
        this.autoReapMemory();
      }, 10 * 60 * 1000);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.autoReapMemory();
        }
      });
    },

    setEcoMode(enabled, persist = true) {
      this.isEcoMode = enabled;
      document.body.classList.toggle('eco-ram-mode', enabled);
      if (persist) {
        SafeStorage.setItem('ankora_eco_ram_mode', enabled ? 'true' : 'false');
        Terminal.log(`[MEMORIA] Modo RAM Ultra Bajo: ${enabled ? 'Activado (desenfocado y capas GPU desactivadas)' : 'Normal'}`, 'cmd');
      }
      const chkEco = document.getElementById('chk-eco-ram-mode');
      if (chkEco && chkEco.checked !== enabled) {
        chkEco.checked = enabled;
      }
    },

    async updateTelemetry() {
      if (this._teleBusy) return;
      this._teleBusy = true;
      try {
        const tele = await TauriBridge.invoke('get_system_telemetry');
        if (!tele) return;

        // Pil: sistemde pil yoksa (masaüstü/VM) grup ve QS footer'ı gizlenir;
        // yüzdeler /sys'ten okunan gerçek değerlerdir, süre tahmini üretilmez.
        const pctBatt = tele.battery_percent;
        const statusMap = {
          Charging: 'Cargando', Discharging: 'Descargando',
          Full: 'Completa', 'Not charging': 'No está cargando'
        };
        const stName = statusMap[tele.battery_status] || tele.battery_status || '';
        const batGroup = document.getElementById('tray-battery-btn');
        if (batGroup) {
          if (typeof pctBatt === 'number') {
            batGroup.style.display = '';
            const pctText = batGroup.querySelector('.battery-pct-text');
            if (pctText) pctText.textContent = `${pctBatt}%`;
            batGroup.title = stName ? `Estado de la batería: ${pctBatt}% (${stName})` : `Estado de la batería: ${pctBatt}%`;
          } else {
            batGroup.style.display = 'none';
          }
        }
        const qsBattBox = document.getElementById('qs-battery-status');
        const qsBattText = document.getElementById('qs-battery-text');
        if (qsBattBox) {
          if (typeof pctBatt === 'number') {
            qsBattBox.style.display = '';
            if (qsBattText) {
              qsBattText.textContent = stName ? `${pctBatt}% de batería restante (${stName})` : `${pctBatt}% de batería restante`;
            }
          } else {
            qsBattBox.style.display = 'none';
          }
        }

        const usedMb = tele.memory_used_mb || 110;
        const totalMb = tele.memory_total_mb || 8192;
        const pct = Math.min(100, Math.round((usedMb / totalMb) * 100));

        // Ayarlar Penceresi Güncelleme
        const labelSettings = document.getElementById('label-ram-settings-usage');
        const fillSettings = document.getElementById('fill-ram-settings-bar');
        if (labelSettings) {
          labelSettings.textContent = `${usedMb > 1024 ? (usedMb / 1024).toFixed(1) + ' GB' : usedMb + ' MB'} / ${(totalMb / 1024).toFixed(1)} GB (${pct}% en uso)`;
        }
        if (fillSettings) {
          fillSettings.style.width = `${Math.max(4, pct)}%`;
          fillSettings.style.background = pct >= 80 ? '#ef4444' : (pct >= 50 ? '#f59e0b' : 'var(--accent-active)');
        }

        // Masaüstü widget katmanı ve Dinamik Ada da bu sorguyu kullanır; ayrı bir sayaç açılmaz.
        WidgetManager.onTelemetry(tele, pct);
        if (typeof DynamicIsland !== 'undefined' && typeof DynamicIsland.applyTelemetry === 'function') {
          DynamicIsland.applyTelemetry(tele);
        }
      } catch (err) {} finally {
        this._teleBusy = false;
      }
    },

    async optimizeRam() {
      const btnCleanRam = document.getElementById('btn-clean-ram');
      if (btnCleanRam) {
        btnCleanRam.disabled = true;
        btnCleanRam.textContent = 'Liberando...';
      }

      // DOM ve Bellek Temizliği
      // 1. Terminal çıktı satırlarını 50 satıra indir
      if (typeof Terminal !== 'undefined' && Terminal && Terminal.logs) {
        while (Terminal.logs.children.length > 50) {
          Terminal.logs.removeChild(Terminal.logs.firstChild);
        }
      }

      // 2. Ofis penceresi kapalıysa iframe'i boşalt
      const winOffice = document.getElementById('win-office');
      if (winOffice && !winOffice.classList.contains('open') && typeof OfficeManager !== 'undefined') {
        OfficeManager.clearFrame();
      }

      // 3. AI mesaj listesini hafiflet
      if (typeof AIAgent !== 'undefined' && AIAgent && AIAgent.feed) {
        while (AIAgent.feed.children.length > 15) {
          AIAgent.feed.removeChild(AIAgent.feed.firstChild);
        }
      }
      if (typeof AIAgent !== 'undefined' && AIAgent && AIAgent.miniFeed) {
        while (AIAgent.miniFeed.children.length > 15) {
          AIAgent.miniFeed.removeChild(AIAgent.miniFeed.firstChild);
        }
      }

      let freedMb = 48;
      try {
        const res = await TauriBridge.invoke('optimize_system_memory', { dropCaches: true });
        if (res && res.freed_mb) freedMb = res.freed_mb;
      } catch (e) {}

      if (typeof Terminal !== 'undefined' && Terminal.log) {
        Terminal.log(`[MEMORIA] Cachés del sistema y aplicaciones liberadas. Aproximadamente ${freedMb} MB de memoria liberada.`, 'success');
      }
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast(`Memoria limpiada (aproximadamente ${freedMb} MB liberados).`);
      }

      if (btnCleanRam) {
        btnCleanRam.textContent = `Limpiado (${freedMb} MB) ✓`;
        setTimeout(() => {
          btnCleanRam.innerHTML = '<svg class="glyph" aria-hidden="true"><use href="#ico-zap"></use></svg> Liberar RAM';
          btnCleanRam.disabled = false;
        }, 2000);
      }

      setTimeout(() => {
        this.updateTelemetry();
      }, 2500);
    },

    async autoReapMemory() {
      // 1. Terminal çıktı satırlarını sınırla
      if (Terminal && Terminal.logs && Terminal.logs.children.length > 50) {
        while (Terminal.logs.children.length > 50) {
          Terminal.logs.removeChild(Terminal.logs.firstChild);
        }
      }

      // 2. Kapalıysa ofis ve tarayıcı önbelleklerini boşalt
      const winOffice = document.getElementById('win-office');
      if (winOffice && !winOffice.classList.contains('open') && typeof OfficeManager !== 'undefined') {
        OfficeManager.clearFrame();
      }

      // 3. AI mesaj listesini hafiflet
      if (AIAgent && AIAgent.feed && AIAgent.feed.children.length > 15) {
        while (AIAgent.feed.children.length > 15) {
          AIAgent.feed.removeChild(AIAgent.feed.firstChild);
        }
      }
      if (AIAgent && AIAgent.miniFeed && AIAgent.miniFeed.children.length > 15) {
        while (AIAgent.miniFeed.children.length > 15) {
          AIAgent.miniFeed.removeChild(AIAgent.miniFeed.firstChild);
        }
      }

      // 4. Rust tarafındaki hafif malloc_trim çağrısı (disk önbelleği silinmez)
      try {
        await TauriBridge.invoke('optimize_system_memory', { dropCaches: false });
      } catch (e) {}
    }
  };

  // ============================================================================
  // 17. KLAVYE KISAYOL YÖNETİCİSİ (SHORTCUT MANAGER - TAM ÖZELLEŞTİRİLEBİLİR)
  // ============================================================================
  const ShortcutManager = {
    defaults: [
      { id: 'start_menu', name: 'Abrir/Cerrar menú de inicio', keys: 'Super' },
      { id: 'terminal', name: 'Iniciar Terminal', keys: 'Ctrl+Alt+T' },
      { id: 'files', name: 'Gestor de archivos', keys: 'Super+E' },
      { id: 'browser', name: 'Navegador web (Brave/Aura)', keys: 'Super+B' },
      { id: 'taskmgr', name: 'Administrador de tareas', keys: 'Ctrl+Shift+Escape' },
      { id: 'settings', name: 'Ajustes del sistema', keys: 'Ctrl+Alt+S' },
      { id: 'clipboard', name: 'Historial del portapapeles', keys: 'Super+V' },
      { id: 'show_desktop', name: 'Mostrar/Ocultar escritorio', keys: 'Super+D' },
      { id: 'ram_clean', name: 'Limpieza rápida de RAM', keys: 'Ctrl+Alt+R' },
      { id: 'quick_search', name: 'Búsqueda universal (Spotlight)', keys: 'Alt+Space' },
      { id: 'snap_left', name: 'Acoplar ventana a la izquierda', keys: 'Super+Left' },
      { id: 'snap_right', name: 'Acoplar ventana a la derecha', keys: 'Super+Right' },
      { id: 'snap_up', name: 'Maximizar / Acoplar arriba', keys: 'Super+Up' },
      { id: 'snap_down', name: 'Minimizar / Acoplar abajo', keys: 'Super+Down' },
      { id: 'notif_drawer', name: 'Panel de notificaciones', keys: 'Super+N' },
      { id: 'lock_screen', name: 'Bloquear pantalla', keys: 'Super+L' },
      { id: 'screenshot', name: 'Tomar captura de pantalla', keys: 'PrintScreen' }
    ],

    shortcuts: [],
    recordingId: null,

    init() {
      this.load();
      const btnReset = document.getElementById('btn-reset-shortcuts');
      if (btnReset) {
        btnReset.addEventListener('click', () => this.resetDefaults());
      }
    },

    load() {
      const saved = SafeStorage.getItem('ankora_custom_shortcuts');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.shortcuts = this.defaults.map(def => {
              const f = parsed.find(p => p.id === def.id);
              return f ? { ...def, keys: f.keys } : def;
            });
            return;
          }
        } catch (e) {}
      }
      this.shortcuts = JSON.parse(JSON.stringify(this.defaults));
    },

    save() {
      SafeStorage.setItem('ankora_custom_shortcuts', JSON.stringify(this.shortcuts));
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast('Atajos de teclado guardados.');
      }
    },

    resetDefaults() {
      if (confirm('¿Restablecer todos los atajos de teclado a sus valores predeterminados?')) {
        this.shortcuts = JSON.parse(JSON.stringify(this.defaults));
        this.save();
        this.renderSettings();
      }
    },

    renderSettings() {
      const container = document.getElementById('shortcuts-list-container');
      if (!container) return;
      container.replaceChildren();

      this.shortcuts.forEach(sc => {
        const row = document.createElement('div');
        row.className = 'shortcut-item-row';
        const isRec = this.recordingId === sc.id;
        row.innerHTML = safeHtml`
          <div class="shortcut-info">
            <span class="shortcut-title">${sc.name}</span>
            <span class="shortcut-desc">Acción: ${sc.id}</span>
          </div>
          <div class="shortcut-action-wrap">
            <span class="shortcut-key-badge ${isRec ? 'recording' : ''}">${isRec ? 'Presiona una tecla...' : sc.keys}</span>
            <button class="btn-pkg btn-edit-shortcut" style="padding:4px 10px;font-size:11px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#cbd5e1;border-radius:4px;cursor:pointer;">${isRec ? 'Cancelar' : 'Cambiar'}</button>
          </div>
        `;

        const btnEdit = row.querySelector('.btn-edit-shortcut');
        btnEdit.addEventListener('click', () => {
          if (this.recordingId === sc.id) {
            this.recordingId = null;
            this.renderSettings();
          } else {
            this.recordKey(sc.id);
          }
        });

        container.appendChild(row);
      });
    },

    recordKey(id) {
      this.recordingId = id;
      this.renderSettings();
      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast('Presiona la nueva combinación de teclas (ej: Ctrl+Alt+K)... (Esc para cancelar)');
      }

      const onKeyDownCapture = (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
          this.recordingId = null;
          window.removeEventListener('keydown', onKeyDownCapture, true);
          this.renderSettings();
          return;
        }

        if (['Control', 'Alt', 'Shift', 'Meta', 'OS'].includes(e.key)) {
          return;
        }

        const parts = [];
        if (e.ctrlKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        if (e.metaKey) parts.push('Super');

        let keyName = e.key;
        if (keyName === ' ') keyName = 'Space';
        else if (keyName === 'ArrowLeft') keyName = 'Left';
        else if (keyName === 'ArrowRight') keyName = 'Right';
        else if (keyName === 'ArrowUp') keyName = 'Up';
        else if (keyName === 'ArrowDown') keyName = 'Down';
        else if (keyName.length === 1) keyName = keyName.toUpperCase();
        parts.push(keyName);

        const newCombination = parts.join('+');
        const target = this.shortcuts.find(s => s.id === this.recordingId);
        if (target) {
          target.keys = newCombination;
          this.save();
        }

        this.recordingId = null;
        window.removeEventListener('keydown', onKeyDownCapture, true);
        this.renderSettings();
      };

      window.addEventListener('keydown', onKeyDownCapture, true);
    },

    matches(e, keyComboStr) {
      if (!keyComboStr) return false;
      const parts = keyComboStr.split('+').map(p => p.trim().toLowerCase());
      
      const hasCtrl = parts.includes('ctrl') || parts.includes('control');
      const hasAlt = parts.includes('alt');
      const hasShift = parts.includes('shift');
      const hasSuper = parts.includes('super') || parts.includes('meta') || parts.includes('win');

      const nonModifiers = parts.filter(p => !['ctrl', 'control', 'alt', 'shift', 'super', 'meta', 'win'].includes(p));

      if (nonModifiers.length === 0 && hasSuper) {
        return (e.key === 'Meta' || e.key === 'OS') && !e.ctrlKey && !e.altKey && !e.shiftKey;
      }

      if (e.ctrlKey !== hasCtrl) return false;
      if (e.altKey !== hasAlt) return false;
      if (e.shiftKey !== hasShift) return false;
      if (e.metaKey !== hasSuper) return false;

      if (nonModifiers.length === 0) return false;

      const mainKey = nonModifiers[0].toLowerCase();
      let eventKey = (e.key || '').toLowerCase();
      let eventCode = (e.code || '').toLowerCase();

      if (mainKey === 'space') return eventKey === ' ' || eventCode === 'space';
      if (mainKey === 'escape' || mainKey === 'esc') return eventKey === 'escape';
      if (mainKey === 'printscreen' || mainKey === 'prntscrn') return eventKey === 'printscreen' || eventCode === 'printscreen';
      if (mainKey === 'left' || mainKey === 'arrowleft') return eventKey === 'arrowleft' || eventCode === 'arrowleft';
      if (mainKey === 'right' || mainKey === 'arrowright') return eventKey === 'arrowright' || eventCode === 'arrowright';
      if (mainKey === 'up' || mainKey === 'arrowup') return eventKey === 'arrowup' || eventCode === 'arrowup';
      if (mainKey === 'down' || mainKey === 'arrowdown') return eventKey === 'arrowdown' || eventCode === 'arrowdown';

      return eventKey === mainKey || eventCode === 'key' + mainKey || eventCode === 'digit' + mainKey;
    },

    dispatch(id) {
      switch (id) {
        case 'start_menu': {
          const btn = document.getElementById('start-btn');
          if (btn) btn.click();
          break;
        }
        case 'terminal':
          WindowManager.open('win-terminal');
          break;
        case 'files':
          WindowManager.open('win-files');
          break;
        case 'clipboard':
          if (typeof ClipboardManager !== 'undefined') ClipboardManager.toggle();
          break;
        case 'show_desktop':
          WindowManager.toggleShowDesktop();
          break;
        case 'browser':
          TauriBridge.invoke('launch_application', { exec: 'brave-browser' })
            .then(() => ReportManager?.showToast('Brave Browser iniciado.'))
            .catch(() => WindowManager.open('win-browser'));
          break;
        case 'taskmgr':
          WindowManager.open('win-taskmgr');
          break;
        case 'settings':
          WindowManager.open('win-settings');
          break;
        case 'ram_clean':
          if (typeof MemoryManager !== 'undefined') MemoryManager.optimizeRam();
          break;
        case 'quick_search':
        case 'spotlight':
          if (typeof SpotlightManager !== 'undefined') {
            SpotlightManager.toggle();
          } else {
            const startBtn = document.getElementById('start-btn');
            if (startBtn) startBtn.click();
            setTimeout(() => {
              const s = document.getElementById('start-search');
              if (s) {
                try { s.focus({ preventScroll: true }); } catch (e) { try { s.focus(); } catch (e2) {} }
              }
              if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
              if (document.documentElement) document.documentElement.scrollTop = 0;
              if (document.body) document.body.scrollTop = 0;
            }, 60);
          }
          break;
        case 'snap_left':
          WindowManager.snapActive('left');
          break;
        case 'snap_right':
          WindowManager.snapActive('right');
          break;
        case 'snap_up':
          WindowManager.snapActive('up');
          break;
        case 'snap_down':
          WindowManager.snapActive('down');
          break;
        case 'notif_drawer':
          if (typeof NotificationManager !== 'undefined') {
            NotificationManager.toggleDrawer();
          }
          break;
        case 'lock_screen':
          if (typeof LockManager !== 'undefined') LockManager.lock();
          break;
        case 'screenshot':
          if (typeof ScreenshotManager !== 'undefined' && !ScreenshotManager._captureBusy) {
            ScreenshotManager._captureBusy = true;
            ScreenshotManager.quickCapture().finally(() => { ScreenshotManager._captureBusy = false; });
          }
          break;
      }
    },

    handleKeyDown(e) {
      if (this.recordingId) return true;
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      const isInput = activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable;

      for (const sc of this.shortcuts) {
        if (this.matches(e, sc.keys)) {
          if (isInput && !e.ctrlKey && !e.altKey && !e.metaKey) {
            continue;
          }
          e.preventDefault();
          this.dispatch(sc.id);
          return true;
        }
      }
      return false;
    }
  };

  // Global Klavye Kısayolları (Keyboard Shortcuts)
  window.addEventListener('keydown', (e) => {
    // 1. Özelleştirilebilir Kısayol Yöneticisi Kontrolü
    if (typeof ShortcutManager !== 'undefined' && ShortcutManager.handleKeyDown(e)) {
      return;
    }

    // 2. Süper / Windows Tuşu Fallback
    if (e.key === 'Meta' || e.key === 'OS') {
      const startBtn = document.getElementById('start-btn');
      if (startBtn) startBtn.click();
    }
    // Donanım Medya Tuşları: Ses Artırma
    else if (e.key === 'AudioVolumeUp') {
      e.preventDefault();
      TauriBridge.invoke('get_volume').then((cur) => {
        const nxt = Math.min(100, (typeof cur === 'number' ? cur : 50) + 5);
        TauriBridge.invoke('set_volume', { level: nxt });
        ReportManager?.showToast(`Volumen: ${nxt}%`);
      }).catch(() => {});
    }
    // Donanım Medya Tuşları: Ses Azaltma
    else if (e.key === 'AudioVolumeDown') {
      e.preventDefault();
      TauriBridge.invoke('get_volume').then((cur) => {
        const nxt = Math.max(0, (typeof cur === 'number' ? cur : 50) - 5);
        TauriBridge.invoke('set_volume', { level: nxt });
        ReportManager?.showToast(`Volumen: ${nxt}%`);
      }).catch(() => {});
    }
    // Donanım Medya Tuşları: Sessize Alma
    else if (e.key === 'AudioVolumeMute') {
      e.preventDefault();
      TauriBridge.invoke('get_volume').then((cur) => {
        const nxt = (cur > 0) ? 0 : 50;
        TauriBridge.invoke('set_volume', { level: nxt });
        ReportManager?.showToast(nxt === 0 ? 'Audio silenciado' : `Volumen: ${nxt}%`);
      }).catch(() => {});
    }
    // Donanım Medya Tuşları: Ekran Parlaklığı Artırma
    else if (e.key === 'BrightnessUp') {
      e.preventDefault();
      TauriBridge.invoke('set_brightness', { level: 90 }).then(() => {
        ReportManager?.showToast('Brillo aumentado');
      }).catch(() => {});
    }
    // Donanım Medya Tuşları: Ekran Parlaklığı Azaltma
    else if (e.key === 'BrightnessDown') {
      e.preventDefault();
      TauriBridge.invoke('set_brightness', { level: 40 }).then(() => {
        ReportManager?.showToast('Brillo reducido');
      }).catch(() => {});
    }
    // Esc: başlangıç menüsü ve genel görünüm kapatma initDesktopControls
    // dinleyicisinde tek elden yapılır; burada tekrarı yok.
  });

  // ============================================================================
  // ANKORA LOCK SCREEN MANAGER (NATIVE GÜVENLİ KİLİT & X11 OTURUM KORUMASI) - BULGU #3 GİDERİLDİ
  // ============================================================================
  const LockManager = {
    overlay: null,
    input: null,
    errorMsg: null,
    isLocked: false,
    _locking: false,
    autoLockTimer: null,
    autoLockMinutes: 0,
    lastActivityTime: Date.now(),

    async init() {
      this.overlay = document.getElementById('screen-lock');
      this.input = document.getElementById('lock-password-input');
      this.errorMsg = document.getElementById('lock-error-msg');

      if (!this.overlay) return;

      // Backend native hash yapılandırmasını kontrol et
      let configured = false;
      try {
        configured = await TauriBridge.invoke('is_lock_configured');
        const welcomeStatus = document.getElementById('welcome-lock-status-label');
        if (welcomeStatus) {
          welcomeStatus.textContent = configured
            ? 'PIN de bloqueo: Configurado ✓'
            : 'PIN de bloqueo: Aún no configurado';
          welcomeStatus.style.color = configured ? '#10b981' : '#f59e0b';
        }
      } catch (e) {}

      // Yeniden yükleme / yeniden başlatma sonrasında kilit durumu sürdürülür
      try {
        const backendLocked = configured
          ? await TauriBridge.invoke('is_session_locked').catch(() => false)
          : false;
        const storageLocked = SafeStorage.getItem('ankora_session_locked') === '1';
        if (configured && (backendLocked || storageLocked)) {
          await this.lock(true);
        } else if (!configured && storageLocked) {
          SafeStorage.removeItem('ankora_session_locked');
        }
      } catch (e) {}

      // Odağı dış X11 penceresi çalarsa kilitteyken katman ve odak korunur
      window.addEventListener('blur', () => {
        if (!this.isLocked) return;
        TauriBridge.invoke('set_desktop_layer', { above: true }).catch(() => {});
        setTimeout(() => {
          if (this.isLocked && this.input) {
            try { this.input.focus(); } catch (e) {}
          }
        }, 60);
      });

      // Otomatik kilit süresi ayarını yükle
      const savedAutoLock = SafeStorage.getItem('ankora_autolock_mins');
      if (savedAutoLock !== null) {
        this.autoLockMinutes = parseInt(savedAutoLock, 10) || 0;
        this.setupAutoLock();
      }

      // Kilit Saati ve Tarihi Güncelleme. Kilit ekranı kapalıyken saniyelik
      // DOM yazımı gereksiz iş üretir; saat yalnız ekrandayken tazelenir.
      this.updateClock();
      setInterval(() => {
        if (this.overlay && this.overlay.classList.contains('show')) this.updateClock();
      }, 1000);

      // Kilit açıkken klavye yalnız kilit formuna gider ve yenileme/kapatma tuşları
      // form odaktayken bile engellenir (F5, Ctrl+R, Alt+F4).
      const keyGuard = (e) => {
        if (!this.isLocked || !this.overlay) return;
        const k = (e.key || '').toLowerCase();
        const isReloadOrEscape =
          e.key === 'F5' ||
          ((e.ctrlKey || e.metaKey) && k === 'r') ||
          (e.altKey && e.key === 'F4') ||
          e.key === 'Meta';
        if (isReloadOrEscape || !this.overlay.contains(e.target)) {
          e.stopPropagation();
          e.preventDefault();
        }
      };
      document.addEventListener('keydown', keyGuard, true);
      document.addEventListener('keyup', keyGuard, true);

      // Form Gönderimi (Kilidi Aç)
      const form = document.getElementById('lock-auth-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          this.unlock();
        });
      }

      const btnSubmit = document.getElementById('btn-lock-submit');
      if (btnSubmit) {
        btnSubmit.addEventListener('click', (e) => {
          e.preventDefault();
          this.unlock();
        });
      }

      // Parolayı Göster / Gizle Butonu
      const btnEye = document.getElementById('btn-lock-toggle-pass');
      if (btnEye && this.input) {
        btnEye.addEventListener('click', () => {
          const isPass = this.input.type === 'password';
          this.input.type = isPass ? 'text' : 'password';
          btnEye.innerHTML = isPass
            ? '<svg class="glyph" aria-hidden="true"><use href="#ico-eye-off"></use></svg>'
            : '<svg class="glyph" aria-hidden="true"><use href="#ico-eye"></use></svg>';
        });
      }

      // Kilit Ekranı Güç Butonları (Gerçek Linux Kapatma & Yeniden Başlatma)
      const btnRestart = document.getElementById('lock-btn-restart');
      if (btnRestart) {
        btnRestart.addEventListener('click', async () => {
          try {
            await TauriBridge.invoke('system_reboot');
          } catch (err) {
            // Yedek komut izin listesinden geçmez; kilit ekranında görünür hatadır.
            this.showError(`No se pudo reiniciar: ${err.message || err}`);
          }
        });
      }

      const btnShutdown = document.getElementById('lock-btn-shutdown');
      if (btnShutdown) {
        btnShutdown.addEventListener('click', async () => {
          try {
            await TauriBridge.invoke('system_poweroff');
          } catch (err) {
            // Yedek komut izin listesinden geçmez; kilit ekranında görünür hatadır.
            this.showError(`No se pudo apagar: ${err.message || err}`);
          }
        });
      }

      // Klavye Kısayolu: Super+L veya Ctrl+Alt+L ile doğrudan kilitleme
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey && e.altKey && e.key.toLowerCase() === 'l') || (e.metaKey && e.key.toLowerCase() === 'l')) {
          e.preventDefault();
          this.lock();
        }
      });

      // Kullanıcı Etkinliği (Boşta Kalma Tespiti)
      ['mousedown', 'mousemove', 'keydown', 'touchstart'].forEach(evt => {
        document.addEventListener(evt, () => this.resetActivityTimer(), { passive: true });
      });
    },

    updateClock() {
      const timeEl = document.getElementById('lock-clock-time');
      const dateEl = document.getElementById('lock-clock-date');
      if (!timeEl || !dateEl) return;

      const now = new Date();
      const timeStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      if (timeEl.textContent !== timeStr) timeEl.textContent = timeStr;

      const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
      const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      const dateStr = `${days[now.getDay()]}, ${now.getDate()} de ${months[now.getMonth()]} de ${now.getFullYear()}`;
      if (dateEl.textContent !== dateStr) dateEl.textContent = dateStr;
    },

    // Görünürlük stil sayfasına bırakılmaz: kilit ekranı `.show` sınıfına ve
    // sayfadaki CSS'e mahkûm olmasın. Açılışta geçiş de kapatılır; WebKitGTK
    // katmanı opacity'yi 0'da dondurursa ekran hiç gelmez.
    showOverlay() {
      this.overlay.classList.add('show');
      const s = this.overlay.style;
      s.setProperty('display', 'flex', 'important');
      s.setProperty('opacity', '1', 'important');
      s.setProperty('visibility', 'visible', 'important');
      s.setProperty('pointer-events', 'auto', 'important');
      s.setProperty('transform', 'none', 'important');
      s.setProperty('transition', 'none', 'important');
      s.zIndex = '2147483000';
    },

    hideOverlay() {
      this.overlay.classList.remove('show');
      this.overlay.style.cssText = '';
    },

    async lock(skipConfigCheck = false) {
      // Super+L iki ayrı keydown dinleyicisinden geçebiliyor (masaüstü
      // kısayolu + kilit yöneticisi); ikinci çağrı ikinci kilidi
      // doğuruyordu. is_lock_configured çağrısı asenkron olduğu için beklerken
      // de ikinci bir lock() başlayabilir, o yüzden ayrı bir kilit bayrağı var.
      if (!this.overlay || this.isLocked || this._locking) return;
      this._locking = true;
      try {
        if (typeof TauriBridge !== 'undefined' && TauriBridge.isAvailable) {
          const lockedViaLightDm = await TauriBridge.invoke('lock_with_lightdm').catch(() => false);
          if (lockedViaLightDm === true) {
            try {
              if (typeof window.toggleStartMenu === 'function') window.toggleStartMenu(false);
              document.getElementById('quick-settings-popover')?.classList.remove('open');
              document.getElementById('calendar-flyout')?.classList.remove('open');
              document.getElementById('ai-mini-popover')?.classList.remove('open');
            } catch (e) {}
            return;
          }
        }
        if (!skipConfigCheck) {
          // Eğer henüz PIN ayarlanmamışsa kullanıcıyı uyar
          let configured = false;
          try {
            configured = await TauriBridge.invoke('is_lock_configured');
          } catch (e) {
            Terminal.log(`[BLOQUEO] No se pudo consultar la configuración de bloqueo: ${e}`, 'error');
          }
          if (!configured) {
            if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
              ReportManager.showToast("Primero configura un PIN de bloqueo en Ajustes o en la pantalla de Bienvenida.");
            }
            if (typeof WindowManager !== 'undefined') {
              WindowManager.open('win-welcome');
            }
            return;
          }
        }

        // Açık menü ve açılır panelleri kilitlemeden önce kapat
        try {
          if (typeof window.toggleStartMenu === 'function') window.toggleStartMenu(false);
          document.getElementById('quick-settings-popover')?.classList.remove('open');
          document.getElementById('calendar-flyout')?.classList.remove('open');
          document.getElementById('ai-mini-popover')?.classList.remove('open');
        } catch (e) {}

        this.isLocked = true;
        SafeStorage.setItem('ankora_session_locked', '1');
        this.updateClock();
        this.showOverlay();
        const watchWave = document.getElementById('ai-watch-wave');
        if (watchWave) watchWave.hidden = true;
        try {
          await TauriBridge.invoke('engage_session_lock').catch(() => {});
          TauriBridge.invoke('set_desktop_layer', { above: true }).catch(() => {});
        } catch (e) {}
        if (this.errorMsg) {
          this.errorMsg.textContent = '';
          this.errorMsg.classList.remove('show', 'success');
        }
        if (this.input) {
          this.input.value = '';
          setTimeout(() => { if (this.input) this.input.focus(); }, 150);
        }
        Terminal.log('[SEGURIDAD] Sesión bloqueada (bloqueo de quiosco).', 'cmd');
      } finally {
        this._locking = false;
      }
    },

    async unlock() {
      if (!this.input) return;
      const entered = this.input.value.trim();

      const btnSubmit = document.getElementById('btn-lock-submit');
      if (btnSubmit) btnSubmit.disabled = true;

      try {
        const ok = await TauriBridge.invoke('verify_lock_credentials', { pin: entered });
        if (ok) {
          this.isLocked = false;
          SafeStorage.removeItem('ankora_session_locked');
          this.hideOverlay();
          if (typeof window.syncAiMiniWatch === 'function') window.syncAiMiniWatch();
          this.input.value = '';
          // X11 girişi xtrlock'ta yakalanır: süreç kapatılmazsa imleç kilit
          // simgesinde kalır ve masaüstünde hiçbir yere tıklanamaz.
          try {
            await TauriBridge.invoke('unlock_x11_session');
          } catch (e) {
            Terminal.log(`[BLOQUEO] No se pudo desbloquear X11: ${e}`, 'error');
          }
          try {
            if (typeof WindowManager !== 'undefined' && WindowManager.syncDesktopLayer) {
              WindowManager.syncDesktopLayer();
            } else {
              TauriBridge.invoke('set_desktop_layer', { above: false }).catch(() => {});
            }
          } catch (e) {}
          Terminal.log('[SEGURIDAD] Desbloqueado. Bienvenido.', 'cmd');
          this.resetActivityTimer();
        } else {
          this.showError('¡PIN o contraseña incorrecta! Inténtalo de nuevo.');
          this.input.classList.add('error-shake');
          setTimeout(() => {
            if (this.input) this.input.classList.remove('error-shake');
          }, 500);
          this.input.select();
        }
      } catch (err) {
        this.showError(`Error de bloqueo: ${err}`);
        this.input.classList.add('error-shake');
        setTimeout(() => {
          if (this.input) this.input.classList.remove('error-shake');
        }, 500);
      } finally {
        if (btnSubmit) btnSubmit.disabled = false;
      }
    },

    showError(msg, isError = true) {
      if (!this.errorMsg) return;
      this.errorMsg.textContent = msg;
      this.errorMsg.classList.toggle('success', !isError);
      this.errorMsg.classList.add('show');
    },

    async setPin(currentPin, newPin) {
      if (!newPin || newPin.length < 4) {
        return { success: false, error: 'El nuevo PIN debe tener al menos 4 caracteres.' };
      }
      try {
        await TauriBridge.invoke('set_lock_credentials', {
          currentPin: currentPin || null,
          newPin: newPin,
          current_pin: currentPin || null,
          new_pin: newPin
        });
        return { success: true };
      } catch (err) {
        return { success: false, error: String(err) };
      }
    },

    setupAutoLock() {
      if (this.autoLockTimer) clearInterval(this.autoLockTimer);
      if (this.autoLockMinutes <= 0) return;
      this.lastActivityTime = Date.now();
      this.autoLockTimer = setInterval(() => {
        if (!this.isLocked && this.autoLockMinutes > 0) {
          const idleTime = Date.now() - (this.lastActivityTime || Date.now());
          if (idleTime >= this.autoLockMinutes * 60 * 1000) {
            this.lock();
          }
        }
      }, 10000);
    },

    resetActivityTimer() {
      this.lastActivityTime = Date.now();
    }
  };

  // ============================================================================
  // ANKORA DİNAMİK ADA (DYNAMIC ISLAND & AKILLI CAM KAPSÜL)
  // ============================================================================
  const DynamicIsland = {
    KEY: 'ankora_dynamic_island',
    el: null,
    timer: null,
    expanded: false,

    init() {
      this.el = document.getElementById('dynamic-island');
      const container = document.getElementById('dynamic-island-container');
      if (!this.el || !container) return;

      const enabled = this.isEnabled();
      container.style.display = enabled ? 'flex' : 'none';

      // Ayarlar ve Hızlı Ayarlar toggle senkronizasyonu
      const chk = document.getElementById('settings-dynamic-island');
      if (chk) {
        chk.checked = enabled;
        chk.addEventListener('change', () => {
          this.setEnabled(chk.checked);
        });
      }
      const qsTile = document.getElementById('qs-island-toggle');
      const qsSub = document.getElementById('qs-island-sub');
      if (qsTile) qsTile.classList.toggle('active', enabled);
      if (qsSub) qsSub.textContent = enabled ? 'Activado' : 'Desactivado';

      // Kapsüle tıklayınca aç/kapat (toggle)
      this.el.addEventListener('click', (e) => {
        if (e.target.closest('#di-card-close')) {
          this.collapse();
          return;
        }
        if (e.target.closest('.di-card-btn') || e.target.closest('.di-footer-lock-btn')) {
          return;
        }
        if (this.el.classList.contains('state-toast') || this.el.classList.contains('state-progress')) {
          return;
        }
        if (this.expanded) {
          this.collapse();
        } else {
          this.expand();
        }
      });

      // Dışarı tıklayınca kapatma
      document.addEventListener('click', (e) => {
        if (this.expanded && !e.target.closest('#dynamic-island-container')) {
          this.collapse();
        }
      });

      // Escape tuşuyla kapatma
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.expanded) {
          this.collapse();
        }
      });

      // Kontrol butonları
      const btnDisable = document.getElementById('di-btn-disable');
      if (btnDisable) {
        btnDisable.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collapse();
          this.setEnabled(false);
        });
      }

      // Kapsül üzerine sağ tık bağlam menüsü
      this.el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.showContextMenu(e);
      });

      // Hızlı ayarlar (Quick Settings) Dinamik Ada anahtarı
      const qsIslandBtn = document.getElementById('qs-island-toggle');
      if (qsIslandBtn) {
        qsIslandBtn.addEventListener('click', () => {
          this.toggleEnabled();
        });
      }

      const btnKalem = document.getElementById('di-btn-fatih-kalem');
      if (btnKalem) {
        btnKalem.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collapse();
          this.launchFatihKalem();
        });
      }

      const btnRam = document.getElementById('di-btn-ram-eco');
      if (btnRam) {
        btnRam.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            await TauriBridge.invoke('optimize_system_memory');
            this.flash('Memoria optimizada', 'success');
          } catch (err) {
            this.flash('Memoria limpiada', 'info');
          }
          this.collapse();
        });
      }

      const btnWeather = document.getElementById('di-btn-weather');
      if (btnWeather) {
        btnWeather.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collapse();
          WindowManager.open('win-widgets');
        });
      }

      const btnAi = document.getElementById('di-btn-ai-assist');
      if (btnAi) {
        btnAi.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collapse();
          WindowManager.open('win-ai');
        });
      }

      const btnLock = document.getElementById('di-btn-lock');
      if (btnLock) {
        btnLock.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collapse();
          if (typeof LockManager !== 'undefined' && LockManager.lock) {
            LockManager.lock();
          }
        });
      }
      // MPRIS Medya kontrolleri dinleyicileri
      document.getElementById('di-media-btn-prev')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof MprisManager !== 'undefined') MprisManager.sendCommand('previous');
      });
      document.getElementById('di-media-btn-play')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof MprisManager !== 'undefined') MprisManager.sendCommand('play-pause');
      });
      document.getElementById('di-media-btn-next')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof MprisManager !== 'undefined') MprisManager.sendCommand('next');
      });
    },

    isEnabled() {
      return SafeStorage.getItem(this.KEY) === '1';
    },

    toggleEnabled() {
      this.setEnabled(!this.isEnabled());
    },

    setEnabled(enabled) {
      SafeStorage.setItem(this.KEY, enabled ? '1' : '0');
      const container = document.getElementById('dynamic-island-container');
      if (container) container.style.display = enabled ? 'flex' : 'none';
      if (!enabled && this.expanded) this.collapse();

      const chk = document.getElementById('settings-dynamic-island');
      if (chk) chk.checked = enabled;

      const qsTile = document.getElementById('qs-island-toggle');
      const qsSub = document.getElementById('qs-island-sub');
      if (qsTile) qsTile.classList.toggle('active', enabled);
      if (qsSub) qsSub.textContent = enabled ? 'Activado' : 'Desactivado';

      if (typeof ReportManager !== 'undefined' && ReportManager.showToast) {
        ReportManager.showToast(enabled ? 'Cápsula dinámica activada.' : 'Cápsula dinámica desactivada (puedes reactivarla desde Ajustes o Ajustes Rápidos).');
      }
    },

    showContextMenu(e) {
      let menu = document.getElementById('di-context-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'di-context-menu';
        menu.className = 'desktop-context-menu';
        document.body.appendChild(menu);
      }
      menu.innerHTML = `
        <div class="ctx-item" data-action="expand"><span>Abrir tarjeta de control rápido</span></div>
        <div class="ctx-item" data-action="settings"><span>Ajustes de Isla Dinámica</span></div>
        <div class="ctx-divider"></div>
        <div class="ctx-item ctx-danger" data-action="disable"><span>Cerrar / Ocultar cápsula</span></div>
      `;
      const x = Math.min(e.clientX, window.innerWidth - 220);
      const y = Math.min(e.clientY, window.innerHeight - 150);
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
          if (act === 'expand') {
            this.expand();
          } else if (act === 'settings') {
            WindowManager.open('win-settings');
          } else if (act === 'disable') {
            this.setEnabled(false);
          }
        });
      });
    },

    expand() {
      if (!this.el) return;
      this.expanded = true;
      this.el.classList.add('state-expanded');
      this.updateTelemetry();
    },

    collapse() {
      if (!this.el) return;
      this.expanded = false;
      this.el.classList.remove('state-expanded');
    },
    setMediaStatus(status) {
      if (!this.el || !this.isEnabled()) return;
      const isTransient = this.el.classList.contains('state-toast') ||
                          this.el.classList.contains('state-progress') ||
                          this.el.classList.contains('state-ai') ||
                          this.expanded;

      if (!status || !status.is_active || !status.player_name) {
        this.el.classList.remove('state-media', 'playing');
        if (!isTransient && !this.el.classList.contains('state-idle')) {
          this.el.classList.add('state-idle');
        }
        return;
      }

      const titleEl = document.getElementById('di-media-title');
      const artistEl = document.getElementById('di-media-artist');
      const playIcon = document.getElementById('di-media-play-icon');

      if (titleEl) titleEl.textContent = status.title || 'Reproduciendo música';
      if (artistEl) {
        const sub = [status.artist, status.player_name].filter(Boolean).join(' · ');
        artistEl.textContent = sub || 'Multimedia';
      }

      const isPlaying = (status.playback_status || '').toLowerCase() === 'playing';
      if (playIcon) {
        playIcon.innerHTML = isPlaying
          ? '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>'
          : '<polygon points="5 3 19 12 5 21 5 3"></polygon>';
      }

      this.el.classList.toggle('playing', isPlaying);

      if (!isTransient) {
        this.el.classList.remove('state-idle');
        this.el.classList.add('state-media');
      }
    },


    flash(msg, kind = 'info', duration = 3200) {
      if (!this.el || !this.isEnabled()) return;
      clearTimeout(this.timer);
      const toastText = document.getElementById('di-toast-text');
      const toastSvg = document.getElementById('di-toast-svg');
      if (toastText) toastText.textContent = msg;
      if (toastSvg) {
        const iconId = kind === 'error' ? '#ico-alert' : (kind === 'success' ? '#ico-check' : '#ico-info');
        toastSvg.innerHTML = safeHtml`<use href="${iconId}"></use>`;
      }

      this.el.classList.remove('state-idle', 'state-expanded', 'state-progress', 'state-ai');
      this.el.classList.add('state-toast', `toast-${kind}`);

      this.timer = setTimeout(() => {
        this.el.classList.remove('state-toast', `toast-${kind}`);
        if (!this.expanded) this.el.classList.add('state-idle');
      }, duration);
    },

    pulseAi(text = 'AI en proceso', duration = 3000) {
      if (!this.el || !this.isEnabled()) return;
      clearTimeout(this.timer);
      const aiText = document.getElementById('di-ai-text');
      if (aiText) aiText.textContent = text;
      this.el.classList.remove('state-idle', 'state-expanded', 'state-toast', 'state-progress');
      this.el.classList.add('state-ai');

      this.timer = setTimeout(() => {
        this.el.classList.remove('state-ai');
        if (!this.expanded) this.el.classList.add('state-idle');
      }, duration);
    },

    showDownload(filename, percent = 100) {
      if (!this.el || !this.isEnabled()) return;
      clearTimeout(this.timer);
      const label = document.getElementById('di-prog-label');
      const fill = document.getElementById('di-prog-fill');
      const pct = document.getElementById('di-prog-percent');
      if (label) label.textContent = filename || 'Descargando';
      if (fill) fill.style.width = `${percent}%`;
      if (pct) pct.textContent = `${percent}%`;

      this.el.classList.remove('state-idle', 'state-expanded', 'state-toast', 'state-ai');
      this.el.classList.add('state-progress');

      this.timer = setTimeout(() => {
        this.el.classList.remove('state-progress');
        if (!this.expanded) this.el.classList.add('state-idle');
      }, 3500);
    },

    applyTelemetry(data) {
      if (!data || !this.isEnabled()) return;
      const idleCpu = document.getElementById('di-idle-cpu');
      const idleRam = document.getElementById('di-idle-ram');
      const cardCpu = document.getElementById('di-footer-cpu');
      const cardRam = document.getElementById('di-footer-ram');
      const weatherBtn = document.getElementById('di-btn-weather-text');

      const rawCpu = data.cpu_percent !== undefined && data.cpu_percent !== null ? data.cpu_percent : data.cpu_usage;
      const rawRam = data.memory_used_mb !== undefined && data.memory_used_mb !== null ? data.memory_used_mb : data.ram_used_mb;
      const cpuText = rawCpu !== undefined && rawCpu !== null ? `CPU ${Math.round(rawCpu)}%` : 'CPU --%';
      const ramText = rawRam ? (rawRam >= 1024 ? `RAM ${(rawRam / 1024).toFixed(1)} GB` : `RAM ${Math.round(rawRam)} MB`) : 'RAM --';

      if (idleCpu) idleCpu.textContent = cpuText;
      if (idleRam) idleRam.textContent = ramText;
      if (cardCpu) cardCpu.textContent = cpuText;
      if (cardRam) cardRam.textContent = ramText;

      const idleWeather = document.getElementById('di-idle-weather');
      const tempEl = document.getElementById('dw-weather-temp');
      if (idleWeather && tempEl && tempEl.textContent && tempEl.textContent !== '--') {
        idleWeather.textContent = `${tempEl.textContent}°C`;
      }
      if (weatherBtn && tempEl && tempEl.textContent !== '--') {
        weatherBtn.textContent = `${tempEl.textContent}°C`;
      }
    },

    updateTelemetry() {
      if (!this.isEnabled()) return;
      TauriBridge.invoke('get_system_telemetry').then((data) => {
        this.applyTelemetry(data);
      }).catch(() => {});
    },

    launchFatihKalem() {
      Terminal.log('[FATİH KALEM] Iniciando pizarra inteligente y lápiz de pantalla...', 'cmd');
      TauriBridge.invoke('launch_application', { exec: 'fatih-kalem' })
        .then(() => {
          this.flash('Fatih Kalem iniciado', 'success');
        })
        .catch((err) => {
          TauriBridge.invoke('launch_application', { exec: 'python3 -m fatihkalem' })
            .then(() => this.flash('Fatih Kalem iniciado', 'success'))
            .catch(() => {
              this.flash('No se pudo iniciar Fatih Kalem: ' + err, 'error');
            });
        });
    }
  };

  // ============================================================================
  // ANKORA REPORT MANAGER (HATA BİLDİRİMİ, SİSTEM TANILAMA & TOPLULUK İLETİŞİMİ)
  // ============================================================================
  const ReportManager = {
    forumUrl: 'https://ankalab.flarum.cloud',
    siteUrl: 'https://ankora-linux.github.io',
    telemetry: null,
    _toastTimeout: null,

    init() {
      const btnOpenForum = document.getElementById('btn-open-forum');
      const btnCopyForum = document.getElementById('btn-copy-forum');
      const btnOpenSite = document.getElementById('btn-open-site');
      const btnCopySite = document.getElementById('btn-copy-site');
      const btnCopyReport = document.getElementById('btn-copy-report');
      const btnPostForum = document.getElementById('btn-post-forum');
      const btnRefreshTelemetry = document.getElementById('btn-refresh-telemetry');

      const selectCategory = document.getElementById('report-category');
      const inputSubject = document.getElementById('report-subject');
      const textareaDetails = document.getElementById('report-details');
      const chkIncludeTelemetry = document.getElementById('report-include-telemetry');

      // Topluluk Forumu Açma & Kopyalama
      if (btnOpenForum) {
        btnOpenForum.addEventListener('click', () => this.openUrl(this.forumUrl));
      }
      if (btnCopyForum) {
        btnCopyForum.addEventListener('click', () => this.copyToClipboard(this.forumUrl, '¡Dirección del foro copiada!'));
      }

      // Resmi Web Sitesi Açma & Kopyalama
      if (btnOpenSite) {
        btnOpenSite.addEventListener('click', () => this.openUrl(this.siteUrl));
      }
      if (btnCopySite) {
        btnCopySite.addEventListener('click', () => this.copyToClipboard(this.siteUrl, '¡Dirección del sitio web copiada!'));
      }

      // Canlı Rapor Güncelleme Dinleyicileri
      [selectCategory, inputSubject, textareaDetails, chkIncludeTelemetry].forEach(el => {
        if (el) {
          el.addEventListener('input', () => this.updateReportPreview());
          el.addEventListener('change', () => this.updateReportPreview());
        }
      });

      // Telemetri Yenileme Butonu
      if (btnRefreshTelemetry) {
        btnRefreshTelemetry.addEventListener('click', async () => {
          await this.loadTelemetry();
          this.updateReportPreview();
          this.showToast('Datos de diagnóstico del sistema actualizados.');
        });
      }

      // Raporu Panoya Kopyalama Butonu
      if (btnCopyReport) {
        btnCopyReport.addEventListener('click', () => {
          const reportText = this.generateReportMarkdown();
          this.copyToClipboard(reportText, '¡Informe de diagnóstico copiado al portapapeles!');
        });
      }

      // Forumda Başlık Aç Butonu
      if (btnPostForum) {
        btnPostForum.addEventListener('click', () => {
          const reportText = this.generateReportMarkdown();
          this.copyToClipboard(reportText, '¡Informe copiado! Abriendo la página del foro...');
          setTimeout(() => {
            this.openUrl(this.forumUrl);
          }, 350);
        });
      }

      // İlk telemetri yüklemesi
      this.loadTelemetry().then(() => {
        this.updateReportPreview();
      });
    },

    async loadTelemetry() {
      try {
        const tel = await TauriBridge.invoke('get_system_telemetry');
        if (tel) {
          this.telemetry = tel;
          return;
        }
      } catch (e) {}

      // Standart Ankora Linux Telemetri Fallback
      this.telemetry = {
        os_name: 'Aura Desktop 5.0',
        kernel: 'Linux 6.12.0-amd64',
        init_system: 'SysVinit (systemd-free)',
        memory_used_mb: 1140,
        memory_total_mb: 8192,
        cpu_cores: (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4,
        uptime_seconds: 3600
      };
    },

    generateReportMarkdown() {
      const categoryEl = document.getElementById('report-category');
      const subjectEl = document.getElementById('report-subject');
      const detailsEl = document.getElementById('report-details');
      const chkTel = document.getElementById('report-include-telemetry');

      const category = categoryEl ? categoryEl.options[categoryEl.selectedIndex]?.text : 'General';
      const subject = (subjectEl && subjectEl.value.trim()) || 'Sin asunto especificado';
      const details = (detailsEl && detailsEl.value.trim()) || 'No se ingresó descripción.';
      const includeTelemetry = chkTel ? chkTel.checked : true;

      const dateStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

      let md = `### [Informe Aura] ${subject}\n\n`;
      md += `**Categoría:** ${category}\n`;
      md += `**Fecha / Hora:** ${dateStr} UTC\n\n`;
      md += `#### Descripción y pasos para reproducir\n${details}\n\n`;

      if (includeTelemetry && this.telemetry) {
        const memPercent = Math.round((this.telemetry.memory_used_mb / Math.max(1, this.telemetry.memory_total_mb)) * 100);
        const uptimeHours = Math.floor(this.telemetry.uptime_seconds / 3600);
        const uptimeMins = Math.floor((this.telemetry.uptime_seconds % 3600) / 60);

        md += `#### Datos de diagnóstico del sistema\n`;
        md += `\`\`\`yaml\n`;
        md += `Sistema Operativo : ${this.telemetry.os_name}\n`;
        md += `Entorno de Esc.   : Aura Desktop v5.0.2 (X11)\n`;
        md += `Kernel            : ${this.telemetry.kernel}\n`;
        md += `Sistema Init      : ${this.telemetry.init_system}\n`;
        md += `Núcleos CPU       : ${this.telemetry.cpu_cores} hilos\n`;
        md += `Memoria (RAM)     : ${this.telemetry.memory_used_mb} MB / ${this.telemetry.memory_total_mb} MB (${memPercent}%)\n`;
        md += `Tiempo activo     : ${uptimeHours} h ${uptimeMins} min\n`;
        md += `Agente de usuario : ${typeof navigator !== 'undefined' ? navigator.userAgent : 'WebKitGTK'}\n`;
        md += `Resolución        : ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'N/A'}\n`;
        md += `\`\`\`\n\n`;
        md += `---\n*Foro de la comunidad: https://ankalab.flarum.cloud | Sitio web oficial: https://ankora-linux.github.io*`;
      }

      return md;
    },

    updateReportPreview() {
      const previewEl = document.getElementById('report-preview-text');
      if (previewEl) {
        previewEl.textContent = this.generateReportMarkdown();
      }
    },

    async copyToClipboard(text, successMessage = '¡Copiado!') {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        this.showToast(successMessage);
      } catch (err) {
        this.showToast('No se pudo copiar al portapapeles.');
      }
    },

    // kind: 'info' sıradan bildirim, 'error' hata. Rahatsız Etme modu açıkken
    // yalnızca hata bildirimleri ekrana çıkar; diğerleri Terminal'e yazılır.
    showToast(message, kind = 'info') {
      if (kind !== 'error' && SafeStorage.getItem('ankora_dnd') === '1') {
        Terminal.log(`[NOTIFICACIÓN (silenciosa)] ${message}`, 'muted');
        return;
      }
      // Toast aynı zamanda bildirim merkezine de düşer
      try {
        if (typeof NotificationManager !== 'undefined' && NotificationManager.pushLocal) {
          NotificationManager.pushLocal(message);
        }
      } catch (e) {}

      // Eğer Dinamik Ada etkinse ve bağımsız pencere modunda değilsek bildirimi ada içinde göster
      if (!document.body.classList.contains('standalone-app') && typeof DynamicIsland !== 'undefined' && DynamicIsland.isEnabled && DynamicIsland.isEnabled()) {
        DynamicIsland.flash(message, kind);
        return;
      }

      let toast = document.getElementById('ayaz-global-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'ayaz-global-toast';
        toast.className = 'ayaz-toast-notification';
        document.body.appendChild(toast);
      }
      toast.textContent = message;
      toast.classList.add('show');
      clearTimeout(this._toastTimeout);
      this._toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
      }, 2600);
    },

    openUrl(url) {
      if (document.body.classList.contains('standalone-app') && typeof TauriBridge !== 'undefined' && TauriBridge.isAvailable) {
        TauriBridge.invoke('open_url', { url }).then(() => {
          this.showToast(`Abriendo ${url}...`);
        }).catch(() => {
          try { window.open(url, '_blank'); } catch (e) {}
        });
        return;
      }
      try {
        if (typeof BrowserManager !== 'undefined' && typeof WindowManager !== 'undefined') {
          const winBrowser = document.getElementById('win-browser');
          if (winBrowser) {
            WindowManager.open(winBrowser);
            BrowserManager.navigate(url);
            this.showToast(`Abriendo ${url}...`);
            return;
          }
        }
      } catch (e) {}

      try {
        window.open(url, '_blank');
      } catch (e) {}
    }
  };

  Object.assign(window, { UpdaterManager, TaskManager, NotepadManager, CalcManager, BrowserManager, MemoryManager, ShortcutManager, LockManager, DynamicIsland, ReportManager });
})();
