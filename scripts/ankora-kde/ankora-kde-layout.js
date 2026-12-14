// ==============================================================================
// AuraOS 1.0 (Patagonia) — Golden Gate Liquid KDE Layout (Wayland)
// Draws on AURA-Desktop/macos-golden-gate-liquid-kde (GPL-3.0)
// - Top Menu Bar (30px): Aura Launcher -> Global Menu -> Spacer -> Tray ->
//   AcrylicGlass -> Notifications -> Control Center (macOS) -> Clock
// - Bottom Floating Dock: Launcher, Archivos, Terax, Ajustes, Separator,
//   Descargas, Papelera
// - Top-right desktop clock + weather (org.ankora.desktopclock, es-CL)
// ==============================================================================

var enableClockWidget = (typeof ANKORA_ENABLE_CLOCK !== "undefined") ? !!ANKORA_ENABLE_CLOCK : true;
var terminalDesktop = "Terax.desktop";
var wallpaperPath = (typeof ANKORA_WALLPAPER !== "undefined" && ANKORA_WALLPAPER)
    ? ANKORA_WALLPAPER
    : "/usr/share/backgrounds/ankora/wallpaper-kde-dark.png";

function hasWidget(id) {
    return (typeof knownWidgetTypes !== "undefined") && knownWidgetTypes.indexOf(id) !== -1;
}

function safeReload(obj) {
    if (obj && typeof obj.reloadConfig === "function") {
        obj.reloadConfig();
    }
}

function addIfKnown(panel, id) {
    if (hasWidget(id)) {
        return panel.addWidget(id);
    }
    return null;
}

function configureKickoff(w) {
    w.currentConfigGroup = ["General"];
    w.writeConfig("icon", "/usr/share/pixmaps/ankora.png");
    w.writeConfig("useCustomButtonImage", true);
    w.writeConfig("customButtonImage", "/usr/share/pixmaps/ankora.png");
    w.writeConfig("favorites", [
        "org.kde.dolphin.desktop",
        terminalDesktop,
        "org.kde.plasma-systemmonitor.desktop",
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

// Clear existing panels
var existingPanels = panels();
for (var p = existingPanels.length - 1; p >= 0; p--) {
    existingPanels[p].remove();
}

// 1. Top Menu Bar (macOS Golden Gate style, 30px)
var topBar = new Panel("org.kde.panel");
topBar.location = "top";
topBar.alignment = "center";
topBar.lengthMode = "fill";
topBar.floating = false;
topBar.height = 30;
topBar.hiding = "none";
try { topBar.opacity = "translucent"; } catch (e) {}

var colorizer = addIfKnown(topBar, "luisbocanegra.panel.colorizer");
if (colorizer) {
    colorizer.currentConfigGroup = ["General"];
    colorizer.writeConfig("configureFromAllWidgets", false);
    colorizer.writeConfig("globalSettings", JSON.stringify({
        "nativePanel": {
            "background": { "enabled": false, "opacity": 0, "shadow": false },
            "floatingDialogs": true
        }
    }));
    colorizer.writeConfig("hideWidget", true);
    safeReload(colorizer);
}

var ko = topBar.addWidget("org.kde.plasma.kickoff");
if (ko) configureKickoff(ko);

if (!addIfKnown(topBar, "org.kde.mac.tahoe.liquid.globalmenu")) {
    topBar.addWidget("org.kde.plasma.appmenu");
}
topBar.addWidget("org.kde.plasma.panelspacer");

var tray = topBar.addWidget("org.kde.plasma.systemtray");
if (tray) {
    tray.currentConfigGroup = ["General"];
    tray.writeConfig("iconSize", 1);
    tray.writeConfig("iconSpacing", 3);
    safeReload(tray);
}

addIfKnown(topBar, "org.kde.mac-tahoe-liquid-kde.acrylicglass");
addIfKnown(topBar, "org.kde.mac-tahoe-liquid-kde.notifications");
var controls = addIfKnown(topBar, "org.kde.mac-tahoe-liquid-kde.controlcenter");
if (controls) {
    controls.currentConfigGroup = ["General"];
    controls.writeConfig("statusOrderRevision", 3);
    safeReload(controls);
}

addIfKnown(topBar, "org.kde.plasma.marginsseparator");

var clk = topBar.addWidget("org.kde.plasma.digitalclock");
if (clk) {
    clk.currentConfigGroup = ["Appearance"];
    clk.writeConfig("showDate", false);
    clk.writeConfig("use24hFormat", 2);
    clk.writeConfig("autoFontAndSize", true);
    safeReload(clk);
}

// 2. Bottom Floating Golden Gate Liquid Glass Dock
var dock = new Panel("org.kde.panel");
dock.location = "bottom";
dock.alignment = "center";
dock.lengthMode = "fit";
dock.floating = true;
dock.height = 54;
dock.hiding = "none";
try { dock.opacity = "translucent"; } catch (e) {}

addIfKnown(dock, "org.kde.mac-tahoe-liquid-kde.launcher");

var defaultPins = [
    "applications:org.kde.dolphin.desktop",
    "applications:" + terminalDesktop,
    "applications:org.kde.plasma-systemmonitor.desktop",
    "applications:systemsettings.desktop"
];

var tk = addIfKnown(dock, "org.kde.mac.tahoe.liquid.icontasks");
if (!tk) {
    tk = dock.addWidget("org.kde.plasma.icontasks");
}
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

addIfKnown(dock, "org.kde.mac-tahoe-liquid-kde.dockseparator");
addIfKnown(dock, "org.kde.mac-tahoe-liquid-kde.downloads");
addIfKnown(dock, "org.kde.mac-tahoe-liquid-kde.trashcan");

// 3. Apply Golden Gate wallpaper and desktop clock widget
var allDesktops = desktops();
for (var dIdx = 0; dIdx < allDesktops.length; dIdx++) {
    var desk = allDesktops[dIdx];
    desk.wallpaperPlugin = "org.kde.image";
    desk.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    desk.writeConfig("Image", "file://" + wallpaperPath);
    desk.writeConfig("FillMode", 2);
    safeReload(desk);

    var sw = 1280;
    var sh = 800;
    try {
        var g = desk.screenGeometry;
        if (g && g.width > 0) sw = g.width;
        if (g && g.height > 0) sh = g.height;
    } catch (e) {}

    var dWidgets = desk.widgets();
    var hasClock = false;
    for (var dw = 0; dw < dWidgets.length; dw++) {
        if (dWidgets[dw].type === "org.ankora.desktopclock") {
            hasClock = true;
        } else if (dWidgets[dw].type === "org.ankora.nowplaying") {
            dWidgets[dw].remove();
        }
    }

    if (enableClockWidget && !hasClock && hasWidget("org.ankora.desktopclock")) {
        desk.addWidget("org.ankora.desktopclock", Math.max(40, sw - 296), 44, 260, 196);
    }
}
