// ==============================================================================
// Aura Desktop 0.1 — KDE Plasma 6 Wayland Liquid Glass Layout (Golden Gate Style)
// - Top Bar (28px translucent): Aura Kickoff -> Global Menu -> Spacer -> Tray -> Clock
// - Bottom Floating Dock (48px translucent): Dolphin, Terax, Monitor, Ajustes
// - Top-right desktop clock + weather (org.ankora.desktopclock, es-CL)
// - Bottom-center media pill (org.ankora.nowplaying)
// ==============================================================================

var enableClockWidget = (typeof ANKORA_ENABLE_CLOCK !== "undefined") ? !!ANKORA_ENABLE_CLOCK : true;
var enableMediaWidget = (typeof ANKORA_ENABLE_MEDIA !== "undefined") ? !!ANKORA_ENABLE_MEDIA : true;
var terminalDesktop = "Terax.desktop";
var wallpaperPath = (typeof ANKORA_WALLPAPER !== "undefined" && ANKORA_WALLPAPER)
    ? ANKORA_WALLPAPER
    : "/usr/share/backgrounds/ankora/wallpaper-kde-dark.png";

function safeReload(obj) {
    if (obj && typeof obj.reloadConfig === "function") {
        obj.reloadConfig();
    }
}

function configureKickoff(w) {
    w.currentConfigGroup = ["General"];
    w.writeConfig("icon", "/usr/share/pixmaps/ankora.png");
    w.writeConfig("useCustomButtonImage", true);
    w.writeConfig("customButtonImage", "/usr/share/pixmaps/ankora.png");
    w.writeConfig("favorites", [
        "org.kde.dolphin.desktop",
        terminalDesktop,
        "ankora-taskmgr.desktop",
        "systemsettings.desktop"
    ]);
    w.writeConfig("favoritesPortedToKAstats", true);
    w.writeConfig("switchCategoryOnHover", true);
    w.writeConfig("favoritesDisplay", 0);
    w.writeConfig("applicationsDisplay", 1);
    w.writeConfig("alphaSort", true);
    w.writeConfig("compactMode", true);
    w.writeConfig("showActionButtonCaptions", false);
    w.writeConfig("primaryActions", 3);
    safeReload(w);
}

function configureClock(w) {
    w.currentConfigGroup = ["Appearance"];
    w.writeConfig("showDate", false);
    w.writeConfig("use24hFormat", 2);
    w.writeConfig("autoFontAndSize", true);
    safeReload(w);
}

// Clear existing panels to build a clean macOS-inspired Top Bar + Floating Dock
var existingPanels = panels();
for (var p = existingPanels.length - 1; p >= 0; p--) {
    existingPanels[p].remove();
}

// 1. Top Menu Bar (28px translucent macOS style)
var topBar = new Panel();
topBar.location = "top";
topBar.alignment = "center";
topBar.lengthMode = "fill";
topBar.floating = false;
topBar.height = 28;
topBar.hiding = "none";
try { topBar.opacity = "translucent"; } catch (e) {}

var ko = topBar.addWidget("org.kde.plasma.kickoff");
if (ko) configureKickoff(ko);

topBar.addWidget("org.kde.plasma.appmenu");
topBar.addWidget("org.kde.plasma.panelspacer");

var tray = topBar.addWidget("org.kde.plasma.systemtray");
if (tray) {
    tray.currentConfigGroup = ["General"];
    tray.writeConfig("iconSize", 1);
    safeReload(tray);
}

var clk = topBar.addWidget("org.kde.plasma.digitalclock");
if (clk) configureClock(clk);

// 2. Bottom Floating Liquid Glass Dock (48px)
var dock = new Panel();
dock.location = "bottom";
dock.alignment = "center";
dock.lengthMode = "fit";
dock.floating = true;
dock.height = 48;
dock.hiding = "none";
try { dock.opacity = "translucent"; } catch (e) {}

var defaultPins = [
    "applications:org.kde.dolphin.desktop",
    "applications:" + terminalDesktop,
    "applications:ankora-taskmgr.desktop",
    "applications:systemsettings.desktop"
];

var tk = dock.addWidget("org.kde.plasma.icontasks");
if (tk) {
    tk.currentConfigGroup = ["General"];
    tk.writeConfig("launchers", defaultPins.join(","));
    tk.writeConfig("iconSpacing", 2);
    tk.writeConfig("fill", false);
    tk.writeConfig("maxStripes", 1);
    tk.writeConfig("groupedTaskVisualization", 2);
    tk.writeConfig("showOnlyCurrentScreen", true);
    safeReload(tk);
}

// 3. Apply wallpaper and desktop widgets cleanly
var allDesktops = desktops();
for (var dIdx = 0; dIdx < allDesktops.length; dIdx++) {
    var desk = allDesktops[dIdx];
    desk.wallpaperPlugin = "org.kde.image";
    desk.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    desk.writeConfig("Image", "file://" + wallpaperPath);
    desk.writeConfig("FillMode", 2);
    safeReload(desk);

    if (dIdx === 0) {
        var geom = screenGeometry(desk.screen);
        var sw = (geom && geom.width > 0) ? geom.width : 1920;
        var sh = (geom && geom.height > 0) ? geom.height : 1080;

        var dWidgets = desk.widgets();
        var hasDesktopClock = false;
        var hasNowPlaying = false;
        for (var dw = 0; dw < dWidgets.length; dw++) {
            if (dWidgets[dw].type === "org.ankora.desktopclock") {
                hasDesktopClock = true;
            } else if (dWidgets[dw].type === "org.ankora.nowplaying") {
                hasNowPlaying = true;
            }
        }

        if (enableClockWidget && !hasDesktopClock) {
            try {
                desk.addWidget("org.ankora.desktopclock", Math.max(40, sw - 296), 44, 260, 196);
            } catch (e) {}
        }
        if (enableMediaWidget && !hasNowPlaying) {
            try {
                desk.addWidget("org.ankora.nowplaying", Math.max(40, Math.round((sw - 360) / 2)), Math.max(40, sh - 160), 360, 74);
            } catch (e) {}
        }
    }
}
