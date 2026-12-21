/* Integrity only: an unkeyed digest cannot authenticate a client. */
(function(root) {
  'use strict';
  // Keep the original payload byte-for-byte compatible with v1 backups.
  const original = ['id','captureVersion','carModel','carKey','powerW','carInfo','direction','duration',
    'points','splits','telemetryColumns','telemetry','date','resetCount','failed','estimated','startMethod','finishMethod'];
  const context = ['finishedAt','weekId','bop','bopChanges'];
  const fields = [null, original, original.concat(context)];
  const track = '088b02ec0d9dc7a70d258bda426cd79e31bf4ffef621ed03ab9e25b73e0b49a4';
  const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object'
    ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, canon(x[k])])) : x;
  const hasContext = r => context.some(k => r[k] != null);

  async function digest(r, version) {
    const payload = JSON.stringify(canon({version, track, ...Object.fromEntries(fields[version].map(k => [k, r[k] ?? null]))}));
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
  }

  async function seal(r) {
    const version = hasContext(r) ? 2 : 1;
    return {version, algorithm:'SHA-256', track, digest:await digest(r, version)};
  }

  async function verify(r) {
    if (r.integrity === undefined) return 'legacy';
    const i = r.integrity;
    if (!i || (i.version !== 1 && i.version !== 2) || i.algorithm !== 'SHA-256' ||
        i.track !== track || (i.version === 1 && hasContext(r)) ||
        i.digest !== await digest(r, i.version)) return 'mismatch';
    return 'matched';
  }

  const api = {seal, verify};
  if (typeof module !== 'undefined') module.exports = api;
  else root.DDIntegrity = api;
})(globalThis);
