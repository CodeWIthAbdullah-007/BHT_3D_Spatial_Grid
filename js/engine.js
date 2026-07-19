'use strict';

class SpatialGridEngine {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.running = false;
        this.frame = 0;
        this.fps = 0;
        this.lastTime = 0;
        this.frameTimes = [];

        this.cam = {
            rotX: 0.45, rotY: 0.35, rotZ: 0,
            dist: 700, fov: 900,
            pivotX: 0, pivotY: 0, pivotZ: 0
        };

        this.cfg = {
            gridW: 20, gridH: 20, gridD: 8,
            cellSize: 40,
            drawGrid: true, drawAxes: true,
            drawParticles: true, drawWave: true,
            drawNodes: true, drawEdges: true,
            colorTheme: 'cyan',
            waveSpeed: 1.0, waveAmp: 1.0,
            particleCount: 120,
            nodeCount: 40,
            fogDensity: 0.35
        };

        this.mouse = { x: 0, y: 0, down: false, lastX: 0, lastY: 0, wheel: 0 };
        this.touch = { active: false, lastX: 0, lastY: 0, lastDist: 0 };
        this.keyboard = {};

        this.particles = [];
        this.nodes = [];
        this.edges = [];
        this.wavePhase = 0;

        this.themes = {
            cyan: { primary: '#00d4ff', secondary: '#0055cc', accent: '#00ff88', bg: '#010810' },
            purple: { primary: '#b44fff', secondary: '#5a1acc', accent: '#ff44cc', bg: '#080010' },
            gold: { primary: '#ffd700', secondary: '#cc7700', accent: '#ff8800', bg: '#100800' },
            matrix: { primary: '#00ff44', secondary: '#007722', accent: '#88ff00', bg: '#000800' },
            infra: { primary: '#ff3366', secondary: '#cc0033', accent: '#ff8833', bg: '#100004' },
            ice: { primary: '#88ddff', secondary: '#4499cc', accent: '#ffffff', bg: '#000d14' }
        };

        this._initData();
        this._bindEvents();
        this._resize();
    }

    _initData() {
        this._spawnParticles();
        this._spawnNodes();
    }

    _spawnParticles() {
        this.particles = [];
        const R = this.cfg.gridW * this.cfg.cellSize;
        for (let i = 0; i < this.cfg.particleCount; i++) {
            this.particles.push({
                x: (Math.random() - 0.5) * R * 2,
                y: (Math.random() - 0.5) * R * 2,
                z: (Math.random() - 0.5) * (this.cfg.gridD * this.cfg.cellSize),
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5,
                vz: (Math.random() - 0.5) * 0.3,
                r: Math.random() * 2 + 1,
                life: Math.random(),
                maxLife: Math.random() * 3 + 2,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    _spawnNodes() {
        this.nodes = []; this.edges = [];
        const half = (this.cfg.gridW * this.cfg.cellSize) / 2;
        for (let i = 0; i < this.cfg.nodeCount; i++) {
            const gx = Math.floor(Math.random() * this.cfg.gridW);
            const gz = Math.floor(Math.random() * this.cfg.gridH);
            this.nodes.push({
                x: (gx - this.cfg.gridW / 2) * this.cfg.cellSize,
                y: 0,
                z: (gz - this.cfg.gridH / 2) * this.cfg.cellSize,
                pulse: Math.random() * Math.PI * 2,
                size: Math.random() * 4 + 3,
                active: Math.random() > 0.3
            });
        }
        const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        for (let i = 0; i < this.nodes.length; i++) {
            for (let j = i + 1; j < this.nodes.length; j++) {
                if (dist3(this.nodes[i], this.nodes[j]) < this.cfg.cellSize * 2.2) {
                    this.edges.push([i, j]);
                }
            }
        }
    }

    _bindEvents() {
        const c = this.canvas;
        c.addEventListener('mousedown', e => this._onMouseDown(e));
        c.addEventListener('mousemove', e => this._onMouseMove(e));
        c.addEventListener('mouseup', e => this._onMouseUp(e));
        c.addEventListener('wheel', e => this._onWheel(e), { passive: false });
        c.addEventListener('touchstart', e => this._onTouchStart(e), { passive: false });
        c.addEventListener('touchmove', e => this._onTouchMove(e), { passive: false });
        c.addEventListener('touchend', () => { this.touch.active = false; });
        window.addEventListener('keydown', e => { this.keyboard[e.code] = true; });
        window.addEventListener('keyup', e => { this.keyboard[e.code] = false; });
        window.addEventListener('resize', () => this._resize());
    }

    _onMouseDown(e) { this.mouse.down = true; this.mouse.lastX = e.clientX; this.mouse.lastY = e.clientY; }
    _onMouseUp() { this.mouse.down = false; }
    _onMouseMove(e) {
        this.mouse.x = e.clientX; this.mouse.y = e.clientY;
        if (!this.mouse.down) return;
        const dx = e.clientX - this.mouse.lastX;
        const dy = e.clientY - this.mouse.lastY;
        this.cam.rotY += dx * 0.006;
        this.cam.rotX += dy * 0.006;
        this.cam.rotX = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.cam.rotX));
        this.mouse.lastX = e.clientX; this.mouse.lastY = e.clientY;
    }
    _onWheel(e) {
        e.preventDefault();
        this.cam.dist = Math.max(200, Math.min(2000, this.cam.dist + e.deltaY * 0.6));
    }
    _onTouchStart(e) {
        e.preventDefault();
        if (e.touches.length === 1) {
            this.touch.active = true; this.touch.lastX = e.touches[0].clientX; this.touch.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
            this.touch.lastDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
        }
    }
    _onTouchMove(e) {
        e.preventDefault();
        if (e.touches.length === 1 && this.touch.active) {
            const dx = e.touches[0].clientX - this.touch.lastX;
            const dy = e.touches[0].clientY - this.touch.lastY;
            this.cam.rotY += dx * 0.006; this.cam.rotX += dy * 0.006;
            this.cam.rotX = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.cam.rotX));
            this.touch.lastX = e.touches[0].clientX; this.touch.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
            const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            this.cam.dist = Math.max(200, Math.min(2000, this.cam.dist - (d - this.touch.lastDist) * 1.5));
            this.touch.lastDist = d;
        }
    }

    _resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width || window.innerWidth;
        this.canvas.height = rect.height || Math.max(500, window.innerHeight - 64);
        this.W = this.canvas.width;
        this.H = this.canvas.height;
    }

    _project(x, y, z) {
        const cx = this.cam.rotX, cy = this.cam.rotY;
        const cosY = Math.cos(cy), sinY = Math.sin(cy);
        const cosX = Math.cos(cx), sinX = Math.sin(cx);
        let rx = x * cosY - z * sinY;
        let rz = x * sinY + z * cosY;
        let ry = y;
        let fy = ry * cosX - rz * sinX;
        let fz = ry * sinX + rz * cosX;
        fz += this.cam.dist;
        if (fz <= 0) return null;
        const scale = this.cam.fov / fz;
        return {
            sx: this.W / 2 + rx * scale,
            sy: this.H / 2 + fy * scale,
            scale, depth: fz
        };
    }

    _theme() { return this.themes[this.cfg.colorTheme] || this.themes.cyan; }
    _hex2rgb(hex) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `${r},${g},${b}`;
    }

    _drawGrid(t) {
        if (!this.cfg.drawGrid) return;
        const ctx = this.ctx, theme = this._theme();
        const W = this.cfg.gridW, H = this.cfg.gridH, CS = this.cfg.cellSize;
        const offX = -W / 2 * CS, offZ = -H / 2 * CS;
        const rgb = this._hex2rgb(theme.primary);

        for (let i = 0; i <= W; i++) {
            const x = offX + i * CS;
            const pA = this._project(x, 0, offZ);
            const pB = this._project(x, 0, offZ + H * CS);
            if (!pA || !pB) continue;
            const waveShift = Math.sin(i * 0.4 + t * this.cfg.waveSpeed) * 3 * this.cfg.waveAmp;
            const alpha = 0.08 + 0.12 * ((Math.sin(i * 0.3 + t * 0.5) + 1) / 2);
            ctx.beginPath();
            ctx.moveTo(pA.sx, pA.sy + waveShift * pA.scale);
            ctx.lineTo(pB.sx, pB.sy + waveShift * pB.scale);
            ctx.strokeStyle = `rgba(${rgb},${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
        }
        for (let j = 0; j <= H; j++) {
            const z = offZ + j * CS;
            const pA = this._project(offX, 0, z);
            const pB = this._project(offX + W * CS, 0, z);
            if (!pA || !pB) continue;
            const waveShift = Math.sin(j * 0.4 + t * this.cfg.waveSpeed) * 3 * this.cfg.waveAmp;
            const alpha = 0.08 + 0.12 * ((Math.sin(j * 0.3 + t * 0.5) + 1) / 2);
            ctx.beginPath();
            ctx.moveTo(pA.sx, pA.sy + waveShift * pA.scale);
            ctx.lineTo(pB.sx, pB.sy + waveShift * pB.scale);
            ctx.strokeStyle = `rgba(${rgb},${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
        }
    }

    _drawWave(t) {
        if (!this.cfg.drawWave) return;
        const ctx = this.ctx, theme = this._theme();
        const W = this.cfg.gridW, H = this.cfg.gridH, CS = this.cfg.cellSize;
        const offX = -W / 2 * CS, offZ = -H / 2 * CS;
        const rgb = this._hex2rgb(theme.primary);
        const step = 2;
        for (let i = 0; i < W; i += step) {
            for (let j = 0; j < H; j += step) {
                const x1 = offX + i * CS, x2 = offX + (i + step) * CS;
                const z1 = offZ + j * CS, z2 = offZ + (j + step) * CS;
                const y11 = this._waveH(x1, z1, t);
                const y12 = this._waveH(x1, z2, t);
                const y21 = this._waveH(x2, z1, t);
                const y22 = this._waveH(x2, z2, t);
                const pts = [
                    this._project(x1, y11, z1),
                    this._project(x2, y21, z1),
                    this._project(x2, y22, z2),
                    this._project(x1, y12, z2)
                ];
                if (pts.some(p => !p)) continue;
                const avgY = (y11 + y12 + y21 + y22) / 4;
                const norm = (avgY + CS) / (2 * CS);
                const alpha = 0.06 + norm * 0.12;
                ctx.beginPath();
                ctx.moveTo(pts[0].sx, pts[0].sy);
                ctx.lineTo(pts[1].sx, pts[1].sy);
                ctx.lineTo(pts[2].sx, pts[2].sy);
                ctx.lineTo(pts[3].sx, pts[3].sy);
                ctx.closePath();
                ctx.fillStyle = `rgba(${rgb},${alpha})`;
                ctx.fill();
                ctx.strokeStyle = `rgba(${rgb},${alpha * 1.5})`;
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }
        }
    }
    _waveH(x, z, t) {
        const A = this.cfg.cellSize * 0.6 * this.cfg.waveAmp;
        return A * (Math.sin(x * 0.02 + t * this.cfg.waveSpeed) * Math.cos(z * 0.02 + t * this.cfg.waveSpeed * 0.7));
    }

    _drawAxes() {
        if (!this.cfg.drawAxes) return;
        const ctx = this.ctx;
        const L = 100;
        const axes = [
            { from: [0, 0, 0], to: [L, 0, 0], col: '#ff3366', lbl: 'X' },
            { from: [0, 0, 0], to: [0, -L, 0], col: '#00ff88', lbl: 'Y' },
            { from: [0, 0, 0], to: [0, 0, L], col: '#00d4ff', lbl: 'Z' }
        ];
        for (const ax of axes) {
            const pA = this._project(...ax.from);
            const pB = this._project(...ax.to);
            if (!pA || !pB) continue;
            ctx.beginPath();
            ctx.moveTo(pA.sx, pA.sy); ctx.lineTo(pB.sx, pB.sy);
            ctx.strokeStyle = ax.col; ctx.lineWidth = 2;
            ctx.shadowColor = ax.col; ctx.shadowBlur = 8;
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = ax.col; ctx.font = 'bold 11px Orbitron,monospace';
            ctx.fillText(ax.lbl, pB.sx + 6, pB.sy + 4);
        }
    }

    _drawNetwork(t) {
        const ctx = this.ctx, theme = this._theme();
        if (this.cfg.drawEdges) {
            const rgb = this._hex2rgb(theme.secondary);
            for (const [a, b] of this.edges) {
                const nA = this.nodes[a], nB = this.nodes[b];
                const yA = this._waveH(nA.x, nA.z, t), yB = this._waveH(nB.x, nB.z, t);
                const pA = this._project(nA.x, yA, nA.z);
                const pB = this._project(nB.x, yB, nB.z);
                if (!pA || !pB) continue;
                ctx.beginPath();
                ctx.moveTo(pA.sx, pA.sy); ctx.lineTo(pB.sx, pB.sy);
                ctx.strokeStyle = `rgba(${rgb},0.15)`;
                ctx.lineWidth = 0.7; ctx.stroke();
            }
        }
        if (this.cfg.drawNodes) {
            for (const node of this.nodes) {
                node.pulse += 0.04;
                const wy = this._waveH(node.x, node.z, t);
                const p = this._project(node.x, wy, node.z);
                if (!p) continue;
                const pSize = node.size * p.scale * 0.8;
                const glow = (Math.sin(node.pulse) + 1) / 2;
                const col = node.active ? theme.primary : theme.secondary;
                const rgb = this._hex2rgb(col);
                ctx.beginPath();
                ctx.arc(p.sx, p.sy, pSize, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${rgb},${0.5 + glow * 0.5})`;
                ctx.shadowColor = col; ctx.shadowBlur = 8 + glow * 10;
                ctx.fill(); ctx.shadowBlur = 0;
                if (node.active) {
                    ctx.beginPath();
                    ctx.arc(p.sx, p.sy, pSize * 2.5 * (0.5 + glow * 0.5), 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(${rgb},${0.12 * glow})`;
                    ctx.lineWidth = 1; ctx.stroke();
                }
            }
        }
    }

    _drawParticles(t) {
        if (!this.cfg.drawParticles) return;
        const ctx = this.ctx, theme = this._theme();
        const rgb = this._hex2rgb(theme.accent);
        const bound = this.cfg.gridW * this.cfg.cellSize;

        for (const p of this.particles) {
            p.x += p.vx; p.y += p.vy; p.z += p.vz;
            p.life += 0.01;
            if (p.x > bound) p.x = -bound;
            if (p.x < -bound) p.x = bound;
            if (p.z > bound) p.z = -bound;
            if (p.z < -bound) p.z = bound;
            if (p.life > p.maxLife) { p.life = 0; p.y = (Math.random() - 0.5) * bound; }

            const wy = this._waveH(p.x, p.z, t);
            const proj = this._project(p.x, wy + p.y * 0.3, p.z);
            if (!proj) continue;
            const alpha = (Math.sin(p.phase + t) + 1) / 2 * (0.4 + 0.5 * (1 - p.life / p.maxLife));
            const r = p.r * proj.scale;
            if (r < 0.5) continue;

            const grad = ctx.createRadialGradient(proj.sx, proj.sy, 0, proj.sx, proj.sy, r * 3);
            grad.addColorStop(0, `rgba(${rgb},${alpha})`);
            grad.addColorStop(1, `rgba(${rgb},0)`);
            ctx.beginPath();
            ctx.arc(proj.sx, proj.sy, r * 3, 0, Math.PI * 2);
            ctx.fillStyle = grad; ctx.fill();
        }
    }

    _drawDepth(t) {
        const ctx = this.ctx, theme = this._theme();
        const rgb = this._hex2rgb(theme.primary);
        const W = this.cfg.gridW, H = this.cfg.gridH, CS = this.cfg.cellSize;
        const offX = -W / 2 * CS, offZ = -H / 2 * CS;
        const step = 4;
        for (let i = 0; i <= W; i += step) {
            for (let j = 0; j <= H; j += step) {
                const x = offX + i * CS, z = offZ + j * CS;
                const wy = this._waveH(x, z, t);
                const top = this._project(x, wy, z);
                const bot = this._project(x, wy + this.cfg.cellSize * 2, z);
                if (!top || !bot) continue;
                const alpha = 0.06;
                ctx.beginPath();
                ctx.moveTo(top.sx, top.sy); ctx.lineTo(bot.sx, bot.sy);
                ctx.strokeStyle = `rgba(${rgb},${alpha})`; ctx.lineWidth = 0.5; ctx.stroke();
            }
        }
    }

    _drawBackground() {
        const theme = this._theme();
        this.ctx.fillStyle = theme.bg;
        this.ctx.fillRect(0, 0, this.W, this.H);
        const grad = this.ctx.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.1, this.W / 2, this.H / 2, this.H * 0.8);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.7)');
        this.ctx.fillStyle = grad;
        this.ctx.fillRect(0, 0, this.W, this.H);
    }

    _handleKeys() {
        const spd = 0.01;
        if (this.keyboard['ArrowLeft']) this.cam.rotY -= spd;
        if (this.keyboard['ArrowRight']) this.cam.rotY += spd;
        if (this.keyboard['ArrowUp']) this.cam.rotX -= spd;
        if (this.keyboard['ArrowDown']) this.cam.rotX += spd;
        if (this.keyboard['Equal'] || this.keyboard['NumpadAdd']) this.cam.dist = Math.max(200, this.cam.dist - 6);
        if (this.keyboard['Minus'] || this.keyboard['NumpadSubtract']) this.cam.dist = Math.min(2000, this.cam.dist + 6);
    }

    _calcFPS(now) {
        this.frameTimes.push(now);
        const cutoff = now - 1000;
        this.frameTimes = this.frameTimes.filter(t => t > cutoff);
        this.fps = this.frameTimes.length;
    }

    start() { this.running = true; this._loop(0); }
    stop() { this.running = false; }

    _loop(now) {
        if (!this.running) return;
        requestAnimationFrame(ts => this._loop(ts));
        this._calcFPS(now);
        this._handleKeys();
        const t = now * 0.001;
        this.wavePhase = t;

        this._drawBackground();
        this._drawWave(t);
        this._drawGrid(t);
        this._drawDepth(t);
        this._drawNetwork(t);
        this._drawAxes();
        this._drawParticles(t);

        this.frame++;
        this._emitStats();
    }

    _emitStats() {
        if (typeof window._statsCallback === 'function') {
            window._statsCallback({
                fps: this.fps,
                frame: this.frame,
                nodes: this.nodes.length,
                edges: this.edges.length,
                particles: this.particles.length,
                dist: Math.round(this.cam.dist),
                rotX: (this.cam.rotX * 180 / Math.PI).toFixed(1),
                rotY: (this.cam.rotY * 180 / Math.PI).toFixed(1)
            });
        }
    }

    setTheme(name) { this.cfg.colorTheme = name; }
    setConfig(k, v) { this.cfg[k] = v; if (k === 'particleCount' || k === 'nodeCount') this._initData(); }
    resetCamera() { this.cam.rotX = 0.45; this.cam.rotY = 0.35; this.cam.dist = 700; }
    toggleFullscreen(el) {
        if (!document.fullscreenElement) el.requestFullscreen().catch(() => { });
        else document.exitFullscreen();
    }
}

window.SpatialGridEngine = SpatialGridEngine;
