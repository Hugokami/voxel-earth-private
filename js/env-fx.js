export function createEnvFx() {
  return { snow: 0, wetness: 0, windTime: 0, windStrength: 0.24 };
}

export function advanceEnvFx(fx, weather, season, dt, reducedMotion = false) {
  if (!fx || !Number.isFinite(dt) || dt <= 0) return fx;
  const kind = weather?.kind || 'Clear';
  const snowTarget = kind === 'Snow' ? 1.0 : (season === 'Winter' ? 0.55 : 0.0);
  const snowRate = snowTarget > fx.snow ? 0.08 : 0.12;
  fx.snow = Math.max(0, Math.min(1, fx.snow + (snowTarget - fx.snow) * Math.min(1, dt * snowRate)));

  const wetTarget = kind === 'Thunder' ? 1.0 : (kind === 'Rain' ? 0.78 : 0.0);
  const wetRate = wetTarget > fx.wetness ? 0.22 : 0.07;
  fx.wetness = Math.max(0, Math.min(1, fx.wetness + (wetTarget - fx.wetness) * Math.min(1, dt * wetRate)));

  const windTarget = reducedMotion ? 0
    : kind === 'Thunder' ? 1.0
    : (kind === 'Rain' || kind === 'Sandstorm') ? 0.72
    : kind === 'Snow' ? 0.55
    : kind === 'Overcast' ? 0.38 : 0.24;
  fx.windStrength += (windTarget - fx.windStrength) * Math.min(1, dt * 1.5);
  fx.windTime = (fx.windTime + dt * (0.9 + fx.windStrength * 1.6)) % 6283.185;
  return fx;
}
