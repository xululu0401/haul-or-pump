(function () {
  'use strict';

  var Core = window.AppCore;
  var STORAGE_KEY = 'haul_or_pump_v1_state';

  var state = Core.cloneInput(Core.DEFAULT_INPUT);
  var lastUndoSnapshot = null;
  var lastUndoLabel = '';
  var lastResult = null;

  var els = {
    presetBar: document.getElementById('presetBar'),
    errorBanner: document.getElementById('errorBanner'),
    errorList: document.getElementById('errorList'),
    verdictRow: document.getElementById('verdictRow'),
    verdictTitle: document.getElementById('verdictTitle'),
    ratioChip: document.getElementById('ratioChip'),
    scGross: document.getElementById('scGross'),
    scGrossSub: document.getElementById('scGrossSub'),
    scBottles: document.getElementById('scBottles'),
    scBottlesSub: document.getElementById('scBottlesSub'),
    scBreakEven: document.getElementById('scBreakEven'),
    scBreakEvenSub: document.getElementById('scBreakEvenSub'),
    scSalvage: document.getElementById('scSalvage'),
    scSalvageSub: document.getElementById('scSalvageSub'),
    trSub: document.getElementById('trSub'),
    trStamp: document.getElementById('trStamp'),
    trTotal: document.getElementById('trTotal'),
    trUnit: document.getElementById('trUnit'),
    trLines: document.getElementById('trLines'),
    trBarPct: document.getElementById('trBarPct'),
    trBarFill: document.getElementById('trBarFill'),
    puSub: document.getElementById('puSub'),
    puStamp: document.getElementById('puStamp'),
    puTotal: document.getElementById('puTotal'),
    puUnit: document.getElementById('puUnit'),
    puLines: document.getElementById('puLines'),
    puBarPct: document.getElementById('puBarPct'),
    puBarFill: document.getElementById('puBarFill'),
    piSub: document.getElementById('piSub'),
    piStamp: document.getElementById('piStamp'),
    piTotal: document.getElementById('piTotal'),
    piUnit: document.getElementById('piUnit'),
    piLines: document.getElementById('piLines'),
    piBarPct: document.getElementById('piBarPct'),
    piBarFill: document.getElementById('piBarFill'),
    inpUnit: document.getElementById('inpUnit'),
    inpArea: document.getElementById('inpArea'),
    inpDepth: document.getElementById('inpDepth'),
    inpFieldEff: document.getElementById('inpFieldEff'),
    inpSalvage: document.getElementById('inpSalvage'),
    inpCap: document.getElementById('inpCap'),
    inpKm: document.getElementById('inpKm'),
    inpSrcPrice: document.getElementById('inpSrcPrice'),
    inpFixed: document.getElementById('inpFixed'),
    inpPerKm: document.getElementById('inpPerKm'),
    inpTripH: document.getElementById('inpTripH'),
    inpHead: document.getElementById('inpHead'),
    inpFlow: document.getElementById('inpFlow'),
    inpPumpEff: document.getElementById('inpPumpEff'),
    inpElec: document.getElementById('inpElec'),
    inpPumpFee: document.getElementById('inpPumpFee'),
    inpPipePrice: document.getElementById('inpPipePrice'),
    inpPipeFee: document.getElementById('inpPipeFee'),
    undoBar: document.getElementById('undoBar'),
    undoText: document.getElementById('undoText'),
    btnUndo: document.getElementById('btnUndo'),
    sugList: document.getElementById('sugList'),
    rulerBody: document.getElementById('rulerBody'),
    btnReset: document.getElementById('btnReset'),
    btnImportJson: document.getElementById('btnImportJson'),
    fileImport: document.getElementById('fileImport'),
    btnCsv: document.getElementById('btnCsv'),
    btnMd: document.getElementById('btnMd'),
    btnJson: document.getElementById('btnJson'),
    btnPng: document.getElementById('btnPng'),
    statusMsg: document.getElementById('statusMsg')
  };

  function setStatus(m) { els.statusMsg.textContent = m; }
  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtMoney(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
    return '¥' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtNum(n, d) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
    return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function saveLocal() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function loadLocal() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      var chk = Core.validateInput(parsed);
      if (chk.ok) { state = Core.cloneInput(chk.input); return true; }
    } catch (e) {}
    return false;
  }

  function syncInputs() {
    els.inpUnit.value = state.areaUnit;
    els.inpArea.value = String(state.areaValue);
    els.inpDepth.value = String(state.targetDepthMm);
    els.inpFieldEff.value = String(state.fieldEffPct);
    els.inpSalvage.value = String(state.salvagePerMu);
    els.inpCap.value = String(state.truckCapM3);
    els.inpKm.value = String(state.haulKm);
    els.inpSrcPrice.value = String(state.sourceWaterPrice);
    els.inpFixed.value = String(state.truckFixedFee);
    els.inpPerKm.value = String(state.truckPerKmFee);
    els.inpTripH.value = String(state.tripHours);
    els.inpHead.value = String(state.pumpHeadM);
    els.inpFlow.value = String(state.pumpFlowM3h);
    els.inpPumpEff.value = String(state.pumpEffPct);
    els.inpElec.value = String(state.elecPrice);
    els.inpPumpFee.value = String(state.pumpSetupFee);
    els.inpPipePrice.value = String(state.pipeWaterPrice);
    els.inpPipeFee.value = String(state.pipeSetupFee);
  }

  function readRawInputs() {
    function p(el) { var s = String(el.value).trim(); return s === '' ? NaN : Number(s); }
    return {
      areaUnit: els.inpUnit.value,
      areaValue: p(els.inpArea),
      targetDepthMm: p(els.inpDepth),
      fieldEffPct: p(els.inpFieldEff),
      salvagePerMu: p(els.inpSalvage),
      truckCapM3: p(els.inpCap),
      haulKm: p(els.inpKm),
      sourceWaterPrice: p(els.inpSrcPrice),
      truckFixedFee: p(els.inpFixed),
      truckPerKmFee: p(els.inpPerKm),
      tripHours: p(els.inpTripH),
      pumpHeadM: p(els.inpHead),
      pumpFlowM3h: p(els.inpFlow),
      pumpEffPct: p(els.inpPumpEff),
      elecPrice: p(els.inpElec),
      pumpSetupFee: p(els.inpPumpFee),
      pipeWaterPrice: p(els.inpPipePrice),
      pipeSetupFee: p(els.inpPipeFee)
    };
  }

  function setExportsEnabled(on) {
    els.btnCsv.disabled = !on;
    els.btnMd.disabled = !on;
    els.btnJson.disabled = !on;
    els.btnPng.disabled = !on;
  }

  function renderSlipLines(ul, rows) {
    ul.innerHTML = rows.map(function (r) {
      return '<li><span class="lk">' + escHtml(r[0]) + '</span><span class="lv">' + escHtml(r[1]) + '</span></li>';
    }).join('');
  }

  function renderError(errors) {
    lastResult = null;
    els.errorBanner.classList.add('show');
    els.errorList.innerHTML = errors.map(function (e) { return '<li>' + escHtml(e) + '</li>'; }).join('');
    els.verdictRow.className = 'verdict-row danger';
    els.verdictTitle.textContent = '参数无效，已暂停决算';
    els.ratioChip.textContent = '—';
    els.scGross.textContent = '—'; els.scGrossSub.textContent = '';
    els.scBottles.textContent = '—'; els.scBottlesSub.textContent = '';
    els.scBreakEven.textContent = '—'; els.scBreakEvenSub.textContent = '';
    els.scSalvage.textContent = '—'; els.scSalvageSub.textContent = '';
    els.trTotal.textContent = '—'; els.trUnit.textContent = ''; els.trLines.innerHTML = ''; els.trStamp.textContent = '—';
    els.trBarPct.textContent = '—'; els.trBarFill.style.width = '0%';
    els.puTotal.textContent = '—'; els.puUnit.textContent = ''; els.puLines.innerHTML = ''; els.puStamp.textContent = '—';
    els.puBarPct.textContent = '—'; els.puBarFill.style.width = '0%';
    els.piTotal.textContent = '—'; els.piUnit.textContent = ''; els.piLines.innerHTML = ''; els.piStamp.textContent = '—';
    els.piBarPct.textContent = '—'; els.piBarFill.style.width = '0%';
    els.sugList.innerHTML = '<div class="sug-item"><p>请修正输入参数后查看减损改法。</p></div>';
    els.rulerBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted);">参数无效，标尺已清空</td></tr>';
    setExportsEnabled(false);
  }

  function renderResult(res) {
    lastResult = res;
    var inp = res.input;
    var b = res.bill;
    els.errorBanner.classList.remove('show');
    els.errorList.innerHTML = '';
    setExportsEnabled(true);

    els.verdictRow.className = 'verdict-row ' + b.verdictTone;
    els.verdictTitle.textContent = b.verdictTitle;
    els.ratioChip.textContent = b.truckVsPumpRatio !== null
      ? ('拉水是抽水的 ' + b.truckVsPumpRatio.toFixed(1) + ' 倍')
      : '抽水费用为 0';

    els.scGross.textContent = fmtNum(b.grossM3, 2) + ' 吨';
    els.scGrossSub.textContent = '净补水 ' + fmtNum(b.netM3, 2) + ' 吨 ÷ 利用率 ' + inp.fieldEffPct + '%';

    els.scBottles.textContent = b.bottles500ml >= 10000
      ? (b.bottles500ml / 10000).toFixed(1) + ' 万瓶'
      : fmtNum(b.bottles500ml, 0) + ' 瓶';
    els.scBottlesSub.textContent = '约 ' + fmtNum(b.areaMu, 2) + ' 亩（' + fmtNum(b.areaM2, 0) + ' ㎡）× ' + inp.targetDepthMm + ' mm';

    if (b.breakEvenKm === null) {
      els.scBreakEven.textContent = '不适用';
      els.scBreakEvenSub.textContent = b.breakEvenNote;
    } else if (b.breakEvenKm < 0) {
      els.scBreakEven.textContent = '0 km（仍亏）';
      els.scBreakEvenSub.textContent = b.breakEvenNote;
    } else {
      els.scBreakEven.textContent = b.breakEvenKm.toFixed(2) + ' km';
      els.scBreakEvenSub.textContent = b.breakEvenNote;
    }

    els.scSalvage.textContent = b.hasSalvage ? fmtMoney(b.salvageTotal) : '未填（纯比价）';
    els.scSalvageSub.textContent = b.hasSalvage ? (fmtNum(inp.salvagePerMu, 0) + ' 元/亩 × ' + fmtNum(b.areaMu, 2) + ' 亩') : '填 >0 可判定是否倒挂产值';

    // Slip A: Truck
    var tr = b.truck;
    els.trSub.textContent = inp.truckCapM3 + ' 吨罐车 · 单程 ' + inp.haulKm + ' km';
    els.trTotal.textContent = fmtMoney(tr.totalCost);
    els.trUnit.textContent = '综合 ' + fmtNum(tr.unitCostPerM3, 2) + ' 元/吨 · 共 ' + tr.breakdown.trips + ' 车';
    els.trStamp.textContent = !b.hasSalvage ? '纯计费' : (tr.inverted ? '倒挂亏损' : (tr.costRatioPct >= 50 ? '高成本' : '未超产值'));
    els.trStamp.className = 'stamp ' + (!b.hasSalvage ? 'mid' : (tr.inverted ? 'bad' : (tr.costRatioPct >= 50 ? 'bad' : 'ok')));
    renderSlipLines(els.trLines, [
      ['水源取水费', fmtMoney(tr.breakdown.waterCost)],
      ['车辆往返运费', fmtMoney(tr.breakdown.transportCost)],
      ['单车运费口径', fmtMoney(tr.breakdown.perTripTransport) + '/车'],
      ['单车累计耗时', fmtNum(tr.hours, 1) + ' 小时'],
      ['挽回净结余', b.hasSalvage ? fmtMoney(tr.netReturn) : '—']
    ]);
    els.trBarPct.textContent = b.hasSalvage ? (tr.costRatioPct.toFixed(1) + '%') : '未填产值';
    els.trBarFill.style.width = b.hasSalvage ? (Math.min(100, tr.costRatioPct).toFixed(1) + '%') : '0%';

    // Slip B: Pump
    var pu = b.pump;
    els.puSub.textContent = '扬程 ' + inp.pumpHeadM + ' m · 流量 ' + inp.pumpFlowM3h + ' m³/h';
    els.puTotal.textContent = fmtMoney(pu.totalCost);
    els.puUnit.textContent = '综合 ' + fmtNum(pu.unitCostPerM3, 2) + ' 元/吨 · 耗电 ' + fmtNum(pu.breakdown.kwh, 2) + ' kWh';
    els.puStamp.textContent = !b.hasSalvage ? '最低成本参考' : (pu.inverted ? '超产值' : '低成本');
    els.puStamp.className = 'stamp ' + (pu.inverted ? 'bad' : 'ok');
    renderSlipLines(els.puLines, [
      ['电功率（含效率）', fmtNum(pu.breakdown.elecPowerKw, 2) + ' kW'],
      ['连续抽水耗时', fmtNum(pu.hours, 1) + ' 小时'],
      ['抽水电费', fmtMoney(pu.breakdown.elecCost)],
      ['水泵固定摊销', fmtMoney(pu.breakdown.setupFee)],
      ['挽回净结余', b.hasSalvage ? fmtMoney(pu.netReturn) : '—']
    ]);
    els.puBarPct.textContent = b.hasSalvage ? (pu.costRatioPct.toFixed(1) + '%') : '未填产值';
    els.puBarFill.style.width = b.hasSalvage ? (Math.min(100, pu.costRatioPct).toFixed(1) + '%') : '0%';

    // Slip C: Pipe
    var pi = b.pipe;
    els.piSub.textContent = '水价 ' + inp.pipeWaterPrice + ' 元/吨 + 固定费';
    els.piTotal.textContent = fmtMoney(pi.totalCost);
    els.piUnit.textContent = '综合 ' + fmtNum(pi.unitCostPerM3, 2) + ' 元/吨' + (b.truckVsPipeRatio ? (' · 仅为拉水 1/' + b.truckVsPipeRatio.toFixed(1)) : '');
    els.piStamp.textContent = !b.hasSalvage ? '按量计费' : (pi.inverted ? '超产值' : '未超产值');
    els.piStamp.className = 'stamp ' + (pi.inverted ? 'bad' : 'mid');
    renderSlipLines(els.piLines, [
      ['按量管网水费', fmtMoney(pi.breakdown.waterCost)],
      ['接管固定摊销', fmtMoney(pi.breakdown.setupFee)],
      ['比水车节省', fmtMoney(tr.totalCost - pi.totalCost)],
      ['比水泵多花', fmtMoney(pi.totalCost - pu.totalCost)],
      ['挽回净结余', b.hasSalvage ? fmtMoney(pi.netReturn) : '—']
    ]);
    els.piBarPct.textContent = b.hasSalvage ? (pi.costRatioPct.toFixed(1) + '%') : '未填产值';
    els.piBarFill.style.width = b.hasSalvage ? (Math.min(100, pi.costRatioPct).toFixed(1) + '%') : '0%';

    // Suggestions
    if (!res.suggestions || res.suggestions.length === 0) {
      els.sugList.innerHTML = '<div class="sug-item"><h4>当前设定下水车费用未明显挤压产值</h4><p>可点击下方不同降雨级深度，观察补水翻倍时车次与费用的陡升幅度。</p></div>';
    } else {
      els.sugList.innerHTML = res.suggestions.map(function (s, i) {
        return '<div class="sug-item"><h4>' + escHtml(s.title) + '</h4><p>' + escHtml(s.summary) + '</p>' +
          '<button type="button" class="btn primary" data-sug-idx="' + i + '">采用此改法</button></div>';
      }).join('');
    }

    // Rainfall ruler
    els.rulerBody.innerHTML = res.rainfallRuler.map(function (r) {
      var isCur = Math.abs(r.mm - inp.targetDepthMm) < 0.05;
      return '<tr class="click-row' + (isCur ? ' cur-row' : '') + '" data-mm="' + r.mm + '">' +
        '<td>' + escHtml(r.label) + '</td>' +
        '<td>' + fmtNum(r.grossM3, 1) + ' 吨</td>' +
        '<td>' + r.trips + ' 车</td>' +
        '<td style="color:' + (r.truckInverted ? 'var(--stamp-red);font-weight:700' : 'inherit') + '">' + fmtMoney(r.truckCost) + '</td>' +
        '<td>' + fmtMoney(r.pumpCost) + '</td>' +
        '</tr>';
    }).join('');
  }

  function recompute(persist) {
    var raw = readRawInputs();
    var res = Core.analyze(raw);
    if (!res.ok) { renderError(res.errors); return; }
    state = Core.cloneInput(res.input);
    if (persist !== false) saveLocal();
    renderResult(res);
  }

  // Exports
  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function csvSafe(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+@\t\r]/.test(s)) s = "'" + s;
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCsv() {
    if (!lastResult || !lastResult.ok) return;
    var lines = [['降雨深度(mm)', '档位说明', '毛水量(吨)', '水车车次', '水车总费(元)', '水泵总费(元)', '水车是否倒挂'].map(csvSafe).join(',')];
    lastResult.rainfallRuler.forEach(function (r) {
      lines.push([r.mm, r.label, r.grossM3.toFixed(2), r.trips, r.truckCost.toFixed(2), r.pumpCost.toFixed(2), r.truckInverted ? '是' : '否'].map(csvSafe).join(','));
    });
    triggerDownload(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'haul-or-pump-ruler.csv');
    setStatus('已导出 CSV（降雨深度水量与费用对照表）。');
  }

  function exportMd() {
    if (!lastResult || !lastResult.ok) return;
    var b = lastResult.bill;
    var inp = lastResult.input;
    var md = [
      '# 拉水不如买粮 — 补灌三路供水费用决算单',
      '',
      '> 提示：默认参数为虚构工程示例，不代表特定地区真实水价、电价、运价或作物行情。',
      '',
      '## 核心结论',
      '- 地块与补水：' + fmtNum(b.areaMu, 2) + ' 亩（' + fmtNum(b.areaM2, 0) + ' m²）× ' + inp.targetDepthMm + ' mm ÷ 利用系数 ' + inp.fieldEffPct + '% = **毛水量 ' + fmtNum(b.grossM3, 2) + ' 吨**',
      '- **结论**：' + b.verdictTitle,
      '- **方案 A · 水车拉水**：' + fmtMoney(b.truck.totalCost) + '（' + b.truck.breakdown.trips + ' 车，' + fmtNum(b.truck.unitCostPerM3, 2) + ' 元/吨，耗时 ' + fmtNum(b.truck.hours, 1) + ' h）',
      '- **方案 B · 水泵抽水**：' + fmtMoney(b.pump.totalCost) + '（耗电 ' + fmtNum(b.pump.breakdown.kwh, 2) + ' kWh，' + fmtNum(b.pump.unitCostPerM3, 2) + ' 元/吨，耗时 ' + fmtNum(b.pump.hours, 1) + ' h）',
      '- **方案 C · 管网水**：' + fmtMoney(b.pipe.totalCost) + '（' + fmtNum(b.pipe.unitCostPerM3, 2) + ' 元/吨）',
      '- **水车保本单程运距**：' + (b.breakEvenKm !== null ? (b.breakEvenKm.toFixed(2) + ' km') : b.breakEvenNote),
      '',
      '## 降雨深度标尺',
      '| 深度 | 毛水量 | 车次 | 水车费 | 抽水费 |',
      '|---|---|---|---|---|'
    ];
    lastResult.rainfallRuler.forEach(function (r) {
      md.push('| ' + r.label + ' | ' + fmtNum(r.grossM3, 1) + ' 吨 | ' + r.trips + ' 车 | ' + fmtMoney(r.truckCost) + ' | ' + fmtMoney(r.pumpCost) + ' |');
    });
    triggerDownload(new Blob([md.join('\n')], { type: 'text/markdown;charset=utf-8' }), 'haul-or-pump-report.md');
    setStatus('已导出 Markdown 决算单。');
  }

  function exportJson() {
    if (!lastResult || !lastResult.ok) return;
    var b = lastResult.bill;
    var payload = {
      app: 'haul-or-pump',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      input: lastResult.input,
      summary: {
        grossM3: Number(b.grossM3.toFixed(4)),
        truckTrips: b.truck.breakdown.trips,
        truckTotalCost: Number(b.truck.totalCost.toFixed(2)),
        pumpTotalCost: Number(b.pump.totalCost.toFixed(2)),
        pipeTotalCost: Number(b.pipe.totalCost.toFixed(2)),
        breakEvenKm: b.breakEvenKm !== null ? Number(b.breakEvenKm.toFixed(4)) : null
      }
    };
    triggerDownload(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }), 'haul-or-pump-backup.json');
    setStatus('已导出 JSON 备份。');
  }

  function wrapText(ctx, text, maxW) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var t = cur + text[i];
      if (ctx.measureText(t).width > maxW && cur.length > 0) { lines.push(cur); cur = text[i]; } else { cur = t; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function exportPng() {
    if (!lastResult || !lastResult.ok) return;
    var b = lastResult.bill;
    var inp = lastResult.input;
    var W = 1080, H = 1350;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f4f2ec';
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.fillStyle = '#22201c';
    ctx.fillRect(0, 0, W, 224);
    ctx.fillStyle = '#e6b87d';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('补灌水量换算与三路供水费用决算卡', 64, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('拉水不如买粮', 64, 144);
    ctx.fillStyle = '#c5bfb4';
    ctx.font = '23px monospace';
    ctx.fillText(fmtNum(b.areaMu, 1) + ' 亩  |  补水 ' + inp.targetDepthMm + ' mm  |  毛水 ' + fmtNum(b.grossM3, 1) + ' 吨 (' + b.truck.breakdown.trips + ' 车)', 64, 192);

    // Verdict strip
    var vBg = b.verdictTone === 'danger' ? '#fcebe9' : (b.verdictTone === 'warn' ? '#fdf2dc' : '#e7f4ee');
    var vInk = b.verdictTone === 'danger' ? '#b22d22' : (b.verdictTone === 'warn' ? '#945c0c' : '#1f6b50');
    ctx.fillStyle = vBg;
    ctx.fillRect(64, 254, W - 128, 92);
    ctx.fillStyle = vInk;
    ctx.font = 'bold 28px -apple-system, "PingFang SC", sans-serif';
    var vLines = wrapText(ctx, b.verdictTitle, W - 176);
    vLines.slice(0, 2).forEach(function (ln, idx) {
      ctx.fillText(ln, 88, 294 + idx * 34);
    });

    // Three comparison cards stacked cleanly
    var plans = [
      {
        title: '方案 A · 水车拉水（' + b.truck.breakdown.trips + ' 车 · 单程 ' + inp.haulKm + ' km）',
        total: fmtMoney(b.truck.totalCost),
        detail: '水费 ' + fmtMoney(b.truck.breakdown.waterCost) + ' + 运费 ' + fmtMoney(b.truck.breakdown.transportCost) + '  |  单价 ' + fmtNum(b.truck.unitCostPerM3, 2) + ' 元/吨',
        color: '#b22d22'
      },
      {
        title: '方案 B · 机井/河道水泵（扬程 ' + inp.pumpHeadM + ' m · 耗电 ' + fmtNum(b.pump.breakdown.kwh, 1) + ' kWh）',
        total: fmtMoney(b.pump.totalCost),
        detail: '电费 ' + fmtMoney(b.pump.breakdown.elecCost) + ' + 固定费 ' + fmtMoney(b.pump.breakdown.setupFee) + '  |  单价 ' + fmtNum(b.pump.unitCostPerM3, 2) + ' 元/吨',
        color: '#1f6b50'
      },
      {
        title: '方案 C · 管网自来水（单价 ' + inp.pipeWaterPrice + ' 元/吨）',
        total: fmtMoney(b.pipe.totalCost),
        detail: '水费 ' + fmtMoney(b.pipe.breakdown.waterCost) + ' + 接管费 ' + fmtMoney(b.pipe.breakdown.setupFee) + '  |  单价 ' + fmtNum(b.pipe.unitCostPerM3, 2) + ' 元/吨',
        color: '#255b7c'
      }
    ];
    plans.forEach(function (p, i) {
      var y = 374 + i * 168;
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(64, y, W - 128, 148);
      ctx.strokeStyle = '#dad3c5';
      ctx.lineWidth = 2;
      ctx.strokeRect(64, y, W - 128, 148);
      ctx.fillStyle = p.color;
      ctx.fillRect(64, y, 10, 148);

      ctx.fillStyle = '#555046';
      ctx.font = 'bold 22px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(p.title, 96, y + 40);
      ctx.fillStyle = p.color;
      ctx.font = 'bold 42px monospace';
      ctx.fillText(p.total, 96, y + 96);
      ctx.fillStyle = '#666055';
      ctx.font = '20px monospace';
      ctx.fillText(p.detail, 96, y + 132);
    });

    // Bottom ruler summary
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(64, 892, W - 128, 300);
    ctx.strokeStyle = '#dad3c5';
    ctx.strokeRect(64, 892, W - 128, 300);
    ctx.fillStyle = '#22201c';
    ctx.font = 'bold 24px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('不同降雨深度下的水量与拉水费用标尺', 92, 938);

    lastResult.rainfallRuler.forEach(function (r, idx) {
      var ry = 982 + idx * 40;
      ctx.fillStyle = '#555046';
      ctx.font = '20px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(r.label, 92, ry);
      ctx.fillStyle = '#22201c';
      ctx.font = '20px monospace';
      ctx.fillText(fmtNum(r.grossM3, 1) + ' 吨 (' + r.trips + ' 车)', 380, ry);
      ctx.fillStyle = r.truckInverted ? '#b22d22' : '#1f6b50';
      ctx.textAlign = 'right';
      ctx.fillText('拉水 ' + fmtMoney(r.truckCost) + ' / 抽水 ' + fmtMoney(r.pumpCost), W - 92, ry);
      ctx.textAlign = 'left';
    });

    // Footer
    ctx.fillStyle = '#666055';
    ctx.font = '19px -apple-system, "PingFang SC", sans-serif';
    var foot = '声明：默认数值为虚构工程示例，不代表特定地区水价、运价或作物行情；水泵电耗按重力势能与效率折算。';
    wrapText(ctx, foot, W - 128).slice(0, 2).forEach(function (ln, li) {
      ctx.fillText(ln, 64, 1252 + li * 28);
    });

    canvas.toBlob(function (blob) {
      if (!blob) return;
      triggerDownload(blob, 'haul-or-pump-card.png');
      setStatus('已导出 1080×1350 决算卡 PNG。');
    }, 'image/png');
  }

  // Presets
  Core.PRESETS.forEach(function (p) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';
    btn.textContent = p.label;
    btn.title = p.note;
    btn.addEventListener('click', function () {
      lastUndoSnapshot = null;
      els.undoBar.classList.remove('show');
      state = Core.cloneInput(p.input);
      syncInputs();
      recompute(true);
      setStatus('已切换账本：' + p.label);
    });
    els.presetBar.appendChild(btn);
  });

  // Auto-convert area value when switching unit between mu and m2
  els.inpUnit.addEventListener('change', function () {
    var newUnit = els.inpUnit.value;
    var curVal = Number(els.inpArea.value);
    if (Number.isFinite(curVal) && curVal > 0 && newUnit !== state.areaUnit) {
      if (newUnit === 'm2') {
        els.inpArea.value = String(Math.round(curVal * Core.MU_TO_M2));
      } else {
        els.inpArea.value = String(Math.round((curVal / Core.MU_TO_M2) * 100) / 100);
      }
    }
    recompute(true);
  });

  [els.inpArea, els.inpDepth, els.inpFieldEff, els.inpSalvage, els.inpCap, els.inpKm, els.inpSrcPrice,
   els.inpFixed, els.inpPerKm, els.inpTripH, els.inpHead, els.inpFlow, els.inpPumpEff, els.inpElec,
   els.inpPumpFee, els.inpPipePrice, els.inpPipeFee].forEach(function (el) {
    el.addEventListener('input', function () { recompute(true); });
    el.addEventListener('change', function () { recompute(true); });
  });

  els.sugList.addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-sug-idx]');
    if (!btn || !lastResult || !lastResult.ok) return;
    var sug = lastResult.suggestions[Number(btn.getAttribute('data-sug-idx'))];
    if (!sug || !sug.patch) return;
    lastUndoSnapshot = Core.cloneInput(state);
    lastUndoLabel = sug.title;
    Object.keys(sug.patch).forEach(function (k) { state[k] = sug.patch[k]; });
    syncInputs();
    recompute(true);
    els.undoText.textContent = '已采用：' + lastUndoLabel;
    els.undoBar.classList.add('show');
    setStatus('已采用改法并重新决算。');
  });

  els.btnUndo.addEventListener('click', function () {
    if (!lastUndoSnapshot) return;
    state = Core.cloneInput(lastUndoSnapshot);
    lastUndoSnapshot = null;
    els.undoBar.classList.remove('show');
    syncInputs();
    recompute(true);
    setStatus('已撤销上次采用，恢复修改前参数。');
  });

  els.rulerBody.addEventListener('click', function (ev) {
    var tr = ev.target.closest('tr[data-mm]');
    if (!tr) return;
    var mm = Number(tr.getAttribute('data-mm'));
    if (!Number.isFinite(mm)) return;
    els.inpDepth.value = String(mm);
    recompute(true);
    setStatus('已将补水深度切至 ' + mm + ' mm。');
  });

  els.btnReset.addEventListener('click', function () {
    lastUndoSnapshot = null;
    els.undoBar.classList.remove('show');
    state = Core.cloneInput(Core.DEFAULT_INPUT);
    syncInputs();
    recompute(true);
    setStatus('已恢复默认虚构工程示例。');
  });

  els.btnImportJson.addEventListener('click', function () {
    els.fileImport.value = '';
    els.fileImport.click();
  });

  els.fileImport.addEventListener('change', function () {
    var f = els.fileImport.files && els.fileImport.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        var cand = parsed && parsed.input ? parsed.input : parsed;
        var chk = Core.validateInput(cand);
        if (!chk.ok) {
          setStatus('导入失败：JSON 参数无效（' + chk.errors[0] + '），已保留当前输入。');
          return;
        }
        state = Core.cloneInput(chk.input);
        lastUndoSnapshot = null;
        els.undoBar.classList.remove('show');
        syncInputs();
        recompute(true);
        setStatus('已导入 JSON 备份并重新决算。');
      } catch (e) {
        setStatus('导入失败：文件不是合法的 JSON 格式，已保留当前输入。');
      }
    };
    reader.readAsText(f, 'utf-8');
  });

  els.btnCsv.addEventListener('click', exportCsv);
  els.btnMd.addEventListener('click', exportMd);
  els.btnJson.addEventListener('click', exportJson);
  els.btnPng.addEventListener('click', exportPng);

  var restored = loadLocal();
  syncInputs();
  recompute(false);
  setStatus(restored ? '已从本机浏览器恢复上次保存的供水参数。' : '当前加载默认虚构工程示例（10 亩 · 40 mm 补水 · 15 km 水车）。');
})();
