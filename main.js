/* ------------------------------------------------------------------
   DATA: GEOLOGICAL DATABASE & GLOBAL STATE
   ------------------------------------------------------------------ */
const ROCK_CATEGORIES = {
  magmatic: {
    label: "Magmatic Rocks",
    color: "#f87171",
    items: [
      { id: 'granite', name: 'Granite', den: 2650, sus: 0.01, res: 5000, vel: 5000, color: '#ef4444' },
      { id: 'basalt',  name: 'Basalt',  den: 2900, sus: 0.08, res: 1000, vel: 5500, color: '#b91c1c' },
      { id: 'gabbro',  name: 'Gabbro',  den: 3000, sus: 0.06, res: 2000, vel: 6000, color: '#7f1d1d' },
      { id: 'rhyolite',name: 'Rhyolite',den: 2500, sus: 0.01, res: 4000, vel: 4800, color: '#fca5a5' },
      { id: 'andesite',name: 'Andesite',den: 2700, sus: 0.04, res: 2500, vel: 5200, color: '#dc2626' }
    ]
  },
  sedimentary: {
    label: "Sedimentary Rocks",
    color: "#facc15",
    items: [
      { id: 'sandstone',name: 'Sandstone',den: 2300, sus: 0.00, res: 500, vel: 2500, color: '#eab308' },
      { id: 'limestone',name: 'Limestone',den: 2500, sus: 0.00, res: 1000,vel: 4000, color: '#ca8a04' },
      { id: 'shale',    name: 'Shale',    den: 2400, sus: 0.00, res: 20,  vel: 2000, color: '#a16207' }, // Low vel
      { id: 'dolomite', name: 'Dolomite', den: 2600, sus: 0.00, res: 1500,vel: 4500, color: '#d97706' },
      { id: 'conglom',  name: 'Conglomerate',den:2400,sus: 0.00, res: 600, vel: 3200, color: '#b45309' }
    ]
  },
  metamorphic: {
    label: "Metamorphic Rocks",
    color: "#a78bfa",
    items: [
      { id: 'gneiss',   name: 'Gneiss',   den: 2700, sus: 0.01, res: 3000, vel: 5200, color: '#9333ea' },
      { id: 'schist',   name: 'Schist',   den: 2750, sus: 0.02, res: 1500, vel: 4800, color: '#7e22ce' },
      { id: 'slate',    name: 'Slate',    den: 2800, sus: 0.00, res: 500,  vel: 4000, color: '#6b21a8' },
      { id: 'marble',   name: 'Marble',   den: 2650, sus: 0.00, res: 10000,vel: 5500, color: '#d8b4fe' },
      { id: 'quartzite',name: 'Quartzite',den: 2650, sus: 0.00, res: 20000,vel: 5800, color: '#c084fc' }
    ]
  },
  ores: {
    label: "Ores & Minerals",
    color: "#34d399",
    items: [
      { id: 'magnetite',name: 'Magnetite (Fe)', den: 5000, sus: 0.40, res: 0.1,  vel: 5800, color: '#064e3b' },
      { id: 'gold',     name: 'Gold Vein',      den: 2800, sus: 0.00, res: 5000, vel: 5100, color: '#fbbf24' },
      { id: 'sulfide',  name: 'Massive Sulfide',den: 4200, sus: 0.02, res: 0.05, vel: 4800, color: '#059669' },
      { id: 'chromite', name: 'Chromite',       den: 4500, sus: 0.10, res: 1000, vel: 6000, color: '#10b981' }
    ]
  },
  fluids: {
    label: "Fluids & Cavities",
    color: "#60a5fa",
    items: [
      { id: 'fresh', name: 'Fresh Water', den: 1000, sus: 0.00, res: 100,  vel: 1500, color: '#3b82f6' },
      { id: 'salt',  name: 'Salt Water',  den: 1030, sus: 0.00, res: 0.5,  vel: 1500, color: '#2563eb' },
      { id: 'oil',   name: 'Oil',         den: 850,  sus: 0.00, res: 10000,vel: 1300, color: '#1e293b' },
      { id: 'air',   name: 'Cavity (Air)',den: 1,    sus: 0.00, res: 100000,vel: 340, color: '#cbd5e1' }
    ]
  }
};

const DEFAULT_BG = { density: 2000, susceptibility: 0.0, resistivity: 200, velocity: 1000 };
const G_CONST = 6.674e-11;

const widthPx = 900, heightPx = 500;
const modelW = 900, modelH = 500; // meters
const gridCols = 180, gridRows = 100; // Resolution
const dx = modelW/gridCols, dz = modelH/gridRows;

// Global State
let grid = [];
let shapes = [];
let shapeIdCounter = 1;
let currentMaterial = ROCK_CATEGORIES.magmatic.items[0]; 
let currentTool = null; 
let creating = null;
let selectedShape = null;
let dragging = false;
let dragOffset = {x:0, y:0};
let autoOn = false;

// DOM Elements
const modelCanvas = document.getElementById('modelCanvas');
modelCanvas.width = widthPx; modelCanvas.height = heightPx;
const mctx = modelCanvas.getContext('2d');

const plotCanvas = document.getElementById('plotCanvas');
const pctx = plotCanvas.getContext('2d');

/* ------------------------------------------------------------------
   INIT & UI GENERATION
   ------------------------------------------------------------------ */
function initGrid() {
  grid = new Array(gridCols);
  for(let i=0; i<gridCols; i++){
    grid[i] = new Array(gridRows);
    for(let j=0; j<gridRows; j++) grid[i][j] = {...DEFAULT_BG};
  }
}
initGrid();

function buildCategoryUI() {
  const container = document.getElementById('categoryContainer');
  container.innerHTML = '';

  for (const [key, cat] of Object.entries(ROCK_CATEGORIES)) {
    const group = document.createElement('div');
    group.className = 'category-group';

    const header = document.createElement('button');
    header.className = 'cat-header';
    header.innerHTML = `<span style="border-left:4px solid ${cat.color}; padding-left:6px;">${cat.label}</span>`;
    
    const content = document.createElement('div');
    content.className = 'cat-content';
    
    header.onclick = () => {
      const isOpen = content.classList.contains('show');
      document.querySelectorAll('.cat-content').forEach(c => c.classList.remove('show'));
      document.querySelectorAll('.cat-header').forEach(h => h.classList.remove('active'));
      if(!isOpen) { content.classList.add('show'); header.classList.add('active'); }
    };

    cat.items.forEach(rock => {
      const btn = document.createElement('button');
      btn.className = 'rock-btn';
      btn.style.setProperty('--rock-color', rock.color);
      btn.innerText = rock.name;
      btn.onclick = () => {
        document.querySelectorAll('.rock-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        currentMaterial = rock;
        updateToolStatus();
      };
      content.appendChild(btn);
    });

    group.appendChild(header);
    group.appendChild(content);
    container.appendChild(group);
  }
  
  // Open first category by default
  const firstCat = container.querySelector('.cat-content');
  if(firstCat) firstCat.classList.add('show');
  const firstHead = container.querySelector('.cat-header');
  if(firstHead) firstHead.classList.add('active');
  const firstBtn = container.querySelector('.rock-btn');
  if(firstBtn) firstBtn.classList.add('selected');
}

function updateToolStatus() {
  const status = document.getElementById('toolStatus');
  if (!currentTool) {
    status.innerHTML = `Picked <b>${currentMaterial.name}</b>. Now click Rect, Ellipse, or Layer.`;
  } else {
    status.innerHTML = `Drawing <b>${currentMaterial.name}</b> (${currentTool}). Drag on canvas.`;
  }
}

function setTool(t) {
  currentTool = t;
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tool' + t.charAt(0).toUpperCase() + t.slice(1)).classList.add('active');
  selectedShape = null;
  renderProps(null);
  drawModel();
  updateToolStatus();
  modelCanvas.style.cursor = "crosshair";
}

buildCategoryUI();

/* ------------------------------------------------------------------
   SHAPE & GRID LOGIC
   ------------------------------------------------------------------ */
function addShape(type, x, z, w, h, mat) {
  const s = {
    id: shapeIdCounter++,
    type, x, z, w, h,
    name: mat.name,
    color: mat.color,
    props: {
      density: mat.den,
      susceptibility: mat.sus,
      resistivity: mat.res,
      velocity: mat.vel
    }
  };
  shapes.push(s);
  updateGrid();
  drawModel();
  
  // NOTE: notifyChange() is defined in simulation.js. 
  // If simulation.js is not loaded, this will throw error, which is fine for split structure.
  if(typeof notifyChange === 'function') notifyChange();
}

function updateGrid() {
  initGrid(); 
  const sortedShapes = [...shapes].sort((a,b) => (a.type==='layer' ? -1 : 1));

  for (const s of sortedShapes) {
    const left = Math.max(0, Math.floor((s.x - s.w/2) / dx));
    const right = Math.min(gridCols-1, Math.floor((s.x + s.w/2) / dx));
    const top = s.type === 'layer' ? Math.max(0, Math.floor((s.z - s.h/2)/dz)) : Math.max(0, Math.floor((s.z - s.h/2) / dz));
    const bottom = s.type === 'layer' ? Math.min(gridRows-1, Math.floor((s.z + s.h/2)/dz)) : Math.min(gridRows-1, Math.floor((s.z + s.h/2) / dz));

    const iStart = s.type==='layer' ? 0 : left;
    const iEnd = s.type==='layer' ? gridCols-1 : right;

    for (let i=iStart; i<=iEnd; i++){
      for (let j=top; j<=bottom; j++){
        const cx = (i+0.5)*dx, cz = (j+0.5)*dz;
        let inside = false;
        if(s.type === 'layer' || s.type === 'rect') inside = true;
        else inside = ((cx-s.x)**2)/((s.w/2)**2) + ((cz-s.z)**2)/((s.h/2)**2) <= 1;
        
        if (inside) Object.assign(grid[i][j], s.props);
      }
    }
  }
}

/* ------------------------------------------------------------------
   CANVAS DRAWING (MODEL)
   ------------------------------------------------------------------ */
function drawModel() {
  mctx.clearRect(0,0,widthPx, heightPx);
  mctx.fillStyle = "#f1f5f9"; mctx.fillRect(0,0,widthPx, heightPx);

  // Grid Lines
  mctx.strokeStyle = "rgba(0,0,0,0.05)"; mctx.lineWidth = 1;
  for(let k=1; k<=5; k++) {
    const y = k/5 * heightPx;
    mctx.beginPath(); mctx.moveTo(0,y); mctx.lineTo(widthPx,y); mctx.stroke();
    mctx.fillStyle = "#94a3b8"; mctx.font = "10px sans-serif";
    mctx.fillText((k/5 * modelH)+"m", 5, y-3);
  }

  // Draw Shapes
  for (const s of shapes) {
    const c = mapModelToCanvas(s.x, s.z);
    const wpx = s.w / modelW * widthPx;
    const hpx = s.h / modelH * heightPx;
    const isSel = selectedShape && selectedShape.id === s.id;

    mctx.save();
    mctx.fillStyle = s.color; mctx.globalAlpha = 0.85; mctx.beginPath();
    
    if (s.type === 'rect') mctx.rect(c.x - wpx/2, c.y - hpx/2, wpx, hpx);
    else if (s.type === 'ellipse') mctx.ellipse(c.x, c.y, wpx/2, hpx/2, 0, 0, Math.PI*2);
    else if (s.type === 'layer') mctx.rect(0, (s.z - s.h/2)/modelH*heightPx, widthPx, hpx);
    mctx.fill();
    
    mctx.globalAlpha = 1.0; mctx.lineWidth = isSel ? 2.5 : 1;
    mctx.strokeStyle = isSel ? "#fff" : "rgba(0,0,0,0.3)";
    if(isSel) { mctx.stroke(); mctx.strokeStyle="#000"; mctx.lineWidth=1; mctx.stroke(); }
    else mctx.stroke();

    // --- LABELS ---
    mctx.fillStyle = "#fff"; mctx.textAlign = "center"; mctx.textBaseline = "middle";
    const txtX = s.type==='layer' ? widthPx/2 : c.x;
    const txtY = c.y;
    
    mctx.shadowColor = "rgba(0,0,0,0.8)"; mctx.shadowBlur = 3;
    mctx.font = "bold 12px sans-serif";
    mctx.fillText(s.name, txtX, txtY - 7);
    mctx.font = "11px monospace";
    mctx.fillText(s.props.density + " kg/m³", txtX, txtY + 7);
    mctx.restore();
  }
}

function mapModelToCanvas(mx, mz) { return {x: mx/modelW*widthPx, y: mz/modelH*heightPx}; }
function mapCanvasToModel(cx, cy) { return {x: cx/widthPx*modelW, z: cy/heightPx*modelH}; }

/* ------------------------------------------------------------------
   INTERACTION HANDLERS
   ------------------------------------------------------------------ */
modelCanvas.addEventListener('mousedown', (e) => {
  const rect = modelCanvas.getBoundingClientRect();
  const cx = (e.clientX - rect.left)*(widthPx/rect.width);
  const cy = (e.clientY - rect.top)*(heightPx/rect.height);
  
  if (currentTool) { creating = { x0: cx, y0: cy }; return; }

  // Selection Logic
  const m = mapCanvasToModel(cx, cy);
  selectedShape = null;
  for (let i=shapes.length-1; i>=0; i--) {
    const s = shapes[i];
    let hit = false;
    if (s.type === 'layer') hit = Math.abs(m.z - s.z) < s.h/2;
    else if (s.type === 'rect') hit = Math.abs(m.x - s.x) < s.w/2 && Math.abs(m.z - s.z) < s.h/2;
    else hit = ((m.x-s.x)**2)/((s.w/2)**2) + ((m.z-s.z)**2)/((s.h/2)**2) <= 1;
    if (hit) {
      selectedShape = s;
      const c = mapModelToCanvas(s.x, s.z);
      dragOffset = { x: cx - c.x, y: cy - c.y };
      dragging = true;
      break;
    }
  }
  renderProps(selectedShape);
  drawModel();
});

modelCanvas.addEventListener('mousemove', (e) => {
  const rect = modelCanvas.getBoundingClientRect();
  const cx = (e.clientX - rect.left)*(widthPx/rect.width);
  const cy = (e.clientY - rect.top)*(heightPx/rect.height);

  if(creating) {
    drawModel();
    mctx.setLineDash([5,5]); mctx.strokeStyle="#2563eb"; mctx.lineWidth=2;
    const w = Math.abs(cx - creating.x0), h = Math.abs(cy - creating.y0);
    const x = Math.min(cx, creating.x0), y = Math.min(cy, creating.y0);
    if(currentTool==='rect') mctx.strokeRect(x,y,w,h);
    else if(currentTool==='ellipse') { mctx.beginPath(); mctx.ellipse(x+w/2, y+h/2, w/2, h/2, 0,0,Math.PI*2); mctx.stroke(); }
    else if(currentTool==='layer') mctx.strokeRect(0,y,widthPx,h);
    mctx.setLineDash([]);
    return;
  }

  if(dragging && selectedShape) {
    const m = mapCanvasToModel(cx - dragOffset.x, cy - dragOffset.y);
    selectedShape.x = m.x;
    selectedShape.z = m.z;
    updateGrid();
    drawModel();
    if(Math.random()>0.8 && typeof notifyChange === 'function') notifyChange();
  }
});

modelCanvas.addEventListener('mouseup', (e) => {
  if(creating) {
    const rect = modelCanvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left)*(widthPx/rect.width);
    const cy = (e.clientY - rect.top)*(heightPx/rect.height);
    const w = Math.abs(cx - creating.x0), h = Math.abs(cy - creating.y0);
    if(w>5 || h>5) {
      const m0 = mapCanvasToModel(creating.x0, creating.y0);
      const m1 = mapCanvasToModel(cx, cy);
      addShape(currentTool, (m0.x+m1.x)/2, (m0.z+m1.z)/2, Math.abs(m1.x-m0.x), Math.abs(m1.z-m0.z), currentMaterial);
    }
    creating = null; currentTool = null;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    updateToolStatus();
    modelCanvas.style.cursor = 'default';
  }
  dragging = false; 
  if(typeof notifyChange === 'function') notifyChange();
});

/* ------------------------------------------------------------------
   PROPERTIES EDITOR
   ------------------------------------------------------------------ */
function renderProps(s) {
  const area = document.getElementById('propsArea');
  if(!s) { area.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 12px; margin-top: 40px;">Select a shape on canvas to edit.</div>'; return; }
  
  area.innerHTML = `
    <div style="margin-bottom:8px;"><label>Name</label><input type="text" id="p_name" value="${s.name}"></div>
    <div class="props-grid">
      <div><label>Density <span class="unit-label">kg/m³</span></label><input type="number" id="p_den" value="${s.props.density}"></div>
      <div><label>Suscept. <span class="unit-label">SI</span></label><input type="number" id="p_sus" value="${s.props.susceptibility}"></div>
      <div><label>Resist. <span class="unit-label">Ω·m</span></label><input type="number" id="p_res" value="${s.props.resistivity}"></div>
      <div><label>Velocity <span class="unit-label">m/s</span></label><input type="number" id="p_vel" value="${s.props.velocity}"></div>
    </div>
    <button id="applyBtn" class="action-btn btn-primary" style="margin-top:8px;">Apply Changes</button>
  `;
  
  document.getElementById('applyBtn').onclick = () => {
    s.name = document.getElementById('p_name').value;
    s.props.density = Number(document.getElementById('p_den').value);
    s.props.susceptibility = Number(document.getElementById('p_sus').value);
    s.props.resistivity = Number(document.getElementById('p_res').value);
    s.props.velocity = Number(document.getElementById('p_vel').value);
    updateGrid(); drawModel(); 
    if(typeof notifyChange === 'function') notifyChange();
  };
}

document.getElementById('deleteBtn').onclick = () => {
  if(!selectedShape) return;
  shapes = shapes.filter(s => s.id !== selectedShape.id);
  selectedShape = null;
  updateGrid(); drawModel(); renderProps(null); 
  if(typeof notifyChange === 'function') notifyChange();
};

document.getElementById('clearBtn').onclick = () => {
  if(confirm("Delete all shapes?")){ shapes=[]; updateGrid(); drawModel(); renderProps(null); 
  if(typeof notifyChange === 'function') notifyChange(); }
};