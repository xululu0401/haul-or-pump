'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../core.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('1. Default scenario matches exact hand-derived volumes, truck bill, pump energy, and break-even km', () => {
  const res = Core.analyze(Core.DEFAULT_INPUT);
  assert.equal(res.ok, true);
  const b = res.bill;
  // 10 mu = 20000/3 m^2; 40mm net = 800/3 = 266.6666667 m^3; gross at 60% = 4000/9 = 444.4444444 m^3
  assert.ok(Math.abs(b.netM3 - (800 / 3)) < 1e-9);
  assert.ok(Math.abs(b.grossM3 - (4000 / 9)) < 1e-9);
  assert.equal(b.salvageTotal, 12000);
  // Truck: ceil(444.444/10)=45 trips; perTrip=80+2*15*6=260; transport=11700; water=4000/9*4=1777.7778
  assert.equal(b.truck.breakdown.trips, 45);
  assert.equal(b.truck.breakdown.transportCost, 11700);
  assert.ok(Math.abs(b.truck.totalCost - (11700 + 16000 / 9)) < 1e-6);
  assert.equal(b.truck.inverted, true);
  // Break-even km: (12000 - 16000/9 - 45*80) / (45*12) = 6622.222222 / 540 = 12.2633744856
  assert.ok(Math.abs(b.breakEvenKm - ((12000 - 16000 / 9 - 3600) / 540)) < 1e-9);
  // Pump: kWh = 9.80665 * (4000/9) * 35 / (3600 * 0.6) = 70.61977366255 kWh
  const expectedKwh = (9.80665 * (4000 / 9) * 35) / (3600 * 0.6);
  assert.ok(Math.abs(b.pump.breakdown.kwh - expectedKwh) < 1e-9);
  assert.ok(Math.abs(b.pump.totalCost - (expectedKwh * 0.65 + 120)) < 1e-9);
  // Pipe: (4000/9) * 3.5 = 1555.5555556
  assert.ok(Math.abs(b.pipe.totalCost - ((4000 / 9) * 3.5)) < 1e-9);
});

test('2. Physics invariant: pump total kWh is strictly independent of flow rate Q', () => {
  const r1 = Core.analyze({ ...Core.DEFAULT_INPUT, pumpFlowM3h: 5 });
  const r2 = Core.analyze({ ...Core.DEFAULT_INPUT, pumpFlowM3h: 80 });
  assert.ok(Math.abs(r1.bill.pump.breakdown.kwh - r2.bill.pump.breakdown.kwh) < 1e-9);
  assert.ok(Math.abs(r1.bill.pump.totalCost - r2.bill.pump.totalCost) < 1e-9);
  assert.ok(r1.bill.pump.hours > r2.bill.pump.hours);
});

test('3. Unit conversion equivalence: 1.5 mu == 1000 m^2 exactly', () => {
  const byMu = Core.analyze({ ...Core.DEFAULT_INPUT, areaUnit: 'mu', areaValue: 1.5 });
  const byM2 = Core.analyze({ ...Core.DEFAULT_INPUT, areaUnit: 'm2', areaValue: 1000 });
  assert.ok(Math.abs(byMu.bill.netM3 - byM2.bill.netM3) < 1e-12);
  assert.ok(Math.abs(byMu.bill.truck.totalCost - byM2.bill.truck.totalCost) < 1e-12);
  assert.ok(Math.abs(byMu.bill.pump.totalCost - byM2.bill.pump.totalCost) < 1e-12);
});

test('4. Zero salvage value disables cost-ratio division by zero cleanly', () => {
  const res = Core.analyze({ ...Core.DEFAULT_INPUT, salvagePerMu: 0 });
  assert.equal(res.ok, true);
  assert.equal(res.bill.hasSalvage, false);
  assert.equal(res.bill.truck.costRatioPct, null);
  assert.equal(res.bill.truck.inverted, false);
  assert.equal(res.bill.breakEvenKm, null);
});

test('5. Break-even distance check on both sides of threshold', () => {
  const def = Core.analyze(Core.DEFAULT_INPUT);
  const km = def.bill.breakEvenKm;
  const below = Core.analyze({ ...Core.DEFAULT_INPUT, haulKm: km - 0.05 });
  const above = Core.analyze({ ...Core.DEFAULT_INPUT, haulKm: km + 0.05 });
  assert.equal(below.bill.truck.inverted, false);
  assert.equal(above.bill.truck.inverted, true);
});

test('6. Applying each actionable suggestion genuinely lowers truck cost / removes inversion', () => {
  const res = Core.analyze(Core.DEFAULT_INPUT);
  const drip = res.suggestions.find(s => s.id === 'upgrade_drip_90');
  const near = res.suggestions.find(s => s.id === 'shorten_haul_km');
  const shallow = res.suggestions.find(s => s.id === 'reduce_depth_25');
  assert.ok(drip && near && shallow);

  const afterDrip = Core.analyze({ ...Core.DEFAULT_INPUT, ...drip.patch });
  assert.equal(afterDrip.bill.truck.inverted, false);
  assert.equal(afterDrip.bill.truck.breakdown.trips, 30);

  const afterNear = Core.analyze({ ...Core.DEFAULT_INPUT, ...near.patch });
  assert.equal(afterNear.bill.truck.inverted, false);

  const afterShallow = Core.analyze({ ...Core.DEFAULT_INPUT, ...shallow.patch });
  assert.ok(afterShallow.bill.truck.totalCost < res.bill.truck.totalCost);
});

test('7. Invalid inputs are rejected cleanly', () => {
  const bads = [
    null,
    { ...Core.DEFAULT_INPUT, areaUnit: 'hectare' },
    { ...Core.DEFAULT_INPUT, areaUnit: 'mu', areaValue: 0 },
    { ...Core.DEFAULT_INPUT, areaUnit: 'm2', areaValue: 10 },
    { ...Core.DEFAULT_INPUT, targetDepthMm: 0 },
    { ...Core.DEFAULT_INPUT, targetDepthMm: 500 },
    { ...Core.DEFAULT_INPUT, fieldEffPct: 10 },
    { ...Core.DEFAULT_INPUT, fieldEffPct: 105 },
    { ...Core.DEFAULT_INPUT, salvagePerMu: -1 },
    { ...Core.DEFAULT_INPUT, truckCapM3: 0 },
    { ...Core.DEFAULT_INPUT, haulKm: 0 },
    { ...Core.DEFAULT_INPUT, pumpHeadM: 0 },
    { ...Core.DEFAULT_INPUT, pumpFlowM3h: 0 },
    { ...Core.DEFAULT_INPUT, pumpEffPct: 95 },
    { ...Core.DEFAULT_INPUT, elecPrice: -0.5 },
    { ...Core.DEFAULT_INPUT, pipeWaterPrice: NaN }
  ];
  for (const b of bads) {
    const r = Core.analyze(b);
    assert.equal(r.ok, false);
    assert.ok(Array.isArray(r.errors) && r.errors.length > 0);
  }
});

test('8. 300 randomized inputs crosschecked against independent SI physics & cost reference', () => {
  const rnd = mulberry32(20261212235);
  for (let i = 0; i < 300; i++) {
    const unit = rnd() < 0.5 ? 'mu' : 'm2';
    const inp = {
      areaUnit: unit,
      areaValue: unit === 'mu' ? Math.round((0.5 + rnd() * 200) * 10) / 10 : Math.round(100 + rnd() * 50000),
      targetDepthMm: Math.round(5 + rnd() * 150),
      fieldEffPct: Math.round(25 + rnd() * 75),
      salvagePerMu: Math.round(rnd() * 10000),
      truckCapM3: Math.round((2 + rnd() * 25) * 10) / 10,
      haulKm: Math.round((1 + rnd() * 80) * 10) / 10,
      sourceWaterPrice: Math.round(rnd() * 15 * 10) / 10,
      truckFixedFee: Math.round(rnd() * 300),
      truckPerKmFee: Math.round(rnd() * 20 * 10) / 10,
      tripHours: Math.round((0.5 + rnd() * 6) * 10) / 10,
      pumpHeadM: Math.round(5 + rnd() * 200),
      pumpFlowM3h: Math.round(2 + rnd() * 100),
      pumpEffPct: Math.round(20 + rnd() * 65),
      elecPrice: Math.round(rnd() * 2 * 100) / 100,
      pumpSetupFee: Math.round(rnd() * 2000),
      pipeWaterPrice: Math.round(rnd() * 15 * 10) / 10,
      pipeSetupFee: Math.round(rnd() * 2000)
    };
    const res = Core.analyze(inp);
    assert.equal(res.ok, true);
    assert.equal(res.rainfallRuler.length, 5);

    // Independent SI derivation
    const areaM2 = unit === 'mu' ? inp.areaValue * (2000 / 3) : inp.areaValue;
    const vNet = areaM2 * inp.targetDepthMm * 1e-3;
    const vGross = vNet / (inp.fieldEffPct * 1e-2);
    const trips = Math.ceil(vGross / inp.truckCapM3);
    const costA = vGross * inp.sourceWaterPrice + trips * (inp.truckFixedFee + 2 * inp.haulKm * inp.truckPerKmFee);
    const joules = 1000 * 9.80665 * vGross * inp.pumpHeadM;
    const kwh = (joules / 3.6e6) / (inp.pumpEffPct * 1e-2);
    const costB = kwh * inp.elecPrice + inp.pumpSetupFee;
    const costC = vGross * inp.pipeWaterPrice + inp.pipeSetupFee;

    assert.ok(Math.abs(res.bill.grossM3 - vGross) < 1e-7);
    assert.ok(Math.abs(res.bill.truck.totalCost - costA) < 1e-6);
    assert.ok(Math.abs(res.bill.pump.totalCost - costB) < 1e-6);
    assert.ok(Math.abs(res.bill.pipe.totalCost - costC) < 1e-6);
    assert.ok(res.bill.truck.unitCostPerM3 >= 0);
    assert.ok(res.bill.pump.unitCostPerM3 >= 0);
    assert.ok(res.bill.pipe.unitCostPerM3 >= 0);
  }
});
