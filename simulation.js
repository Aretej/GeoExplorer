/* ------------------------------------------------------------------
   PHYSICS ENGINE & GRAPHING (OUTPUT)
   ------------------------------------------------------------------ */

document.getElementById('runBtn').onclick = runCompute;
document.getElementById('autoBtn').onclick = (e) => { 
  autoOn = !autoOn; 
  e.target.classList.toggle('btn-primary'); 
  if(autoOn) runCompute(); 
};

function notifyChange() { 
  if(autoOn) runCompute(); 
}

function runCompute() {
  const method = document.getElementById('method').value;
  const x0 = Number(document.getElementById('lineStart').value);
  const x1 = Number(document.getElementById('lineEnd').value);
  const n = Number(document.getElementById('nSamples').value);
  const noise = Number(document.getElementById('noise').value);
  const G_CONST = 2e-4;
  
  const xs = [], ys = [];
  const step = (x1-x0)/(n-1);

  // For seismic we store multiple arrival series
  let seismicArrivals = null; 

  for(let i=0; i<n; i++) {
    const x = x0 + i*step;
    xs.push(x);
    let val = 0;

    if(method === 'gravity') {
      // Gravity (mGal) - Point Mass Sum
      for(const s of shapes) {
        const drho = s.props.density - DEFAULT_BG.density;
        if(Math.abs(drho)<1) continue;
        const mass = drho * s.w * s.h; 
        const dz = s.z, dx = x - s.x;
        const r2 = dx*dx + dz*dz;
        val += G_CONST * mass * dz / Math.pow(r2, 1.5);
      }
      val *= 1e5; 
    }
    else if(method === 'magnetic') {
      // Magnetic (nT) - Susceptibility Dipole
      for(const s of shapes) {
        const k = s.props.susceptibility;
        if(Math.abs(k) < 0.0001) continue;
        const dxloc = x - s.x, dz = s.z;
        const r2 = dxloc*dxloc + dz*dz;
        const vol = s.w * s.h; 
        val += 50000 * k * vol * (2*dz*dz - dxloc*dxloc) / Math.pow(r2, 2.5);
      }
    }
    else if(method === 'resistivity') {
      // Electrical (Ohm-m) - Weighted Geometric Mean
      // This ensures both resistors and conductors influence the average.
      const gx = Math.max(0, Math.min(gridCols-1, Math.floor(x/dx)));
      let logSum = 0, weightSum = 0;
      for(let j=0; j<gridRows; j++) {
        const d = j*dz;
        const rho = grid[gx][j].resistivity;
        // Use a safe minimum rho to avoid log(0)
        const safeRho = Math.max(0.1, rho);
        // Weighting factor (depth sensitivity)
        const w = 1.0 / Math.pow(d + 10, 1.5); 
        
        logSum += Math.log(safeRho) * w;
        weightSum += w;
      }
      val = Math.exp(logSum / weightSum);
    }
    else if(method === 'seismic') {
      // Seismic Refraction
      const dist = Math.abs(x - 0);
      const gx = Math.max(0, Math.min(gridCols-1, Math.floor(x/dx)));
      let layers = [];
      let curV = grid[gx][0].velocity;
      let curH = dz;
      for(let j=1; j<gridRows; j++){
        const v = grid[gx][j].velocity;
        if (Math.abs(v - curV) > 10) {
          layers.push({ v: curV, h: curH });
          curV = v;
          curH = dz;
        } else {
          curH += dz;
        }
      }
      layers.push({ v: curV, h: curH });

      // Direct wave
      const directTime = (dist / layers[0].v); 

      // Refracted waves
      let refractedList = [];
      let maxAbove = layers[0].v;
      for (let k = 1; k < layers.length; k++) {
        const vK = layers[k].v;
        if (vK <= maxAbove) { 
          maxAbove = Math.max(maxAbove, vK);
          continue;
        }
        let intercept = 0;
        for (let m = 0; m < k; m++) {
          const vm = layers[m].v;
          const hm = layers[m].h;
          const arg = Math.max(0, (1/(vm*vm)) - (1/(vK*vK)));
          intercept += 2 * hm * Math.sqrt(arg);
        }
        const tref = intercept + dist / vK;
        refractedList.push({ layerIndex: k, v: vK, intercept: intercept, timesec: tref });
        maxAbove = Math.max(maxAbove, vK);
      }

      if (!seismicArrivals) {
        seismicArrivals = { xs: [], direct: [], refracted: [] };
      }
      seismicArrivals.xs.push(x);
      seismicArrivals.direct.push(directTime * 1000); // ms
      seismicArrivals.refracted.push(refractedList.map(r => ({ layerIndex: r.layerIndex, v: r.v, timesec: r.timesec * 1000 })));

      let earliestMs = directTime * 1000;
      for (const r of refractedList) {
        if (r.timesec * 1000 < earliestMs) earliestMs = r.timesec * 1000;
      }
      val = earliestMs;
    }

    ys.push(val);
  }
  
  // Add Noise
  const range = (Math.max(...ys) - Math.min(...ys)) || 1;
  ys.forEach((v,i) => ys[i] = v + (Math.random()-0.5)*noise*range);
  
  const units = {gravity: "mGal", magnetic: "nT", resistivity: "Ω·m", seismic: "ms"};
  
  // Call Drawing
  if (method === 'seismic') drawGraph(xs, ys, units[method], seismicArrivals);
  else drawGraph(xs, ys, units[method], null);
  
  const texts = {
    gravity: "Gravity: Peaks = Dense. Dips = Void/Salt.",
    magnetic: "Magnetic: Dipole anomaly. Susceptibility contrast.",
    resistivity: "Electrical: Conductors (Blue) short-circuit current, masking deep resistors.",
    seismic: "Seismic: Direct wave shown + refracted head waves (labelled). Crossovers show where refracted arrival becomes first."
  };
  document.getElementById('explain').innerText = texts[method];
}

function drawGraph(xs, ys, unit, seismicArrivals) {
  pctx.clearRect(0,0,plotCanvas.width, plotCanvas.height);
  const w = plotCanvas.width, h = plotCanvas.height;
  const padL = 45, padB = 30, padT = 20, padR = 20;
  pctx.fillStyle = "#fff"; pctx.fillRect(0,0,w,h);
  
  // Axes
  pctx.strokeStyle = "#cbd5e1"; pctx.beginPath();
  pctx.moveTo(padL, padT); pctx.lineTo(padL, h-padB);
  pctx.lineTo(w-padR, h-padB); pctx.stroke();

  // compute range for measured (ys)
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  
  // Force Seismic Y-Axis to start at 0
  if(seismicArrivals) { minY = 0; if(maxY<10) maxY=100; }
  
  const rng = maxY - minY || 1;

  // --- DRAW Y-AXIS VALUES (FIX for Gravity/General) ---
  pctx.textAlign = "right"; pctx.textBaseline = "middle";
  pctx.fillStyle = "#475569"; pctx.font = "10px sans-serif";
  
  for(let k=0; k<=4; k++) {
    const t = k/4;
    const py = (h-padB) - t*(h-padB-padT);
    const val = minY + t*rng;
    
    pctx.beginPath(); pctx.moveTo(padL, py); pctx.lineTo(padL-4, py); pctx.stroke();
    pctx.fillText(val.toFixed(1), padL-6, py);
    
    // Light grid line
    if(k>0) {
      pctx.save(); pctx.strokeStyle="#f1f5f9"; pctx.beginPath();
      pctx.moveTo(padL, py); pctx.lineTo(w-padR, py); pctx.stroke();
      pctx.restore();
    }
  }

  // Plot measured earliest arrival (blue solid)
  pctx.beginPath();
  for(let i=0; i<xs.length; i++) {
    const px = padL + (i/(xs.length-1))*(w-padL-padR);
    const py = (h-padB) - ((ys[i]-minY)/rng)*(h-padB-padT);
    if(i===0) pctx.moveTo(px,py); else pctx.lineTo(px,py);
  }
  pctx.strokeStyle = "#0b63d6"; pctx.lineWidth = 2.5; pctx.stroke();

  // Reset Legend Div
  const legDiv = document.getElementById('chartLegend');
  legDiv.innerHTML = "";

  // If seismic arrivals provided, overlay direct and each refracted wave
  if (seismicArrivals) {
    // Build per-layer refracted series
    const uniqueLayers = new Set();
    for (let i=0; i<seismicArrivals.refracted.length; i++){
      for (const r of seismicArrivals.refracted[i]) uniqueLayers.add(r.layerIndex);
    }
    const layerIndices = Array.from(uniqueLayers).sort((a,b)=>a-b); 
    
    // Prepare per-layer time series
    const perLayerTimes = {};
    for (const idx of layerIndices) perLayerTimes[idx] = new Array(xs.length).fill(NaN);

    for (let i=0; i<seismicArrivals.refracted.length; i++){
      const rlist = seismicArrivals.refracted[i];
      for (const r of rlist) {
        perLayerTimes[r.layerIndex][i] = r.timesec; // ms
      }
    }

    // Direct wave series
    const direct = seismicArrivals.direct;
    pctx.beginPath();
    for(let i=0;i<direct.length;i++){
      const px = padL + (i/(xs.length-1))*(w-padL-padR);
      const py = (h-padB) - ((direct[i]-minY)/rng)*(h-padB-padT);
      if(i===0) pctx.moveTo(px,py); else pctx.lineTo(px,py);
    }
    pctx.strokeStyle = "#6b7280"; pctx.lineWidth = 1.5; pctx.stroke();

    // Colors for refracted layers
    const colors = ["#ef4444","#16a34a","#f59e0b","#7c3aed","#0ea5a4","#db2777","#065f46"];
    let li = 0;
    const legendEntries = [];
    const crossoverPoints = []; 

    for (const layerIdx of layerIndices) {
      const arr = perLayerTimes[layerIdx];
      const color = colors[li % colors.length];
      li++;
      // Plot dashed line
      pctx.beginPath();
      pctx.setLineDash([6,4]);
      let started = false;
      for (let i=0;i<arr.length;i++){
        if (isNaN(arr[i])) { started = false; continue; }
        const px = padL + (i/(xs.length-1))*(w-padL-padR);
        const py = (h-padB) - ((arr[i]-minY)/rng)*(h-padB-padT);
        if(!started) { pctx.moveTo(px,py); started = true; }
        else pctx.lineTo(px,py);
      }
      pctx.strokeStyle = color; pctx.lineWidth = 1.6; pctx.stroke();
      pctx.setLineDash([]);

      // Legend entry data
      let vLabel = null;
      for (let i=0;i<seismicArrivals.refracted.length;i++){
        const rlist = seismicArrivals.refracted[i];
        for (const r of rlist) if (r.layerIndex === layerIdx && !vLabel) vLabel = r.v;
      }
      legendEntries.push({ label: `Refract L${layerIdx} v=${vLabel?Math.round(vLabel):'?' } m/s`, color });

      // Find cross-over
      for (let i=0;i<arr.length;i++){
        if (isNaN(arr[i])) continue;
        if (arr[i] <= ys[i] + 1e-6) {
          const px = padL + (i/(xs.length-1))*(w-padL-padR);
          const py = (h-padB) - ((arr[i]-minY)/rng)*(h-padB-padT);
          crossoverPoints.push({ xIndex: i, layerIndex: layerIdx, px, py, time: arr[i] });
          break;
        }
      }
    }

    // Draw markers
    for (const cp of crossoverPoints) {
      pctx.beginPath(); pctx.fillStyle = "#000";
      pctx.arc(cp.px, cp.py, 3.5, 0, Math.PI*2);
      pctx.fill();
      pctx.font = "11px sans-serif";
      pctx.fillStyle = "#111"; pctx.textAlign="left";
      pctx.fillText(`L${cp.layerIndex}`, cp.px + 8, cp.py - 6);
    }

    // Populate HTML Legend under graph
    let html = `<span style="margin-right:12px; display:inline-flex; align-items:center;"><span style="width:12px;height:3px;background:#0b63d6;margin-right:4px;"></span> Measured</span>`;
    html += `<span style="margin-right:12px; display:inline-flex; align-items:center;"><span style="width:12px;height:3px;background:#6b7280;margin-right:4px;"></span> Direct</span>`;
    legendEntries.forEach(le => {
       html += `<span style="margin-right:12px; display:inline-flex; align-items:center;"><span style="width:12px;height:3px;background:${le.color};margin-right:4px;"></span> ${le.label}</span>`;
    });
    legDiv.innerHTML = html;
  }

  // X Axis Label
  pctx.fillStyle = "#475569"; pctx.font = "11px sans-serif"; pctx.textAlign = "center";
  pctx.fillText("Distance (m)", padL + (w-padL-padR)/2, h-10);

  // Y-Axis Unit Label (Rotated)
  pctx.save();
  pctx.translate(15, h/2);
  pctx.rotate(-Math.PI/2);
  pctx.font = "bold 12px sans-serif";
  pctx.fillStyle = "#1e293b";
  pctx.fillText(unit, 0, 0);
  pctx.restore();
}

// Resize
window.onresize = () => {
  plotCanvas.width = plotCanvas.parentElement.offsetWidth;
  plotCanvas.height = plotCanvas.parentElement.offsetHeight;
};
window.onresize();