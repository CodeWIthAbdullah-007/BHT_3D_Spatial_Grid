'use strict';

document.addEventListener('DOMContentLoaded', () => {

  const canvas = document.getElementById('gridCanvas');
  const engine = new SpatialGridEngine(canvas);
  engine.start();

  const elFPS    = document.getElementById('statFPS');
  const elFrame  = document.getElementById('statFrame');
  const elNodes  = document.getElementById('statNodes');
  const elEdges  = document.getElementById('statEdges');
  const elParts  = document.getElementById('statParticles');
  const elDist   = document.getElementById('statDist');
  const elRotX   = document.getElementById('statRotX');
  const elRotY   = document.getElementById('statRotY');
  const elFPSHud = document.getElementById('hudFPS');
  const elFrameHud=document.getElementById('hudFrame');

  window._statsCallback = (s) => {
    if(elFPS)    elFPS.textContent    = s.fps;
    if(elFrame)  elFrame.textContent  = s.frame;
    if(elNodes)  elNodes.textContent  = s.nodes;
    if(elEdges)  elEdges.textContent  = s.edges;
    if(elParts)  elParts.textContent  = s.particles;
    if(elDist)   elDist.textContent   = s.dist;
    if(elRotX)   elRotX.textContent   = s.rotX+'°';
    if(elRotY)   elRotY.textContent   = s.rotY+'°';
    if(elFPSHud) elFPSHud.textContent = s.fps+' FPS';
    if(elFrameHud) elFrameHud.textContent='#'+s.frame;

    if(elFPS) elFPS.className = 'num' + (s.fps>=55?' green':s.fps>=30?' gold':' red');
  };

  function bindSlider(id, cfgKey, displayId, transform) {
    const el  = document.getElementById(id);
    const disp= document.getElementById(displayId);
    if (!el) return;
    el.addEventListener('input', () => {
      const v = transform ? transform(+el.value) : +el.value;
      engine.setConfig(cfgKey, v);
      if (disp) disp.textContent = el.value;
    });
  }

  bindSlider('sliderWaveSpeed',   'waveSpeed',      'valWaveSpeed',   v=>v/10);
  bindSlider('sliderWaveAmp',     'waveAmp',        'valWaveAmp',     v=>v/10);
  bindSlider('sliderParticles',   'particleCount',  'valParticles');
  bindSlider('sliderNodes',       'nodeCount',      'valNodes');
  bindSlider('sliderFOV',         'fov',            'valFOV',         v=>v*10);
  bindSlider('sliderGridW',       'gridW',          'valGridW');
  bindSlider('sliderGridH',       'gridH',          'valGridH');

  function bindToggle(id, cfgKey) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => engine.setConfig(cfgKey, el.checked));
  }
  bindToggle('togGrid',      'drawGrid');
  bindToggle('togAxes',      'drawAxes');
  bindToggle('togWave',      'drawWave');
  bindToggle('togParticles', 'drawParticles');
  bindToggle('togNodes',     'drawNodes');
  bindToggle('togEdges',     'drawEdges');

  document.querySelectorAll('.preset-btn[data-theme]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.preset-btn[data-theme]').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      engine.setTheme(btn.dataset.theme);
    });
  });

  document.getElementById('btnReset')?.addEventListener('click', () => engine.resetCamera());

  document.getElementById('btnPlay')?.addEventListener('click', function() {
    if (engine.running) {
      engine.stop(); this.innerHTML='▶'; this.title='Play';
    } else {
      engine.start(); this.innerHTML='⏸'; this.title='Pause';
    }
    this.classList.toggle('active');
  });

  document.getElementById('btnFS')?.addEventListener('click', () => {
    engine.toggleFullscreen(document.querySelector('.stage'));
  });

  document.getElementById('btnShot')?.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'grid-snapshot.png';
    link.href = canvas.toDataURL();
    link.click();
  });

  document.querySelectorAll('.layer-item').forEach(item => {
    item.addEventListener('click', () => {
      item.classList.toggle('active');
    });
  });

  const chartCanvas = document.getElementById('fpsChart');
  if (chartCanvas) {
    const cCtx = chartCanvas.getContext('2d');
    const history = new Array(60).fill(0);
    setInterval(() => {
      history.push(engine.fps);
      if (history.length > 60) history.shift();
      const W=chartCanvas.width, H=chartCanvas.height;
      cCtx.clearRect(0,0,W,H);
      cCtx.fillStyle='rgba(0,212,255,0.05)';
      cCtx.fillRect(0,0,W,H);
      cCtx.beginPath();
      history.forEach((v,i) => {
        const x=i*(W/59), y=H - (v/65)*H;
        i===0 ? cCtx.moveTo(x,y) : cCtx.lineTo(x,y);
      });
      cCtx.strokeStyle='rgba(0,212,255,0.8)';
      cCtx.lineWidth=1.5; cCtx.stroke();
      cCtx.lineTo(W,H); cCtx.lineTo(0,H); cCtx.closePath();
      cCtx.fillStyle='rgba(0,212,255,0.05)'; cCtx.fill();
    }, 200);
  }

  setInterval(() => {
    // Simulate some metrics
    const cpuVal = 20 + Math.random()*30;
    const gpuVal = 30 + Math.random()*40;
    const memVal = 40 + Math.random()*20;
    const netVal = 10 + Math.random()*50;
    document.querySelectorAll('.progress-fill').forEach((el,i) => {
      const vals = [cpuVal,gpuVal,memVal,netVal];
      el.style.width = (vals[i]||50)+'%';
    });
  }, 1200);

});
