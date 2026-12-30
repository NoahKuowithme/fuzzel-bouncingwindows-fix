# fuzzel border ghost on KDE Plasma: cause, fix, and entrance animation

> Not affiliated with the fuzzel, KDE, KWin, or bouncingWindows projects.
> Project names are used only to describe the affected software factually.

## Symptom

On KDE Plasma (Wayland), after closing the [fuzzel](https://codeberg.org/dnkl/fuzzel)
launcher (bound to `Alt+Space`), a border-shaped ghost of the launcher
window stays painted on screen. It is not square corners while fuzzel is
open — the outline remains after fuzzel has exited.

Observed with fuzzel 1.12.0 on Plasma 6 / KWin Wayland.

## Ruling out fuzzel itself

The ghost persists with fuzzel's own configuration, border, corner radius,
transparency, and overlay layer all removed from the equation:

```bash
fuzzel --config=/dev/null --border-width=0 --border-radius=0 \
       --background=111318ff --layer=top
# Press Esc. The border ghost is still there.
```

So the residue is not produced by fuzzel's config; something in the
compositor fails to repaint the region after the layer-shell surface closes.

## Bisecting KWin effects

List loaded effects and explicitly enabled ones:

```bash
qdbus6 org.kde.KWin /Effects loadedEffects
grep -i enabled ~/.config/kwinrc
```

Then unload animation/border-related effects for the current session only
(`unloadEffect` does not change your config) and retest after each step:

```bash
# Step 1: open/close animation effects
qdbus6 org.kde.KWin /Effects unloadEffect kwinmanager_glide
# retest: ghost still present

qdbus6 org.kde.KWin /Effects unloadEffect slidingpopups
# retest: ghost still present

# Step 2: batch-unload the remaining candidates
for e in fadingpopups sheet windowaperture blendchanges \
         highlightwindow bouncingWindows slidingnotifications; do
  qdbus6 org.kde.KWin /Effects unloadEffect "$e"
done
# retest: ghost gone -> culprit is in this batch

# Step 3: load back half, then narrow down one by one
for e in fadingpopups sheet windowaperture blendchanges; do
  qdbus6 org.kde.KWin /Effects loadEffect "$e"
done
# retest: still gone

qdbus6 org.kde.KWin /Effects loadEffect highlightwindow
# retest: still gone

qdbus6 org.kde.KWin /Effects loadEffect bouncingWindows
# retest: ghost is back
```

## Root cause

The third-party KWin effect **bouncingWindows** does not repaint/clear the
border region after the fuzzel layer-shell surface closes, leaving the
outline on screen. Loading it back is the only step that brings the ghost
back; everything else in the batch is innocent.

## Fix 1: disable bouncingWindows permanently

Restore the effects you unloaded during bisection, then disable
bouncingWindows in config and unload it from the running session:

```bash
for e in kwinmanager_glide slidingpopups slidingnotifications; do
  qdbus6 org.kde.KWin /Effects loadEffect "$e"
done

kwriteconfig6 --file kwinrc --group Plugins \
  --key bouncingWindowsEnabled false
qdbus6 org.kde.KWin /Effects unloadEffect bouncingWindows

# Verify: config says false, effect is not loaded
grep bouncingWindows ~/.config/kwinrc
qdbus6 org.kde.KWin /Effects isEffectLoaded bouncingWindows
```

Open and close fuzzel several times; the ghost should be gone, and it stays
gone after re-login because the config key is `false`.

## Fix 2 (optional): entrance animation for fuzzel

Stock KWin open/close effects (Glide, Sliding Popups, …) animate normal
windows and Plasma popups, not fuzzel's layer-shell surface, and fuzzel has
no built-in animation — it just appears. This repo ships a small KWin
scripted effect, `fuzzel_pop`, that animates only the fuzzel surface:

- Matches windows whose class contains `launcher` (fuzzel's default layer
  namespace, which KWin exposes as the window class) or `fuzzel`.
- Open: 160 ms fade-in, scale 0.96 → 1.0, rises 8 px (`OutCubic`).
- Close: 120 ms fade-out, scale 1.0 → 0.97 (`InCubic`).
- Parameters are the constants at the top of
  `fuzzel_pop/contents/code/main.js`.

Install and enable:

```bash
kpackagetool6 --type KWin/Effect --install fuzzel_pop
kwriteconfig6 --file kwinrc --group Plugins --key fuzzel_popEnabled true
qdbus6 org.kde.KWin /Effects loadEffect fuzzel_pop
qdbus6 org.kde.KWin /Effects isEffectLoaded fuzzel_pop
fuzzel
```

Rollback:

```bash
qdbus6 org.kde.KWin /Effects unloadEffect fuzzel_pop
kwriteconfig6 --file kwinrc --group Plugins --key fuzzel_popEnabled false
kpackagetool6 --type KWin/Effect --remove fuzzel_pop
```

## Verification

1. `Alt+Space` (or run `fuzzel`) opens the launcher with a fade/scale
   entrance instead of appearing instantly.
2. `Esc` closes it; repeat open/close several times — no border ghost
   remains on screen.
3. `qdbus6 org.kde.KWin /Effects loadedEffects | grep bouncing` prints
   nothing, and `bouncingWindowsEnabled=false` is in `~/.config/kwinrc`.

## License

GPL-3.0 (see `LICENSE`), matching the effect's `metadata.json` and the
KWin scripted-effect ecosystem. The effect code in this repo is original;
no third-party assets are included.

---

## 繁體中文摘要

**症狀**：KDE Plasma Wayland 下，fuzzel（綁 `Alt+Space`）關閉後邊框殘留在畫面上。

**排除 fuzzel**：`fuzzel --config=/dev/null --border-width=0 --border-radius=0`
不透明背景、`--layer=top` 仍殘留，證明不是 fuzzel 設定問題。

**定罪**：用 `qdbus6 org.kde.KWin /Effects unloadEffect` 二分卸載 KWin 特效，
整批卸載後殘留消失，逐一裝回只有裝回 `bouncingWindows` 時殘留回來——
它是關閉後未重繪清除邊框區的兇手。

**解法一**：永久停用 `bouncingWindows`
（`kwriteconfig6 --file kwinrc --group Plugins --key bouncingWindowsEnabled false`
加 `unloadEffect`），實測殘留消失、重登入不復發。

**解法二**：內建特效不動 fuzzel 的 layer-shell surface，進場動畫用本 repo 的
`fuzzel_pop` scripted effect（160ms 淡入＋微縮放＋上浮、120ms 淡出），
安裝／啟用／回退指令見上方英文段落，實測有效且連開連關無殘留。
