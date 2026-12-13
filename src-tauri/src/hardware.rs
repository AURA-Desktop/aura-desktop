use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use crate::common::*;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GpuInfo {
    pub vendor_id: String,
    pub vendor_name: String,
    pub device_id: String,
    pub driver: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HardwarePruneCandidate {
    pub package: String,
    pub reason: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HotplugDevice {
    pub bus: String,
    pub id: String,
    pub vendor_id: String,
    pub product_id: String,
    pub name: String,
    pub driver: Option<String>,
    pub suggested_package: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct KernelModuleCandidate {
    pub module: String,
    pub reason: String,
    pub loaded: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SysctlTuning {
    pub key: String,
    pub value: String,
    pub reason: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HardwareProfile {
    pub cpu_vendor: String,
    pub cpu_model: String,
    pub ram_total_mb: u64,
    pub form_factor: String, // "laptop" | "desktop" | "vm"
    pub chassis_type: u32,
    pub gpus: Vec<GpuInfo>,
    pub has_wifi: bool,
    pub has_bluetooth: bool,
    pub has_battery: bool,
    pub has_touchscreen: bool,
    pub prune_candidates: Vec<HardwarePruneCandidate>,
    pub unconfigured_devices: Vec<HotplugDevice>,
    pub kernel_modules_to_blacklist: Vec<KernelModuleCandidate>,
    pub kernel_sysctl_recommendations: Vec<SysctlTuning>,
}

/// Módulos de kernel seguros para desactivar por perfil de hardware (nunca almacenamiento/red raíz).
pub(crate) const KERNEL_BLACKLIST_ALLOWLIST: &[&str] = &[
    "intel_powerclamp",
    "coretemp",
    "iTCO_wdt",
    "k10temp",
    "amd_pstate",
    "sp5100_tco",
    "nouveau",
    "nvidia",
    "nvidia_drm",
    "nvidia_modeset",
    "amdgpu",
    "radeon",
    "i915",
    "xe",
    "battery",
    "ac",
    "thinkpad_acpi",
    "dell_laptop",
    "hp_wmi",
    "asus_nb_wmi",
    "ideapad_laptop",
    "bluetooth",
    "btusb",
    "btrtl",
    "btbcm",
    "btintel",
    "wacom",
    "usbtouchscreen",
    "elo",
    "vmwgfx",
    "vboxguest",
    "vboxvideo",
    "qxl",
    "virtio_gpu",
];

/// Lista blanca estricta de paquetes de hardware/firmware que pueden purgarse automáticamente.
pub(crate) const HARDWARE_PRUNE_ALLOWLIST: &[&str] = &[
    "firmware-amd-graphics",
    "firmware-intel-graphics",
    "firmware-nvidia-graphics",
    "xserver-xorg-video-amdgpu",
    "xserver-xorg-video-ati",
    "xserver-xorg-video-intel",
    "xserver-xorg-video-nouveau",
    "xserver-xorg-video-vmware",
    "xserver-xorg-video-qxl",
    "xserver-xorg-input-wacom",
    "intel-microcode",
    "amd64-microcode",
    "bluez",
    "blueman",
    "tlp",
    "power-profiles-daemon",
    "firmware-iwlwifi",
    "firmware-realtek",
    "firmware-atheros",
    "firmware-b43-installer",
];

/// Lista blanca estricta de paquetes instalables bajo demanda (on-plugin).
pub(crate) const HARDWARE_INSTALL_ALLOWLIST: &[&str] = &[
    "bluez",
    "cups",
    "sane-utils",
    "simple-scan",
    "xserver-xorg-input-wacom",
    "firmware-iwlwifi",
    "firmware-realtek",
    "firmware-atheros",
    "firmware-amd-graphics",
    "firmware-intel-graphics",
    "intel-microcode",
    "amd64-microcode",
];

pub(crate) fn map_pci_vendor(vendor_hex: &str) -> &'static str {
    match vendor_hex.trim().to_lowercase().as_str() {
        "0x1002" => "AMD",
        "0x8086" => "Intel",
        "0x10de" => "NVIDIA",
        "0x15ad" => "VMware",
        "0x1af4" | "0x1b36" | "0x1234" => "QEMU/VirtIO",
        "0x80ee" => "VirtualBox",
        _ => "Other",
    }
}

pub(crate) fn classify_form_factor(chassis_type: u32, has_battery: bool, is_vm: bool) -> &'static str {
    if is_vm {
        return "vm";
    }
    // SMBIOS chassis types portátiles: 8 (Portable), 9 (Laptop), 10 (Notebook), 14 (Sub Notebook), 31 (Convertible), 32 (Detachable)
    if has_battery || matches!(chassis_type, 8 | 9 | 10 | 14 | 31 | 32) {
        "laptop"
    } else {
        "desktop"
    }
}

pub(crate) fn is_allowed_hardware_prune(pkg: &str) -> bool {
    HARDWARE_PRUNE_ALLOWLIST.contains(&pkg.trim())
}

pub(crate) fn is_allowed_hardware_install(pkg: &str) -> bool {
    HARDWARE_INSTALL_ALLOWLIST.contains(&pkg.trim())
}

fn read_cpu_info() -> (String, String) {
    let mut vendor = "Unknown".to_string();
    let mut model = "Unknown CPU".to_string();
    if let Ok(content) = fs::read_to_string("/proc/cpuinfo") {
        for line in content.lines() {
            if let Some(v) = line.strip_prefix("vendor_id") {
                if let Some(val) = v.split(':').nth(1) {
                    let t = val.trim();
                    vendor = match t {
                        "AuthenticAMD" => "AMD".to_string(),
                        "GenuineIntel" => "Intel".to_string(),
                        _ => t.to_string(),
                    };
                }
            } else if let Some(m) = line.strip_prefix("model name") {
                if let Some(val) = m.split(':').nth(1) {
                    model = val.trim().to_string();
                }
            }
            if vendor != "Unknown" && model != "Unknown CPU" {
                break;
            }
        }
    }
    (vendor, model)
}

fn read_ram_total_mb() -> u64 {
    if let Ok(content) = fs::read_to_string("/proc/meminfo") {
        for line in content.lines() {
            if let Some(rest) = line.strip_prefix("MemTotal:") {
                let kb: u64 = rest
                    .split_whitespace()
                    .next()
                    .and_then(|s| s.parse().ok())
                    .unwrap_or(0);
                return kb / 1024;
            }
        }
    }
    0
}

fn detect_is_vm() -> bool {
    for p in [
        "/sys/class/dmi/id/product_name",
        "/sys/class/dmi/id/sys_vendor",
        "/sys/class/dmi/id/board_vendor",
    ] {
        if let Ok(val) = fs::read_to_string(p) {
            let low = val.to_lowercase();
            if low.contains("qemu")
                || low.contains("kvm")
                || low.contains("virtualbox")
                || low.contains("vmware")
                || low.contains("bochs")
            {
                return true;
            }
        }
    }
    false
}

fn read_chassis_type() -> u32 {
    fs::read_to_string("/sys/class/dmi/id/chassis_type")
        .ok()
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(0)
}

fn detect_battery() -> bool {
    fs::read_dir("/sys/class/power_supply")
        .ok()
        .map(|entries| {
            entries.flatten().any(|e| {
                e.file_name().to_string_lossy().starts_with("BAT")
            })
        })
        .unwrap_or(false)
}

fn detect_wifi() -> bool {
    fs::read_dir("/sys/class/net")
        .ok()
        .map(|entries| {
            entries.flatten().any(|e| {
                let p = e.path();
                p.join("wireless").exists() || p.join("phy80211").exists()
            })
        })
        .unwrap_or(false)
}

fn detect_bluetooth() -> bool {
    fs::read_dir("/sys/class/bluetooth")
        .ok()
        .map(|mut entries| entries.next().is_some())
        .unwrap_or(false)
}

fn detect_touchscreen() -> bool {
    fs::read_dir("/sys/class/input")
        .ok()
        .map(|entries| {
            entries.flatten().any(|e| {
                let name = e.file_name().to_string_lossy().to_string();
                if !name.starts_with("input") {
                    return false;
                }
                let dev_name = fs::read_to_string(e.path().join("name"))
                    .unwrap_or_default()
                    .to_lowercase();
                dev_name.contains("touchscreen")
                    || dev_name.contains("egalax")
                    || dev_name.contains("wacom")
            })
        })
        .unwrap_or(false)
}

fn detect_gpus() -> Vec<GpuInfo> {
    let mut gpus = Vec::new();
    let Ok(entries) = fs::read_dir("/sys/class/drm") else {
        return gpus;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.starts_with("card") || name.contains('-') {
            continue;
        }
        let dev = entry.path().join("device");
        let vendor_id = fs::read_to_string(dev.join("vendor"))
            .unwrap_or_default()
            .trim()
            .to_string();
        if vendor_id.is_empty() {
            continue;
        }
        let device_id = fs::read_to_string(dev.join("device"))
            .unwrap_or_default()
            .trim()
            .to_string();
        let driver = fs::read_link(dev.join("driver"))
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_string()))
            .unwrap_or_else(|| "none".to_string());
        gpus.push(GpuInfo {
            vendor_name: map_pci_vendor(&vendor_id).to_string(),
            vendor_id,
            device_id,
            driver,
        });
    }
    gpus
}

fn is_pkg_installed(pkg: &str) -> bool {
    #[cfg(target_os = "linux")]
    {
        Path::new("/var/lib/dpkg/info")
            .join(format!("{}.list", pkg))
            .exists()
            || Path::new("/var/lib/dpkg/info")
                .join(format!("{}:amd64.list", pkg))
                .exists()
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = pkg;
        false
    }
}

fn compute_prune_candidates(
    cpu_vendor: &str,
    form_factor: &str,
    gpus: &[GpuInfo],
    has_bluetooth: bool,
    has_touchscreen: bool,
) -> Vec<HardwarePruneCandidate> {
    let mut out = Vec::new();
    let has_amd_gpu = gpus.iter().any(|g| g.vendor_name == "AMD");
    let has_intel_gpu = gpus.iter().any(|g| g.vendor_name == "Intel");
    let has_nvidia_gpu = gpus.iter().any(|g| g.vendor_name == "NVIDIA");

    let mut check = |pkg: &str, reason: &str| {
        if is_allowed_hardware_prune(pkg) && is_pkg_installed(pkg) {
            out.push(HardwarePruneCandidate {
                package: pkg.to_string(),
                reason: reason.to_string(),
            });
        }
    };

    if cpu_vendor == "AMD" {
        check("intel-microcode", "CPU es AMD; microcódigo Intel innecesario");
    } else if cpu_vendor == "Intel" {
        check("amd64-microcode", "CPU es Intel; microcódigo AMD innecesario");
    }

    if !has_amd_gpu {
        check("firmware-amd-graphics", "Sin GPU AMD detectada");
        check("xserver-xorg-video-amdgpu", "Sin GPU AMD detectada");
        check("xserver-xorg-video-ati", "Sin GPU ATI/Radeon detectada");
    }
    if !has_intel_gpu {
        check("firmware-intel-graphics", "Sin GPU Intel detectada");
        check("xserver-xorg-video-intel", "Sin GPU Intel detectada");
    }
    if !has_nvidia_gpu {
        check("firmware-nvidia-graphics", "Sin GPU NVIDIA detectada");
        check("xserver-xorg-video-nouveau", "Sin GPU NVIDIA detectada");
    }
    if form_factor != "vm" {
        check("xserver-xorg-video-vmware", "Hardware físico (no VMware)");
        check("xserver-xorg-video-qxl", "Hardware físico (no QEMU QXL)");
    }
    if form_factor == "desktop" {
        check("tlp", "Equipo de escritorio sin batería");
    }
    if !has_bluetooth {
        check("bluez", "Sin adaptador Bluetooth detectado");
        check("blueman", "Sin adaptador Bluetooth detectado");
    }
    if !has_touchscreen {
        check("xserver-xorg-input-wacom", "Sin pantalla táctil/tableta Wacom detectada");
    }

    out
}

fn scan_usb_hotplug_devices() -> Vec<HotplugDevice> {
    let mut devices = Vec::new();
    let Ok(entries) = fs::read_dir("/sys/bus/usb/devices") else {
        return devices;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        let vendor = match fs::read_to_string(p.join("idVendor")) {
            Ok(v) => v.trim().to_string(),
            Err(_) => continue,
        };
        let product = fs::read_to_string(p.join("idProduct"))
            .unwrap_or_default()
            .trim()
            .to_string();
        let prod_name = fs::read_to_string(p.join("product"))
            .unwrap_or_else(|_| format!("USB {}:{}", vendor, product))
            .trim()
            .to_string();
        let class_hex = fs::read_to_string(p.join("bDeviceClass"))
            .unwrap_or_default()
            .trim()
            .to_lowercase();
        let driver = fs::read_link(p.join("driver"))
            .ok()
            .and_then(|d| d.file_name().map(|n| n.to_string_lossy().to_string()));

        // Sugerencia on-plugin según clase USB o fabricante
        let suggested = if class_hex == "07" {
            Some("cups".to_string()) // Clase 07: Impresora
        } else if class_hex == "e0" && !is_pkg_installed("bluez") {
            Some("bluez".to_string()) // Clase E0: Wireless/Bluetooth
        } else if vendor.eq_ignore_ascii_case("056a") && !is_pkg_installed("xserver-xorg-input-wacom") {
            Some("xserver-xorg-input-wacom".to_string()) // Wacom
        } else {
            None
        };

        if driver.is_none() || suggested.is_some() {
            devices.push(HotplugDevice {
                bus: "usb".to_string(),
                id: entry.file_name().to_string_lossy().to_string(),
                vendor_id: vendor,
                product_id: product,
                name: prod_name,
                driver,
                suggested_package: suggested,
            });
        }
    }
    devices
}

fn is_module_loaded(mod_name: &str) -> bool {
    if let Ok(content) = fs::read_to_string("/proc/modules") {
        let needle = mod_name.replace('-', "_");
        return content.lines().any(|l| {
            l.split_whitespace()
                .next()
                .map(|m| m == needle || m == mod_name)
                .unwrap_or(false)
        });
    }
    false
}

pub(crate) fn compute_kernel_blacklist(
    cpu_vendor: &str,
    form_factor: &str,
    gpus: &[GpuInfo],
    has_bluetooth: bool,
    has_touchscreen: bool,
) -> Vec<KernelModuleCandidate> {
    let mut out = Vec::new();
    let has_amd_gpu = gpus.iter().any(|g| g.vendor_name == "AMD");
    let has_intel_gpu = gpus.iter().any(|g| g.vendor_name == "Intel");
    let has_nvidia_gpu = gpus.iter().any(|g| g.vendor_name == "NVIDIA");

    let mut add = |module: &str, reason: &str| {
        if KERNEL_BLACKLIST_ALLOWLIST.contains(&module) {
            out.push(KernelModuleCandidate {
                module: module.to_string(),
                reason: reason.to_string(),
                loaded: is_module_loaded(module),
            });
        }
    };

    if cpu_vendor == "AMD" {
        add("intel_powerclamp", "CPU AMD: módulo térmico Intel innecesario");
        add("coretemp", "CPU AMD: sensor térmico Intel innecesario");
        add("iTCO_wdt", "CPU AMD: watchdog Intel innecesario");
    } else if cpu_vendor == "Intel" {
        add("k10temp", "CPU Intel: sensor térmico AMD innecesario");
        add("amd_pstate", "CPU Intel: controlador pstate AMD innecesario");
        add("sp5100_tco", "CPU Intel: watchdog AMD innecesario");
    }

    if !has_nvidia_gpu {
        add("nouveau", "Sin GPU NVIDIA");
        add("nvidia", "Sin GPU NVIDIA");
        add("nvidia_drm", "Sin GPU NVIDIA");
        add("nvidia_modeset", "Sin GPU NVIDIA");
    }
    if !has_amd_gpu {
        add("amdgpu", "Sin GPU AMD");
        add("radeon", "Sin GPU AMD/Radeon");
    }
    if !has_intel_gpu {
        add("i915", "Sin GPU Intel integrada");
        add("xe", "Sin GPU Intel Arc/Xe");
    }

    if form_factor == "desktop" {
        add("battery", "PC de escritorio sin batería");
        add("ac", "PC de escritorio sin adaptador AC de portátil");
        add("thinkpad_acpi", "PC de escritorio (no ThinkPad)");
        add("dell_laptop", "PC de escritorio (no portátil Dell)");
        add("hp_wmi", "PC de escritorio (no portátil HP)");
        add("asus_nb_wmi", "PC de escritorio (no portátil ASUS)");
        add("ideapad_laptop", "PC de escritorio (no portátil Lenovo)");
    }

    if form_factor != "vm" {
        add("vmwgfx", "Hardware físico (no VMware)");
        add("vboxguest", "Hardware físico (no VirtualBox)");
        add("vboxvideo", "Hardware físico (no VirtualBox)");
        add("qxl", "Hardware físico (no QEMU QXL)");
        add("virtio_gpu", "Hardware físico (no VirtIO GPU)");
    }

    if !has_bluetooth {
        add("bluetooth", "Sin adaptador Bluetooth");
        add("btusb", "Sin adaptador Bluetooth USB");
        add("btrtl", "Sin adaptador Bluetooth Realtek");
        add("btbcm", "Sin adaptador Bluetooth Broadcom");
        add("btintel", "Sin adaptador Bluetooth Intel");
    }

    if !has_touchscreen {
        add("wacom", "Sin tableta/pantalla Wacom");
        add("usbtouchscreen", "Sin pantalla táctil USB");
        add("elo", "Sin pantalla táctil Elo");
    }

    out
}

pub(crate) fn compute_sysctl_tunings(ram_total_mb: u64, form_factor: &str) -> Vec<SysctlTuning> {
    let mut list = Vec::new();
    if ram_total_mb > 0 && ram_total_mb <= 4096 {
        list.push(SysctlTuning {
            key: "vm.swappiness".to_string(),
            value: "100".to_string(),
            reason: "RAM <= 4 GB: priorizar ZRAM para evitar OOM".to_string(),
        });
        list.push(SysctlTuning {
            key: "vm.vfs_cache_pressure".to_string(),
            value: "150".to_string(),
            reason: "RAM <= 4 GB: recuperar caché de inodos/dentry rápido".to_string(),
        });
    } else if ram_total_mb <= 16384 {
        list.push(SysctlTuning {
            key: "vm.swappiness".to_string(),
            value: "20".to_string(),
            reason: "RAM 4–16 GB: equilibrio óptimo para programación diaria".to_string(),
        });
        list.push(SysctlTuning {
            key: "vm.vfs_cache_pressure".to_string(),
            value: "100".to_string(),
            reason: "RAM 4–16 GB: presión estándar de caché".to_string(),
        });
    } else {
        list.push(SysctlTuning {
            key: "vm.swappiness".to_string(),
            value: "10".to_string(),
            reason: "RAM > 16 GB: mantener procesos en RAM física".to_string(),
        });
        list.push(SysctlTuning {
            key: "vm.vfs_cache_pressure".to_string(),
            value: "50".to_string(),
            reason: "RAM > 16 GB: retener caché de archivos para compilaciones".to_string(),
        });
    }

    list.push(SysctlTuning {
        key: "fs.inotify.max_user_watches".to_string(),
        value: "524288".to_string(),
        reason: "Programación: suficiente para Bun, Cargo, Vite e IDEs".to_string(),
    });

    if form_factor == "laptop" {
        list.push(SysctlTuning {
            key: "kernel.nmi_watchdog".to_string(),
            value: "0".to_string(),
            reason: "Portátil: reduce interrupciones y consumo de batería".to_string(),
        });
    }
    list
}

#[tauri::command]
pub async fn get_hardware_profile() -> Result<HardwareProfile, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let (cpu_vendor, cpu_model) = read_cpu_info();
        let ram_total_mb = read_ram_total_mb();
        let is_vm = detect_is_vm();
        let chassis_type = read_chassis_type();
        let has_battery = detect_battery();
        let form_factor = classify_form_factor(chassis_type, has_battery, is_vm).to_string();
        let gpus = detect_gpus();
        let has_wifi = detect_wifi();
        let has_bluetooth = detect_bluetooth();
        let has_touchscreen = detect_touchscreen();
        let prune_candidates = compute_prune_candidates(
            &cpu_vendor,
            &form_factor,
            &gpus,
            has_bluetooth,
            has_touchscreen,
        );
        let unconfigured_devices = scan_usb_hotplug_devices();
        let kernel_modules_to_blacklist = compute_kernel_blacklist(
            &cpu_vendor,
            &form_factor,
            &gpus,
            has_bluetooth,
            has_touchscreen,
        );
        let kernel_sysctl_recommendations = compute_sysctl_tunings(ram_total_mb, &form_factor);

        Ok(HardwareProfile {
            cpu_vendor,
            cpu_model,
            ram_total_mb,
            form_factor,
            chassis_type,
            gpus,
            has_wifi,
            has_bluetooth,
            has_battery,
            has_touchscreen,
            prune_candidates,
            unconfigured_devices,
            kernel_modules_to_blacklist,
            kernel_sysctl_recommendations,
        })
    })
    .await
    .map_err(|e| format!("Error al perfilar hardware: {}", e))?
}

#[tauri::command]
pub async fn scan_hotplug_hardware() -> Result<Vec<HotplugDevice>, String> {
    tauri::async_runtime::spawn_blocking(|| Ok(scan_usb_hotplug_devices()))
        .await
        .map_err(|e| format!("Error al escanear dispositivos hotplug: {}", e))?
}

#[tauri::command]
pub async fn apply_hardware_optimization(
    prune_packages: Vec<String>,
    install_packages: Vec<String>,
) -> Result<String, String> {
    for p in &prune_packages {
        if !is_allowed_hardware_prune(p) {
            return Err(format!(
                "Política de seguridad: '{}' no está permitido en la purga automática de hardware.",
                p
            ));
        }
    }
    for p in &install_packages {
        if !is_allowed_hardware_install(p) {
            return Err(format!(
                "Política de seguridad: '{}' no está permitido en la instalación on-plugin.",
                p
            ));
        }
    }

    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "linux")]
        {
            let mut log = Vec::new();
            for pkg in prune_packages {
                let out = root_command("apt-get", &["purge", "-y", pkg.trim()])
                    .map_err(|e| format!("No se pudo purgar {}: {}", pkg, e))?;
                if out.status.success() {
                    log.push(format!("Purgado: {}", pkg));
                } else {
                    log.push(format!("Omitido ({}): {}", pkg, String::from_utf8_lossy(&out.stderr).trim()));
                }
            }
            if !install_packages.is_empty() {
                let _ = root_command("apt-get", &["update", "-qq"]);
                for pkg in install_packages {
                    let out = root_command("apt-get", &["install", "-y", "--no-install-recommends", pkg.trim()])
                        .map_err(|e| format!("No se pudo instalar {}: {}", pkg, e))?;
                    if out.status.success() {
                        log.push(format!("Instalado (on-plugin): {}", pkg));
                    } else {
                        return Err(format!(
                            "Falló instalación on-plugin de {}: {}",
                            pkg,
                            String::from_utf8_lossy(&out.stderr).trim()
                        ));
                    }
                }
            }
            let _ = root_command("apt-get", &["autoremove", "-y"]);
            Ok(if log.is_empty() {
                "Sin cambios necesarios en el perfil de hardware.".to_string()
            } else {
                log.join("\n")
            })
        }
        #[cfg(not(target_os = "linux"))]
        {
            let _ = (prune_packages, install_packages);
            Ok("Simulación de optimización de hardware completada.".to_string())
        }
    })
    .await
    .map_err(|e| format!("Error al aplicar perfil de hardware: {}", e))?
}

#[tauri::command]
pub async fn apply_kernel_hardware_profile(modules: Vec<String>) -> Result<String, String> {
    for m in &modules {
        if !KERNEL_BLACKLIST_ALLOWLIST.contains(&m.trim()) {
            return Err(format!(
                "Política de seguridad: el módulo '{}' no está permitido en la lista blanca.",
                m
            ));
        }
    }

    tauri::async_runtime::spawn_blocking(move || {
        let ram_total_mb = read_ram_total_mb();
        let is_vm = detect_is_vm();
        let chassis_type = read_chassis_type();
        let has_battery = detect_battery();
        let form_factor = classify_form_factor(chassis_type, has_battery, is_vm);
        let sysctls = compute_sysctl_tunings(ram_total_mb, form_factor);

        let mut modprobe_cfg = String::from(
            "# Aura Desktop — Módulos desactivados por perfil de hardware real\n",
        );
        for m in &modules {
            let clean = m.trim();
            modprobe_cfg.push_str(&format!("blacklist {}\n", clean));
            modprobe_cfg.push_str(&format!("install {} /bin/true\n", clean));
        }

        let mut sysctl_cfg = String::from(
            "# Aura Desktop — Ajustes de kernel adaptados a RAM y chasis\n",
        );
        for s in &sysctls {
            sysctl_cfg.push_str(&format!("# {}\n{} = {}\n", s.reason, s.key, s.value));
        }

        #[cfg(target_os = "linux")]
        {
            root_write("/etc/modprobe.d/99-aura-hardware.conf", &modprobe_cfg)?;
            root_write("/etc/sysctl.d/99-aura-hardware.conf", &sysctl_cfg)?;
            let _ = root_command("sysctl", &["--system"]);
            for m in &modules {
                let clean = m.trim();
                if is_module_loaded(clean) {
                    let _ = root_command("modprobe", &["-r", clean]);
                }
            }
            Ok(format!(
                "Perfil de kernel aplicado ({} módulos bloqueados, {} parámetros sysctl).",
                modules.len(),
                sysctls.len()
            ))
        }
        #[cfg(not(target_os = "linux"))]
        {
            let _ = (modprobe_cfg, sysctl_cfg);
            Ok("Simulación de perfil de kernel completada.".to_string())
        }
    })
    .await
    .map_err(|e| format!("Error al aplicar perfil de kernel: {}", e))?
}

#[tauri::command]
pub async fn reset_kernel_hardware_profile() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        #[cfg(target_os = "linux")]
        {
            let _ = root_command(
                "rm",
                &[
                    "-f",
                    "/etc/modprobe.d/99-aura-hardware.conf",
                    "/etc/sysctl.d/99-aura-hardware.conf",
                ],
            );
            let _ = root_command("sysctl", &["--system"]);
            Ok("Perfil de kernel restaurado a valores estándar.".to_string())
        }
        #[cfg(not(target_os = "linux"))]
        {
            Ok("Simulación de restauración de perfil de kernel.".to_string())
        }
    })
    .await
    .map_err(|e| format!("Error al restaurar perfil de kernel: {}", e))?
}
