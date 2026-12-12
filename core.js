(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AppCore = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var G = 9.80665;
  var MU_TO_M2 = 2000 / 3; // 1 Chinese mu = 666.666666... m^2

  var DEFAULT_INPUT = {
    areaUnit: 'mu',
    areaValue: 10,
    targetDepthMm: 40,
    fieldEffPct: 60,
    salvagePerMu: 1200,
    truckCapM3: 10,
    haulKm: 15,
    sourceWaterPrice: 4,
    truckFixedFee: 80,
    truckPerKmFee: 6,
    tripHours: 1.5,
    pumpHeadM: 35,
    pumpFlowM3h: 20,
    pumpEffPct: 60,
    elecPrice: 0.65,
    pumpSetupFee: 120,
    pipeWaterPrice: 3.5,
    pipeSetupFee: 0
  };

  var PRESETS = [
    {
      id: 'default_grain',
      label: '默认虚构示例（10亩大田 · 40mm · 15km拉水）',
      note: '虚构示例：10亩普通大田补一场40mm透雨，对比拉水/水泵/管网',
      input: Object.assign({}, DEFAULT_INPUT)
    },
    {
      id: 'orchard_drip',
      label: '高产值果园滴灌示例（5亩 · 25mm · 90%滴灌）',
      note: '虚构示例：高附加值果园配合滴灌，拉水成本占比大幅下降',
      input: Object.assign({}, DEFAULT_INPUT, {
        areaValue: 5, targetDepthMm: 25, fieldEffPct: 90, salvagePerMu: 8000, haulKm: 12
      })
    },
    {
      id: 'deep_well',
      label: '深井高扬程示例（20亩 · 120m扬程 · 50mm）',
      note: '虚构示例：百米深井抽水耗电上升，仍与远距罐车拉开数量级差距',
      input: Object.assign({}, DEFAULT_INPUT, {
        areaValue: 20, targetDepthMm: 50, fieldEffPct: 65, salvagePerMu: 1500,
        haulKm: 25, pumpHeadM: 120, pumpFlowM3h: 25, pumpSetupFee: 300
      })
    },
    {
      id: 'lawn_m2',
      label: '绿地草坪补水示例（2000㎡ · 20mm · 喷灌75%）',
      note: '虚构示例：按平方米录入的城市绿化带补水成本对账',
      input: Object.assign({}, DEFAULT_INPUT, {
        areaUnit: 'm2', areaValue: 2000, targetDepthMm: 20, fieldEffPct: 75, salvagePerMu: 0,
        haulKm: 8, truckCapM3: 8, pipeWaterPrice: 5
      })
    }
  ];

  function cloneInput(inp) {
    return {
      areaUnit: inp.areaUnit,
      areaValue: inp.areaValue,
      targetDepthMm: inp.targetDepthMm,
      fieldEffPct: inp.fieldEffPct,
      salvagePerMu: inp.salvagePerMu,
      truckCapM3: inp.truckCapM3,
      haulKm: inp.haulKm,
      sourceWaterPrice: inp.sourceWaterPrice,
      truckFixedFee: inp.truckFixedFee,
      truckPerKmFee: inp.truckPerKmFee,
      tripHours: inp.tripHours,
      pumpHeadM: inp.pumpHeadM,
      pumpFlowM3h: inp.pumpFlowM3h,
      pumpEffPct: inp.pumpEffPct,
      elecPrice: inp.elecPrice,
      pumpSetupFee: inp.pumpSetupFee,
      pipeWaterPrice: inp.pipeWaterPrice,
      pipeSetupFee: inp.pipeSetupFee
    };
  }

  function isNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function validateInput(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['输入对象为空或格式不正确'] };
    }
    var errors = [];
    if (raw.areaUnit !== 'mu' && raw.areaUnit !== 'm2') {
      errors.push('面积单位必须为 mu（亩）或 m2（平方米）');
    }
    var areaValue = Number(raw.areaValue);
    if (raw.areaUnit === 'mu') {
      if (!isNum(areaValue) || areaValue < 0.1 || areaValue > 10000) {
        errors.push('地块面积需在 0.1 到 10,000 亩之间');
      }
    } else if (raw.areaUnit === 'm2') {
      if (!isNum(areaValue) || areaValue < 50 || areaValue > 10000000) {
        errors.push('地块面积需在 50 到 10,000,000 平方米之间');
      }
    }
    var targetDepthMm = Number(raw.targetDepthMm);
    if (!isNum(targetDepthMm) || targetDepthMm < 1 || targetDepthMm > 300) {
      errors.push('目标有效补水深度需在 1 到 300 mm 之间');
    }
    var fieldEffPct = Number(raw.fieldEffPct);
    if (!isNum(fieldEffPct) || fieldEffPct < 20 || fieldEffPct > 100) {
      errors.push('田间水利用系数需在 20% 到 100% 之间');
    }
    var salvagePerMu = Number(raw.salvagePerMu);
    if (!isNum(salvagePerMu) || salvagePerMu < 0 || salvagePerMu > 100000) {
      errors.push('每亩可挽回产值需在 0 到 100,000 元之间');
    }
    var truckCapM3 = Number(raw.truckCapM3);
    if (!isNum(truckCapM3) || truckCapM3 < 1 || truckCapM3 > 50) {
      errors.push('单车装载量需在 1 到 50 m³（吨）之间');
    }
    var haulKm = Number(raw.haulKm);
    if (!isNum(haulKm) || haulKm < 0.5 || haulKm > 200) {
      errors.push('单程运距需在 0.5 到 200 km 之间');
    }
    var sourceWaterPrice = Number(raw.sourceWaterPrice);
    if (!isNum(sourceWaterPrice) || sourceWaterPrice < 0 || sourceWaterPrice > 50) {
      errors.push('水源取水单价需在 0 到 50 元/吨之间');
    }
    var truckFixedFee = Number(raw.truckFixedFee);
    if (!isNum(truckFixedFee) || truckFixedFee < 0 || truckFixedFee > 1000) {
      errors.push('每车固定出车费需在 0 到 1,000 元之间');
    }
    var truckPerKmFee = Number(raw.truckPerKmFee);
    if (!isNum(truckPerKmFee) || truckPerKmFee < 0 || truckPerKmFee > 50) {
      errors.push('里程单价需在 0 到 50 元/km 之间');
    }
    var tripHours = Number(raw.tripHours);
    if (!isNum(tripHours) || tripHours < 0.2 || tripHours > 24) {
      errors.push('单车往返耗时需在 0.2 到 24 小时之间');
    }
    var pumpHeadM = Number(raw.pumpHeadM);
    if (!isNum(pumpHeadM) || pumpHeadM < 1 || pumpHeadM > 300) {
      errors.push('水泵总扬程需在 1 到 300 m 之间');
    }
    var pumpFlowM3h = Number(raw.pumpFlowM3h);
    if (!isNum(pumpFlowM3h) || pumpFlowM3h < 1 || pumpFlowM3h > 500) {
      errors.push('水泵流量需在 1 到 500 m³/h 之间');
    }
    var pumpEffPct = Number(raw.pumpEffPct);
    if (!isNum(pumpEffPct) || pumpEffPct < 15 || pumpEffPct > 90) {
      errors.push('水泵综合效率需在 15% 到 90% 之间');
    }
    var elecPrice = Number(raw.elecPrice);
    if (!isNum(elecPrice) || elecPrice < 0 || elecPrice > 5) {
      errors.push('电价需在 0 到 5 元/kWh 之间');
    }
    var pumpSetupFee = Number(raw.pumpSetupFee);
    if (!isNum(pumpSetupFee) || pumpSetupFee < 0 || pumpSetupFee > 50000) {
      errors.push('水泵固定摊销费需在 0 到 50,000 元之间');
    }
    var pipeWaterPrice = Number(raw.pipeWaterPrice);
    if (!isNum(pipeWaterPrice) || pipeWaterPrice < 0 || pipeWaterPrice > 50) {
      errors.push('管网水单价需在 0 到 50 元/吨之间');
    }
    var pipeSetupFee = Number(raw.pipeSetupFee);
    if (!isNum(pipeSetupFee) || pipeSetupFee < 0 || pipeSetupFee > 50000) {
      errors.push('管网固定接管费需在 0 到 50,000 元之间');
    }

    if (errors.length > 0) {
      return { ok: false, errors: errors };
    }
    return {
      ok: true,
      errors: [],
      input: {
        areaUnit: raw.areaUnit,
        areaValue: areaValue,
        targetDepthMm: targetDepthMm,
        fieldEffPct: fieldEffPct,
        salvagePerMu: salvagePerMu,
        truckCapM3: truckCapM3,
        haulKm: haulKm,
        sourceWaterPrice: sourceWaterPrice,
        truckFixedFee: truckFixedFee,
        truckPerKmFee: truckPerKmFee,
        tripHours: tripHours,
        pumpHeadM: pumpHeadM,
        pumpFlowM3h: pumpFlowM3h,
        pumpEffPct: pumpEffPct,
        elecPrice: elecPrice,
        pumpSetupFee: pumpSetupFee,
        pipeWaterPrice: pipeWaterPrice,
        pipeSetupFee: pipeSetupFee
      }
    };
  }

  function computeBill(inp, depthOverrideMm) {
    var depthMm = typeof depthOverrideMm === 'number' ? depthOverrideMm : inp.targetDepthMm;
    var areaM2 = inp.areaUnit === 'mu' ? inp.areaValue * MU_TO_M2 : inp.areaValue;
    var areaMu = areaM2 / MU_TO_M2;
    var netM3 = areaM2 * (depthMm / 1000);
    var grossM3 = netM3 / (inp.fieldEffPct / 100);
    var bottles500ml = Math.round(grossM3 * 2000);
    var salvageTotal = areaMu * inp.salvagePerMu;
    var hasSalvage = salvageTotal > 1e-9;

    // Option A: Tanker truck haulage
    var trips = Math.ceil(grossM3 / inp.truckCapM3);
    var perTripTransport = inp.truckFixedFee + 2 * inp.haulKm * inp.truckPerKmFee;
    var transportCostA = trips * perTripTransport;
    var waterCostA = grossM3 * inp.sourceWaterPrice;
    var totalCostA = waterCostA + transportCostA;
    var unitCostA = totalCostA / grossM3;
    var hoursA = trips * inp.tripHours;

    // Option B: Water pump (gravitational potential energy / hydraulic power)
    var hydPowerKw = (G * (inp.pumpFlowM3h / 3600) * inp.pumpHeadM);
    var elecPowerKw = hydPowerKw / (inp.pumpEffPct / 100);
    var hoursB = grossM3 / inp.pumpFlowM3h;
    var kwhB = elecPowerKw * hoursB;
    var elecCostB = kwhB * inp.elecPrice;
    var totalCostB = elecCostB + inp.pumpSetupFee;
    var unitCostB = totalCostB / grossM3;

    // Option C: Piped water
    var waterCostC = grossM3 * inp.pipeWaterPrice;
    var totalCostC = waterCostC + inp.pipeSetupFee;
    var unitCostC = totalCostC / grossM3;

    function enrichPlan(id, name, total, unit, hours, breakdown) {
      var ratioPct = hasSalvage ? (total / salvageTotal) * 100 : null;
      var netReturn = hasSalvage ? (salvageTotal - total) : null;
      var inverted = hasSalvage && total > salvageTotal + 1e-9;
      return {
        id: id,
        name: name,
        totalCost: total,
        unitCostPerM3: unit,
        hours: hours,
        costRatioPct: ratioPct,
        netReturn: netReturn,
        inverted: inverted,
        breakdown: breakdown
      };
    }

    var truck = enrichPlan('truck', '水车拉水', totalCostA, unitCostA, hoursA, {
      trips: trips,
      perTripTransport: perTripTransport,
      waterCost: waterCostA,
      transportCost: transportCostA
    });
    var pump = enrichPlan('pump', '机井/河道水泵抽水', totalCostB, unitCostB, hoursB, {
      hydPowerKw: hydPowerKw,
      elecPowerKw: elecPowerKw,
      kwh: kwhB,
      elecCost: elecCostB,
      setupFee: inp.pumpSetupFee
    });
    var pipe = enrichPlan('pipe', '管网自来水', totalCostC, unitCostC, null, {
      waterCost: waterCostC,
      setupFee: inp.pipeSetupFee
    });

    // Break-even one-way haul distance for tanker truck
    var breakEvenKm = null;
    var breakEvenNote = '';
    if (!hasSalvage) {
      breakEvenNote = '未填可挽回产值，不做保本运距反推';
    } else if (inp.truckPerKmFee <= 1e-9) {
      breakEvenNote = '里程单价为 0，费用不受运距影响';
    } else {
      var remain = salvageTotal - waterCostA - trips * inp.truckFixedFee;
      breakEvenKm = remain / (trips * 2 * inp.truckPerKmFee);
      if (breakEvenKm < 0) {
        breakEvenNote = '即便零运距，仅取水费与固定出车费已超产值';
      } else {
        breakEvenNote = '单程超过 ' + breakEvenKm.toFixed(2) + ' km 即出现水费倒挂产值';
      }
    }

    var truckVsPumpRatio = totalCostB > 1e-9 ? totalCostA / totalCostB : null;
    var truckVsPipeRatio = totalCostC > 1e-9 ? totalCostA / totalCostC : null;

    var verdictTone = 'safe';
    var verdictTitle = '';
    if (!hasSalvage) {
      verdictTone = 'warn';
      verdictTitle = '纯供水账：需毛水 ' + grossM3.toFixed(1) + ' 吨（' + trips + ' 车），拉水 ' + totalCostA.toFixed(0) + ' 元 vs 抽水 ' + totalCostB.toFixed(0) + ' 元';
    } else if (truck.inverted) {
      verdictTone = 'danger';
      verdictTitle = '拉水倒挂产值：水车总费超产值 ' + (totalCostA - salvageTotal).toFixed(0) + ' 元（占 ' + truck.costRatioPct.toFixed(1) + '%）';
    } else if (truck.costRatioPct >= 50) {
      verdictTone = 'warn';
      verdictTitle = '拉水吞掉超一半产值（占 ' + truck.costRatioPct.toFixed(1) + '%），抽水/管网更合算';
    } else {
      verdictTone = 'safe';
      verdictTitle = '三路方案均未超产值（水车占 ' + truck.costRatioPct.toFixed(1) + '%，水泵占 ' + pump.costRatioPct.toFixed(1) + '%）';
    }

    return {
      depthMm: depthMm,
      areaM2: areaM2,
      areaMu: areaMu,
      netM3: netM3,
      grossM3: grossM3,
      bottles500ml: bottles500ml,
      salvageTotal: salvageTotal,
      hasSalvage: hasSalvage,
      truck: truck,
      pump: pump,
      pipe: pipe,
      breakEvenKm: breakEvenKm,
      breakEvenNote: breakEvenNote,
      truckVsPumpRatio: truckVsPumpRatio,
      truckVsPipeRatio: truckVsPipeRatio,
      verdictTone: verdictTone,
      verdictTitle: verdictTitle
    };
  }

  function buildSuggestions(inp, bill) {
    var list = [];
    // 1. Upgrade field efficiency to 90% (drip irrigation)
    if (inp.fieldEffPct < 88) {
      var dripBill = computeBill(Object.assign(cloneInput(inp), { fieldEffPct: 90 }));
      var savedTrips = bill.truck.breakdown.trips - dripBill.truck.breakdown.trips;
      var savedYuan = bill.truck.totalCost - dripBill.truck.totalCost;
      if (savedYuan > 10) {
        list.push({
          id: 'upgrade_drip_90',
          title: '改按滴灌 90% 利用系数估算（省 ' + savedTrips + ' 车 / 省 ' + savedYuan.toFixed(0) + ' 元）',
          summary: '田间利用系数从 ' + inp.fieldEffPct + '% 提至 90% 后，毛水量降至 ' + dripBill.grossM3.toFixed(1) + ' 吨，水车费用降至 ' + dripBill.truck.totalCost.toFixed(0) + ' 元' + (dripBill.hasSalvage ? ('（占产值 ' + dripBill.truck.costRatioPct.toFixed(1) + '%）') : '') + '。',
          patch: { fieldEffPct: 90 }
        });
      }
    }

    // 2. Shorten haul distance below break-even if truck is inverted
    if (bill.hasSalvage && bill.truck.inverted && bill.breakEvenKm !== null && bill.breakEvenKm >= 0.5) {
      var targetKm = Math.max(0.5, Math.floor(bill.breakEvenKm * 10) / 10);
      if (targetKm < inp.haulKm) {
        var nearBill = computeBill(Object.assign(cloneInput(inp), { haulKm: targetKm }));
        list.push({
          id: 'shorten_haul_km',
          title: '寻找更近水源：单程运距压至 ' + targetKm.toFixed(1) + ' km',
          summary: '运距降到保本线以内后，水车总费用从 ' + bill.truck.totalCost.toFixed(0) + ' 元降至 ' + nearBill.truck.totalCost.toFixed(0) + ' 元，不再倒挂 ' + bill.salvageTotal.toFixed(0) + ' 元产值。',
          patch: { haulKm: targetKm }
        });
      }
    }

    // 3. Reduce target depth to survival irrigation (25 mm) if currently > 28 mm and truck costly
    if (inp.targetDepthMm > 28 && (!bill.hasSalvage || bill.truck.costRatioPct >= 50)) {
      var lightBill = computeBill(Object.assign(cloneInput(inp), { targetDepthMm: 25 }));
      list.push({
        id: 'reduce_depth_25',
        title: '改为保苗浅灌 25 mm（从 ' + bill.truck.breakdown.trips + ' 车降至 ' + lightBill.truck.breakdown.trips + ' 车）',
        summary: '先把有效补水深度从 ' + inp.targetDepthMm + ' mm 降到 25 mm，毛水量降至 ' + lightBill.grossM3.toFixed(1) + ' 吨，水车总费降至 ' + lightBill.truck.totalCost.toFixed(0) + ' 元。',
        patch: { targetDepthMm: 25 }
      });
    }

    return list;
  }

  function analyze(rawInput) {
    var val = validateInput(rawInput);
    if (!val.ok) {
      return { ok: false, errors: val.errors };
    }
    var inp = val.input;
    var bill = computeBill(inp);

    var rulerSteps = [
      { mm: 10, label: '10 mm（小雨/浅润土）' },
      { mm: 25, label: '25 mm（中雨/保苗灌）' },
      { mm: 40, label: '40 mm（大雨/透灌）' },
      { mm: 50, label: '50 mm（暴雨/深灌）' },
      { mm: 100, label: '100 mm（大暴雨级）' }
    ];
    var rainfallRuler = rulerSteps.map(function (st) {
      var b = computeBill(inp, st.mm);
      return {
        mm: st.mm,
        label: st.label,
        grossM3: b.grossM3,
        trips: b.truck.breakdown.trips,
        truckCost: b.truck.totalCost,
        pumpCost: b.pump.totalCost,
        truckInverted: b.truck.inverted
      };
    });

    var suggestions = buildSuggestions(inp, bill);

    return {
      ok: true,
      input: inp,
      bill: bill,
      rainfallRuler: rainfallRuler,
      suggestions: suggestions
    };
  }

  return {
    G: G,
    MU_TO_M2: MU_TO_M2,
    DEFAULT_INPUT: DEFAULT_INPUT,
    PRESETS: PRESETS,
    cloneInput: cloneInput,
    validateInput: validateInput,
    computeBill: computeBill,
    analyze: analyze
  };
}));
