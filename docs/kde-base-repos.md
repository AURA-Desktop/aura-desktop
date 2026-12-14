# Base KDE Plasma 6 Wayland — Repositorios de Aura Desktop

Todos los componentes centrales de escritorio y tema están reflejados en la organización [AURA-Desktop](https://github.com/AURA-Desktop) conservando sus licencias originales (GPL/LGPL):

## Paquetes KDE base
| Paquete Debian en ISO | Repositorio en `AURA-Desktop` | Rol en Aura Desktop |
|---|---|---|
| `plasma-desktop` | `AURA-Desktop/plasma-desktop` | Shell de escritorio, panel superior y dock |
| `plasma-workspace` | `AURA-Desktop/plasma-workspace` | Sesión `startplasma-wayland`, portales y servicios |
| `kwin-wayland` | `AURA-Desktop/kwin` | Compositor Wayland y decoración Aurorae unificada |
| `plasma-nm` | `AURA-Desktop/plasma-nm` | Applet de red (NetworkManager) |
| `plasma-pa` | `AURA-Desktop/plasma-pa` | Control de volumen sobre PipeWire (`pipewire-pulse`) |
| `xdg-desktop-portal-kde` | `AURA-Desktop/xdg-desktop-portal-kde` | Portales Wayland para apps GTK/Tauri/Terax |
| `dolphin` | `AURA-Desktop/dolphin` | Gestor de archivos |
| `plasma-systemmonitor` | `AURA-Desktop/plasma-systemmonitor` | Monitor del sistema nativo (reemplaza al antiguo Tauri) |
| `ark` | `AURA-Desktop/ark` | Gestor de archivos comprimidos |
| `kio-extras` | `AURA-Desktop/kio-extras` | Miniaturas e integración KIO |
| `systemsettings` | `AURA-Desktop/systemsettings` | Centro de preferencias KDE |
| `libkf6config-bin` | `AURA-Desktop/kconfig` | Configuración unificada (`kdeglobals`, `kwinrc`, `plasmarc`) |
| `qml6-module-org-kde-kirigami` | `AURA-Desktop/kirigami` | Componentes QML modernos |

## Tema y marcos unificados
| Repositorio en `AURA-Desktop` | Rol en la UI |
|---|---|
| `AURA-Desktop/macos-golden-gate-liquid-kde` | Preset visual Golden Gate por defecto |
| `AURA-Desktop/macos-tahoe-liquid-kde` | Assets Aurorae, Plasma, GTK3/4, iconos y cursores (`MacTahoeLiquidKde-Dark`) |

## Alineación de UI y Audio
- **Marcos unificados:** KDE usa Aurorae `__aurorae__svg__MacTahoeLiquidKde-Dark` (`ButtonsOnLeft=XIA`) y estilo Qt `Fusion` con paleta `MacTahoeLiquidKdeDark`; GTK3/GTK4 usa `MacTahoeLiquidKde-Dark` con `gtk-decoration-layout=close,minimize,maximize:`. Breeze/Brisa y Kvantum fueron removidos.
- **Audio:** PulseAudio fue purgado por completo; PipeWire + `pipewire-pulse` + `pipewire-alsa` + `pipewire-jack` + `wireplumber` corren con perfil afinado (`48000 Hz`, quantum `1024`, min `256`, max `2048`).
