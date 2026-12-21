const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const p=path.join(__dirname,'..'),read=name=>fs.readFileSync(path.join(p,name),'utf8');const ctx=vm.createContext({console});
vm.runInContext(['visual-hud.js','backup.js','hud-presets.js'].map(read).join('\n')+'\nglobalThis.test={DDPresets,DDBackup};',ctx);
const {DDPresets,DDBackup}=ctx.test;const retro=DDPresets.retro();assert.equal(retro.ddVisualV1.revTicks,24);const custom=JSON.parse(JSON.stringify(retro));custom.ddVisualV1.revTicks=100;assert.equal(DDPresets.appearance(custom).ddVisualV1.revTicks,100);assert.equal(DDPresets.library([{name:'My retro',settings:custom}])[0].settings.ddVisualV1.revTicks,100);
const editor=read('hud-editor.js');assert(!editor.includes("button('Export Retro'"));assert(editor.includes("['colors','Global Colors']"));assert(editor.includes('High segment counts may reduce FPS'));assert(!editor.includes('Enable experimental Canyon panel detector'));
console.log('PASS: built-in Retro 24, user preset 100 retained, settings controls and warning');
const tuned=structuredClone(custom);
Object.assign(tuned.ddSpeedHudV2,{shiftMode:'manual',shiftRpm1:0,shiftRpm2:7200,shiftRpm3:8000,shiftRpm4:7500,shiftRpm5:7812});
const stored=DDPresets.parse(DDPresets.file(tuned)).ddSpeedHudV2;
assert.equal(stored.shiftMode,'manual');
for(let gear=1;gear<=5;gear++)assert.equal(stored['shiftRpm'+gear],tuned.ddSpeedHudV2['shiftRpm'+gear]);
const profiles=DDBackup.sanitize({ddHUDProfilesV1:{mode:'car',global:retro,profiles:{COROLLA:tuned}}}).ddHUDProfilesV1;
assert.equal(profiles.profiles.COROLLA.ddSpeedHudV2.shiftRpm5,7812);
assert.equal(profiles.global.ddSpeedHudV2.shiftMode,undefined);
for(const shiftRpm5 of [-1,999,7625.5,20001,'7500']){
 assert.throws(()=>DDBackup.sanitize({ddSpeedHudV2:{shiftRpm5}}),/shiftRpm5/);
}
assert.throws(()=>DDBackup.sanitize({ddSpeedHudV2:{shiftMode:'other'}}),/shiftMode/);
console.log('PASS individual shift points in presets and car profiles, invalid backup settings rejected');
