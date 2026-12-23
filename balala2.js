// ==UserScript==
// @name         Auto Chat
// @namespace    http://tampermonkey.net/
// @version      10.9
// @author       Skinny
// @match        https://www.youtube.com/live_chat*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const P = "fysc";
    const load = (k, d) => { try { const v = localStorage.getItem(P + k); return v !== null ? JSON.parse(v) : d; } catch { return d; } };
    const S = {
        interval: Math.max(500, load("interval", 3000)),
        intervalRandom: load("intervalRandom", false),
        intervalMin: Math.max(500, load("intervalMin", 2600)),
        intervalMax: Math.max(500, load("intervalMax", 2700)),
        active: load("active", false),
        minimized: load("minimized", false),
        commands: load("commands", ["behindthescenes"]),
        cmdCount: load("cmdCount", 1),
        currentIdx: load("currentIdx", 0),
        message: load("message", "lalallala"),
        appendNumber: load("appendNumber", true),
        superMode: load("superMode", false),
        superBurst: load("superBurst", 10),
        superCooldown: load("superCooldown", 20),
        lastMessage: load("lastMessage", ""),
        totalSent: load("totalSent", 0),
        sentHistory: load("sentHistory", []),
        autoStop: load("autoStop", false),
        autoStopHours: load("autoStopHours", 5),
        burstMessage: load("burstMessage", "boost to blue flame"),
        burstCommands: load("burstCommands", "behindthescenes\ncooking\nthestatisticstube\nstatistics\nvideo\nvlog\nlivestream\ntutorial\nchallenge\nshort\nstream\npodcast\nmerch\nunboxing\nqna\nama\nreact\nannouncement\nshorts_marathon\ngaming\nreactionshorts\ndocumentary\nexposed\ntierlist\nftlive\nhappybirthdayutt"),
        burstCount: load("burstCount", 20),
        burstDelay: load("burstDelay", 250),
        burstDelayRandom: load("burstDelayRandom", false),
        burstDelayMin: load("burstDelayMin", 2600),
        burstDelayMax: load("burstDelayMax", 2700),
        burstAppendNumber: load("burstAppendNumber", true),
        burstStartNumber: load("burstStartNumber", 1),
        keyStart: load("keyStart", "Digit1"),
        keyStop: load("keyStop", "Digit2"),
        prefill: load("prefill", true),
        randomCmds: load("randomCmds", false),
        floatingStartStop: load("floatingStartStop", false),
        floatPos: load("floatPos", null),
        sections: load("sections", {})
    };
    const persist = () => { try { for (const k in S) localStorage.setItem(P + k, JSON.stringify(S[k])); } catch {} };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let ui = null, settingsOpen = false, cloudOpen = false, isDragging = false, loopToken = 0;
    let burstRunning = false, burstCancel = false, burstInfo = "", capturing = false;
    let floatBtn = null;

    const NS = "http://www.w3.org/2000/svg";
    const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const s = (tag, attrs = {}, ...kids) => {
        const n = document.createElementNS(NS, tag);
        for (const k in attrs) n.setAttribute(k, attrs[k]);
        n.append(...kids);
        return n;
    };

    const ICONS = {
        settings: ["M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z", "M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M12 2v2", "M12 22v-2", "m17 20.66-1-1.73", "M11 10.27 7 3.34", "m20.66 17-1.73-1", "m3.34 7 1.73 1", "M14 12h8", "M2 12h2", "m20.66 7-1.73 1", "m3.34 17 1.73-1", "m17 3.34-1 1.73", "m11 13.73-4 6.93"],
        minus: ["M5 12h14"],
        x: ["M18 6 6 18", "m6 6 12 12"],
        chevron: ["m6 9 6 6 6-6"],
        reset: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
        cloud: ["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z", "M12 12v9", "m8 17 4 4 4-4"],
        upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m17 8-5-5-5 5", "M12 3v12"],
        download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"]
    };
    const icon = name => s("svg", {
        width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
        "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", style: "display:block"
    }, ...ICONS[name].map(d => s("path", { d })));

    const CSS = `
        #fysc { position:fixed !important; bottom:20px; right:20px; width:236px; max-width:calc(100vw - 16px); box-sizing:border-box;
            max-height:calc(100vh - 24px); overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(255,255,255,.25) transparent;
            padding:12px 14px; border-radius:16px; font:11px/1.5em monospace; color:#fff; z-index:2147483647;
            user-select:none; -webkit-user-select:none; background:rgba(25,25,25,.55);
            -webkit-backdrop-filter:blur(14px); backdrop-filter:blur(14px);
            box-shadow:0 8px 32px rgba(0,0,0,.45); border:1px solid rgba(255,255,255,.15); }
        #fysc button, #fysc input, #fysc textarea { font-family:inherit; }
        #fysc textarea.inp { resize:vertical; min-height:54px; max-height:140px; line-height:1.4; white-space:pre; overflow:auto; scrollbar-width:thin; }
        #fysc .hd { display:flex; align-items:center; justify-content:space-between; padding-bottom:8px; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,.1); cursor:grab; touch-action:none; }
        #fysc.min .hd { padding-bottom:0; margin-bottom:0; border-bottom:0; }
        #fysc .tt { display:flex; align-items:center; gap:6px; font-size:12.5px; font-weight:bold; }
        #fysc .ctl { display:flex; align-items:center; gap:2px; }
        #fysc .ib { box-sizing:border-box; width:24px; height:24px; min-width:24px; flex:none; margin:0; padding:0; border:0; border-radius:7px;
            display:grid; place-items:center; line-height:0; background:transparent; color:rgba(255,255,255,.65); cursor:pointer; transition:all .25s ease; }
        #fysc .ib svg { display:block; width:14px; height:14px; margin:0; flex:none; pointer-events:none; }
        #fysc .ib:hover, #fysc .ib.on { background:rgba(255,255,255,.15); color:#fff; }
        #fysc .dv.lbl { display:flex; align-items:center; gap:8px; height:auto; margin:10px 0 8px; background:none; font-size:9.5px; color:rgba(255,255,255,.5); white-space:nowrap; }
        #fysc .dv.lbl.first { margin-top:2px; }
        #fysc .dv.lbl::before, #fysc .dv.lbl::after { content:""; flex:1; height:1px; background:rgba(255,255,255,.1); }
        #fysc .dv { height:1px; margin:8px 0; background:rgba(255,255,255,.1); }
        #fysc .row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
        #fysc .vl { font-weight:bold; }
        #fysc .ell { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        #fysc .num, #fysc .inp { box-sizing:border-box; color:#fff; background:rgba(255,255,255,.15); border:none; outline:none; border-radius:6px; }
        #fysc .num:disabled { opacity:.4; cursor:not-allowed; }
        #fysc .ck-row + .ck-row { margin-top:8px; }
        #fysc .num { width:50px; padding:2px; text-align:center; font-size:11px; }
        #fysc .num.wide { width:60px; }
        #fysc .fold { margin-top:6px; border-top:1px solid rgba(255,255,255,.1); }
        #fysc .fold-hd { display:flex; align-items:center; justify-content:space-between; width:100%; margin:0; padding:7px 0 5px; border:0; background:none; color:rgba(255,255,255,.7); font-size:10px; letter-spacing:.3px; cursor:pointer; transition:color .2s; }
        #fysc .fold-hd:hover, #fysc .fold-hd.open { color:#fff; }
        #fysc .fold-hd svg { width:12px; height:12px; transition:transform .2s; }
        #fysc .fold-hd.open svg { transform:rotate(180deg); }
        #fysc .fold-body { padding:2px 0 4px; }
        #fysc .num { -moz-appearance:textfield; appearance:textfield; }
        #fysc .num::-webkit-inner-spin-button, #fysc .num::-webkit-outer-spin-button { -webkit-appearance:none; margin:0; }
        #fysc .inp { width:100%; padding:5px 8px; font-size:11px; user-select:text; }
        #fysc .field { display:flex; flex-direction:column; gap:3px; margin-bottom:6px; }
        #fysc .acts { display:flex; gap:6px; }
        #fysc .act { flex:1; padding:7px; border:none; border-radius:8px; color:#fff; font-size:12px; font-weight:bold;
            text-transform:capitalize; cursor:pointer; transition:all .25s ease; display:flex; align-items:center; justify-content:center; gap:6px; }
        #fysc .act:hover { filter:brightness(1.12); }
        #fysc .start { background:#27ae60; }
        #fysc .stop { background:#e74c3c; }
        #fysc .sec { background:rgba(255,255,255,.15); }
        #fysc .burst { background:rgba(155,89,182,.9); }
        #fysc.anim .vw { animation:fysc-vin .26s cubic-bezier(.2,.8,.2,1) both; }
        #fysc .vw.out { opacity:0; transform:translateX(var(--dx,0px)); transition:opacity .13s ease-in, transform .13s ease-in; }
        #fysc .ck-row { display:flex; align-items:center; justify-content:space-between; gap:10px; margin:0; cursor:pointer; }
        #fysc .ck-row small { display:block; font-size:9.5px; line-height:1.3; color:rgba(255,255,255,.55); }
        #fysc .ck { -webkit-appearance:none; appearance:none; box-sizing:border-box; position:relative; width:14px; height:14px; margin:0; flex:none;
            border-radius:4px; border:1px solid rgba(255,255,255,.3); background:rgba(255,255,255,.1); cursor:pointer; transition:all .2s; }
        #fysc .ck-wrap { position:relative; display:block; width:14px; height:14px; flex:none; }
        #fysc .ck-wrap .ck { position:absolute; inset:0; }
        #fysc .ck-wrap svg { position:absolute; left:2px; top:2px; width:10px; height:10px; color:#111; opacity:0; pointer-events:none; transition:opacity .15s; }
        #fysc .ck:checked + svg { opacity:1; }
        #fysc .ck:hover { border-color:rgba(255,255,255,.6); }
        #fysc .ck:checked { background:rgba(255,255,255,.9); border-color:#fff; }
        #fysc .prev { padding:6px 8px; border-radius:6px; background:rgba(255,255,255,.1); font-size:10.5px; overflow-wrap:anywhere; }
        @keyframes fysc-vin { from { opacity:0; transform:translateX(var(--dx-in,0px)); } to { opacity:1; transform:none; } }
        #fysc .dd { position:relative; }
        #fysc .dd-btn { display:flex; align-items:center; gap:4px; padding:2px 5px 2px 9px; border:1px solid rgba(255,255,255,.16); border-radius:7px; background:rgba(255,255,255,.12); color:#fff; font-size:11px; cursor:pointer; transition:background .2s,border-color .2s; }
        #fysc .dd-btn:hover, #fysc .dd.open .dd-btn { background:rgba(255,255,255,.2); border-color:rgba(255,255,255,.3); }
        #fysc .dd-btn svg { width:12px; height:12px; transition:transform .2s; }
        #fysc .dd.open .dd-btn svg { transform:rotate(180deg); }
        #fysc .dd-pop { display:none; position:absolute; top:calc(100% + 6px); right:0; z-index:5; grid-template-columns:repeat(5,30px); gap:4px; padding:6px; border-radius:11px; background:rgba(20,20,24,.96); border:1px solid rgba(255,255,255,.16); box-shadow:0 10px 28px rgba(0,0,0,.55); }
        #fysc .dd.open .dd-pop { display:grid; animation:fysc-pop .16s cubic-bezier(.2,.8,.2,1); transform-origin:top right; }
        #fysc .dd-item { height:24px; border:0; border-radius:6px; background:transparent; color:rgba(255,255,255,.8); font-size:10.5px; cursor:pointer; transition:background .15s; }
        #fysc .dd-item:hover { background:rgba(255,255,255,.16); color:#fff; }
        #fysc .dd-item.on { background:rgba(255,255,255,.9); color:#111; font-weight:bold; }
        @keyframes fysc-pop { from { opacity:0; transform:translateY(-4px) scale(.96); } to { opacity:1; transform:none; } }
        #fysc .cmd-list { max-height:126px; overflow-y:auto; margin:6px -4px 0 0; padding-right:4px; scrollbar-width:thin; scrollbar-color:rgba(255,255,255,.25) transparent; }
        #fysc .mini { display:flex; align-items:center; gap:5px; padding:3px 8px; border:1px solid rgba(255,255,255,.18); border-radius:6px; background:rgba(255,255,255,.1); color:#fff; font-size:10px; cursor:pointer; }
        #fysc .mini:hover { background:rgba(255,255,255,.2); }
        #fysc .mini.cap { background:rgba(255,255,255,.9); color:#111; font-weight:bold; }
        #fysc .mini.bad { border-color:#e74c3c; }
        #fysc .mini svg { width:11px; height:11px; }
        #fysc .scfg { margin-top:8px; padding:6px 8px; border-radius:8px; background:rgba(255,255,255,.06); }
        #fysc .rst { margin:8px 0; font-size:10px; color:rgba(255,255,255,.6); }
        #fysc .row2 { display:flex; justify-content:space-between; align-items:center; gap:8px; }

        #fysc .cloud-panel { display:flex; flex-direction:column; gap:8px; margin-top:10px; }
        #fysc .cloud-desc { font-size:9.5px; color:rgba(255,255,255,.6); text-align:center; margin-bottom:2px; }
        #fysc .cloud-btn { display:flex; align-items:center; justify-content:center; gap:6px; width:100%; padding:8px; border-radius:8px; font-weight:bold; font-size:12px; cursor:pointer; transition:all .2s; border:none; }
        #fysc .cloud-btn.export { background:#27ae60; color:#fff; }
        #fysc .cloud-btn.export:hover { filter:brightness(1.15); }
        #fysc .cloud-btn.import { background:rgba(255,255,255,.15); color:#fff; border:1px solid rgba(255,255,255,.1); }
        #fysc .cloud-btn.import:hover { background:rgba(255,255,255,.25); }

        #fysc-float { position:fixed !important; bottom:20px; left:20px; z-index:2147483647; display:none;
            padding:8px 14px; border-radius:12px; border:1px solid rgba(255,255,255,.2); color:#fff; font:bold 12px monospace;
            cursor:grab; box-shadow:0 6px 20px rgba(0,0,0,.45); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px);
            transition:filter .2s ease, background .2s ease; user-select:none; -webkit-user-select:none; touch-action:none; }
        #fysc-float.on { display:flex; align-items:center; gap:6px; }
        #fysc-float.start { background:rgba(39,174,96,.9); }
        #fysc-float.stop { background:rgba(231,76,60,.9); }
        #fysc-float:hover { filter:brightness(1.15); }
        #fysc-float.dragging { cursor:grabbing; transition:none; }
    `;

    function drag(hd, el = ui) {
        let st = null, nx = 0, ny = 0, raf = 0;
        const set = (p, v) => el.style.setProperty(p, v, "important");
        const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
        const apply = () => { raf = 0; set("left", nx + "px"); set("top", ny + "px"); };
        const end = () => {
            if (!st) return;
            cancelAnimationFrame(raf);
            apply();
            st = null; isDragging = false;
        };
        hd.onpointerdown = e => {
            if (e.button || e.target.closest("button")) return;
            const r = el.getBoundingClientRect();
            st = { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
            nx = r.left; ny = r.top; isDragging = true;
            set("left", nx + "px"); set("top", ny + "px"); set("right", "auto"); set("bottom", "auto");
            hd.setPointerCapture(e.pointerId);
            e.preventDefault();
        };
        hd.onpointermove = e => {
            if (!st) return;
            nx = clamp(e.clientX - st.x, 0, innerWidth - st.w);
            ny = clamp(e.clientY - st.y, 0, innerHeight - st.h);
            if (!raf) raf = requestAnimationFrame(apply);
        };
        hd.onpointerup = hd.onpointercancel = hd.onlostpointercapture = end;
    }

    function makeFloatDraggable(btn) {
        let st = null, nx = 0, ny = 0, raf = 0, moved = false;
        const set = (p, v) => btn.style.setProperty(p, v, "important");
        const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
        const apply = () => { raf = 0; set("left", nx + "px"); set("top", ny + "px"); };
        const savePos = () => { S.floatPos = { left: nx, top: ny }; persist(); };
        const end = e => {
            if (!st) return;
            cancelAnimationFrame(raf);
            apply();
            btn.classList.remove("dragging");
            if (moved) savePos();
            const wasMoved = moved;
            st = null; moved = false;
            if (!wasMoved && e && e.type !== "pointercancel") setActive(!S.active);
        };
        btn.onpointerdown = e => {
            if (e.button) return;
            const r = btn.getBoundingClientRect();
            st = { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height, sx: e.clientX, sy: e.clientY };
            nx = r.left; ny = r.top; moved = false;
            btn.classList.add("dragging");
            set("left", nx + "px"); set("top", ny + "px"); set("right", "auto"); set("bottom", "auto");
            btn.setPointerCapture(e.pointerId);
            e.preventDefault();
        };
        btn.onpointermove = e => {
            if (!st) return;
            if (!moved && Math.abs(e.clientX - st.sx) + Math.abs(e.clientY - st.sy) < 4) return;
            moved = true;
            nx = clamp(e.clientX - st.x, 0, innerWidth - st.w);
            ny = clamp(e.clientY - st.y, 0, innerHeight - st.h);
            if (!raf) raf = requestAnimationFrame(apply);
        };
        btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = end;
    }

    const row = (label, node) => h("div", { className: "row" }, h("span", {}, label), node);
    const row2 = (label, node) => h("div", { className: "row2" }, h("span", {}, label), node);
    const act = (cls, text, onclick, iconName) => h("button", { type: "button", className: "act " + cls, onclick }, iconName ? icon(iconName) : "", text);
    const ib = (name, title, onclick, on, extra = "") => h("button", { type: "button", className: ("ib " + extra + (on ? " on" : "")).trim(), title, onclick }, icon(name));

    const softRender = () => {
        if (!ui || isDragging || capturing || S.minimized || settingsOpen || cloudOpen) return;
        const a = document.activeElement;
        if (a && ui.contains(a) && a.matches("input, textarea")) return;
        render();
    };

    function render() {
        if (!ui) return;
        const header = h("div", { className: "hd" },
            h("div", { className: "tt" }, "🧊 Auto Chat"),
            h("div", { className: "ctl" },
                ib("cloud", "Export/Import", () => go(cloudOpen ? -1 : 1, () => { cloudOpen = !cloudOpen; settingsOpen = false; S.minimized = false; persist(); }), cloudOpen),
                ib("settings", "Settings", () => go(settingsOpen ? -1 : 1, () => { settingsOpen = !settingsOpen; cloudOpen = false; S.minimized = false; persist(); }), settingsOpen, "gear"),
                ib("minus", "Minimize", () => go(0, () => { S.minimized = !S.minimized; settingsOpen = false; cloudOpen = false; persist(); })),
                ib("x", "Close", () => { S.active = false; burstCancel = true; persist(); ui.remove(); ui = null; if (floatBtn) floatBtn.remove(); floatBtn = null; })
            )
        );
        ui.replaceChildren(header);
        ui.classList.toggle("min", S.minimized);
        drag(header);

        if (!S.minimized) {
            if (cloudOpen) ui.append(cloudView());
            else if (settingsOpen) ui.append(settingsView());
            else ui.append(mainView());
        }
        updateFloatBtn();
    }

    function updateFloatBtn() {
        if (!floatBtn) return;
        floatBtn.classList.toggle("on", S.floatingStartStop);
        floatBtn.classList.toggle("start", !S.active);
        floatBtn.classList.toggle("stop", S.active);
        floatBtn.textContent = S.active ? "■ Stop" : "▶ Start";
        if (S.floatPos) {
            floatBtn.style.setProperty("left", S.floatPos.left + "px", "important");
            floatBtn.style.setProperty("top", S.floatPos.top + "px", "important");
            floatBtn.style.setProperty("right", "auto", "important");
            floatBtn.style.setProperty("bottom", "auto", "important");
        }
    }

    const ckbox = checked => {
        const input = h("input", { type: "checkbox", className: "ck", checked });
        const mark = s("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 3.5, "stroke-linecap": "round", "stroke-linejoin": "round" },
            s("path", { d: "M20 6 9 17l-5-5" }));
        return [h("span", { className: "ck-wrap" }, input, mark), input];
    };

    let navigating = false;
    function go(dir, change) {
        if (navigating || !ui) return;
        navigating = true;
        const old = ui.querySelector(".vw"), h0 = ui.offsetHeight;
        ui.style.setProperty("--dx", -dir * 14 + "px");
        ui.style.setProperty("--dx-in", dir * 14 + "px");
        ui.style.overflow = "hidden";
        if (old) old.classList.add("out");
        setTimeout(() => {
            change();
            ui.classList.add("anim");
            render();
            const h1 = ui.offsetHeight;
            ui.style.height = h0 + "px";
            void ui.offsetHeight;
            ui.style.transition = "height .28s cubic-bezier(.2,.8,.2,1)";
            ui.style.height = h1 + "px";
            setTimeout(() => {
                ui.classList.remove("anim");
                ui.style.height = ui.style.transition = ui.style.overflow = "";
                navigating = false;
            }, 300);
        }, old ? 130 : 0);
    }

    const cmdListNow = () => {
        const l = S.commands.slice(0, S.cmdCount).filter(Boolean);
        return l.length ? l : ["behindthescenes"];
    };

    const keyName = c => (c || "").replace(/^(Digit|Key)/, "") || "-";

    const animH = (h0, h1) => {
        if (!ui || h0 === h1) return;
        ui.style.overflow = "hidden";
        ui.style.height = h0 + "px";
        void ui.offsetHeight;
        ui.style.transition = "height .22s cubic-bezier(.2,.8,.2,1)";
        ui.style.height = h1 + "px";
        setTimeout(() => { ui.style.height = ui.style.transition = ui.style.overflow = ""; }, 240);
    };

    const section = (key, title, ...kids) => {
        const open = !!S.sections[key];
        const body = h("div", { className: "fold-body", style: open ? "" : "display:none" }, ...kids);
        const btn = h("button", { type: "button", className: "fold-hd" + (open ? " open" : "") }, h("span", {}, title), icon("chevron"));
        btn.onclick = () => {
            const h0 = ui.offsetHeight;
            const now = !S.sections[key];
            S.sections[key] = now;
            btn.classList.toggle("open", now);
            body.style.display = now ? "" : "none";
            persist();
            animH(h0, ui.offsetHeight);
        };
        return h("div", { className: "fold" }, btn, body);
    };

    const keyBtn = which => {
        const other = which === "keyStart" ? "keyStop" : "keyStart";
        const b = h("button", { type: "button", className: "mini", style: "min-width:44px;justify-content:center" }, keyName(S[which]));
        b.onclick = () => {
            if (capturing) return;
            capturing = true;
            b.classList.add("cap");
            b.textContent = "press key...";
            const handler = e => {
                if (/^(Shift|Control|Alt|Meta)(Left|Right)$/.test(e.code)) return;
                e.preventDefault();
                e.stopPropagation();
                window.removeEventListener("keydown", handler, true);
                capturing = false;
                b.classList.remove("cap");
                if (e.code !== "Escape" && e.code !== S[other]) { S[which] = e.code; persist(); }
                else if (e.code === S[other]) { b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 1200); }
                b.textContent = keyName(S[which]);
                softRender();
            };
            window.addEventListener("keydown", handler, true);
        };
        return b;
    };

    function setActive(v) {
        if (S.active === v) return;
        S.active = v;
        startTime = v ? Date.now() : null;
        persist();
        softRender();
        updateFloatBtn();
    }

    const getIntervalDelay = () => {
        if (!S.intervalRandom) return S.interval;
        const lo = Math.min(S.intervalMin, S.intervalMax);
        const hi = Math.max(S.intervalMin, S.intervalMax);
        return Math.round(lo + Math.random() * (hi - lo));
    };

    const getBurstDelay = () => {
        if (!S.burstDelayRandom) return S.burstDelay;
        const lo = Math.min(S.burstDelayMin, S.burstDelayMax);
        const hi = Math.max(S.burstDelayMin, S.burstDelayMax);
        return Math.round(lo + Math.random() * (hi - lo));
    };

    function mainView() {
        const interval = h("input", { className: "num", type: "number", min: 0.5, step: 0.1, value: S.interval / 1000, disabled: S.superMode || S.intervalRandom, title: S.superMode ? "Not used in Asuper Mode" : (S.intervalRandom ? "Randomized" : "") });
        interval.onchange = () => {
            const v = Number(String(interval.value).replace(",", "."));
            if (Number.isFinite(v) && v >= 0.5) { S.interval = Math.round(v * 1000); persist(); }
            interval.value = S.interval / 1000;
        };

        const iRandomEl = ckbox(S.intervalRandom);
        iRandomEl[1].onchange = () => { S.intervalRandom = iRandomEl[1].checked; persist(); render(); };
        const iMin = h("input", { className: "num wide", type: "number", min: 0.5, step: 0.1, value: S.intervalMin / 1000 });
        iMin.onchange = () => {
            const v = Number(String(iMin.value).replace(",", "."));
            if (Number.isFinite(v) && v >= 0.5) { S.intervalMin = Math.round(v * 1000); persist(); }
            iMin.value = S.intervalMin / 1000;
        };
        const iMax = h("input", { className: "num wide", type: "number", min: 0.5, step: 0.1, value: S.intervalMax / 1000 });
        iMax.onchange = () => {
            const v = Number(String(iMax.value).replace(",", "."));
            if (Number.isFinite(v) && v >= 0.5) { S.intervalMax = Math.round(v * 1000); persist(); }
            iMax.value = S.intervalMax / 1000;
        };

        const bMsg = h("input", { className: "inp", value: S.burstMessage, placeholder: "optional" });
        bMsg.oninput = () => { S.burstMessage = bMsg.value; persist(); };
        const bCmds = h("textarea", { className: "inp", value: S.burstCommands, placeholder: "empty = use autochat commands", rows: 3, spellcheck: false });
        bCmds.oninput = () => { S.burstCommands = bCmds.value; persist(); };
        const bQty = h("input", { className: "num", type: "number", min: 1, step: 1, value: S.burstCount });
        bQty.onchange = () => {
            const v = Math.floor(Number(bQty.value));
            if (Number.isFinite(v) && v >= 1) { S.burstCount = v; persist(); }
            bQty.value = S.burstCount;
        };
        const bDly = h("input", { className: "num wide", type: "number", min: 0, step: 50, value: S.burstDelay, disabled: S.burstDelayRandom });
        bDly.onchange = () => {
            const v = Math.floor(Number(bDly.value));
            if (Number.isFinite(v) && v >= 0) { S.burstDelay = v; persist(); }
            bDly.value = S.burstDelay;
        };

        const bDRandEl = ckbox(S.burstDelayRandom);
        bDRandEl[1].onchange = () => { S.burstDelayRandom = bDRandEl[1].checked; persist(); render(); };
        const bDMin = h("input", { className: "num wide", type: "number", min: 0, step: 50, value: S.burstDelayMin });
        bDMin.onchange = () => {
            const v = Math.floor(Number(bDMin.value));
            if (Number.isFinite(v) && v >= 0) { S.burstDelayMin = v; persist(); }
            bDMin.value = S.burstDelayMin;
        };
        const bDMax = h("input", { className: "num wide", type: "number", min: 0, step: 50, value: S.burstDelayMax });
        bDMax.onchange = () => {
            const v = Math.floor(Number(bDMax.value));
            if (Number.isFinite(v) && v >= 0) { S.burstDelayMax = v; persist(); }
            bDMax.value = S.burstDelayMax;
        };

        const bAppend = h("input", { type: "checkbox", className: "ck", checked: S.burstAppendNumber });
        const bAppendWrap = h("span", { className: "ck-wrap" }, bAppend,
            s("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 3.5, "stroke-linecap": "round", "stroke-linejoin": "round" },
                s("path", { d: "M20 6 9 17l-5-5" })));
        bAppend.onchange = () => { S.burstAppendNumber = bAppend.checked; persist(); };

        const bStart = h("input", { className: "num wide", type: "number", min: 0, step: 1, value: S.burstStartNumber });
        bStart.onchange = () => {
            const v = Math.floor(Number(bStart.value));
            if (Number.isFinite(v) && v >= 0) { S.burstStartNumber = v; persist(); }
            bStart.value = S.burstStartNumber;
        };

        return h("div", { className: "vw" },
            row("Status:", h("span", { className: "vl", style: `color:${S.active ? "#27ae60" : "#e74c3c"}` }, S.active ? "on" : "off")),
            row("Interval:", h("span", {}, interval, " s")),
            h("label", { className: "ck-row", style: "margin-top:4px" }, h("div", {}, "Random interval", h("small", {}, "Pick random between min and max")), iRandomEl[0]),
            S.intervalRandom ? h("div", { style: "margin-top:4px" }, row2("Min:", h("span", {}, iMin, " s")), h("div", { style: "margin-top:4px" }, row2("Max:", h("span", {}, iMax, " s")))) : "",
            S.superMode ? row("Asuper:", h("span", { id: "fysc-super", style: "color:#a78bfa" }, superInfo)) : "",
            burstInfo ? row("Burst:", h("span", { id: "fysc-burst", style: "color:#c084fc" }, burstInfo)) : "",
            S.autoStop && S.active ? row("Stopping in:", h("span", { style: "color:#e67e22;font-weight:bold" }, getStopTimeLeft())) : "",
            h("div", { className: "dv lbl" }, "Stats"),
            h("div", { className: "ell" }, "Current: " + cmdListNow().join(", ")),
            h("div", { className: "ell", title: S.lastMessage }, "Last: " + (S.lastMessage || "-")),
            row("Sent last hour:", h("span", { style: "color:lime" }, String(sentLastHour()))),
            lastError && (S.active || burstRunning) ? h("div", { className: "ell", style: "color:#ff6b5e", title: lastError }, "⚠ " + lastError) : "",
            section("burst", "Burst",
                h("div", { className: "field" }, h("label", {}, "Commands (optional, one per line)"), bCmds),
                h("div", { className: "field" }, h("label", {}, "Message (optional, sent after each !command)"), bMsg),
                row2("Amount:", bQty),
                h("div", { style: "margin-top:4px" }, row2("Delay:", h("span", {}, bDly, " ms"))),
                h("label", { className: "ck-row", style: "margin-top:6px" }, h("div", {}, "Random delay", h("small", {}, "Pick random between min and max")), bDRandEl[0]),
                S.burstDelayRandom ? h("div", { style: "margin-top:4px" }, row2("Min:", bDMin), h("div", { style: "margin-top:4px" }, row2("Max:", bDMax))) : "",
                h("label", { className: "ck-row", style: "margin-top:6px" }, h("div", {}, "Append number", h("small", {}, "Increment number at the end")), bAppendWrap),
                h("div", { style: "margin-top:4px" }, row2("Start number:", bStart))
            ),
            section("keys", "Keybinds",
                row2("Start:", keyBtn("keyStart")),
                h("div", { style: "margin-top:4px" }, row2("Stop:", keyBtn("keyStop")))
            ),
            h("div", { className: "dv" }),
            h("div", { className: "acts" },
                act(S.active ? "stop" : "start", S.active ? "stop" : "start", () => setActive(!S.active)),
                act("burst", burstRunning ? "stop burst" : "burst", runBurst)
            )
        );
    }

    function cloudView() {
        const fileInput = h("input", { type: "file", accept: ".json", style: "display:none" });

        fileInput.onchange = e => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = ev => {
                try {
                    const decoded = JSON.parse(ev.target.result);
                    if (!Array.isArray(decoded.commands)) throw new Error("Invalid structure");

                    S.commands = decoded.commands;
                    S.cmdCount = decoded.cmdCount || 1;
                    S.message = typeof decoded.message === "string" ? decoded.message : "";
                    S.appendNumber = decoded.appendNumber !== false;
                    S.superMode = decoded.superMode || false;
                    S.superBurst = decoded.superBurst || 10;
                    S.superCooldown = decoded.superCooldown || 20;
                    S.interval = Math.max(500, decoded.interval || 3000);
                    S.intervalRandom = decoded.intervalRandom === true;
                    S.intervalMin = Math.max(500, decoded.intervalMin || 2600);
                    S.intervalMax = Math.max(500, decoded.intervalMax || 2700);
                    S.autoStop = decoded.autoStop || false;
                    S.autoStopHours = decoded.autoStopHours || 5;
                    S.burstMessage = typeof decoded.burstMessage === "string" ? decoded.burstMessage : "boost to blue flame";
                    S.burstCommands = typeof decoded.burstCommands === "string" ? decoded.burstCommands : S.burstCommands;
                    S.burstCount = decoded.burstCount || 20;
                    S.burstDelay = Number.isFinite(decoded.burstDelay) ? decoded.burstDelay : 250;
                    S.burstDelayRandom = decoded.burstDelayRandom === true;
                    S.burstDelayMin = Number.isFinite(decoded.burstDelayMin) ? decoded.burstDelayMin : 2600;
                    S.burstDelayMax = Number.isFinite(decoded.burstDelayMax) ? decoded.burstDelayMax : 2700;
                    S.burstAppendNumber = decoded.burstAppendNumber !== false;
                    S.burstStartNumber = Number.isFinite(decoded.burstStartNumber) ? decoded.burstStartNumber : 1;
                    S.keyStart = decoded.keyStart || "Digit1";
                    S.keyStop = decoded.keyStop || "Digit2";
                    S.prefill = decoded.prefill !== false;
                    S.randomCmds = decoded.randomCmds === true;
                    S.floatingStartStop = decoded.floatingStartStop === true;
                    S.currentIdx = 0;
                    persist();
                    alert("✅ Config loaded successfully!");
                    go(-1, () => { cloudOpen = false; });
                } catch (err) {
                    alert("❌ Invalid JSON file. Make sure it's a valid Auto Chat config.");
                }
                fileInput.value = "";
            };
            reader.readAsText(file);
        };

        const exportAction = () => {
            const config = {
                commands: S.commands,
                cmdCount: S.cmdCount,
                message: S.message,
                appendNumber: S.appendNumber,
                superMode: S.superMode,
                superBurst: S.superBurst,
                superCooldown: S.superCooldown,
                interval: S.interval,
                intervalRandom: S.intervalRandom,
                intervalMin: S.intervalMin,
                intervalMax: S.intervalMax,
                autoStop: S.autoStop,
                autoStopHours: S.autoStopHours,
                burstMessage: S.burstMessage,
                burstCommands: S.burstCommands,
                burstCount: S.burstCount,
                burstDelay: S.burstDelay,
                burstDelayRandom: S.burstDelayRandom,
                burstDelayMin: S.burstDelayMin,
                burstDelayMax: S.burstDelayMax,
                burstAppendNumber: S.burstAppendNumber,
                burstStartNumber: S.burstStartNumber,
                keyStart: S.keyStart,
                keyStop: S.keyStop,
                prefill: S.prefill,
                randomCmds: S.randomCmds,
                floatingStartStop: S.floatingStartStop
            };
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(config, null, 2));
            const a = document.createElement("a");
            a.href = dataStr;
            a.download = "autochat_config.json";
            document.body.appendChild(a);
            a.click();
            a.remove();
        };

        return h("div", { className: "cloud vw" },
            h("div", { className: "dv lbl first" }, "Backup & Share"),

            h("div", { className: "cloud-panel" },
                h("div", { className: "cloud-desc" }, "Save your current settings to a file."),
                h("button", { type: "button", className: "cloud-btn export", onclick: exportAction }, icon("download"), "Export Config"),

                h("div", { className: "dv", style: "margin: 4px 0;" }),

                h("div", { className: "cloud-desc" }, "Load settings from a saved file."),
                fileInput,
                h("button", { type: "button", className: "cloud-btn import", onclick: () => fileInput.click() }, icon("upload"), "Import Config")
            ),

            h("div", { className: "dv" }),
            h("div", { className: "acts" }, act("sec", "Back", () => go(-1, () => { cloudOpen = false; })))
        );
    }

    function settingsView() {
        const cmds = Array.from({ length: 10 }, (_, i) => (S.commands && S.commands[i]) || "");
        let cnt = S.cmdCount;
        let append = S.appendNumber;
        let superOn = S.superMode;
        let autoStopOn = S.autoStop;
        let prefillOn = S.prefill;
        let randomOn = S.randomCmds;
        let floatOn = S.floatingStartStop;

        const animateHeight = (h0, h1) => {
            if (h0 === h1) return;
            ui.style.overflow = "hidden";
            ui.style.height = h0 + "px";
            void ui.offsetHeight;
            ui.style.transition = "height .22s cubic-bezier(.2,.8,.2,1)";
            ui.style.height = h1 + "px";
            setTimeout(() => { ui.style.height = ui.style.transition = ui.style.overflow = ""; }, 240);
        };

        const cmdListEl = h("div", { className: "cmd-list" });
        const buildCmdList = () => {
            cmdListEl.replaceChildren(...Array.from({ length: cnt }, (_, i) => {
                const inp = h("input", { className: "inp cmd", "data-i": i, value: cmds[i], placeholder: i ? "command " + (i + 1) : "behindthescenes" });
                inp.oninput = () => { cmds[i] = inp.value; refresh(); };
                return h("div", { className: "field" }, h("label", {}, cnt > 1 ? "Command " + (i + 1) : "Command"), inp);
            }));
        };

        const ddLabel = h("span", {}, cnt + "x");
        const ddPop = h("div", { className: "dd-pop" });
        const ddBtn = h("button", { type: "button", className: "dd-btn" }, ddLabel, icon("chevron"));
        const dd = h("div", { className: "dd" }, ddBtn, ddPop);

        const closeDd = () => dd.classList.remove("open");
        ddBtn.onclick = e => { e.stopPropagation(); dd.classList.toggle("open"); };

        const buildDd = () => {
            ddPop.replaceChildren(...Array.from({ length: 10 }, (_, i) => {
                const b = h("button", { type: "button", className: "dd-item" + (i + 1 === cnt ? " on" : ""), textContent: i + 1 + "x" });
                b.onclick = e => {
                    e.stopPropagation();
                    const h0 = ui.offsetHeight;
                    cnt = i + 1;
                    ddLabel.textContent = cnt + "x";
                    ddPop.querySelectorAll(".dd-item").forEach(n => n.classList.toggle("on", n === b));
                    closeDd();
                    buildCmdList();
                    refresh();
                    animateHeight(h0, ui.offsetHeight);
                };
                return b;
            }));
        };
        buildDd();

        const onDocPointerDown = e => {
            if (!ui || !ui.contains(dd)) { document.removeEventListener("pointerdown", onDocPointerDown, true); return; }
            if (!dd.contains(e.target)) closeDd();
        };
        document.addEventListener("pointerdown", onDocPointerDown, true);

        const preview = h("div", { className: "prev" });
        const clean = v => v.trim().replace(/^!+/, "");

        const msg = h("input", { className: "inp", value: S.message, placeholder: "lalallala" });
        const refresh = () => {
            const c = clean(cmds[0]) || "behindthescenes";
            preview.textContent = (`!${c} ${msg.value.trim()}${append ? " " + (S.totalSent + 1) : ""}${cnt > 1 ? ` (+${cnt - 1} more)` : ""}`).trim();
        };
        msg.oninput = refresh;

        const [prefillEl, prefillCk] = ckbox(prefillOn);
        prefillCk.onchange = () => { prefillOn = prefillCk.checked; };

        const [randomEl, randomCk] = ckbox(randomOn);
        randomCk.onchange = () => { randomOn = randomCk.checked; };

        const [appendEl, appendCk] = ckbox(append);
        appendCk.onchange = () => { append = appendCk.checked; refresh(); };

        const [floatEl, floatCk] = ckbox(floatOn);
        floatCk.onchange = () => { floatOn = floatCk.checked; };

        const [superEl, superCk] = ckbox(superOn);
        const sb = h("input", { className: "num", type: "number", min: 1, max: 50, value: S.superBurst });
        const sc = h("input", { className: "num", type: "number", min: 0.5, max: 600, step: 0.1, value: S.superCooldown });
        const scfg = h("div", { className: "scfg", style: superOn ? "" : "display:none" },
            row2("Messages:", sb),
            h("div", { style: "margin-top:4px" }, row2("Cooldown:", h("span", {}, sc, " s")))
        );
        const syncSuperDesc = () => {
            const desc = document.getElementById("fysc-super-desc");
            if (desc) desc.textContent = `${S.superBurst} messages at once, then ${S.superCooldown}s cooldown`;
        };
        const readSuper = () => {
            S.superBurst = Math.min(50, Math.max(1, Math.round(Number(sb.value) || 10)));
            const cd = Number(String(sc.value).replace(",", "."));
            S.superCooldown = Math.min(600, Math.max(0.5, Math.round((Number.isFinite(cd) && cd > 0 ? cd : 20) * 10) / 10));
            sb.value = S.superBurst;
            sc.value = S.superCooldown;
            syncSuperDesc();
            persist();
        };
        sb.onchange = sc.onchange = readSuper;
        superCk.onchange = () => {
            superOn = superCk.checked;
            const h0 = ui.offsetHeight;
            scfg.style.display = superOn ? "" : "none";
            animateHeight(h0, ui.offsetHeight);
        };

        const [autoStopEl, autoStopCk] = ckbox(autoStopOn);
        const stopTimeInput = h("input", { className: "num", type: "number", min: 0.1, step: 0.5, value: S.autoStopHours });

        const autoStopCfg = h("div", { className: "scfg", style: autoStopOn ? "" : "display:none" },
            row2("Hours:", stopTimeInput)
        );

        autoStopCk.onchange = () => {
            autoStopOn = autoStopCk.checked;
            const h0 = ui.offsetHeight;
            autoStopCfg.style.display = autoStopOn ? "" : "none";
            animateHeight(h0, ui.offsetHeight);
        };

        buildCmdList();
        refresh();

        const nextNum = h("span", { id: "fysc-next" }, "Next number: " + (S.totalSent + 1));
        const resetBtn = h("button", { type: "button", className: "mini", onclick: () => { S.totalSent = 0; S.sentHistory = []; persist(); nextNum.textContent = "Next number: 1"; refresh(); } }, icon("reset"), " Reset counter");

        const cleanup = () => document.removeEventListener("pointerdown", onDocPointerDown, true);
        const close = () => { cleanup(); go(-1, () => { settingsOpen = false; }); };
        const save = () => {
            for (let i = 0; i < cnt; i++) {
                const c = clean(cmds[i]);
                if (!c || /\s/.test(c)) {
                    cmdListEl.querySelectorAll(".cmd")[i]?.focus();
                    return;
                }
            }
            readSuper();
            Object.assign(S, {
                commands: cmds.map(clean),
                cmdCount: cnt,
                currentIdx: 0,
                message: msg.value.trim(),
                appendNumber: append,
                prefill: prefillOn,
                randomCmds: randomOn,
                superMode: superOn,
                autoStop: autoStopOn,
                autoStopHours: Math.max(0.1, Number(stopTimeInput.value) || 5),
                floatingStartStop: floatOn
            });
            persist();
            close();
        };

        return h("div", { className: "set vw" },
            h("div", { className: "dv lbl first" }, "Chat Settings"),
            row2("Commands:", dd),
            cmdListEl,
            h("div", { className: "field" }, h("label", {}, "Message"), msg),
            section("optional", "Optional configs",
            h("label", { className: "ck-row" }, h("div", {}, "Pre-fill message", h("small", {}, "Next message ready in the chat box")), prefillEl),
            h("label", { className: "ck-row" }, h("div", {}, "Random commands", h("small", {}, "Random order instead of sequential")), randomEl),
            h("label", { className: "ck-row" }, h("div", {}, "Append number", h("small", {}, "Message + number at the end")), appendEl),
            h("div", { className: "row2 rst" }, nextNum, resetBtn),
            h("label", { className: "ck-row" }, h("div", {}, "Floating Start/Stop", h("small", {}, "Floating button to control when UI minimized")), floatEl),
            h("label", { className: "ck-row" }, h("div", {}, "Asuper mode", h("small", { id: "fysc-super-desc" }, `${S.superBurst} messages at once, then ${S.superCooldown}s cooldown`)), superEl),
            scfg,
            h("label", { className: "ck-row", style: "margin-top:8px" }, h("div", {}, "Auto Stop", h("small", {}, "Stop sending automatically")), autoStopEl),
            autoStopCfg,
            ),
            h("div", { className: "dv lbl" }, "Preview"),
            preview,
            h("div", { className: "dv" }),
            h("div", { className: "acts" }, act("start", "Save", save), act("sec", "Cancel", close))
        );
    }

    const pick = list => { for (const q of list) { const n = document.querySelector(q); if (n) return n; } return null; };
    const findInput = () => pick([
        'yt-live-chat-text-input-field-renderer #input[contenteditable]',
        '#input[contenteditable]',
        'div[contenteditable="true"]'
    ]);
    const findSend = () => pick([
        'yt-live-chat-message-input-renderer #send-button button',
        '#send-button button',
        'yt-button-renderer#send-button button'
    ]);
    const isDisabled = b => !b || b.disabled || b.getAttribute("aria-disabled") === "true";
    const fireInput = (input, data) => input.dispatchEvent(new InputEvent("input", { bubbles: true, data, inputType: data ? "insertText" : "deleteContent" }));
    const pressEnter = n => ["keydown", "keypress", "keyup"].forEach(type =>
        n.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true })));

    let lastError = "";
    const fail = reason => { lastError = reason; return false; };
    const waitFor = async (cond, max, step = 2) => { for (let t = 0; t < max; t += step) { if (cond()) return true; await sleep(step); } return cond(); };

    let startTime = null;
    const getStopTimeLeft = () => {
        if (!startTime || !S.autoStop) return "-";
        const msLimit = S.autoStopHours * 3600000;
        const msLeft = msLimit - (Date.now() - startTime);
        if (msLeft <= 0) return "0s";

        const sec = Math.floor(msLeft / 1000);
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;

        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    };

    const sentLastHour = () => {
        const cut = Date.now() - 3600000;
        const arr = Array.isArray(S.sentHistory) ? S.sentHistory : [];
        const recent = arr.filter(t => t > cut);
        if (recent.length !== arr.length) {
            S.sentHistory = recent;
            persist();
        }
        return recent.length;
    };

    const recordSend = () => {
        const now = Date.now();
        const arr = Array.isArray(S.sentHistory) ? S.sentHistory : [];
        arr.push(now);
        const cut = now - 3600000;
        S.sentHistory = arr.filter(t => t > cut);
    };

    async function sendText(msg, fast = false) {
        const input = findInput();
        if (!input) return fail("chat input not found");

        input.focus();
        document.execCommand("selectAll", false, null);
        if (!document.execCommand("insertText", false, msg) || input.textContent.trim() !== msg) {
            input.textContent = msg;
            fireInput(input, msg);
        }

        if (fast) await waitFor(() => !isDisabled(findSend()), 300);
        else await sleep(200);

        const btn = findSend();
        if (isDisabled(btn)) pressEnter(input);
        else btn.click();

        const cleared = fast
            ? await waitFor(() => input.textContent.trim() !== msg, 400)
            : (await sleep(300), input.textContent.trim() !== msg);

        if (!cleared) {
            input.textContent = "";
            fireInput(input, "");
            return fail(btn ? "not sent (slow mode / login?)" : "send button not found");
        }

        lastError = "";
        recordSend();
        return true;
    }

    const nextMessage = () => {
        const list = cmdListNow();
        const cmd = list[S.currentIdx % list.length];
        const base = `!${cmd} ${S.message}`.trim();
        return S.appendNumber ? `${base} ${S.totalSent + 1}` : base;
    };

    const randIdx = (n, not) => {
        if (n < 2) return 0;
        let r;
        do { r = Math.floor(Math.random() * n); } while (r === not);
        return r;
    };

    const advanceCounter = msg => {
        const list = cmdListNow();
        S.lastMessage = msg;
        S.totalSent++;
        const cur = S.currentIdx % list.length;
        S.currentIdx = S.randomCmds ? randIdx(list.length, cur) : (cur + 1) % list.length;
        persist();
    };

    async function sendMessage(fast = false) {
        const msg = nextMessage();
        if (!(await sendText(msg, fast))) return false;
        advanceCounter(msg);
        return true;
    }

    const typeInto = (input, text) => {
        const prev = document.activeElement;
        const had = prev === input || input.contains(prev);
        input.focus();
        document.execCommand("selectAll", false, null);
        if (!document.execCommand("insertText", false, text) || input.textContent.trim() !== text) {
            input.textContent = text;
            fireInput(input, text);
        }
        if (!had) {
            if (prev && prev !== document.body && prev.focus) prev.focus();
            else input.blur();
        }
    };

    let prefillMsg = "";
    function syncPrefill(force = false) {
        if (!ui || S.active || burstRunning) return;
        const input = findInput();
        if (!input) return;
        const cur = input.textContent.trim();

        if (!S.prefill) {
            if (prefillMsg && cur === prefillMsg) { input.textContent = ""; fireInput(input, ""); }
            prefillMsg = "";
            return;
        }

        const focused = document.activeElement === input || input.contains(document.activeElement);
        if (focused && !force) return;

        const want = nextMessage();
        if (cur === want) { prefillMsg = want; return; }
        if (cur === "" || cur === prefillMsg) {
            typeInto(input, want);
            prefillMsg = want;
        }
    }

    function onManualSend(e) {
        if (!e.isTrusted || !ui || S.active || burstRunning || !S.prefill) return;
        const t = e.target;
        const isEnter = e.type === "keydown" && e.key === "Enter" && !e.shiftKey && !e.isComposing && t.closest?.("#input");
        const isBtn = e.type === "click" && t.closest?.("#send-button");
        if (!isEnter && !isBtn) return;
        const input = findInput();
        const txt = input ? input.textContent.trim() : "";
        if (!txt) return;
        const wasPrefill = txt === prefillMsg;
        setTimeout(() => {
            if (!input.isConnected || input.textContent.trim() === txt) return;
            if (wasPrefill) advanceCounter(txt);
            syncPrefill(true);
            softRender();
        }, 500);
    }

    let superInfo = "idle";
    const setSuper = t => {
        superInfo = t;
        const n = ui && ui.querySelector("#fysc-super");
        if (n) n.textContent = t;
    };

    const setBurst = t => {
        burstInfo = t;
        const n = ui && ui.querySelector("#fysc-burst");
        if (n) n.textContent = t;
    };

    const burstCmdList = () => {
        const l = (S.burstCommands || "").split(/[\s,]+/).map(c => c.replace(/^!+/, "")).filter(Boolean);
        return l.length ? l : cmdListNow();
    };

    async function runBurst() {
        if (burstRunning) { burstCancel = true; return; }

        const text = (S.burstMessage || "").trim();
        const list = burstCmdList();
        const total = Math.max(1, Math.floor(S.burstCount));
        let done = 0, lastIdx = -1;

        burstRunning = true;
        burstCancel = false;
        burstInfo = `0/${total}`;
        softRender();

        try {
            for (let i = 1; i <= total && !burstCancel; i++) {
                const idx = S.randomCmds ? randIdx(list.length, lastIdx) : (i - 1) % list.length;
                lastIdx = idx;
                const cmd = list[idx];
                const num = S.burstAppendNumber ? ` ${S.burstStartNumber + (i - 1)}` : "";
                const msg = `!${cmd} ${text}${num}`.trim();
                setBurst(`${i}/${total}`);
                if (!(await sendText(msg, true))) { burstInfo = `failed at ${i}/${total}`; break; }
                done++;
                S.lastMessage = msg;
                if (i < total) await sleep(getBurstDelay());
            }
            if (!burstInfo.startsWith("failed")) burstInfo = burstCancel ? `canceled (${done}/${total})` : `done: ${done}x`;
        } catch (e) {
            fail("error: " + (e.message || e));
            burstInfo = "error";
        }

        burstRunning = false;
        persist();
        softRender();
        setTimeout(() => { if (!burstRunning) { burstInfo = ""; softRender(); } }, 3500);
    }

    async function loop() {
        const token = ++loopToken;
        while (token === loopToken) {
            if (burstRunning) { await sleep(100); continue; }

            if (!S.active) {
                if (S.superMode) setSuper("idle");
                startTime = null;
                await sleep(250);
                continue;
            }

            if (!startTime) startTime = Date.now();
            if (S.autoStop) {
                const msLimit = S.autoStopHours * 3600000;
                if (Date.now() - startTime >= msLimit) {
                    S.active = false;
                    startTime = null;
                    persist();
                    softRender();
                    continue;
                }
            }

            const before = lastError;
            let sent = false;
            try {
                if (S.superMode) {
                    for (let i = 0; i < S.superBurst && S.active && S.superMode && !burstRunning && token === loopToken; i++) {
                        if (i % 2 === 0) setSuper(`sending ${i + 1}/${S.superBurst}`);
                        if (!(await sendMessage(true))) break;
                        sent = true;
                    }
                } else {
                    sent = await sendMessage();
                }
                persist();
            } catch (e) { fail("error: " + (e.message || e)); }
            if (sent || lastError !== before) softRender();

            if (S.superMode) {
                let left = Math.round(S.superCooldown * 1000);
                while (left > 0 && S.active && S.superMode && !burstRunning && token === loopToken) {
                    if (S.autoStop && startTime) {
                        const msLimit = S.autoStopHours * 3600000;
                        if (Date.now() - startTime >= msLimit) { S.active = false; startTime = null; persist(); softRender(); break; }
                    }
                    setSuper(`cooldown ${(left / 1000).toFixed(1)}s`);
                    const step = Math.min(100, left);
                    await sleep(step);
                    left -= step;
                }
            } else {
                await sleep(getIntervalDelay());
            }
        }
    }

    function onKey(e) {
        if (capturing || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
        if (!ui) return;
        const t = e.target;
        if (t && (t.isContentEditable || t.closest?.('input, textarea, select, [role="textbox"]'))) return;

        if (e.code === S.keyStart) setActive(true);
        else if (e.code === S.keyStop) setActive(false);
    }

    function init() {
        if (!document.body) return setTimeout(init, 500);
        document.head.append(h("style", {}, CSS));
        ui = h("div", { id: "fysc" });
        document.body.append(ui);

        floatBtn = h("button", { id: "fysc-float", type: "button" });
        makeFloatDraggable(floatBtn);
        document.body.append(floatBtn);

        window.addEventListener("keydown", onKey, true);
        window.addEventListener("keydown", onManualSend, true);
        window.addEventListener("click", onManualSend, true);
        setInterval(() => syncPrefill(false), 800);
        render();
        loop();
    }

    init();
})();
