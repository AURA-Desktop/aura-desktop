use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

const KCM_DIRS: &[&str] = &[
    "/usr/lib/x86_64-linux-gnu/qt6/plugins/plasma/kcms/systemsettings",
    "/usr/lib/x86_64-linux-gnu/qt6/plugins/plasma/kcms/systemsettings_qwidgets",
];
const DISABLED_DIR: &str = "/usr/lib/aura-disabled-kcms";

#[derive(Default)]
struct HardwareState {
    has_battery: bool,
    has_bluetooth: bool,
    has_wifi: bool,
    has_touchscreen: bool,
    has_touchpad: bool,
    has_tablet: bool,
    has_joystick: bool,
    cpu_vendor: String,
    is_vm: bool,
}

fn read_trimmed(p: &Path) -> String {
    fs::read_to_string(p).unwrap_or_default().trim().to_string()
}

fn dir_has_prefix(dir: &str, prefix: &str) -> bool {
    fs::read_dir(dir)
        .ok()
        .map(|rd| {
            rd.flatten().any(|e| {
                e.file_name()
                    .to_str()
                    .map(|n| n.starts_with(prefix))
                    .unwrap_or(false)
            })
        })
        .unwrap_or(false)
}

fn detect_hardware() -> HardwareState {
    let mut st = HardwareState::default();
    st.has_battery = dir_has_prefix("/sys/class/power_supply", "BAT");
    st.has_bluetooth = dir_has_prefix("/sys/class/bluetooth", "hci");
    st.has_wifi = dir_has_prefix("/sys/class/net", "wl");
    st.has_joystick = dir_has_prefix("/sys/class/input", "js");

    if let Ok(entries) = fs::read_dir("/sys/class/input") {
        for entry in entries.flatten() {
            let name_p = entry.path().join("device/name");
            let lower = read_trimmed(&name_p).to_lowercase();
            if lower.contains("touchscreen") || lower.contains("goodix") || lower.contains("elan") && lower.contains("touch") {
                st.has_touchscreen = true;
            }
            if lower.contains("touchpad") || lower.contains("synaptics") || lower.contains("trackpad") {
                st.has_touchpad = true;
            }
            if lower.contains("wacom") || lower.contains("tablet") || lower.contains("stylus") || lower.contains("huion") || lower.contains("xp-pen") {
                st.has_tablet = true;
            }
        }
    }

    let cpuinfo = fs::read_to_string("/proc/cpuinfo").unwrap_or_default();
    if cpuinfo.contains("AuthenticAMD") {
        st.cpu_vendor = "AMD".to_string();
    } else if cpuinfo.contains("GenuineIntel") {
        st.cpu_vendor = "Intel".to_string();
    } else {
        st.cpu_vendor = "Generic".to_string();
    }
    st.is_vm = cpuinfo.contains("hypervisor")
        || read_trimmed(Path::new("/sys/class/dmi/id/sys_vendor"))
            .to_lowercase()
            .contains("qemu");
    st
}

fn set_kcm_enabled(kcm_name: &str, enabled: bool) {
    let file = format!("{kcm_name}.so");
    let _ = fs::create_dir_all(DISABLED_DIR);
    let disabled_path = PathBuf::from(DISABLED_DIR).join(&file);

    if enabled {
        if disabled_path.exists() {
            // Restore to the first existing KCM directory
            for d in KCM_DIRS {
                if Path::new(d).is_dir() {
                    let target = PathBuf::from(d).join(&file);
                    let _ = fs::rename(&disabled_path, &target);
                    break;
                }
            }
        }
    } else {
        for d in KCM_DIRS {
            let src = PathBuf::from(d).join(&file);
            if src.exists() {
                let _ = fs::rename(&src, &disabled_path);
            }
        }
    }
}

fn set_service(name: &str, active: bool) {
    let init = format!("/etc/init.d/{name}");
    if !Path::new(&init).exists() {
        return;
    }
    let action = if active { "start" } else { "stop" };
    let _ = Command::new(&init).arg(action).output();
}

fn main() {
    let st = detect_hardware();

    // Hide System Settings KCMs for hardware not present on this PC/VM;
    // udev 99-aura-onplugin.rules re-runs aura-hw-probe on hotplug.
    set_kcm_enabled("kcm_touchscreen", st.has_touchscreen);
    set_kcm_enabled("kcm_tablet", st.has_tablet);
    set_kcm_enabled("kcm_wacomtablet", st.has_tablet);
    set_kcm_enabled("kcm_gamecontroller", st.has_joystick);
    set_kcm_enabled("kcm_touchpad", st.has_touchpad);
    set_kcm_enabled("kcm_bluetooth", st.has_bluetooth);
    set_kcm_enabled("kcm_powerdevilprofilesconfig", st.has_battery);
    set_kcm_enabled("kcm_energyinfo", st.has_battery);

    set_service("bluetooth", st.has_bluetooth);

    let summary = format!(
        "{{\"cpu\":\"{}\",\"vm\":{},\"battery\":{},\"bluetooth\":{},\"wifi\":{},\"touchscreen\":{},\"touchpad\":{},\"tablet\":{},\"joystick\":{}}}\n",
        st.cpu_vendor,
        st.is_vm,
        st.has_battery,
        st.has_bluetooth,
        st.has_wifi,
        st.has_touchscreen,
        st.has_touchpad,
        st.has_tablet,
        st.has_joystick
    );
    let _ = fs::write("/run/aura-hardware.json", summary);
}
