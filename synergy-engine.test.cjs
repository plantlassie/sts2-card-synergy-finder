const assert = require("node:assert/strict");
const {test} = require("node:test");
const engine = require("./synergy-engine.js");
const card=(id,color,type,description,rest={})=>({id,name:id,color,type,description,cost:1,keywords:[],...rest});
const fixtures=[
  card("HAUNT","necrobinder","Power","Whenever you play a Soul, a random enemy loses 7 HP."),
  card("DEVOUR_LIFE","necrobinder","Power","Whenever you play a Soul, Summon 1."),
  card("SOULBOUND","necrobinder","Power","Choose an ally. Whenever you create a Soul, add a Soul to their Draw Pile."),
  card("GRAVE_WARDEN","necrobinder","Skill","Gain 8 Block. Add a Soul into your Draw Pile."),
  card("GLIMPSE_BEYOND","necrobinder","Skill","ALL players add 3 Souls into their Draw Pile."),
  card("SOUL","token","Skill","Draw 2 cards.",{cost:0,keywords:["Exhaust"]}),
  card("SEANCE","necrobinder","Skill","Transform a card in your Draw Pile into Soul.",{keywords:["Ethereal"]}),
  card("HELLRAISER","ironclad","Power","Whenever you draw a card containing “Strike”, it is played against a random enemy."),
  card("SOUL_STORM","necrobinder","Attack","Deal 9 damage. Deals 4 additional damage for each Soul in your Exhaust Pile."),
  card("BASH","ironclad","Attack","Deal 8 damage. Apply 2 Vulnerable.",{cost:2}),
  card("SNEAKY","silent","Power","Whenever another player attacks an enemy, gain 1 Block.",{keywords:["Sly"]}),
  card("CONCOCT","silent","Skill","Choose another player. Whenever their Attacks deal unblocked damage this turn, they apply 3 Poison."),
  card("UNDERWORLD","necrobinder","Skill","Whenever other players deal attack damage this turn, apply that much Doom.",{keywords:["Exhaust"]}),
  card("CLOAK_AND_DAGGER","silent","Skill","Gain 6 Block. Add 1 Shiv into your Hand."),
  card("DEADLY_POISON","silent","Skill","Apply 5 Poison."),
  card("POISONED_STAB","silent","Attack","Deal 6 damage. Apply 3 Poison."),
  card("MIRAGE","silent","Skill","Gain Block equal to Poison on ALL enemies."),
  card("REND","colorless","Attack","Deal 10 damage. Deals 5 additional damage for each unique debuff on the enemy."),
  card("SHROUD","necrobinder","Power","Whenever you apply Doom, gain 3 Block."),
  card("NEUROSURGE","necrobinder","Power","Gain [E][E][E]. Draw 2 cards. At the start of your turn, apply 3 Doom to yourself."),
  card("SCOURGE","necrobinder","Skill","Apply 13 Doom. Draw 1 card."),
  card("DISMANTLE","defect","Attack","Deal 8 damage. If the enemy is Vulnerable, hits twice."),
  card("BLOODLETTING","ironclad","Skill","Lose 3 HP. Gain [E][E]."),
  card("INFERNO","ironclad","Power","At the start of your turn, lose 1 HP. Whenever you lose HP on your turn, deal 6 damage to ALL enemies."),
  card("RUPTURE","ironclad","Power","Whenever you lose HP on your turn, gain 1 Strength."),
  card("EXPECT_A_FIGHT","ironclad","Skill","Gain 15 Block. Gains 5 additional Block for each Strength you have."),
  card("BURNING_PACT","ironclad","Skill","Exhaust 1 card. Draw 2 cards."),
  card("DARK_EMBRACE","ironclad","Power","Whenever a card is Exhausted, draw 1 card."),
  card("FEEL_NO_PAIN","ironclad","Power","Whenever a card is Exhausted, gain 3 Block."),
  card("JUGGERNAUT","ironclad","Power","Whenever you gain Block, deal 6 damage to a random enemy."),
  card("DRUM_OF_BATTLE","ironclad","Skill","Draw 2 cards. When this card is Exhausted, gain [E][E]."),
  card("HOWL_FROM_BEYOND","ironclad","Attack","Deal 18 damage to ALL enemies. At the end of your turn, if this is in your Exhaust Pile, play it."),
  card("EXHAUST_ONLY","ironclad","Skill","Gain 6 Block.",{keywords:["Exhaust"]}),
  card("SECOND_WIND","ironclad","Skill","Exhaust all non-Attack cards in your Hand. Gain 5 Block for each card Exhausted."),
  card("HIDDEN_DAGGERS","silent","Skill","Discard 2 cards. Add 2 Shivs into your Hand."),
  card("ABRASIVE","silent","Power","Gain 1 Dexterity. Gain 4 Thorns.",{keywords:["Sly"]}),
  card("OSTY_ATTACK","necrobinder","Attack","Osty deals 6 damage."),
  card("FURNACE","regent","Power","At the start of your turn, Forge 5."),
  card("HAMMER_TIME","regent","Power","Whenever you Forge, all allies Forge as well."),
  card("LARGESSE","regent","Skill","Another player adds 1 random Colorless card to their Hand."),
  card("ARSENAL","regent","Power","Whenever you create a card, gain 1 Strength."),
  card("ENERGY_SURGE","defect","Skill","ALL players gain [E][E]."),
  card("ORBIT","regent","Power","Every [E][E][E][E] you spend, gain [E]."),
  card("NEOWS_FURY","colorless","Attack","Deal 10 damage. Put up to 2 cards from your Discard Pile into your Hand."),
  card("BATTLE_TRANCE","colorless","Skill","Draw 3 cards. You cannot draw additional cards this turn."),
  card("SYNTHESIS","defect","Attack","Deal 14 damage. The next Power you play costs 0 [E].")
];
const g=engine.build(fixtures);
function link(from,to,event,mode){
  return g.find(from).some(p=>p.from.id===from&&p.to.id===to&&(!mode||p.mode===mode)&&p.links.some(l=>l.event===event));
}
function profile(id){return g.profiles.find(p=>p.card.id===id);}
test("creation, receiving, playing, and exhausting a Soul are separate events",()=>{
  assert(link("GRAVE_WARDEN","HAUNT","playSoul","same"));
  assert(link("GLIMPSE_BEYOND","HAUNT","playSoul","same"));
  assert(!link("GLIMPSE_BEYOND","HAUNT","playSoul","cross"));
  assert(!link("SOULBOUND","HAUNT","playSoul"));
  assert(!link("SOULBOUND","DEVOUR_LIFE","playSoul"));
  assert(link("GRAVE_WARDEN","SOULBOUND","createSoul","same"));
  assert(!link("SEANCE","SOULBOUND","createSoul"));
  assert(link("SOULBOUND","HELLRAISER","draw","cross"));
  const edge=g.find("SOULBOUND").find(p=>p.from.id==="SOULBOUND"&&p.to.id==="HELLRAISER");
  assert(edge.links.some(l=>/actually play/.test(l.p.conditional)&&/Strike/.test(l.n.conditional)));
  assert(g.chains("SOULBOUND").some(x=>x.kind==="chain"&&x.cards.map(c=>c.id).join("|")==="GRAVE_WARDEN|SOULBOUND|HELLRAISER"));
});
test("cross-player attack triggers require a different card owner, and Osty is not inferred as player damage",()=>{
  assert(link("BASH","SNEAKY","attackHit","cross"));
  assert(link("BASH","CONCOCT","attackDamage","cross"));
  assert(!link("POISONED_STAB","CONCOCT","attackDamage"));
  assert(link("BASH","UNDERWORLD","attackDamage","cross"));
  assert(!link("OSTY_ATTACK","UNDERWORLD","attackDamage"));
  assert(!link("OSTY_ATTACK","CONCOCT","attackDamage"));
});
test("enemy state may be shared, but self-debuffs and other-player applications are not owner triggers",()=>{
  assert(link("BASH","DISMANTLE","vulnerable","cross"));
  assert(link("DEADLY_POISON","MIRAGE","poison","same"));
  assert(link("DEADLY_POISON","REND","debuffed","cross"));
  assert(link("SCOURGE","SHROUD","applyDoom","same"));
  assert(!link("NEUROSURGE","SHROUD","applyDoom"));
  assert(!link("DEADLY_POISON","SHROUD","applyDoom"));
  assert(!profile("NEUROSURGE").provides.some(p=>p.event==="doom"));
});
test("Exhaust keyword does not exhaust a separate card; card types and actual discard ownership matter",()=>{
  assert(link("BURNING_PACT","DRUM_OF_BATTLE","exhaust","same"));
  assert(!link("EXHAUST_ONLY","DRUM_OF_BATTLE","exhaust"));
  assert(!link("SECOND_WIND","HOWL_FROM_BEYOND","exhaust"));
  assert(link("BURNING_PACT","DARK_EMBRACE","exhaust","same"));
  assert(link("HIDDEN_DAGGERS","ABRASIVE","discard","same"));
  assert(!link("NEOWS_FURY","ABRASIVE","discard"));
  assert(!g.chains("BURNING_PACT").some(x=>x.kind==="shared"&&x.cards.some(c=>c.id==="DRUM_OF_BATTLE")&&x.cards.some(c=>c.id==="HOWL_FROM_BEYOND")));
});
test("three-card chains require causal continuity and consistent owner assignments",()=>{
  assert(g.chains("BLOODLETTING").some(x=>x.kind==="shared"&&x.cards.some(c=>c.id==="INFERNO")&&x.cards.some(c=>c.id==="RUPTURE")));
  assert(g.chains("RUPTURE").some(x=>x.kind==="chain"&&x.cards.map(c=>c.id).join("|")==="BLOODLETTING|RUPTURE|EXPECT_A_FIGHT"));
  assert(g.chains("BURNING_PACT").some(x=>x.kind==="chain"&&x.cards.map(c=>c.id).join("|")==="BURNING_PACT|FEEL_NO_PAIN|JUGGERNAUT"));
  assert(engine.feasibleChain([fixtures[0],fixtures[7],fixtures[1]],["cross","cross"]));
  assert(!engine.feasibleChain([fixtures[0],fixtures[7],fixtures[1]],["same","cross"]));
  assert(!engine.feasibleChain([fixtures[0],fixtures[1],fixtures[7]],["cross","cross"]));
  for(const id of fixtures.map(c=>c.id)){
    for(const group of g.chains(id)){
      if(group.kind==="chain")assert(group.links[1].p.requires.includes(group.links[0].n.key));
      if(group.kind==="shared")assert.equal(group.links[0].p.key,group.links[1].p.key);
    }
  }
});
test("ally creation and Forge triggers do not reverse the actor; gaining Energy is not spending Energy",()=>{
  assert(link("FURNACE","HAMMER_TIME","forge","same"));
  assert(!link("FURNACE","HAMMER_TIME","forge","cross"));
  assert(!link("LARGESSE","ARSENAL","create"));
  assert(link("ENERGY_SURGE","ORBIT","energySpend","cross"));
  const edge=g.find("ENERGY_SURGE").find(p=>p.from.id==="ENERGY_SURGE"&&p.to.id==="ORBIT"&&p.mode==="cross");
  assert(edge.links.some(l=>l.event==="energySpend" && /actually spend/.test(l.p.conditional)));
});
test("matching is bidirectional, excludes self-pairs and broad candidates are labeled",()=>{
  assert(g.find("BASH").some(p=>p.to.id==="SNEAKY"&&p.level==="general"));
  assert(g.find("SNEAKY").some(p=>p.from.id==="BASH"&&p.mode==="cross"));
  assert(g.pairs.every(p=>p.from.id!==p.to.id));
  assert(g.pairs.every(p=>p.links.length>0));
});

// Test real wording and ownership metadata as well as synthetic minimal fixtures.
// Standalone regression fixtures; optionally exercise a full local catalogue with
// STS2_CARDS_FILE=/absolute/path/cards.json node --test synergy-engine.test.cjs
const additional=[
  card("DARKNESS","defect","Skill","Channel 1 Dark. Trigger the passive ability of all Dark Orbs."),
  card("CONSUMING_SHADOW","defect","Power","Channel 2 Dark."),
  card("SHADOW_SHIELD","defect","Skill","Gain 11 Block. Channel 1 Dark."),
  card("COLD_SNAP","defect","Attack","Channel 1 Frost."),
  card("ZAP","defect","Skill","Channel 1 Lightning."),
  card("BALL_LIGHTNING","defect","Attack","Channel 1 Lightning."),
  card("GLACIER","defect","Skill","Gain 6 Block. Channel 2 Frost."),
  card("VOLTAIC","defect","Skill","Channel Lightning equal to the Lightning already Channeled this combat."),
  card("COMPILE_DRIVER","defect","Attack","Draw 1 card for each unique Orb you have."),
  card("DEFEND_IRONCLAD","ironclad","Skill","Gain 5 Block.",{tags:["Defend"]}),
  card("BODY_SLAM","ironclad","Attack","Deal damage equal to your Block."),
  card("MIMIC","colorless","Skill","Gain Block equal to the Block on another player.",{target:"AnyAlly"}),
  card("DEMONIC_SHIELD","ironclad","Skill","Give another player Block equal to your Block.",{target:"AnyAlly"}),
  card("ENTRENCH","event","Skill","Double your Block."),
  card("BARRICADE","ironclad","Power","Block is not removed at the start of your turn."),
  card("UNLEASH","necrobinder","Attack","Deals additional damage equal to Osty's current HP.",{tags:["OstyAttack"]}),
  card("PROTECTOR","necrobinder","Attack","Deals additional damage equal to Osty's Max HP.",{tags:["OstyAttack"]}),
  card("SPUR","necrobinder","Skill","Summon 3. Osty heals 5 HP."),
  card("HIGH_FIVE","necrobinder","Attack","Osty deals 11 damage and applies 2 Vulnerable to ALL enemies.",{tags:["OstyAttack"]}),
  card("BONE_SHARDS","necrobinder","Attack","If Osty is alive, he deals 9 damage to ALL enemies and you gain 9 Block. Osty dies.",{tags:["OstyAttack"]}),
  card("SQUEEZE","necrobinder","Attack","Deals 5 additional damage for ALL your other Osty Attacks.",{tags:["OstyAttack"]}),
  card("FASTEN","colorless","Power","Gain an additional 4 Block from Defend cards.",{tags:["Defend"]}),
  card("ARMAMENTS","ironclad","Skill","Gain 5 Block."),
  card("PERFECTED_STRIKE","ironclad","Attack","Deals 2 additional damage for ALL your cards containing “Strike”."),
  card("POMMEL_STRIKE","ironclad","Attack","Draw 1 card."),
  card("BEAM_CELL","defect","Attack","Apply 1 Vulnerable.",{cost:0}),
  card("ONE_FOR_ALL","defect","Power","EVERYONE'S 0 [E] Attacks deal 3 additional damage.",{target:"AllAllies"}),
  card("BLADE_DANCE","silent","Skill","Add 3 Shivs into your Hand."),
  card("REFLEX","silent","Skill","Draw 2 cards.",{keywords:["Sly"]}),
  card("SPEEDSTER","silent","Power","Whenever you draw a card during your turn, deal 2 damage to ALL enemies.")
];
const catalogue=process.env.STS2_CARDS_FILE?require(require("node:path").resolve(process.env.STS2_CARDS_FILE)):[...fixtures,...additional];
const actual=engine.build(catalogue);
const facts=id=>actual.profiles.find(x=>x.card.id===id);
const edges=(from,to,event,mode)=>actual.find(from).filter(p=>p.from.id===from&&p.to.id===to&&(!mode||p.mode===mode)).flatMap(p=>p.links.filter(l=>l.event===event));
const chain=(...ids)=>actual.chains(ids[1]).find(g=>g.kind==="chain"&&g.cards.map(c=>c.id).join("|")===ids.join("|"));
test("co-op availability is independent of whether card owners are the same",()=>{
  const team=catalogue.filter(engine.isTeamCard);
  assert(team.length>0);
  if(process.env.STS2_CARDS_FILE)assert(team.length>=37);
  assert(engine.isTeamCard(facts("SNEAKY").card));
  assert(!engine.isTeamCard(facts("HAUNT").card));
  for(const p of actual.pairs){
    if(engine.isTeamCard(p.from)||engine.isTeamCard(p.to))assert(p.links.every(l=>l.team));
  }
  assert(edges("GLIMPSE_BEYOND","HAUNT","playSoul","same").every(l=>l.team));
  assert(edges("GLIMPSE_BEYOND","HAUNT","playSoul","same").length);
  assert(!edges("GLIMPSE_BEYOND","HAUNT","playSoul","cross").length);
  assert(edges("GRAVE_WARDEN","HAUNT","playSoul","same").some(l=>!l.team));
  assert(!edges("SOULBOUND","HAUNT","playSoul").length);
});
test("Darkness accepts Dark, not Frost or Lightning; Voltaic requires earlier Lightning",()=>{
  assert(edges("CONSUMING_SHADOW","DARKNESS","dark","same").length);
  assert(edges("SHADOW_SHIELD","DARKNESS","dark","same").length);
  assert(!actual.find("DARKNESS").some(p=>p.to.id==="DARKNESS"&&["COLD_SNAP","ZAP","GLACIER","BALL_LIGHTNING"].includes(p.from.id)));
  const lightning=facts("VOLTAIC").needs.find(n=>n.event==="lightning");
  assert(facts("VOLTAIC").provides.find(p=>p.event==="lightning").requires.includes(lightning.key));
  assert(chain("ZAP","VOLTAIC","COMPILE_DRIVER"));
});
test("existing Block is different from gaining Block and copied Block uses the right owner",()=>{
  assert(edges("DEFEND_IRONCLAD","BODY_SLAM","blockState","same").length);
  assert(!edges("GLACIER","BODY_SLAM","blockState","cross").length);
  assert(edges("GLACIER","MIMIC","blockState","cross").length);
  assert(!edges("GLACIER","MIMIC","blockState","same").length);
  assert(edges("DEMONIC_SHIELD","BODY_SLAM","blockState").length===0);
  assert(edges("ENTRENCH","BODY_SLAM","blockState","same").length);
  assert(!edges("ENTRENCH","JUGGERNAUT","block").length);
  assert(!edges("BARRICADE","JUGGERNAUT","block").length);
  assert(chain("DEFEND_IRONCLAD","ENTRENCH","BODY_SLAM"));
  assert(chain("GLACIER","MIMIC","JUGGERNAUT"));
});
test("Osty current HP, max HP, attacks, and enemy states are distinct",()=>{
  assert(facts("UNLEASH").needs.some(n=>n.event==="ostyCurrentHP"));
  assert(!facts("UNLEASH").needs.some(n=>n.event==="maxOsty"));
  assert(facts("PROTECTOR").needs.some(n=>n.event==="maxOsty"));
  assert(edges("SPUR","UNLEASH","ostyCurrentHP","same").length);
  assert(facts("HIGH_FIVE").provides.some(p=>p.event==="vulnerable"&&p.scope==="enemy"));
  assert(!facts("HIGH_FIVE").provides.some(p=>["debuff","applyVulnerable","attackDamage"].includes(p.event)));
  assert(facts("BONE_SHARDS").provides.some(p=>p.event==="ostyAttack"&&p.conditional.includes("kills Osty")));
  assert(edges("HIGH_FIVE","SQUEEZE","ostyCard","same").length);
  assert(!edges("HIGH_FIVE","SQUEEZE","ostyAttack").length);
});
test("targeted deck and cost modifiers use precise card characteristics",()=>{
  assert(edges("DEFEND_IRONCLAD","FASTEN","defendCard","same").length);
  assert(!edges("ARMAMENTS","FASTEN","defendCard").length);
  assert(edges("POMMEL_STRIKE","PERFECTED_STRIKE","strikeCard","same").length);
  assert(!edges("BASH","PERFECTED_STRIKE","strikeCard").length);
  assert(edges("BEAM_CELL","ONE_FOR_ALL","zeroAttack","same").length);
  assert(!edges("BASH","ONE_FOR_ALL","zeroAttack").length);
  assert(edges("BLADE_DANCE","ONE_FOR_ALL","zeroAttack","cross").length);
});
test("Sly chains require discarding the actual card, not just another discard",()=>{
  const reflex=facts("REFLEX");
  const sly=reflex.needs.find(n=>n.evidence==="Sly keyword");
  assert(reflex.provides.some(p=>p.event==="draw"&&p.requires.includes(sly.key)));
  assert(reflex.provides.some(p=>p.event==="draw"&&!p.requires.length));
  assert(!facts("SNEAKY").provides.some(p=>p.event==="block"&&p.requires.some(k=>k.includes("Sly keyword"))));
  assert(actual.chains("REFLEX").some(g=>g.kind==="chain"&&g.cards[0].id==="HIDDEN_DAGGERS"&&g.cards[1].id==="REFLEX"&&g.links[1].event==="draw"));
});
