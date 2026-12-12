import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

// Helper for building API URLs
const getApiURL = (path) => {
    if (api && typeof api.apiURL === "function") {
        return api.apiURL(path);
    }
    return path;
};

// Global editor modal singleton
let editorModalInstance = null;

// Bilingual UI support (default "zh" to match upstream; toggleable per browser via node button)
const VME_LANG_STORAGE_KEY = "vme_ui_lang";
const VME_CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;

function getVmeLang() {
    try {
        return localStorage.getItem(VME_LANG_STORAGE_KEY) === "en" ? "en" : "zh";
    } catch {
        return "zh";
    }
}

function setVmeLang(lang) {
    const next = lang === "en" ? "en" : "zh";
    try {
        localStorage.setItem(VME_LANG_STORAGE_KEY, next);
    } catch {}
    return next;
}

const VME_EXACT_EN = {
    "准备就绪": "Ready",
    "▶️ 保存并继续运行": "▶️ Save & Continue",
    "💾 保存编辑": "💾 Save Edits",
    "⏳ 正在保存...": "⏳ Saving...",
    "✅ 保存成功！": "✅ Saved!",
    "✖ 关闭": "✖ Close",
    "修补工具": "Repair Tools",
    "🖌️ 画笔 (涂抹)": "🖌️ Brush (paint)",
    "🧹 橡皮擦 (擦除)": "🧹 Eraser (erase)",
    "🪄 魔棒选择": "🪄 Magic Wand",
    "✥ 拖动遮罩": "✥ Move Mask",
    "✋ 画布平移": "✋ Pan Canvas",
    "帧克隆与操作": "Frame Clone & Actions",
    "📋 继承上一帧": "📋 Copy Previous Frame",
    "📋 继承下一帧": "📋 Copy Next Frame",
    "🔄 平滑/羽化": "🔄 Smooth / Feather",
    "🗑️ 清空当前帧": "🗑️ Clear Current Frame",
    "🔁 重置当前帧": "🔁 Reset Current Frame",
    "⚠️ 重置所有帧": "⚠️ Reset All Frames",
    "全部": "All",
    "永久遮罩缓存": "Persistent Mask Cache",
    "🗃️ 管理已保存遮罩": "🗃️ Manage Saved Masks",
    "参数设置": "Settings",
    "画笔大小:": "Brush size:",
    "魔棒参数": "Magic Wand",
    "容差": "Tolerance",
    "仅连续区域": "Contiguous only",
    "添加到遮罩": "Add to mask",
    "从遮罩删除": "Remove from mask",
    "更改颜色": "Change color",
    "颜色明度": "Brightness",
    "颜色": "Color",
    "遮罩透明度:": "Mask opacity:",
    "视窗模式:": "View mode:",
    "重叠模式 (Overlay)": "Overlay",
    "纯遮罩 (Mask Only)": "Mask Only",
    "纯原视频 (Video Only)": "Video Only",
    "适应画布": "Fit to Canvas",
    "🗃️ 已保存遮罩缓存": "🗃️ Saved Mask Caches",
    "清空未锁定": "Clear Unlocked",
    "清空中…": "Clearing…",
    "清空所有未锁定的遮罩缓存，锁定项目会保留": "Clear all unlocked mask caches; locked items are kept",
    "另存为独立缓存": "Save as Standalone Cache",
    "保存中…": "Saving…",
    "关闭": "Close",
    "正在读取永久遮罩缓存…": "Loading persistent mask caches…",
    "还没有已保存的遮罩缓存。编辑任意帧后会自动创建。": "No saved mask caches yet. One is created automatically after you edit any frame.",
    "已锁定，批量清空时会保留": "Locked; kept when clearing all",
    "锁定后，批量清空时会保留此遮罩": "Lock to keep this mask when clearing all",
    "应用到当前": "Apply to Current",
    "应用中…": "Applying…",
    "删除": "Delete",
    "上一帧 (左箭头)": "Previous frame (Left arrow)",
    "下一帧 (右箭头)": "Next frame (Right arrow)",
    "帧 1 / 1": "Frame 1 / 1",
    "已选 1 帧": "1 frame selected",
    "应用到选中帧": "Apply to selected frames",
    "选择异常帧": "Select Flagged Frames",
    "⚠️ 下一处闪烁帧": "⚠️ Next Flicker Frame",
    "单击定位｜Shift 连选｜Ctrl 增减｜按住左键拖动刷选": "Click to seek | Shift range-select | Ctrl toggle | Drag to brush-select",
    "位移: X: 0, Y: 0": "Offset: X: 0, Y: 0",
    "⏸️ 执行已暂停 - 请修复遮罩后点击继续": "⏸️ Execution paused - fix masks, then click Continue",
    "⏹️ 缓存就绪": "⏹️ Cache ready",
    "🎬 打开遮罩修复编辑器": "🎬 Open Mask Repair Editor",
    "状态": "Status",
    "就绪 (等待运行)": "Ready (waiting for run)",
};

const VME_PATTERN_EN = [
    [/🎬 视频遮罩修复编辑器/g, "🎬 Video Mask Repair Editor"],
    [/分辨率: (\d+×\d+) \| 总帧数: (\d+) 帧/g, "Resolution: $1 | Total frames: $2"],
    [/帧 (\d+) \/ (\d+) \(索引: (\d+)\)/g, "Frame $1 / $2 (index: $3)"],
    [/已选 (\d+) 帧/g, "$1 frames selected"],
    [/⚠️ 检测到 (\d+) 处疑似闪烁缺失/g, "⚠️ $1 suspected flicker/missing frames detected"],
    [/位移: X: ([^,]+), Y: (.+)/g, "Offset: X: $1, Y: $2"],
    [/画笔大小: (\d+px)/g, "Brush size: $1"],
    [/保存位置：(.+?)。应用会覆盖当前视频中同索引、已保存的遮罩帧。/g, "Location: $1. Applying overwrites saved mask frames with the same index in the current video."],
    [/无法读取遮罩缓存：/g, "Failed to read mask caches: "],
    [/独立快照 /g, "Snapshot "],
    [/视频缓存 /g, "Video cache "],
    [/遮罩快照 /g, "Mask snapshot "],
    [/节点 ([^·]+) · /g, "Node $1 · "],
    [/(\d+) 个已编辑帧/g, "$1 edited frames"],
    [/未知分辨率/g, "Unknown resolution"],
    [/未知时间/g, "Unknown time"],
    [/⏸️ 暂停修改中 \| /g, "⏸️ Paused for editing | "],
    [/总帧: (\d+) \| 已编辑: (\d+)/g, "Frames: $1 | Edited: $2"],
    [/ \| ⚠️ 闪烁: (\d+)/g, " | ⚠️ Flicker: $1"],
    [/打开编辑器失败: /g, "Failed to open editor: "],
    [/此缓存正在被节点使用，请在编辑器中使用“重置所有帧”清除当前编辑。/g, "This cache is in use by a node. Use \"Reset All Frames\" in the editor to clear current edits."],
];

function translateVmeText(text, lang = getVmeLang()) {
    if (lang !== "en" || typeof text !== "string" || !VME_CJK_RE.test(text)) return text;
    const trimmed = text.trim();
    if (Object.prototype.hasOwnProperty.call(VME_EXACT_EN, trimmed)) {
        return text.replace(trimmed, VME_EXACT_EN[trimmed]);
    }
    let out = text;
    for (const [re, rep] of VME_PATTERN_EN) {
        out = out.replace(re, rep);
    }
    return out;
}

let _vmeApplyingLang = false;

function applyVmeLanguageToDom(root, lang = getVmeLang()) {
    if (!root) return;
    _vmeApplyingLang = true;
    try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let textNode;
        while ((textNode = walker.nextNode())) {
            const val = textNode.nodeValue;
            if (!val) continue;
            if (VME_CJK_RE.test(val)) {
                textNode._vmeZh = val;
            }
            if (textNode._vmeZh !== undefined) {
                const target = lang === "en" ? translateVmeText(textNode._vmeZh, "en") : textNode._vmeZh;
                if (textNode.nodeValue !== target) textNode.nodeValue = target;
            }
        }
        const titled = root.querySelectorAll("[title]");
        titled.forEach((el) => {
            const title = el.getAttribute("title");
            if (title && VME_CJK_RE.test(title)) el._vmeTitleZh = title;
            if (el._vmeTitleZh !== undefined) {
                const target = lang === "en" ? translateVmeText(el._vmeTitleZh, "en") : el._vmeTitleZh;
                if (el.getAttribute("title") !== target) el.setAttribute("title", target);
            }
        });
    } finally {
        _vmeApplyingLang = false;
    }
}

function installVmeLanguageObserver(root) {
    if (!root || root._vmeLangObserver) return;
    const observer = new MutationObserver(() => {
        if (_vmeApplyingLang || getVmeLang() !== "en") return;
        applyVmeLanguageToDom(root, "en");
    });
    observer.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["title"],
    });
    root._vmeLangObserver = observer;
    applyVmeLanguageToDom(root);
}

function syncNodeLanguage(node, lang = getVmeLang()) {
    if (!node) return;
    if (node.openEditorWidget) {
        node.openEditorWidget.name = lang === "en" ? "🎬 Open Mask Repair Editor" : "🎬 打开遮罩修复编辑器";
    }
    if (node.statusWidget) {
        node.statusWidget.name = lang === "en" ? "Status" : "状态";
        if (node._vmeLastStatusZh) {
            node.statusWidget.value = translateVmeText(node._vmeLastStatusZh, lang);
        } else if (node.statusWidget.value === "就绪 (等待运行)" || node.statusWidget.value === "Ready (waiting for run)") {
            node.statusWidget.value = lang === "en" ? "Ready (waiting for run)" : "就绪 (等待运行)";
        }
    }
    if (node.langToggleWidget) {
        node.langToggleWidget.name = lang === "en" ? "🌐 Language: English (→ 中文)" : "🌐 语言: 中文 (→ EN)";
    }
}

function toggleVmeLanguage() {
    const next = setVmeLang(getVmeLang() === "en" ? "zh" : "en");
    const nodes = app.graph?._nodes || app.graph?.nodes || [];
    for (const n of nodes) {
        if (n?.type === "VideoMaskEditor" || n?.comfyClass === "VideoMaskEditor" || n?.langToggleWidget) {
            syncNodeLanguage(n, next);
        }
    }
    if (editorModalInstance?.backdrop) {
        applyVmeLanguageToDom(editorModalInstance.backdrop, next);
    }
    app.graph?.setDirtyCanvas?.(true, true);
}

class VideoMaskEditorDialog {
    constructor() {
        this.nodeId = null;
        this.sessionData = null;
        this.currentFrame = 0;
        this.numFrames = 0;
        this.width = 0;
        this.height = 0;
        this.isPaused = false;
        
        // Tool state
        this.currentTool = "brush"; // "brush", "eraser", "wand", "move", "pan"
        this.brushSize = 30;
        this.eraserSize = 30;
        this.maskOpacity = 0.55;
        this.maskColor = "#00f0ff"; // default cyan
        this.maskHue = 184;
        this.maskBrightness = 50;
        this.viewMode = "overlay"; // "overlay", "mask", "video"
        
        // Pan & Zoom
        this.zoom = 1.0;
        this.panX = 0;
        this.panY = 0;
        this.isPanning = false;
        this.panStartX = 0;
        this.panStartY = 0;

        // Alt + right-drag brush-size adjustment
        this.isAdjustingBrushSize = false;
        this.brushSizeAdjustStartX = 0;
        this.brushSizeAdjustStartValue = 0;
        
        // Drawing state
        this.isDrawing = false;
        this.lastDrawX = 0;
        this.lastDrawY = 0;
        this.undoStack = [];
        this.redoStack = [];
        this.operationCanvas = document.createElement("canvas");
        this.operationCtx = this.operationCanvas.getContext("2d");
        this.lastEditWasBatch = false;
        this.isApplyingOperation = false;

        // Timeline selection / batch editing
        this.selectedFrames = new Set([0]);
        this.selectionAnchor = 0;
        this.isSelectingFrames = false;
        this.selectionDragStart = 0;
        this.applyToSelection = false;

        // Magic wand
        this.wandTolerance = 32;
        this.wandContiguous = true;
        this.wandOperation = "add";
        
        // Move mask state
        this.isMovingMask = false;
        this.moveStartX = 0;
        this.moveStartY = 0;
        this.moveAccumX = 0;
        this.moveAccumY = 0;
        
        // Playback
        this.isPlaying = false;
        this.playFps = 12;
        this.playTimer = null;
        
        // Frame caches: bounded LRU Maps for full-res, full-session Maps for low-res scrub thumbnails
        this.imageCache = new Map();
        this.maskCanvasCache = new Map();
        this.scrubImageCache = new Map();
        this.scrubMaskCache = new Map();
        this.scrubThumbW = 0;
        this.scrubThumbH = 0;
        this.maxFrameCache = 64;
        this.editedIndices = new Set();
        this.flickerIndices = [];
        this.flickerSet = new Set();
        this.trackCells = [];
        this.prevHighlightedFrame = -1;
        this.prevSelectedFrames = new Set();

        // Render & network scheduling
        this.renderPending = false;
        this.maskDisplayDirty = true;
        this.pendingTargetFrame = null;
        this.isLoadingFrame = false;
        this.fullResSettleTimer = null;
        this.sessionLoadToken = 0;
        this.maskDirtyOnCurrentFrame = false;
        this.saveTimers = new Map();
        this.inFlightSaves = new Set();
        this.cachedViewportRect = null;
        this.cachedContainerRect = null;
        
        this.createDOM();
        installVmeLanguageObserver(this.backdrop);
        this.setupShortcuts();
    }
    
    createDOM() {
        // Overlay backdrop container
        this.backdrop = document.createElement("div");
        this.backdrop.id = "vme-backdrop";
        this.backdrop.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(8, 10, 14, 0.9); backdrop-filter: blur(8px);
            z-index: 999999; display: none; align-items: center; justify-content: center;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: #e6edf3; user-select: none;
        `;
        
        // Main window
        this.window = document.createElement("div");
        this.window.style.cssText = `
            width: 95vw; height: 92vh; background: #16191f; border: 1px solid #30363d;
            border-radius: 10px; box-shadow: 0 20px 60px rgba(0,0,0,0.9);
            display: flex; flex-direction: column; overflow: hidden;
        `;
        this.backdrop.appendChild(this.window);
        
        // 1. Header Bar
        this.header = document.createElement("div");
        this.header.style.cssText = `
            height: 48px; background: #1b1f27; border-bottom: 1px solid #30363d;
            display: flex; align-items: center; justify-content: space-between;
            padding: 0 16px; flex-shrink: 0;
        `;
        
        this.headerLeft = document.createElement("div");
        this.headerLeft.style.cssText = "display: flex; align-items: center; gap: 14px;";
        
        const titleSpan = document.createElement("span");
        titleSpan.style.cssText = "font-size: 16px; font-weight: 600; color: #58a6ff; display: flex; align-items: center; gap: 6px;";
        titleSpan.innerHTML = `🎬 视频遮罩修复编辑器 <span style="font-size: 12px; color: #8b949e; font-weight: normal;">(Video Mask Editor)</span>`;
        this.headerLeft.appendChild(titleSpan);
        
        this.headerInfo = document.createElement("span");
        this.headerInfo.style.cssText = "font-size: 13px; color: #8b949e;";
        this.headerInfo.textContent = "准备就绪";
        this.headerLeft.appendChild(this.headerInfo);
        
        this.statusBadge = document.createElement("span");
        this.statusBadge.style.cssText = "display: none; padding: 3px 8px; border-radius: 4px; font-size: 12px; font-weight: 500;";
        this.headerLeft.appendChild(this.statusBadge);
        
        this.headerRight = document.createElement("div");
        this.headerRight.style.cssText = "display: flex; align-items: center; gap: 10px;";
        
        // "Continue" button (green, prominent when paused)
        this.btnContinue = document.createElement("button");
        this.btnContinue.id = "vme-btn-continue";
        this.btnContinue.style.cssText = `
            background: #238636; color: #fff; border: 1px solid rgba(240,246,252,0.1);
            padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600;
            cursor: pointer; display: flex; align-items: center; gap: 6px;
            transition: background 0.15s;
        `;
        this.btnContinue.innerHTML = `▶️ 保存并继续运行`;
        this.btnContinue.onclick = () => this.onSaveAndContinue();
        
        // "Save Edits" button
        this.btnSave = document.createElement("button");
        this.btnSave.style.cssText = `
            background: #1f6feb; color: #fff; border: 1px solid rgba(240,246,252,0.1);
            padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 500;
            cursor: pointer; display: flex; align-items: center; gap: 6px;
        `;
        this.btnSave.innerHTML = `💾 保存编辑`;
        this.btnSave.onclick = () => this.saveCurrentFrameMask(true);
        
        // Close button
        this.btnClose = document.createElement("button");
        this.btnClose.style.cssText = `
            background: #21262d; color: #c9d1d9; border: 1px solid #30363d;
            padding: 6px 12px; border-radius: 6px; font-size: 13px; cursor: pointer;
        `;
        this.btnClose.innerHTML = `✖ 关闭`;
        this.btnClose.onclick = () => this.close();
        
        this.headerRight.appendChild(this.btnContinue);
        this.headerRight.appendChild(this.btnSave);
        this.headerRight.appendChild(this.btnClose);
        this.header.appendChild(this.headerLeft);
        this.header.appendChild(this.headerRight);
        this.window.appendChild(this.header);
        
        // 2. Middle Body: Left Toolbar + Center Canvas
        this.body = document.createElement("div");
        this.body.style.cssText = "display: flex; flex: 1; overflow: hidden; position: relative;";
        this.window.appendChild(this.body);
        
        // Center Canvas Viewport (CREATED BEFORE TOOLBAR TO PREVENT NULL REFS)
        this.viewport = document.createElement("div");
        this.viewport.style.cssText = `
            flex: 1; background: #0b0d11; position: relative; overflow: hidden; cursor: crosshair;
        `;
        
        // Canvas Container (for pan & zoom)
        this.canvasContainer = document.createElement("div");
        this.canvasContainer.style.cssText = `
            position: absolute; top: 0; left: 0; transform-origin: 0 0;
            box-shadow: 0 0 30px rgba(0,0,0,0.8);
        `;
        this.viewport.appendChild(this.canvasContainer);
        
        // Bottom canvas: video frame image
        this.videoCanvas = document.createElement("canvas");
        this.videoCanvas.style.cssText = "position: absolute; top: 0; left: 0;";
        this.canvasContainer.appendChild(this.videoCanvas);
        this.videoCtx = this.videoCanvas.getContext("2d");
        
        // Top canvas: mask (editable, kept GPU-accelerated)
        this.maskCanvas = document.createElement("canvas");
        this.maskCanvas.style.cssText = "position: absolute; top: 0; left: 0;";
        this.canvasContainer.appendChild(this.maskCanvas);
        this.maskCtx = this.maskCanvas.getContext("2d");

        this.maskDisplayCanvas = document.createElement("canvas");
        this.maskDisplayCanvas.style.cssText = "position: absolute; top: 0; left: 0; pointer-events: none;";
        this.canvasContainer.appendChild(this.maskDisplayCanvas);
        this.maskDisplayCtx = this.maskDisplayCanvas.getContext("2d");
        
        // Cursor preview overlay
        this.cursorCircle = document.createElement("div");
        this.cursorCircle.style.cssText = `
            position: absolute; top: 0; left: 0; border: 1.5px solid #fff; border-radius: 50%;
            pointer-events: none; transform: translate(-50%, -50%); display: none;
            box-shadow: 0 0 2px #000; z-index: 100; will-change: transform;
        `;
        this.viewport.appendChild(this.cursorCircle);

        // Shown while changing brush size with Alt + right-drag.
        this.brushSizeIndicator = document.createElement("div");
        this.brushSizeIndicator.style.cssText = `
            position: absolute; display: none; pointer-events: none; z-index: 101;
            transform: translate(14px, 14px); padding: 4px 8px; border-radius: 4px;
            background: rgba(13, 17, 23, 0.9); border: 1px solid #58a6ff;
            color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap;
        `;
        this.viewport.appendChild(this.brushSizeIndicator);
        
        // Floating move offset badge
        this.moveBadge = document.createElement("div");
        this.moveBadge.style.cssText = `
            position: absolute; top: 16px; left: 50%; transform: translateX(-50%);
            background: rgba(31, 111, 235, 0.9); color: #fff; padding: 4px 12px;
            border-radius: 20px; font-size: 13px; font-weight: 500; display: none;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5); pointer-events: none; z-index: 100;
        `;
        this.viewport.appendChild(this.moveBadge);
        
        // Left Toolbar
        this.toolbar = document.createElement("div");
        this.toolbar.style.cssText = `
            width: 200px; background: #1b1f27; border-right: 1px solid #30363d;
            padding: 12px; display: flex; flex-direction: column; gap: 12px;
            overflow-y: auto; flex-shrink: 0; font-size: 12px;
        `;
        this.body.appendChild(this.toolbar);
        this.body.appendChild(this.viewport);
        
        this.buildToolbar();
        this.setupCanvasEvents();
        
        // 3. Bottom Timeline & Transport Bar
        this.bottomBar = document.createElement("div");
        this.bottomBar.style.cssText = `
            height: 122px; background: #1b1f27; border-top: 1px solid #30363d;
            padding: 8px 16px; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0;
        `;
        this.window.appendChild(this.bottomBar);
        
        this.buildTimeline();
        document.body.appendChild(this.backdrop);
    }
    
    buildToolbar() {
        const createToolBtn = (id, icon, label, shortcut) => {
            const btn = document.createElement("button");
            btn.dataset.tool = id;
            btn.style.cssText = `
                width: 100%; height: 32px; background: #21262d; color: #c9d1d9;
                border: 1px solid #30363d; border-radius: 6px; font-size: 12px;
                display: flex; align-items: center; justify-content: space-between;
                padding: 0 10px; cursor: pointer; transition: all 0.15s;
            `;
            btn.innerHTML = `<span>${icon} ${label}</span><kbd style="background:#16191f;padding:1px 4px;border-radius:3px;font-size:10px;color:#8b949e;">${shortcut}</kbd>`;
            btn.onclick = () => this.setTool(id);
            return btn;
        };
        
        // Tool group
        const toolGroup = document.createElement("div");
        toolGroup.style.cssText = "display: flex; flex-direction: column; gap: 6px;";
        toolGroup.innerHTML = `<div style="font-weight: 600; color: #8b949e; margin-bottom: 2px;">修补工具</div>`;
        
        this.btnBrush = createToolBtn("brush", "🖌️", "画笔 (涂抹)", "B / X");
        this.btnEraser = createToolBtn("eraser", "🧹", "橡皮擦 (擦除)", "E / X");
        this.btnWand = createToolBtn("wand", "🪄", "魔棒选择", "W");
        this.btnMove = createToolBtn("move", "✥", "拖动遮罩", "M");
        this.btnPan = createToolBtn("pan", "✋", "画布平移", "H");
        
        toolGroup.appendChild(this.btnBrush);
        toolGroup.appendChild(this.btnEraser);
        toolGroup.appendChild(this.btnWand);
        toolGroup.appendChild(this.btnMove);
        toolGroup.appendChild(this.btnPan);
        this.toolbar.appendChild(toolGroup);
        
        // Frame Clone & Repair actions
        const actionGroup = document.createElement("div");
        actionGroup.style.cssText = "display: flex; flex-direction: column; gap: 6px;";
        actionGroup.innerHTML = `<div style="font-weight: 600; color: #8b949e; margin-bottom: 2px;">帧克隆与操作</div>`;
        
        const createActionBtn = (icon, label, shortcut, onClick, color="#21262d") => {
            const btn = document.createElement("button");
            btn.style.cssText = `
                width: 100%; height: 30px; background: ${color}; color: #c9d1d9;
                border: 1px solid #30363d; border-radius: 6px; font-size: 12px;
                display: flex; align-items: center; justify-content: space-between;
                padding: 0 10px; cursor: pointer;
            `;
            btn.innerHTML = `<span>${icon} ${label}</span><kbd style="background:#16191f;padding:1px 4px;border-radius:3px;font-size:10px;color:#8b949e;">${shortcut}</kbd>`;
            btn.onclick = onClick;
            return btn;
        };
        
        const btnCopyPrev = createActionBtn("📋", "继承上一帧", "P", () => this.copyPrevFrame());
        const btnCopyNext = createActionBtn("📋", "继承下一帧", "N", () => this.copyNextFrame());
        const btnSmooth = createActionBtn("🔄", "平滑/羽化", "S", () => this.smoothCurrentMask());
        const btnClear = createActionBtn("🗑️", "清空当前帧", "Del", () => this.clearCurrentMask());
        const btnReset = createActionBtn("🔁", "重置当前帧", "R", () => this.resetCurrentFrame(), "#2d2020");
        const btnResetAll = createActionBtn("⚠️", "重置所有帧", "全部", () => this.resetAllFrames(), "#3d1818");
        btnResetAll.style.borderColor = "#da3633";
        btnResetAll.style.color = "#f85149";
        
        actionGroup.appendChild(btnCopyPrev);
        actionGroup.appendChild(btnCopyNext);
        actionGroup.appendChild(btnSmooth);
        actionGroup.appendChild(btnClear);
        actionGroup.appendChild(btnReset);
        actionGroup.appendChild(btnResetAll);
        this.toolbar.appendChild(actionGroup);

        // Permanent mask cache browser
        const cacheGroup = document.createElement("div");
        cacheGroup.style.cssText = "display: flex; flex-direction: column; gap: 6px;";
        cacheGroup.innerHTML = `<div style="font-weight: 600; color: #8b949e; margin-bottom: 2px;">永久遮罩缓存</div>`;
        const btnManageCaches = createActionBtn("🗃️", "管理已保存遮罩", "", () => this.openMaskCacheDialog(), "#1d2b3a");
        btnManageCaches.style.borderColor = "#1f6feb";
        cacheGroup.appendChild(btnManageCaches);
        this.toolbar.appendChild(cacheGroup);
        
        // Tool settings
        const settingsGroup = document.createElement("div");
        settingsGroup.style.cssText = "display: flex; flex-direction: column; gap: 8px;";
        settingsGroup.innerHTML = `<div style="font-weight: 600; color: #8b949e;">参数设置</div>`;
        
        // Brush size slider
        const sizeRow = document.createElement("div");
        sizeRow.innerHTML = `
            <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
                <span>画笔大小:</span><span id="vme-size-val">${this.brushSize}px</span>
            </div>
            <input type="range" id="vme-size-slider" min="2" max="150" value="${this.brushSize}" style="width:100%;">
        `;
        settingsGroup.appendChild(sizeRow);
        
        const wandRow = document.createElement("div");
        wandRow.style.cssText = "display: flex; flex-direction: column; gap: 5px; padding: 7px; background: #16191f; border-radius: 5px;";
        wandRow.innerHTML = `
            <div style="font-weight:600;color:#8b949e;">魔棒参数</div>
            <div style="display:flex;justify-content:space-between;"><span>容差</span><span id="vme-wand-tolerance-val">${this.wandTolerance}</span></div>
            <input type="range" id="vme-wand-tolerance" min="0" max="128" value="${this.wandTolerance}">
            <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" id="vme-wand-contiguous" checked> 仅连续区域</label>
            <select id="vme-wand-operation" style="height:26px;background:#21262d;color:#c9d1d9;border:1px solid #30363d;border-radius:4px;">
                <option value="add">添加到遮罩</option>
                <option value="erase">从遮罩删除</option>
            </select>
        `;
        settingsGroup.appendChild(wandRow);
        
        // Mask color controls
        const colorRow = document.createElement("div");
        colorRow.innerHTML = `
            <button id="vme-color-toggle" type="button" style="width:100%;height:28px;background:#21262d;color:#c9d1d9;border:1px solid #30363d;border-radius:4px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:0 8px;">
                <span>更改颜色</span><span id="vme-color-preview" style="width:16px;height:16px;border-radius:50%;background:${this.maskColor};border:1px solid #8b949e;"></span>
            </button>
            <div id="vme-color-controls" style="display:none;flex-direction:column;gap:6px;padding:7px;background:#16191f;border-radius:5px;margin-top:5px;">
                <label style="display:flex;justify-content:space-between;">颜色明度 <span id="vme-brightness-value">${this.maskBrightness}%</span></label>
                <input type="range" class="vme-color-slider" id="vme-brightness-slider" min="0" max="100" value="${this.maskBrightness}" style="--slider-track:linear-gradient(to right,#000,hsl(${this.maskHue},100%,50%) 50%,#fff);">
                <label style="display:flex;justify-content:space-between;">颜色 <span id="vme-hue-value">${this.maskHue}°</span></label>
                <input type="range" class="vme-color-slider" id="vme-hue-slider" min="0" max="360" value="${this.maskHue}" style="--slider-track:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);">
            </div>
            <style>
                .vme-color-slider { -webkit-appearance:none; appearance:none; width:100%; height:18px; margin:0; background:transparent; cursor:pointer; }
                .vme-color-slider::-webkit-slider-runnable-track { height:8px; border-radius:5px; background:var(--slider-track); }
                .vme-color-slider::-webkit-slider-thumb { -webkit-appearance:none; width:14px; height:14px; margin-top:-3px; border:2px solid #fff; border-radius:50%; background:#30363d; box-shadow:0 0 2px #000; }
                .vme-color-slider::-moz-range-track { height:8px; border-radius:5px; background:var(--slider-track); }
                .vme-color-slider::-moz-range-thumb { width:10px; height:10px; border:2px solid #fff; border-radius:50%; background:#30363d; box-shadow:0 0 2px #000; }
            </style>
        `;
        settingsGroup.appendChild(colorRow);

        // Opacity remains below the color controls.
        const opacityRow = document.createElement("div");
        opacityRow.innerHTML = `
            <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
                <span>遮罩透明度:</span><span id="vme-opacity-val">${Math.round(this.maskOpacity * 100)}%</span>
            </div>
            <input type="range" id="vme-opacity-slider" min="10" max="100" value="${Math.round(this.maskOpacity * 100)}" style="width:100%;">
        `;
        settingsGroup.appendChild(opacityRow);
        
        // View mode selector
        const viewRow = document.createElement("div");
        viewRow.innerHTML = `<div style="margin-bottom: 4px;">视窗模式:</div>`;
        const viewSelect = document.createElement("select");
        viewSelect.style.cssText = "width: 100%; height: 26px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px;";
        viewSelect.innerHTML = `
            <option value="overlay">重叠模式 (Overlay)</option>
            <option value="mask">纯遮罩 (Mask Only)</option>
            <option value="video">纯原视频 (Video Only)</option>
        `;
        viewSelect.onchange = (e) => {
            this.viewMode = e.target.value;
            this.scheduleRender(true);
        };
        viewRow.appendChild(viewSelect);
        settingsGroup.appendChild(viewRow);
        
        // Zoom controls
        const zoomRow = document.createElement("div");
        zoomRow.style.cssText = "display: flex; gap: 6px; margin-top: 4px;";
        const btnFit = document.createElement("button");
        btnFit.style.cssText = "flex: 1; height: 26px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; cursor: pointer;";
        btnFit.textContent = "适应画布";
        btnFit.onclick = () => this.fitToScreen();
        const btn100 = document.createElement("button");
        btn100.style.cssText = "flex: 1; height: 26px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; cursor: pointer;";
        btn100.textContent = "100%";
        btn100.onclick = () => {
            this.zoom = 1.0;
            this.panX = (this.viewport.clientWidth - this.width) / 2;
            this.panY = (this.viewport.clientHeight - this.height) / 2;
            this.updateTransform();
        };
        zoomRow.appendChild(btnFit);
        zoomRow.appendChild(btn100);
        settingsGroup.appendChild(zoomRow);
        
        this.toolbar.appendChild(settingsGroup);
        
        // Slider listeners
        this.sizeSlider = sizeRow.querySelector("#vme-size-slider");
        this.sizeValueLabel = sizeRow.querySelector("#vme-size-val");
        this.sizeSlider.oninput = (e) => this.setBrushSize(parseInt(e.target.value));
        
        opacityRow.querySelector("#vme-opacity-slider").oninput = (e) => {
            const v = parseInt(e.target.value);
            this.maskOpacity = v / 100.0;
            opacityRow.querySelector("#vme-opacity-val").textContent = `${v}%`;
            if (this.maskDisplayCanvas && this.viewMode === "overlay") {
                this.maskDisplayCanvas.style.opacity = this.maskOpacity.toString();
            } else {
                this.scheduleRender(false);
            }
        };

        const colorControls = colorRow.querySelector("#vme-color-controls");
        colorRow.querySelector("#vme-color-toggle").onclick = () => {
            colorControls.style.display = colorControls.style.display === "none" ? "flex" : "none";
        };
        const updateMaskColor = () => {
            this.maskColor = `hsl(${this.maskHue}, 100%, ${this.maskBrightness}%)`;
            colorRow.querySelector("#vme-color-preview").style.background = this.maskColor;
            colorRow.querySelector("#vme-brightness-slider").style.setProperty(
                "--slider-track",
                `linear-gradient(to right, #000, hsl(${this.maskHue}, 100%, 50%) 50%, #fff)`
            );
            this.scheduleRender(true);
        };
        colorRow.querySelector("#vme-brightness-slider").oninput = (e) => {
            this.maskBrightness = parseInt(e.target.value);
            colorRow.querySelector("#vme-brightness-value").textContent = `${this.maskBrightness}%`;
            updateMaskColor();
        };
        colorRow.querySelector("#vme-hue-slider").oninput = (e) => {
            this.maskHue = parseInt(e.target.value);
            colorRow.querySelector("#vme-hue-value").textContent = `${this.maskHue}°`;
            updateMaskColor();
        };

        wandRow.querySelector("#vme-wand-tolerance").oninput = (e) => {
            this.wandTolerance = parseInt(e.target.value);
            wandRow.querySelector("#vme-wand-tolerance-val").textContent = this.wandTolerance.toString();
        };
        wandRow.querySelector("#vme-wand-contiguous").onchange = (e) => this.wandContiguous = e.target.checked;
        wandRow.querySelector("#vme-wand-operation").onchange = (e) => this.wandOperation = e.target.value;
        
        this.setTool("brush");
    }
    
    setTool(tool) {
        this.currentTool = tool;
        const btns = [this.btnBrush, this.btnEraser, this.btnWand, this.btnMove, this.btnPan];
        btns.forEach(b => {
            if (!b) return;
            if (b.dataset && b.dataset.tool === tool) {
                b.style.background = "#1f6feb";
                b.style.color = "#fff";
                b.style.borderColor = "#58a6ff";
            } else {
                b.style.background = "#21262d";
                b.style.color = "#c9d1d9";
                b.style.borderColor = "#30363d";
            }
        });
        
        if (this.viewport) {
            if (tool === "pan") {
                this.viewport.style.cursor = "grab";
            } else if (tool === "move") {
                this.viewport.style.cursor = "move";
            } else {
                this.viewport.style.cursor = "crosshair";
            }
        }
        this.updateCursorCircle();
    }

    async openMaskCacheDialog() {
        if (!this.backdrop) return;

        const overlay = document.createElement("div");
        overlay.style.cssText = `
            position:absolute; inset:0; z-index:1000; display:flex; align-items:center;
            justify-content:center; background:rgba(0,0,0,0.62);
        `;
        const panel = document.createElement("div");
        panel.style.cssText = `
            width:min(680px, 90vw); max-height:75vh; display:flex; flex-direction:column;
            background:#16191f; border:1px solid #30363d; border-radius:8px;
            box-shadow:0 18px 50px rgba(0,0,0,.7); overflow:hidden;
        `;
        const title = document.createElement("div");
        title.style.cssText = "padding:10px 16px;border-bottom:1px solid #30363d;display:flex;align-items:center;justify-content:space-between;gap:12px;color:#e6edf3;";
        const titleText = document.createElement("span");
        titleText.style.cssText = "font-size:15px;font-weight:600;";
        titleText.textContent = "🗃️ 已保存遮罩缓存";
        const clearButton = document.createElement("button");
        clearButton.textContent = "清空未锁定";
        clearButton.title = "清空所有未锁定的遮罩缓存，锁定项目会保留";
        clearButton.style.cssText = "background:#3d1818;color:#f85149;border:1px solid #da3633;border-radius:5px;padding:5px 10px;cursor:pointer;white-space:nowrap;";
        title.append(titleText, clearButton);
        const content = document.createElement("div");
        content.style.cssText = "padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;";
        const footer = document.createElement("div");
        footer.style.cssText = "padding:10px 16px;border-top:1px solid #30363d;display:flex;justify-content:flex-end;gap:8px;";
        const snapshotButton = document.createElement("button");
        snapshotButton.textContent = "另存为独立缓存";
        snapshotButton.style.cssText = "background:#1f6feb;color:#fff;border:0;border-radius:5px;padding:5px 12px;cursor:pointer;";
        const closeButton = document.createElement("button");
        closeButton.textContent = "关闭";
        closeButton.style.cssText = "background:#21262d;color:#c9d1d9;border:1px solid #30363d;border-radius:5px;padding:5px 14px;cursor:pointer;";
        closeButton.onclick = () => overlay.remove();
        footer.append(snapshotButton, closeButton);
        panel.append(title, content, footer);
        overlay.appendChild(panel);
        this.backdrop.appendChild(overlay);

        const showError = (message) => {
            content.replaceChildren();
            const error = document.createElement("div");
            error.style.color = "#f85149";
            error.textContent = `无法读取遮罩缓存：${message}`;
            content.appendChild(error);
        };

        const refresh = async () => {
            content.replaceChildren();
            const loading = document.createElement("div");
            loading.style.color = "#8b949e";
            loading.textContent = "正在读取永久遮罩缓存…";
            content.appendChild(loading);
            try {
                const response = await fetch(getApiURL("/video_mask_editor/mask_caches"));
                const data = await response.json();
                if (!data.success) throw new Error(data.error || "请求失败");

                content.replaceChildren();
                const hint = document.createElement("div");
                hint.style.cssText = "font-size:11px;color:#8b949e;line-height:1.45;";
                hint.textContent = `保存位置：${data.cache_root}。应用会覆盖当前视频中同索引、已保存的遮罩帧。`;
                content.appendChild(hint);
                if (!data.caches.length) {
                    const empty = document.createElement("div");
                    empty.style.cssText = "padding:20px 0;text-align:center;color:#8b949e;";
                    empty.textContent = "还没有已保存的遮罩缓存。编辑任意帧后会自动创建。";
                    content.appendChild(empty);
                    return;
                }

                data.caches.forEach((cache) => {
                    const row = document.createElement("div");
                    row.style.cssText = "display:flex;align-items:center;gap:10px;padding:10px;background:#1b1f27;border:1px solid #30363d;border-radius:6px;";
                    const details = document.createElement("div");
                    details.style.cssText = "flex:1;min-width:0;";
                    const nameRow = document.createElement("div");
                    nameRow.style.cssText = "display:flex;align-items:center;gap:6px;min-width:0;";
                    const name = document.createElement("div");
                    name.style.cssText = "flex:0 1 auto;min-width:0;font-weight:600;color:#e6edf3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
                    name.textContent = cache.label || `${cache.is_snapshot ? "独立快照" : "视频缓存"} ${String(cache.video_hash).slice(0, 16)}`;
                    const lockLabel = document.createElement("label");
                    lockLabel.style.cssText = "display:inline-flex;align-items:center;gap:3px;flex:none;color:#c9d1d9;font-size:12px;cursor:pointer;";
                    const lockToggle = document.createElement("input");
                    lockToggle.type = "checkbox";
                    lockToggle.checked = Boolean(cache.locked);
                    lockToggle.style.cssText = "margin:0;accent-color:#d29922;cursor:pointer;";
                    const lockIcon = document.createElement("span");
                    lockIcon.textContent = cache.locked ? "🔒" : "🔓";
                    lockLabel.title = cache.locked ? "已锁定，批量清空时会保留" : "锁定后，批量清空时会保留此遮罩";
                    lockLabel.append(lockToggle, lockIcon);
                    lockToggle.onchange = async () => {
                        lockToggle.disabled = true;
                        try {
                            const response = await fetch(getApiURL("/video_mask_editor/set_mask_cache_lock"), {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ cache_id: cache.id, locked: lockToggle.checked })
                            });
                            const result = await response.json();
                            if (!result.success) throw new Error(result.error || "更新锁定状态失败");
                            cache.locked = lockToggle.checked;
                            lockIcon.textContent = cache.locked ? "🔒" : "🔓";
                            await refresh();
                        } catch (error) {
                            lockToggle.checked = Boolean(cache.locked);
                            lockToggle.disabled = false;
                            alert(`更新遮罩锁定状态失败：${error.message}`);
                        }
                    };
                    nameRow.append(name, lockLabel);
                    const meta = document.createElement("div");
                    meta.style.cssText = "font-size:11px;color:#8b949e;margin-top:3px;";
                    const size = cache.width && cache.height ? `${cache.width}×${cache.height}` : "未知分辨率";
                    const time = cache.updated_at ? new Date(cache.updated_at * 1000).toLocaleString() : "未知时间";
                    const sourceNode = cache.source_node_id ? `节点 ${cache.source_node_id} · ` : "";
                    meta.textContent = `${sourceNode}${cache.edited_count} 个已编辑帧 · ${size} · ${time}`;
                    details.append(nameRow, meta);

                    const apply = document.createElement("button");
                    apply.textContent = "应用到当前";
                    apply.style.cssText = "background:#1f6feb;color:#fff;border:0;border-radius:4px;padding:5px 8px;cursor:pointer;white-space:nowrap;";
                    apply.onclick = async () => {
                        if (!confirm(`应用此缓存的 ${cache.edited_count} 个遮罩帧到当前视频？当前同帧遮罩会被覆盖。`)) return;
                        apply.disabled = true;
                        apply.textContent = "应用中…";
                        try {
                            const response = await fetch(getApiURL("/video_mask_editor/apply_mask_cache"), {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ node_id: this.nodeId, cache_id: cache.id })
                            });
                            const result = await response.json();
                            if (!result.success) throw new Error(result.error || "应用失败");
                            this.editedIndices = new Set(result.edited_indices || []);
                            this.clearBitmapMap(this.maskCanvasCache);
                            this.clearBitmapMap(this.scrubMaskCache);
                            this.updateTrackStrip(true);
                            await this.loadCurrentFrame();
                            this.loadScrubPack(this.sessionLoadToken);
                            alert(`已应用 ${result.applied_frames.length} 个遮罩帧。`);
                            overlay.remove();
                        } catch (error) {
                            alert(`应用缓存失败：${error.message}`);
                            apply.disabled = false;
                            apply.textContent = "应用到当前";
                        }
                    };

                    const remove = document.createElement("button");
                    remove.textContent = "删除";
                    remove.style.cssText = "background:#3d1818;color:#f85149;border:1px solid #da3633;border-radius:4px;padding:5px 8px;cursor:pointer;";
                    remove.onclick = async () => {
                        if (!confirm("确定永久删除这个遮罩缓存吗？此操作无法撤销。")) return;
                        try {
                            const response = await fetch(getApiURL("/video_mask_editor/delete_mask_cache"), {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ cache_id: cache.id })
                            });
                            const result = await response.json();
                            if (!result.success) throw new Error(result.error || "删除失败");
                            await refresh();
                        } catch (error) {
                            alert(`删除缓存失败：${error.message}`);
                        }
                    };
                    row.append(details, apply, remove);
                    content.appendChild(row);
                });
            } catch (error) {
                showError(error.message);
            }
        };
        clearButton.onclick = async () => {
            if (!confirm("确定清空所有未锁定的遮罩缓存吗？已锁定的遮罩会保留，此操作不可撤销。")) return;
            clearButton.disabled = true;
            clearButton.textContent = "清空中…";
            try {
                const response = await fetch(getApiURL("/video_mask_editor/clear_unlocked_mask_caches"), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({})
                });
                const result = await response.json();
                if (!result.success) throw new Error(result.error || "清空失败");
                if ((result.cleared_active_node_ids || []).includes(String(this.nodeId))) {
                    this.editedIndices = new Set();
                    this.clearBitmapMap(this.maskCanvasCache);
                    this.clearBitmapMap(this.scrubMaskCache);
                    this.updateTrackStrip(true);
                    await this.loadCurrentFrame();
                    this.loadScrubPack(this.sessionLoadToken);
                }
                alert(`已清空 ${result.deleted_count} 个遮罩缓存，保留 ${result.locked_count} 个已锁定缓存。`);
                await refresh();
            } catch (error) {
                alert(`清空遮罩缓存失败：${error.message}`);
            } finally {
                clearButton.disabled = false;
                clearButton.textContent = "清空未锁定";
            }
        };
        snapshotButton.onclick = async () => {
            const label = prompt("为这个独立遮罩缓存命名（可留空）", "");
            if (label === null) return;
            snapshotButton.disabled = true;
            snapshotButton.textContent = "保存中…";
            try {
                const response = await fetch(getApiURL("/video_mask_editor/save_mask_snapshot"), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ node_id: this.nodeId, label })
                });
                const result = await response.json();
                if (!result.success) throw new Error(result.error || "保存失败");
                await refresh();
            } catch (error) {
                alert(`保存独立缓存失败：${error.message}`);
            } finally {
                snapshotButton.disabled = false;
                snapshotButton.textContent = "另存为独立缓存";
            }
        };
        await refresh();
    }
    
    buildTimeline() {
        const ctrlRow = document.createElement("div");
        ctrlRow.style.cssText = "display: flex; align-items: center; justify-content: space-between;";
        
        const playGroup = document.createElement("div");
        playGroup.style.cssText = "display: flex; align-items: center; gap: 8px;";
        
        this.btnPlay = document.createElement("button");
        this.btnPlay.style.cssText = `
            width: 32px; height: 32px; background: #21262d; color: #fff;
            border: 1px solid #30363d; border-radius: 6px; font-size: 14px;
            display: flex; align-items: center; justify-content: center; cursor: pointer;
        `;
        this.btnPlay.innerHTML = "▶";
        this.btnPlay.onclick = () => this.togglePlay();
        
        const btnStepPrev = document.createElement("button");
        btnStepPrev.style.cssText = "width: 28px; height: 28px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; cursor: pointer;";
        btnStepPrev.innerHTML = "◀";
        btnStepPrev.title = "上一帧 (左箭头)";
        btnStepPrev.onclick = () => this.stepFrame(-1);
        
        const btnStepNext = document.createElement("button");
        btnStepNext.style.cssText = "width: 28px; height: 28px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; cursor: pointer;";
        btnStepNext.innerHTML = "▶";
        btnStepNext.title = "下一帧 (右箭头)";
        btnStepNext.onclick = () => this.stepFrame(1);
        
        // FPS selector
        const fpsSelect = document.createElement("select");
        fpsSelect.style.cssText = "height: 28px; background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; font-size: 12px;";
        [8, 12, 16, 24, 30].forEach(fps => {
            const opt = document.createElement("option");
            opt.value = fps;
            opt.textContent = `${fps} FPS`;
            if (fps === this.playFps) opt.selected = true;
            fpsSelect.appendChild(opt);
        });
        fpsSelect.onchange = (e) => {
            this.playFps = parseInt(e.target.value);
            if (this.isPlaying) {
                this.stopPlay();
                this.startPlay();
            }
        };
        
        playGroup.appendChild(this.btnPlay);
        playGroup.appendChild(btnStepPrev);
        playGroup.appendChild(btnStepNext);
        playGroup.appendChild(fpsSelect);
        
        // Center: Frame indicator
        this.frameIndicator = document.createElement("div");
        this.frameIndicator.style.cssText = "font-size: 13px; font-weight: 600; color: #58a6ff;";
        this.frameIndicator.textContent = "帧 1 / 1";

        const selectionGroup = document.createElement("div");
        selectionGroup.style.cssText = "display:flex;align-items:center;gap:8px;font-size:12px;";
        this.selectionBadge = document.createElement("span");
        this.selectionBadge.style.cssText = "color:#d2a8ff;min-width:70px;text-align:center;";
        this.selectionBadge.textContent = "已选 1 帧";
        const batchLabel = document.createElement("label");
        batchLabel.style.cssText = "display:flex;align-items:center;gap:5px;cursor:pointer;color:#c9d1d9;";
        this.batchCheckbox = document.createElement("input");
        this.batchCheckbox.type = "checkbox";
        this.batchCheckbox.onchange = (e) => this.applyToSelection = e.target.checked;
        batchLabel.appendChild(this.batchCheckbox);
        batchLabel.appendChild(document.createTextNode("应用到选中帧"));
        const selectFlickers = document.createElement("button");
        selectFlickers.style.cssText = "background:#21262d;color:#f85149;border:1px solid #da3633;border-radius:4px;padding:3px 7px;cursor:pointer;";
        selectFlickers.textContent = "选择异常帧";
        selectFlickers.onclick = () => {
            if (!this.flickerIndices.length) return;
            this.selectedFrames = new Set(this.flickerIndices);
            this.selectionAnchor = this.flickerIndices[0];
            this.updateTrackStrip();
        };
        selectionGroup.appendChild(this.selectionBadge);
        selectionGroup.appendChild(batchLabel);
        selectionGroup.appendChild(selectFlickers);
        
        // Right: Flicker jump alerts
        const flickerGroup = document.createElement("div");
        flickerGroup.style.cssText = "display: flex; align-items: center; gap: 8px;";
        
        this.flickerBadge = document.createElement("span");
        this.flickerBadge.style.cssText = `
            display: none; background: rgba(218, 54, 51, 0.2); color: #f85149;
            border: 1px solid #da3633; padding: 2px 8px; border-radius: 4px; font-size: 12px;
        `;
        
        this.btnNextFlicker = document.createElement("button");
        this.btnNextFlicker.style.cssText = `
            display: none; background: #21262d; color: #f85149; border: 1px solid #da3633;
            padding: 4px 10px; border-radius: 4px; font-size: 12px; cursor: pointer;
        `;
        this.btnNextFlicker.innerHTML = "⚠️ 下一处闪烁帧";
        this.btnNextFlicker.onclick = () => this.jumpNextFlicker();
        
        flickerGroup.appendChild(this.flickerBadge);
        flickerGroup.appendChild(this.btnNextFlicker);
        
        ctrlRow.appendChild(playGroup);
        ctrlRow.appendChild(this.frameIndicator);
        ctrlRow.appendChild(selectionGroup);
        ctrlRow.appendChild(flickerGroup);
        this.bottomBar.appendChild(ctrlRow);
        
        // Slider scrubber
        this.scrubber = document.createElement("input");
        this.scrubber.type = "range";
        this.scrubber.min = "0";
        this.scrubber.max = "0";
        this.scrubber.value = "0";
        this.scrubber.style.cssText = "width: 100%; height: 6px; cursor: pointer; margin: 4px 0;";
        this.scrubber.oninput = (e) => {
            const frame = parseInt(e.target.value);
            this.selectedFrames = new Set([frame]);
            this.selectionAnchor = frame;
            this.goToFrame(frame);
        };
        this.bottomBar.appendChild(this.scrubber);
        
        // Visual Track Strip (showing edited & flicker marks)
        this.trackContainer = document.createElement("div");
        this.trackContainer.style.cssText = `
            width: 100%; height: 26px; background: #16191f; border: 1px solid #30363d;
            border-radius: 4px; position: relative; overflow: hidden; display: flex;
        `;
        this.trackContainer.title = "单击定位｜Shift 连选｜Ctrl 增减｜按住左键拖动刷选";
        window.addEventListener("mouseup", () => this.isSelectingFrames = false);
        this.bottomBar.appendChild(this.trackContainer);
    }
    
    buildTrackStrip() {
        if (!this.trackContainer) return;
        this.trackContainer.innerHTML = "";
        this.trackCells = [];
        this.prevHighlightedFrame = -1;
        this.prevSelectedFrames = new Set();
        if (this.numFrames <= 0) return;

        const frag = document.createDocumentFragment();
        for (let i = 0; i < this.numFrames; i++) {
            const cell = document.createElement("div");
            cell.dataset.frame = i;
            cell.style.cssText = `
                flex: 1; min-width: 1px; height: 100%; position: relative;
                cursor: pointer; border-right: 1px solid rgba(255,255,255,0.04);
            `;
            const dot = document.createElement("div");
            dot.style.cssText = `
                position: absolute; bottom: 2px; left: 50%; transform: translateX(-50%);
                width: 5px; height: 5px; border-radius: 50%; background: #3fb950; display: none;
            `;
            cell.appendChild(dot);

            if (this.flickerSet.has(i)) {
                const warn = document.createElement("div");
                warn.style.cssText = `
                    position: absolute; top: 1px; left: 50%; transform: translateX(-50%);
                    font-size: 10px; line-height: 1; color: #f85149;
                `;
                warn.textContent = "!";
                cell.appendChild(warn);
            }

            cell.onmousedown = (e) => this.handleTimelineSelection(i, e);
            cell.onmouseenter = (e) => {
                if (this.isSelectingFrames && (e.buttons & 1)) this.extendTimelineDrag(i);
            };
            this.trackCells.push({ cell, dot });
            frag.appendChild(cell);
        }
        this.trackContainer.appendChild(frag);
        this.updateTrackStrip(true);
    }

    styleTrackCell(i) {
        const entry = this.trackCells[i];
        if (!entry) return;
        const { cell, dot } = entry;
        const isSelected = this.selectedFrames.has(i);
        if (isSelected) cell.style.background = "rgba(163, 113, 247, 0.42)";
        else if (this.flickerSet.has(i)) cell.style.background = "rgba(218, 54, 51, 0.35)";
        else cell.style.background = "";
        dot.style.display = this.editedIndices.has(i) ? "block" : "none";
        cell.style.boxShadow = i === this.currentFrame ? "inset 0 0 0 2px #58a6ff" : "";
    }

    updateTrackStrip(full = false) {
        if (!this.trackContainer) return;
        if (this.trackCells.length !== this.numFrames) {
            this.buildTrackStrip();
            return;
        }
        if (full) {
            for (let i = 0; i < this.numFrames; i++) this.styleTrackCell(i);
        } else {
            const dirty = new Set();
            if (this.prevHighlightedFrame >= 0) dirty.add(this.prevHighlightedFrame);
            dirty.add(this.currentFrame);
            for (const f of this.prevSelectedFrames) dirty.add(f);
            for (const f of this.selectedFrames) dirty.add(f);
            for (const f of dirty) this.styleTrackCell(f);
        }
        this.prevHighlightedFrame = this.currentFrame;
        this.prevSelectedFrames = new Set(this.selectedFrames);
        if (this.selectionBadge) this.selectionBadge.textContent = `已选 ${this.selectedFrames.size} 帧`;
    }

    handleTimelineSelection(frameIdx, event) {
        event.preventDefault();
        if (event.shiftKey) {
            this.selectFrameRange(this.selectionAnchor, frameIdx, false);
        } else if (event.ctrlKey || event.metaKey) {
            if (this.selectedFrames.has(frameIdx) && this.selectedFrames.size > 1) this.selectedFrames.delete(frameIdx);
            else this.selectedFrames.add(frameIdx);
            this.selectionAnchor = frameIdx;
        } else {
            this.selectedFrames = new Set([frameIdx]);
            this.selectionAnchor = frameIdx;
            this.selectionDragStart = frameIdx;
            this.isSelectingFrames = true;
        }
        this.goToFrame(frameIdx);
    }

    extendTimelineDrag(frameIdx) {
        this.selectFrameRange(this.selectionDragStart, frameIdx, false);
    }

    selectFrameRange(a, b, additive = false) {
        if (!additive) this.selectedFrames.clear();
        const start = Math.min(a, b);
        const end = Math.max(a, b);
        for (let i = start; i <= end; i++) this.selectedFrames.add(i);
        this.updateTrackStrip();
    }
    
    setupCanvasEvents() {
        if (!this.viewport) return;
        
        // Wheel to Zoom
        this.viewport.addEventListener("wheel", (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY < 0 ? 1.15 : 0.85;
            const newZoom = Math.max(0.1, Math.min(10.0, this.zoom * zoomFactor));
            
            const rect = this.getViewportRect(true);
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            this.panX = mouseX - (mouseX - this.panX) * (newZoom / this.zoom);
            this.panY = mouseY - (mouseY - this.panY) * (newZoom / this.zoom);
            this.zoom = newZoom;
            
            this.updateTransform();
        }, { passive: false });

        window.addEventListener("resize", () => this.invalidateRectCache());
        
        // Mouse Down
        this.viewport.addEventListener("mousedown", (e) => {
            // Photoshop-style brush-size adjustment. It must be checked before
            // the existing Alt-to-pan behavior.
            if (e.altKey && e.button === 2 &&
                (this.currentTool === "brush" || this.currentTool === "eraser")) {
                e.preventDefault();
                this.isAdjustingBrushSize = true;
                this.brushSizeAdjustStartX = e.clientX;
                this.brushSizeAdjustStartValue = this.getActiveBrushSize();
                this.viewport.style.cursor = "ew-resize";
                this.showBrushSizeIndicator(e);
                return;
            }

            if (e.button === 1 || this.currentTool === "pan" || e.altKey) {
                this.isPanning = true;
                this.panStartX = e.clientX - this.panX;
                this.panStartY = e.clientY - this.panY;
                this.viewport.style.cursor = "grabbing";
                return;
            }
            
            if (e.button !== 0) return;
            if (this.isApplyingOperation) return;
            this.invalidateRectCache();
            
            const pt = this.getCanvasCoords(e);
            if (this.currentTool === "move") {
                this.maskDirtyOnCurrentFrame = true;
                this.isMovingMask = true;
                this.moveStartX = pt.x;
                this.moveStartY = pt.y;
                this.moveAccumX = 0;
                this.moveAccumY = 0;
                if (this.moveBadge) {
                    this.moveBadge.style.display = "block";
                    this.moveBadge.textContent = "位移: X: 0, Y: 0";
                }
                this.saveUndoState();
            } else if (this.currentTool === "brush" || this.currentTool === "eraser") {
                if (this.applyToSelection && !this.selectedFrames.has(this.currentFrame)) {
                    this.selectedFrames.add(this.currentFrame);
                    this.updateTrackStrip();
                }
                this.maskDirtyOnCurrentFrame = true;
                this.clearOperationCanvas();
                this.isDrawing = true;
                this.lastDrawX = pt.x;
                this.lastDrawY = pt.y;
                this.saveUndoState();
                this.drawPoint(pt.x, pt.y);
            } else if (this.currentTool === "wand") {
                if (this.applyToSelection && !this.selectedFrames.has(this.currentFrame)) {
                    this.selectedFrames.add(this.currentFrame);
                    this.updateTrackStrip();
                }
                this.maskDirtyOnCurrentFrame = true;
                this.applyMagicWand(Math.floor(pt.x), Math.floor(pt.y));
            }
        });

        // Prevent the browser's context menu from interrupting Alt + right-drag.
        this.viewport.addEventListener("contextmenu", (e) => {
            if (this.isAdjustingBrushSize || e.altKey) e.preventDefault();
        });
        
        // Mouse Move
        window.addEventListener("mousemove", (e) => {
            if (!this.backdrop || this.backdrop.style.display !== "flex") return;
            this.updateCursorPosition(e);

            if (this.isAdjustingBrushSize) {
                // One brush-size unit per two horizontal screen pixels keeps the
                // adjustment controllable at every canvas zoom level.
                const nextSize = this.brushSizeAdjustStartValue +
                    Math.round((e.clientX - this.brushSizeAdjustStartX) / 2);
                this.setBrushSize(nextSize);
                this.showBrushSizeIndicator(e);
                return;
            }
            
            if (this.isPanning) {
                this.panX = e.clientX - this.panStartX;
                this.panY = e.clientY - this.panStartY;
                this.updateTransform();
                return;
            }
            
            if (this.isMovingMask) {
                const pt = this.getCanvasCoords(e);
                const dx = Math.round(pt.x - this.moveStartX);
                const dy = Math.round(pt.y - this.moveStartY);
                this.moveAccumX = dx;
                this.moveAccumY = dy;
                if (this.moveBadge) {
                    this.moveBadge.textContent = `位移: X: ${dx > 0 ? '+' : ''}${dx}px, Y: ${dy > 0 ? '+' : ''}${dy}px`;
                }
                return;
            }
            
            if (this.isDrawing) {
                const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
                for (const ev of events) {
                    const pt = this.getCanvasCoords(ev);
                    this.drawLine(this.lastDrawX, this.lastDrawY, pt.x, pt.y);
                    this.lastDrawX = pt.x;
                    this.lastDrawY = pt.y;
                }
            }
        });
        
        // Mouse Up
        window.addEventListener("mouseup", (e) => {
            if (this.isAdjustingBrushSize) {
                this.isAdjustingBrushSize = false;
                if (this.brushSizeIndicator) this.brushSizeIndicator.style.display = "none";
                if (this.viewport) {
                    this.viewport.style.cursor = this.currentTool === "pan" ? "grab" : "crosshair";
                }
                this.updateCursorPosition(e);
                return;
            }

            if (this.isPanning) {
                this.isPanning = false;
                if (this.viewport) this.viewport.style.cursor = this.currentTool === "pan" ? "grab" : "crosshair";
            }
            
            if (this.isMovingMask) {
                this.isMovingMask = false;
                if (this.moveBadge) this.moveBadge.style.display = "none";
                if (this.moveAccumX !== 0 || this.moveAccumY !== 0) {
                    this.applyMaskTranslation(this.moveAccumX, this.moveAccumY);
                }
            }
            
            if (this.isDrawing) {
                this.isDrawing = false;
                this.finishMaskOperation(this.currentTool === "eraser" ? "erase" : "add");
            }
        });
    }
    
    invalidateRectCache() {
        this.cachedViewportRect = null;
        this.cachedContainerRect = null;
    }

    getViewportRect(force = false) {
        if (force || !this.cachedViewportRect) {
            this.cachedViewportRect = this.viewport.getBoundingClientRect();
        }
        return this.cachedViewportRect;
    }

    getCanvasCoords(e) {
        if (!this.viewport) return { x: 0, y: 0 };
        const rect = this.getViewportRect();
        return {
            x: (e.clientX - rect.left - this.panX) / this.zoom,
            y: (e.clientY - rect.top - this.panY) / this.zoom
        };
    }
    
    updateTransform() {
        if (!this.canvasContainer) return;
        this.canvasContainer.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
        this.cachedContainerRect = null;
        this.updateCursorCircle();
    }
    
    fitToScreen() {
        if (!this.width || !this.height || !this.viewport) return;
        const vWidth = Math.max(100, this.viewport.clientWidth - 60);
        const vHeight = Math.max(100, this.viewport.clientHeight - 60);
        const scale = Math.min(vWidth / this.width, vHeight / this.height);
        this.zoom = Math.max(0.05, Math.min(10.0, scale));
        this.panX = (this.viewport.clientWidth - this.width * this.zoom) / 2;
        this.panY = (this.viewport.clientHeight - this.height * this.zoom) / 2;
        this.updateTransform();
    }
    
    updateCursorPosition(e) {
        if (!this.cursorCircle || !this.viewport) return;
        const rect = this.getViewportRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right &&
            e.clientY >= rect.top && e.clientY <= rect.bottom) {
            if (this.currentTool === "brush" || this.currentTool === "eraser") {
                this.cursorCircle.style.display = "block";
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                this.cursorCircle.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
                return;
            }
        }
        this.cursorCircle.style.display = "none";
    }
    
    updateCursorCircle() {
        if (!this.cursorCircle) return;
        const radius = (this.currentTool === "brush" ? this.brushSize : this.eraserSize) * this.zoom;
        this.cursorCircle.style.width = `${radius * 2}px`;
        this.cursorCircle.style.height = `${radius * 2}px`;
    }

    getActiveBrushSize() {
        return this.currentTool === "eraser" ? this.eraserSize : this.brushSize;
    }

    setBrushSize(size) {
        const min = this.sizeSlider ? parseInt(this.sizeSlider.min) : 2;
        const max = this.sizeSlider ? parseInt(this.sizeSlider.max) : 150;
        const value = Math.max(min, Math.min(max, Math.round(size)));

        // The editor's existing size control intentionally keeps brush and
        // eraser sizes in sync; preserve that behavior for the gesture too.
        this.brushSize = value;
        this.eraserSize = value;
        if (this.sizeSlider) this.sizeSlider.value = value;
        if (this.sizeValueLabel) this.sizeValueLabel.textContent = `${value}px`;
        this.updateCursorCircle();
    }

    showBrushSizeIndicator(e) {
        if (!this.brushSizeIndicator || !this.viewport) return;
        const rect = this.getViewportRect();
        this.brushSizeIndicator.style.left = `${e.clientX - rect.left}px`;
        this.brushSizeIndicator.style.top = `${e.clientY - rect.top}px`;
        this.brushSizeIndicator.textContent = `画笔大小: ${this.getActiveBrushSize()}px`;
        this.brushSizeIndicator.style.display = "block";
    }
    
    drawPoint(x, y) {
        if (!this.maskCtx) return;
        const isEraser = this.currentTool === "eraser";
        const radius = isEraser ? this.eraserSize : this.brushSize;
        
        this.maskCtx.save();
        this.maskCtx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
        this.maskCtx.fillStyle = "#ffffff";
        this.maskCtx.beginPath();
        this.maskCtx.arc(x, y, radius, 0, Math.PI * 2);
        this.maskCtx.fill();
        this.maskCtx.restore();
        if (this.applyToSelection && this.selectedFrames.size > 1) {
            this.drawPointOnContext(this.operationCtx, x, y, radius);
        }
        
        this.scheduleRender(true);
    }
    
    drawLine(x1, y1, x2, y2) {
        if (!this.maskCtx) return;
        const isEraser = this.currentTool === "eraser";
        const radius = isEraser ? this.eraserSize : this.brushSize;
        
        this.maskCtx.save();
        this.maskCtx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
        this.maskCtx.strokeStyle = "#ffffff";
        this.maskCtx.lineWidth = radius * 2;
        this.maskCtx.lineCap = "round";
        this.maskCtx.lineJoin = "round";
        this.maskCtx.beginPath();
        this.maskCtx.moveTo(x1, y1);
        this.maskCtx.lineTo(x2, y2);
        this.maskCtx.stroke();
        this.maskCtx.restore();
        if (this.applyToSelection && this.selectedFrames.size > 1) {
            this.drawLineOnContext(this.operationCtx, x1, y1, x2, y2, radius);
        }
        
        this.scheduleRender(true);
    }

    clearOperationCanvas() {
        if (!this.operationCtx) return;
        this.operationCtx.clearRect(0, 0, this.width, this.height);
    }

    drawPointOnContext(ctx, x, y, radius) {
        if (!ctx) return;
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawLineOnContext(ctx, x1, y1, x2, y2, radius) {
        if (!ctx) return;
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = radius * 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    }

    async finishMaskOperation(operation) {
        if (this.applyToSelection && this.selectedFrames.size > 1) {
            if (this.isApplyingOperation) return;
            this.isApplyingOperation = true;
            try {
                await this.applyOperationToSelectedFrames(operation);
            } finally {
                this.isApplyingOperation = false;
            }
        } else {
            this.editedIndices.add(this.currentFrame);
            this.lastEditWasBatch = false;
            this.styleTrackCell(this.currentFrame);
            this.queueSaveCurrentFrameMask();
        }
    }

    async applyOperationToSelectedFrames(operation) {
        const targets = [...this.selectedFrames].sort((a, b) => a - b);
        if (!targets.length || !this.operationCanvas) return;
        try {
            const resp = await fetch(getApiURL("/video_mask_editor/apply_batch_operation"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    node_id: this.nodeId,
                    frame_indices: targets,
                    operation,
                    operation_data: this.operationCanvas.toDataURL("image/png")
                })
            });
            const res = await resp.json();
            if (!res.success) throw new Error(res.error || "批量操作失败");
            this.editedIndices = new Set(res.edited_indices);
            targets.forEach(i => {
                this.deleteCachedBitmap(this.maskCanvasCache, i);
                this.deleteCachedBitmap(this.scrubMaskCache, i);
            });
            this.lastEditWasBatch = true;
            this.maskDirtyOnCurrentFrame = false;
            await this.loadCurrentFrame();
            this.updateTrackStrip(true);
            this.loadScrubPack(this.sessionLoadToken);
        } catch (err) {
            console.error("Batch mask operation failed:", err);
            alert("批量编辑失败: " + err.message);
            await this.loadCurrentFrame();
        }
    }

    async undoLastBatchOperation() {
        try {
            const resp = await fetch(getApiURL("/video_mask_editor/undo_batch_operation"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: this.nodeId })
            });
            const res = await resp.json();
            if (!res.success) throw new Error(res.error || "无法撤销批量操作");
            (res.frame_indices || []).forEach(i => {
                this.deleteCachedBitmap(this.maskCanvasCache, i);
                this.deleteCachedBitmap(this.scrubMaskCache, i);
            });
            this.editedIndices = new Set(res.edited_indices || []);
            this.lastEditWasBatch = false;
            this.maskDirtyOnCurrentFrame = false;
            await this.loadCurrentFrame();
            this.updateTrackStrip(true);
            this.loadScrubPack(this.sessionLoadToken);
        } catch (err) {
            console.error("Undo batch operation failed:", err);
        }
    }

    async applyMagicWand(x, y) {
        if (!this.videoCtx || !this.maskCtx || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
        this.saveUndoState();
        this.clearOperationCanvas();

        const source = this.videoCtx.getImageData(0, 0, this.width, this.height).data;
        const pixelCount = this.width * this.height;
        const selected = new Uint8Array(pixelCount);
        const seed = y * this.width + x;
        const sr = source[seed * 4];
        const sg = source[seed * 4 + 1];
        const sb = source[seed * 4 + 2];
        const limit = this.wandTolerance * this.wandTolerance * 3;
        const matches = (pos) => {
            const offset = pos * 4;
            const dr = source[offset] - sr;
            const dg = source[offset + 1] - sg;
            const db = source[offset + 2] - sb;
            return dr * dr + dg * dg + db * db <= limit;
        };

        if (this.wandContiguous) {
            const queue = new Int32Array(pixelCount);
            let head = 0;
            let tail = 0;
            queue[tail++] = seed;
            selected[seed] = 1;
            const tryAdd = (next) => {
                if (!selected[next] && matches(next)) {
                    selected[next] = 1;
                    queue[tail++] = next;
                }
            };
            while (head < tail) {
                const pos = queue[head++];
                const px = pos % this.width;
                if (px > 0) tryAdd(pos - 1);
                if (px < this.width - 1) tryAdd(pos + 1);
                if (pos >= this.width) tryAdd(pos - this.width);
                if (pos < pixelCount - this.width) tryAdd(pos + this.width);
            }
        } else {
            for (let pos = 0; pos < pixelCount; pos++) {
                if (matches(pos)) selected[pos] = 1;
            }
        }

        const operationImage = this.operationCtx.createImageData(this.width, this.height);
        for (let pos = 0; pos < pixelCount; pos++) {
            if (!selected[pos]) continue;
            const offset = pos * 4;
            operationImage.data[offset] = 255;
            operationImage.data[offset + 1] = 255;
            operationImage.data[offset + 2] = 255;
            operationImage.data[offset + 3] = 255;
        }
        this.operationCtx.putImageData(operationImage, 0, 0);

        this.maskCtx.save();
        this.maskCtx.globalCompositeOperation = this.wandOperation === "erase" ? "destination-out" : "source-over";
        this.maskCtx.drawImage(this.operationCanvas, 0, 0);
        this.maskCtx.restore();
        this.render(true);
        await this.finishMaskOperation(this.wandOperation);
    }

    cloneMaskSurface() {
        const snap = document.createElement("canvas");
        snap.width = this.width;
        snap.height = this.height;
        snap.getContext("2d").drawImage(this.maskCanvas, 0, 0);
        return snap;
    }
    
    saveUndoState() {
        if (!this.width || !this.height || !this.maskCanvas) return;
        this.undoStack.push(this.cloneMaskSurface());
        if (this.undoStack.length > 20) this.undoStack.shift();
        this.redoStack = [];
    }
    
    undo() {
        if (this.undoStack.length === 0 || !this.maskCtx) return;
        this.maskDirtyOnCurrentFrame = true;
        this.redoStack.push(this.cloneMaskSurface());
        const prevState = this.undoStack.pop();
        this.maskCtx.clearRect(0, 0, this.width, this.height);
        this.maskCtx.drawImage(prevState, 0, 0);
        this.render(true);
        this.queueSaveCurrentFrameMask();
    }
    
    redo() {
        if (this.redoStack.length === 0 || !this.maskCtx) return;
        this.maskDirtyOnCurrentFrame = true;
        this.undoStack.push(this.cloneMaskSurface());
        const nextState = this.redoStack.pop();
        this.maskCtx.clearRect(0, 0, this.width, this.height);
        this.maskCtx.drawImage(nextState, 0, 0);
        this.render(true);
        this.queueSaveCurrentFrameMask();
    }
    
    applyMaskTranslation(dx, dy) {
        if (!this.maskCanvas || !this.maskCtx) return;
        this.lastEditWasBatch = false;
        const tempCanvas = this.cloneMaskSurface();
        
        this.maskCtx.clearRect(0, 0, this.width, this.height);
        this.maskCtx.drawImage(tempCanvas, dx, dy);
        this.setCachedMask(this.currentFrame, this.cloneMaskSurface());
        this.render(true);
        
        this.editedIndices.add(this.currentFrame);
        this.styleTrackCell(this.currentFrame);
        
        fetch(getApiURL("/video_mask_editor/translate_mask"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                node_id: this.nodeId,
                frame_idx: this.currentFrame,
                dx: dx,
                dy: dy
            })
        }).catch(err => console.error("Translate mask error:", err));
    }
    
    copyPrevFrame() {
        if (this.currentFrame <= 0) return;
        this.copyFromFrame(this.currentFrame - 1);
    }
    
    copyNextFrame() {
        if (this.currentFrame >= this.numFrames - 1) return;
        this.copyFromFrame(this.currentFrame + 1);
    }
    
    async copyFromFrame(sourceIdx) {
        this.lastEditWasBatch = false;
        this.maskDirtyOnCurrentFrame = true;
        this.saveUndoState();
        const srcCanvas = await this.getOrLoadMaskCanvas(sourceIdx);
        if (srcCanvas && this.maskCtx) {
            this.maskCtx.clearRect(0, 0, this.width, this.height);
            this.maskCtx.drawImage(srcCanvas, 0, 0, this.width, this.height);
            this.setCachedMask(this.currentFrame, this.cloneMaskSurface());
            this.render(true);
            
            this.editedIndices.add(this.currentFrame);
            this.styleTrackCell(this.currentFrame);
            
            fetch(getApiURL("/video_mask_editor/copy_frame"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    node_id: this.nodeId,
                    target_frame: this.currentFrame,
                    source_frame: sourceIdx
                })
            }).catch(err => console.error("Copy frame error:", err));
        }
    }
    
    smoothCurrentMask() {
        if (!this.maskCtx) return;
        this.lastEditWasBatch = false;
        this.maskDirtyOnCurrentFrame = true;
        this.saveUndoState();
        // GPU-accelerated blur via 2D canvas filter
        const snap = this.cloneMaskSurface();
        this.maskCtx.clearRect(0, 0, this.width, this.height);
        this.maskCtx.save();
        this.maskCtx.filter = "blur(1.2px)";
        this.maskCtx.drawImage(snap, 0, 0);
        this.maskCtx.restore();
        this.editedIndices.add(this.currentFrame);
        this.styleTrackCell(this.currentFrame);
        this.render(true);
        this.queueSaveCurrentFrameMask();
    }
    
    clearCurrentMask() {
        if (!this.maskCtx) return;
        this.maskDirtyOnCurrentFrame = true;
        this.saveUndoState();
        this.maskCtx.clearRect(0, 0, this.width, this.height);
        this.render(true);
        this.editedIndices.add(this.currentFrame);
        this.styleTrackCell(this.currentFrame);
        this.queueSaveCurrentFrameMask();
    }
    
    async resetCurrentFrame() {
        this.lastEditWasBatch = false;
        this.saveUndoState();
        try {
            const resp = await fetch(getApiURL("/video_mask_editor/reset_frame"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    node_id: this.nodeId,
                    frame_idx: this.currentFrame
                })
            });
            const data = await resp.json();
            if (data.success) {
                this.editedIndices.delete(this.currentFrame);
                this.deleteCachedBitmap(this.maskCanvasCache, this.currentFrame);
                this.deleteCachedBitmap(this.scrubMaskCache, this.currentFrame);
                this.maskDirtyOnCurrentFrame = false;
                await this.loadCurrentFrame();
                this.styleTrackCell(this.currentFrame);
                this.loadScrubPack(this.sessionLoadToken);
            }
        } catch (e) {
            console.error("Reset frame error:", e);
        }
    }
    
    async resetAllFrames() {
        if (!confirm("⚠️ 确定要清空该视频的所有手动编辑，恢复到初始输入遮罩吗？\n此操作将清除所有已保存的手动画笔和位移。")) {
            return;
        }
        try {
            const resp = await fetch(getApiURL("/video_mask_editor/reset_all"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    node_id: this.nodeId
                })
            });
            const data = await resp.json();
            if (data.success) {
                this.editedIndices.clear();
                this.clearBitmapMap(this.maskCanvasCache);
                this.clearBitmapMap(this.scrubMaskCache);
                this.undoStack = [];
                this.redoStack = [];
                this.maskDirtyOnCurrentFrame = false;
                await this.loadCurrentFrame();
                this.updateTrackStrip(true);
                this.loadScrubPack(this.sessionLoadToken);
                alert("已成功恢复初始遮罩！");
            } else {
                alert("重置失败: " + (data.error || "未知错误"));
            }
        } catch (e) {
            console.error("Reset all frames error:", e);
            alert("请求重置失败: " + e.message);
        }
    }
    
    setupShortcuts() {
        window.addEventListener("keydown", (e) => {
            if (!this.backdrop || this.backdrop.style.display !== "flex") return;
            if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

            if (e.key === "x" || e.key === "X") {
                // Ignore keyboard auto-repeat so a held key performs one switch.
                if (!e.repeat) {
                    this.setTool(this.currentTool === "brush" ? "eraser" : "brush");
                }
            } else if (e.key === "b" || e.key === "B") this.setTool("brush");
            else if (e.key === "e" || e.key === "E") this.setTool("eraser");
            else if (e.key === "w" || e.key === "W") this.setTool("wand");
            else if (e.key === "m" || e.key === "M") this.setTool("move");
            else if (e.key === "h" || e.key === "H") this.setTool("pan");
            else if (e.key === "[" || e.key === "p" || e.key === "P") this.copyPrevFrame();
            else if (e.key === "]" || e.key === "n" || e.key === "N") this.copyNextFrame();
            else if (e.key === "ArrowLeft") this.stepFrame(-1);
            else if (e.key === "ArrowRight") this.stepFrame(1);
            else if (e.key === " " || e.code === "Space") {
                e.preventDefault();
                this.togglePlay();
            } else if (e.ctrlKey && (e.key === "z" || e.key === "Z")) {
                e.preventDefault();
                if (this.lastEditWasBatch && !e.shiftKey) this.undoLastBatchOperation();
                else if (e.shiftKey) this.redo();
                else this.undo();
            } else if (e.ctrlKey && (e.key === "y" || e.key === "Y")) {
                e.preventDefault();
                this.redo();
            } else if (e.key === "Escape") {
                if (this.selectedFrames.size > 1) {
                    this.selectedFrames = new Set([this.currentFrame]);
                    this.selectionAnchor = this.currentFrame;
                    this.updateTrackStrip();
                } else {
                    this.close();
                }
            }
        });

    }
    
    async open(nodeId) {
        this.nodeId = nodeId;
        if (!this.backdrop) this.createDOM();
        
        this.backdrop.style.display = "flex";
        this.backdrop.style.zIndex = "999999";
        
        // Reset state
        this.sessionLoadToken = (this.sessionLoadToken || 0) + 1;
        const loadToken = this.sessionLoadToken;
        if (this.fullResSettleTimer) {
            clearTimeout(this.fullResSettleTimer);
            this.fullResSettleTimer = null;
        }
        for (const t of this.saveTimers.values()) clearTimeout(t.timer);
        this.saveTimers.clear();
        this.clearBitmapMap(this.imageCache);
        this.clearBitmapMap(this.maskCanvasCache);
        this.clearBitmapMap(this.scrubImageCache);
        this.clearBitmapMap(this.scrubMaskCache);
        this.undoStack = [];
        this.redoStack = [];
        this.currentFrame = 0;
        this.pendingTargetFrame = null;
        this.isLoadingFrame = false;
        this.maskDirtyOnCurrentFrame = false;
        this.selectedFrames = new Set([0]);
        this.selectionAnchor = 0;
        this.applyToSelection = false;
        this.lastEditWasBatch = false;
        this.isApplyingOperation = false;
        this.invalidateRectCache();
        if (this.batchCheckbox) this.batchCheckbox.checked = false;
        
        try {
            console.log(`[VideoMaskEditor] Fetching session for node: ${nodeId}...`);
            const resp = await fetch(getApiURL(`/video_mask_editor/session?node_id=${nodeId}`));
            const data = await resp.json();
            
            if (!data.has_session) {
                alert(`未找到该节点的运行会话数据 (节点ID: ${nodeId})。\n请先运行包含该节点的工作流。`);
                this.close();
                return;
            }
            
            this.sessionData = data;
            this.nodeId = data.node_id; // Sync resolved node ID
            this.numFrames = data.num_frames;
            this.width = data.width;
            this.height = data.height;
            this.isPaused = data.status === "waiting_for_user";
            this.editedIndices = new Set(data.edited_indices || []);
            this.flickerIndices = data.flicker_indices || [];
            this.flickerSet = new Set(this.flickerIndices);
            
            // Resize canvases
            this.videoCanvas.width = this.width;
            this.videoCanvas.height = this.height;
            this.maskCanvas.width = this.width;
            this.maskCanvas.height = this.height;
            this.maskDisplayCanvas.width = this.width;
            this.maskDisplayCanvas.height = this.height;
            this.operationCanvas.width = this.width;
            this.operationCanvas.height = this.height;
            this.canvasContainer.style.width = `${this.width}px`;
            this.canvasContainer.style.height = `${this.height}px`;
            
            // Update UI headers
            if (this.headerInfo) {
                this.headerInfo.textContent = `分辨率: ${this.width}×${this.height} | 总帧数: ${this.numFrames} 帧`;
            }
            
            if (this.statusBadge) {
                if (this.isPaused) {
                    this.statusBadge.style.display = "inline-block";
                    this.statusBadge.style.background = "#238636";
                    this.statusBadge.style.color = "#fff";
                    this.statusBadge.textContent = "⏸️ 执行已暂停 - 请修复遮罩后点击继续";
                    if (this.btnContinue) this.btnContinue.style.display = "flex";
                } else {
                    this.statusBadge.style.display = "inline-block";
                    this.statusBadge.style.background = "#30363d";
                    this.statusBadge.style.color = "#8b949e";
                    this.statusBadge.textContent = "⏹️ 缓存就绪";
                    if (this.btnContinue) this.btnContinue.style.display = "none";
                }
            }
            
            // Flicker alerts
            if (this.flickerIndices.length > 0) {
                if (this.flickerBadge) {
                    this.flickerBadge.style.display = "inline-block";
                    this.flickerBadge.textContent = `⚠️ 检测到 ${this.flickerIndices.length} 处疑似闪烁缺失`;
                }
                if (this.btnNextFlicker) this.btnNextFlicker.style.display = "inline-block";
            } else {
                if (this.flickerBadge) this.flickerBadge.style.display = "none";
                if (this.btnNextFlicker) this.btnNextFlicker.style.display = "none";
            }
            
            // Update scrubber
            if (this.scrubber) {
                this.scrubber.max = Math.max(0, this.numFrames - 1);
                this.scrubber.value = "0";
            }
            
            // Fit to screen
            setTimeout(() => this.fitToScreen(), 50);
            
            // Build timeline strip
            this.buildTrackStrip();
            
            // Stream all scrub thumbnails in one HTTP pack for instant 0ms scrubbing, in parallel with frame 0
            this.loadScrubPack(loadToken);

            // Load frame 0 full-res immediately
            await this.goToFrame(0);
            
        } catch (err) {
            console.error("Failed to load session:", err);
            alert("加载会话失败：" + err.message);
            this.close();
        }
    }
    
    close() {
        this.stopPlay();
        this.sessionLoadToken = (this.sessionLoadToken || 0) + 1;
        if (this.fullResSettleTimer) {
            clearTimeout(this.fullResSettleTimer);
            this.fullResSettleTimer = null;
        }
        this.flushPendingSaves();
        if (this.backdrop) this.backdrop.style.display = "none";
    }
    
    async onSaveAndContinue() {
        await this.flushPendingSaves();
        await this.saveCurrentFrameMask(true);
        try {
            await fetch(getApiURL("/video_mask_editor/continue"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: this.nodeId })
            });
            this.close();
        } catch (e) {
            console.error("Failed to continue:", e);
            alert("继续运行失败: " + e.message);
        }
    }

    deleteCachedBitmap(map, key) {
        const old = map.get(key);
        if (old && typeof old.close === "function") old.close();
        map.delete(key);
    }

    clearBitmapMap(map) {
        for (const val of map.values()) {
            if (val && typeof val.close === "function") val.close();
        }
        map.clear();
    }

    setLru(map, key, value) {
        if (map.has(key)) {
            const prev = map.get(key);
            if (prev && prev !== value && typeof prev.close === "function") prev.close();
            map.delete(key);
        }
        map.set(key, value);
        while (map.size > this.maxFrameCache) {
            const oldest = map.keys().next().value;
            const evicted = map.get(oldest);
            map.delete(oldest);
            if (evicted && typeof evicted.close === "function") evicted.close();
        }
    }

    getLru(map, key) {
        if (!map.has(key)) return undefined;
        const val = map.get(key);
        map.delete(key);
        map.set(key, val);
        return val;
    }

    setCachedMask(frameIdx, surface) {
        this.setLru(this.maskCanvasCache, frameIdx, surface);
        // Keep low-res scrub mask in sync so scrubbing back after LRU eviction stays accurate
        if (this.scrubThumbW > 0 && this.scrubThumbH > 0) {
            const thumb = document.createElement("canvas");
            thumb.width = this.scrubThumbW;
            thumb.height = this.scrubThumbH;
            thumb.getContext("2d").drawImage(surface, 0, 0, this.scrubThumbW, this.scrubThumbH);
            this.deleteCachedBitmap(this.scrubMaskCache, frameIdx);
            this.scrubMaskCache.set(frameIdx, thumb);
        }
    }

    async loadScrubPack(token) {
        if (!this.nodeId) return;
        try {
            const url = getApiURL(`/video_mask_editor/scrub_pack?node_id=${encodeURIComponent(this.nodeId)}&t=${Date.now()}`);
            const resp = await fetch(url, { cache: "no-store" });
            if (!resp.ok || token !== this.sessionLoadToken) return;
            const buf = await resp.arrayBuffer();
            if (token !== this.sessionLoadToken || buf.byteLength < 16) return;

            const view = new DataView(buf);
            // Magic "VMEP" = 0x50454d56 little-endian
            if (view.getUint32(0, true) !== 0x50454d56) return;
            const count = view.getUint32(4, true);
            this.scrubThumbW = view.getUint32(8, true);
            this.scrubThumbH = view.getUint32(12, true);

            const slices = [];
            let offset = 16;
            for (let i = 0; i < count && offset + 8 <= buf.byteLength; i++) {
                const imgLen = view.getUint32(offset, true);
                offset += 4;
                const imgBytes = new Uint8Array(buf, offset, imgLen);
                offset += imgLen;
                const maskLen = view.getUint32(offset, true);
                offset += 4;
                const maskBytes = new Uint8Array(buf, offset, maskLen);
                offset += maskLen;
                slices.push({ idx: i, imgBytes, maskBytes });
            }

            const decodeBlob = (bytes, mime) => {
                const blob = new Blob([bytes], { type: mime });
                return typeof createImageBitmap === "function"
                    ? createImageBitmap(blob)
                    : this.blobToImage(blob);
            };

            // Decode in batches of 16 frames so main thread stays silky-smooth
            const chunkSize = 16;
            for (let start = 0; start < slices.length; start += chunkSize) {
                if (token !== this.sessionLoadToken) return;
                const batch = slices.slice(start, start + chunkSize);
                await Promise.all(batch.map(async ({ idx, imgBytes, maskBytes }) => {
                    if (!this.scrubImageCache.has(idx)) {
                        const imgBmp = await decodeBlob(imgBytes, "image/jpeg");
                        if (token === this.sessionLoadToken && imgBmp) {
                            this.scrubImageCache.set(idx, imgBmp);
                        } else if (imgBmp?.close) {
                            imgBmp.close();
                        }
                    }
                    // Don't overwrite a scrub mask that the user already edited locally
                    if (!this.scrubMaskCache.has(idx)) {
                        const maskBmp = await decodeBlob(maskBytes, "image/png");
                        if (token === this.sessionLoadToken && maskBmp) {
                            this.scrubMaskCache.set(idx, maskBmp);
                        } else if (maskBmp?.close) {
                            maskBmp.close();
                        }
                    }
                }));
                // If current frame was still waiting on network, paint preview immediately
                if (!this.imageCache.has(this.currentFrame) && this.scrubImageCache.has(this.currentFrame)) {
                    this.drawImmediatePreview(this.currentFrame);
                }
            }

            // Gently warm full-res cache in background around current frame
            this.backgroundPreloadFullRes(token);
        } catch (err) {
            console.warn("[VideoMaskEditor] Scrub pack preload skipped:", err);
        }
    }

    async backgroundPreloadFullRes(token) {
        const limit = Math.min(this.numFrames, this.maxFrameCache);
        const visited = new Set();
        while (visited.size < limit && token === this.sessionLoadToken) {
            if (!this.backdrop || this.backdrop.style.display !== "flex") return;
            if (this.isLoadingFrame || this.isPlaying || this.isDrawing) {
                await new Promise(r => setTimeout(r, 80));
                continue;
            }
            // Pick closest uncached frame to currentFrame
            let pick = -1;
            for (let d = 0; d < this.numFrames; d++) {
                const fwd = this.currentFrame + d;
                if (fwd < this.numFrames && !visited.has(fwd) &&
                    (!this.imageCache.has(fwd) || !this.maskCanvasCache.has(fwd))) {
                    pick = fwd;
                    break;
                }
                const bwd = this.currentFrame - d;
                if (bwd >= 0 && !visited.has(bwd) &&
                    (!this.imageCache.has(bwd) || !this.maskCanvasCache.has(bwd))) {
                    pick = bwd;
                    break;
                }
            }
            if (pick === -1) break;
            visited.add(pick);
            await Promise.all([
                this.imageCache.has(pick) ? null : this.getOrLoadImage(pick),
                this.maskCanvasCache.has(pick) ? null : this.getOrLoadMaskCanvas(pick),
            ]);
        }
    }

    canvasToPngBlob(canvas) {
        return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    }

    queueSaveCurrentFrameMask() {
        if (!this.width || !this.height || !this.nodeId || !this.maskCanvas) return;
        const frameIdx = this.currentFrame;
        const snapshot = this.cloneMaskSurface();
        this.setCachedMask(frameIdx, snapshot);

        const existing = this.saveTimers.get(frameIdx);
        if (existing) clearTimeout(existing.timer);
        const timer = setTimeout(() => {
            this.saveTimers.delete(frameIdx);
            this.uploadMaskCanvas(frameIdx, snapshot, false);
        }, 120);
        this.saveTimers.set(frameIdx, { timer, canvas: snapshot });
    }

    async flushPendingSaves() {
        const pending = [];
        for (const [frameIdx, entry] of this.saveTimers.entries()) {
            clearTimeout(entry.timer);
            pending.push(this.uploadMaskCanvas(frameIdx, entry.canvas, false));
        }
        this.saveTimers.clear();
        if (pending.length) await Promise.all(pending);
        if (this.inFlightSaves.size) await Promise.all([...this.inFlightSaves]);
    }
    
    async saveCurrentFrameMask(notify = false) {
        if (!this.width || !this.height || !this.nodeId || !this.maskCanvas) return;
        const frameIdx = this.currentFrame;
        const existing = this.saveTimers.get(frameIdx);
        if (existing) {
            clearTimeout(existing.timer);
            this.saveTimers.delete(frameIdx);
        }
        const snapshot = this.cloneMaskSurface();
        this.setCachedMask(frameIdx, snapshot);
        await this.uploadMaskCanvas(frameIdx, snapshot, notify);
    }

    async uploadMaskCanvas(frameIdx, canvas, notify = false) {
        if (!this.nodeId || !canvas) return;
        if (notify && this.btnSave) {
            this.btnSave.innerHTML = "⏳ 正在保存...";
        }
        const task = (async () => {
            try {
                const blob = await this.canvasToPngBlob(canvas);
                const url = getApiURL(`/video_mask_editor/save_frame?node_id=${encodeURIComponent(this.nodeId)}&frame_idx=${frameIdx}`);
                const resp = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "image/png" },
                    body: blob
                });
                const res = await resp.json();
                if (res.success) {
                    this.editedIndices = new Set(res.edited_indices);
                    this.styleTrackCell(frameIdx);
                    if (notify && this.btnSave) {
                        const origText = "💾 保存编辑";
                        this.btnSave.style.background = "#238636";
                        this.btnSave.innerHTML = "✅ 保存成功！";
                        setTimeout(() => {
                            if (this.btnSave) {
                                this.btnSave.style.background = "#1f6feb";
                                this.btnSave.innerHTML = origText;
                            }
                        }, 1500);
                    }
                } else {
                    console.error("Save frame error:", res.error);
                    if (notify) {
                        alert("保存失败: " + (res.error || "服务器错误"));
                        if (this.btnSave) this.btnSave.innerHTML = "💾 保存编辑";
                    }
                }
            } catch (err) {
                console.error("Save frame network error:", err);
                if (notify) {
                    alert("网络请求失败: " + err.message);
                    if (this.btnSave) this.btnSave.innerHTML = "💾 保存编辑";
                }
            }
        })();
        this.inFlightSaves.add(task);
        try {
            await task;
        } finally {
            this.inFlightSaves.delete(task);
        }
    }
    
    async getOrLoadImage(idx, signal = undefined) {
        const cached = this.getLru(this.imageCache, idx);
        if (cached) return cached;
        const vHash = encodeURIComponent(this.sessionData?.video_hash || "");
        const url = getApiURL(`/video_mask_editor/frame?node_id=${encodeURIComponent(this.nodeId)}&frame_idx=${idx}&type=image&v=${vHash}`);
        try {
            const resp = await fetch(url, { signal });
            if (!resp.ok) return null;
            const blob = await resp.blob();
            const bitmap = typeof createImageBitmap === "function"
                ? await createImageBitmap(blob)
                : await this.blobToImage(blob);
            this.setLru(this.imageCache, idx, bitmap);
            return bitmap;
        } catch (err) {
            if (err?.name !== "AbortError") console.error("Image load failed:", err);
            return null;
        }
    }
    
    async getOrLoadMaskCanvas(idx, signal = undefined) {
        const cached = this.getLru(this.maskCanvasCache, idx);
        if (cached) return cached;
        const ver = this.sessionData?.version ?? 0;
        const url = getApiURL(`/video_mask_editor/frame?node_id=${encodeURIComponent(this.nodeId)}&frame_idx=${idx}&type=mask&format=alpha&v=${ver}_${this.editedIndices.has(idx) ? 1 : 0}_${Date.now()}`);
        try {
            const resp = await fetch(url, { signal, cache: "no-store" });
            if (!resp.ok) return null;
            const blob = await resp.blob();
            const bitmap = typeof createImageBitmap === "function"
                ? await createImageBitmap(blob)
                : await this.blobToImage(blob);
            this.setLru(this.maskCanvasCache, idx, bitmap);
            return bitmap;
        } catch (err) {
            if (err?.name !== "AbortError") console.error("Mask load failed:", err);
            return null;
        }
    }

    blobToImage(blob) {
        return new Promise((resolve) => {
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                resolve(null);
            };
            img.src = url;
        });
    }

    prefetchNeighbors(centerIdx) {
        const neighbors = [centerIdx + 1, centerIdx - 1, centerIdx + 2];
        for (const n of neighbors) {
            if (n >= 0 && n < this.numFrames) {
                if (!this.imageCache.has(n)) this.getOrLoadImage(n);
                if (!this.maskCanvasCache.has(n)) this.getOrLoadMaskCanvas(n);
            }
        }
    }
    
    drawImmediatePreview(idx) {
        const fastImg = this.getLru(this.imageCache, idx) || this.scrubImageCache.get(idx);
        const fastMask = this.getLru(this.maskCanvasCache, idx) || this.scrubMaskCache.get(idx);
        let drew = false;
        if (fastImg && this.videoCtx) {
            this.videoCtx.clearRect(0, 0, this.width, this.height);
            this.videoCtx.drawImage(fastImg, 0, 0, this.width, this.height);
            drew = true;
        }
        if (fastMask && this.maskCtx && !this.maskDirtyOnCurrentFrame) {
            this.maskCtx.clearRect(0, 0, this.width, this.height);
            this.maskCtx.drawImage(fastMask, 0, 0, this.width, this.height);
            drew = true;
        }
        if (drew) this.scheduleRender(true);
        return Boolean(fastImg && fastMask);
    }

    async goToFrame(idx) {
        if (idx < 0 || idx >= this.numFrames) return;
        
        if (this.isDrawing) {
            this.isDrawing = false;
            this.editedIndices.add(this.currentFrame);
            this.styleTrackCell(this.currentFrame);
            this.queueSaveCurrentFrameMask();
        }
        
        this.currentFrame = idx;
        this.maskDirtyOnCurrentFrame = false;
        this.undoStack = [];
        this.redoStack = [];
        if (this.scrubber) this.scrubber.value = idx.toString();
        if (this.frameIndicator) {
            this.frameIndicator.textContent = `帧 ${idx + 1} / ${this.numFrames} (索引: ${idx})`;
        }
        this.updateTrackStrip(false);

        // 1. Synchronous 0ms GPU blit from full-res cache or preloaded scrub pack
        const hasFullRes = this.imageCache.has(idx) && this.maskCanvasCache.has(idx);
        const drewPreview = this.drawImmediatePreview(idx);
        if (hasFullRes) {
            if (!this.isPlaying) this.prefetchNeighbors(idx);
            return;
        }

        // During playback, play smoothly at full FPS from scrub pack without network stalls
        if (this.isPlaying && drewPreview) {
            return;
        }

        // 2. If preview already rendered, debounce full-res upgrade by 35ms so rapid slider drags
        // fire zero intermediate HTTP requests and upgrade the exact settled frame immediately.
        if (this.fullResSettleTimer) {
            clearTimeout(this.fullResSettleTimer);
            this.fullResSettleTimer = null;
        }
        if (drewPreview) {
            this.fullResSettleTimer = setTimeout(() => {
                this.fullResSettleTimer = null;
                this.requestFullResFrame(idx);
            }, 35);
        } else {
            await this.requestFullResFrame(idx);
        }
    }

    async requestFullResFrame(idx) {
        this.pendingTargetFrame = idx;
        if (this.isLoadingFrame) return;

        this.isLoadingFrame = true;
        try {
            while (this.pendingTargetFrame !== null) {
                const target = this.pendingTargetFrame;
                this.pendingTargetFrame = null;
                await this.loadFrameAt(target);
            }
            if (!this.isPlaying) {
                this.prefetchNeighbors(this.currentFrame);
            }
        } finally {
            this.isLoadingFrame = false;
        }
    }
    
    async loadCurrentFrame() {
        this.maskDirtyOnCurrentFrame = false;
        await this.loadFrameAt(this.currentFrame);
    }

    async loadFrameAt(targetIdx) {
        const [img, maskSurface] = await Promise.all([
            this.getOrLoadImage(targetIdx),
            this.getOrLoadMaskCanvas(targetIdx)
        ]);
        // Drop stale result if user scrubbed past while awaiting
        if (this.currentFrame !== targetIdx ||
            (this.pendingTargetFrame !== null && this.pendingTargetFrame !== targetIdx)) {
            return;
        }
        
        if (this.videoCtx && img) {
            this.videoCtx.clearRect(0, 0, this.width, this.height);
            this.videoCtx.drawImage(img, 0, 0, this.width, this.height);
        }
        
        // Only overwrite editable maskCanvas if user hasn't started painting on this frame yet
        if (this.maskCtx && maskSurface && !this.maskDirtyOnCurrentFrame && !this.isDrawing) {
            this.maskCtx.clearRect(0, 0, this.width, this.height);
            this.maskCtx.drawImage(maskSurface, 0, 0, this.width, this.height);
            this.undoStack = [];
            this.redoStack = [];
            this.render(true);
        } else {
            this.render(false);
        }
    }

    scheduleRender(maskDirty = true) {
        if (maskDirty) this.maskDisplayDirty = true;
        if (this.renderPending) return;
        this.renderPending = true;
        requestAnimationFrame(() => {
            this.renderPending = false;
            this.render(false);
        });
    }
    
    render(forceMaskDirty = false) {
        if (!this.videoCanvas || !this.maskCanvas) return;
        if (forceMaskDirty) this.maskDisplayDirty = true;

        if (this.viewMode === "overlay" && this.maskDisplayDirty &&
            this.maskDisplayCtx && this.maskCanvas.width && this.maskCanvas.height) {
            // 100% GPU compositing: copy alpha mask, tint via source-in fillRect. Zero CPU getImageData!
            this.maskDisplayCtx.globalCompositeOperation = "copy";
            this.maskDisplayCtx.drawImage(this.maskCanvas, 0, 0);
            this.maskDisplayCtx.globalCompositeOperation = "source-in";
            this.maskDisplayCtx.fillStyle = this.maskColor;
            this.maskDisplayCtx.fillRect(0, 0, this.width, this.height);
            this.maskDisplayCtx.globalCompositeOperation = "source-over";
            this.maskDisplayDirty = false;
        }
        
        if (this.viewMode === "video") {
            this.videoCanvas.style.display = "block";
            this.maskCanvas.style.display = "none";
            this.maskDisplayCanvas.style.display = "none";
        } else if (this.viewMode === "mask") {
            this.videoCanvas.style.display = "none";
            this.maskCanvas.style.display = "block";
            this.maskDisplayCanvas.style.display = "none";
            this.maskCanvas.style.opacity = "1.0";
            this.maskCanvas.style.filter = "none";
        } else { // "overlay"
            this.videoCanvas.style.display = "block";
            this.maskCanvas.style.display = "none";
            this.maskDisplayCanvas.style.display = "block";
            this.maskDisplayCanvas.style.opacity = this.maskOpacity.toString();
        }
    }
    
    stepFrame(delta) {
        const next = Math.max(0, Math.min(this.numFrames - 1, this.currentFrame + delta));
        this.selectedFrames = new Set([next]);
        this.selectionAnchor = next;
        this.goToFrame(next);
    }
    
    jumpNextFlicker() {
        if (this.flickerIndices.length === 0) return;
        let next = this.flickerIndices.find(f => f > this.currentFrame);
        if (next === undefined) next = this.flickerIndices[0];
        this.selectedFrames = new Set([next]);
        this.selectionAnchor = next;
        this.goToFrame(next);
    }
    
    togglePlay() {
        if (this.isPlaying) this.stopPlay();
        else this.startPlay();
    }
    
    startPlay() {
        this.isPlaying = true;
        if (this.btnPlay) this.btnPlay.innerHTML = "⏸";
        const interval = 1000 / this.playFps;
        this.playTimer = setInterval(() => {
            const next = (this.currentFrame + 1) % this.numFrames;
            this.goToFrame(next);
        }, interval);
    }
    
    stopPlay() {
        const wasPlaying = this.isPlaying;
        this.isPlaying = false;
        if (this.btnPlay) this.btnPlay.innerHTML = "▶";
        if (this.playTimer) {
            clearInterval(this.playTimer);
            this.playTimer = null;
        }
        // Upgrade settled playback frame to crisp full resolution
        if (wasPlaying && (!this.imageCache.has(this.currentFrame) || !this.maskCanvasCache.has(this.currentFrame))) {
            this.requestFullResFrame(this.currentFrame);
        }
    }
}

function setNodeWidgetVisible(widget, visible) {
    if (!widget) return;
    if (!("_vmeOrigType" in widget)) {
        widget._vmeOrigType = widget.type;
        widget._vmeOrigComputeSize = widget.computeSize;
    }
    widget.hidden = !visible;
    widget.options = widget.options || {};
    widget.options.hidden = !visible;
    widget.type = visible ? widget._vmeOrigType : "hidden";
    widget.computeSize = visible
        ? (widget._vmeOrigComputeSize || undefined)
        : () => [0, -4];
    for (const key of ["element", "inputEl"]) {
        const el = widget[key];
        if (el?.style) el.style.display = visible ? "" : "none";
    }
}

function syncRatioWidgetsVisibility(node) {
    if (!node?.widgets) return;
    const findW = (name) => node.widgets.find((w) => w.name === name);
    const maskSourceW = findW("mask_source");
    const origRatioW = findW("original_ratio");
    const ratioWidthW = findW("ratio_width");
    const ratioHeightW = findW("ratio_height");
    const alignmentW = findW("content_alignment");

    const isRatioMode = maskSourceW?.value === "Aspect ratio padding";
    const isCustom = isRatioMode && origRatioW?.value === "Custom";

    setNodeWidgetVisible(origRatioW, isRatioMode);
    setNodeWidgetVisible(alignmentW, isRatioMode);
    setNodeWidgetVisible(ratioWidthW, isCustom);
    setNodeWidgetVisible(ratioHeightW, isCustom);

    const computed = node.computeSize();
    const curW = Array.isArray(node.size) ? node.size[0] : node.size?.[0] || 320;
    node.setSize([Math.max(320, curW), Math.max(140, computed[1])]);
    app.graph?.setDirtyCanvas?.(true, true);
}

// Ensure singleton instance
function getEditorDialog() {
    if (!editorModalInstance) {
        editorModalInstance = new VideoMaskEditorDialog();
    }
    return editorModalInstance;
}

// Register ComfyUI Extension
app.registerExtension({
    name: "Comfy.VideoMaskEditor",
    
    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name === "VideoMaskEditor") {
            const onNodeCreated = nodeType.prototype.onNodeCreated;
            nodeType.prototype.onNodeCreated = function() {
                if (onNodeCreated) onNodeCreated.apply(this, arguments);
                
                const node = this;
                
                const openEditorAction = () => {
                    try {
                        const currentId = (node.id !== undefined && node.id !== null && node.id !== -1) ? node.id.toString() : "";
                        console.log("[VideoMaskEditor] Button clicked, node ID:", currentId);
                        const editor = getEditorDialog();
                        editor.open(currentId);
                    } catch (e) {
                        console.error("[VideoMaskEditor] Error opening editor:", e);
                        alert(translateVmeText("打开编辑器失败: " + e.message));
                    }
                };
                
                // Add Open Editor button widget
                const btnWidget = this.addWidget("button", "🎬 打开遮罩修复编辑器", "", openEditorAction);
                btnWidget.callback = openEditorAction;
                btnWidget.serialize = false;
                node.openEditorWidget = btnWidget;
                
                // Status label widget (read-only)
                const statusWidget = this.addWidget("text", "状态", "就绪 (等待运行)", () => {});
                statusWidget.serialize = false;
                node.statusWidget = statusWidget;

                // Language toggle button (non-serialized, appended last)
                const langWidget = this.addWidget("button", "🌐 语言: 中文 (→ EN)", "", toggleVmeLanguage);
                langWidget.callback = toggleVmeLanguage;
                langWidget.serialize = false;
                node.langToggleWidget = langWidget;
                syncNodeLanguage(node);

                // Hide aspect-ratio padding widgets unless mask_source === "Aspect ratio padding"
                for (const wName of ["mask_source", "original_ratio"]) {
                    const w = this.widgets?.find((item) => item.name === wName);
                    if (w) {
                        const prevCb = w.callback;
                        w.callback = function() {
                            if (prevCb) prevCb.apply(this, arguments);
                            syncRatioWidgetsVisibility(node);
                        };
                    }
                }
                syncRatioWidgetsVisibility(node);
            };

            const onConfigure = nodeType.prototype.onConfigure;
            nodeType.prototype.onConfigure = function() {
                if (onConfigure) onConfigure.apply(this, arguments);
                syncRatioWidgetsVisibility(this);
            };
        }
    },
    
    async setup() {
        api.addEventListener("video-mask-editor-update", (event) => {
            try {
                const data = event.detail || {};
                const nodeId = (data.node_id || "").toString();
                
                // Safely find the node in graph
                const node = app.graph?.getNodeById?.(nodeId) || 
                             (app.graph?._nodes || app.graph?.nodes || []).find(n => n?.id?.toString() === nodeId);
                             
                if (node && node.statusWidget) {
                    const flickerCount = (data.flicker_indices || []).length;
                    const editedCount = (data.edited_indices || []).length;
                    let text = `总帧: ${data.num_frames} | 已编辑: ${editedCount}`;
                    if (flickerCount > 0) text += ` | ⚠️ 闪烁: ${flickerCount}`;
                    if (data.is_paused) text = `⏸️ 暂停修改中 | ` + text;
                    node._vmeLastStatusZh = text;
                    node.statusWidget.value = translateVmeText(text);
                    app.graph.setDirtyCanvas(true, false);
                }
                
                // If editor is currently open for this node, refresh to sync new video session
                const editor = getEditorDialog();
                if (editor.backdrop && editor.backdrop.style.display === "flex" && editor.nodeId === nodeId) {
                    editor.open(nodeId);
                } else if (data.is_paused) {
                    editor.open(nodeId);
                }
            } catch (err) {
                console.error("[VideoMaskEditor] WebSocket update handler error:", err);
            }
        });
    }
});
