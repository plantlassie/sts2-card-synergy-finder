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

// Focused anti-synergy and ranking regression cases, independent of a network fetch.
const conflictFixtures=[
  card("BATTLE_TRANCE","ironclad","Skill","Draw 3 cards. You cannot draw additional cards this turn."),
  card("BULLET_TIME","silent","Skill","You cannot draw additional cards this turn. ALL cards in your Hand are free to play this turn."),
  card("POMMEL_STRIKE","ironclad","Attack","Draw 1 card."),
  card("ACROBATICS","silent","Skill","Draw 3 cards. Discard 1 card."),
  card("PLOT","regent","Skill","Next turn, ALL players draw 2 cards."),
  card("PREDATOR","silent","Attack","Next turn, draw 2 cards."),
  card("WELL_LAID_PLANS","silent","Power","At the end of your turn, you no longer discard your Hand."),
  card("HUDDLE_UP","colorless","Skill","ALL players draw 2 cards.",{target:"AllAllies"}),
  card("CACOPHONY","necrobinder","Power","Every 33 cards drawn by ALL players, deal damage."),
  card("CONSTELLATION","regent","Skill","Another player draws 1 card, gains 9 Block.",{target:"AnyAlly"}),
  card("PANIC_BUTTON","colorless","Skill","Gain 30 Block. You cannot gain Block from cards for 2 turns."),
  card("DEFEND_IRONCLAD","ironclad","Skill","Gain 5 Block."),
  card("GLACIER","defect","Skill","Gain 6 Block. Channel 2 Frost."),
  card("ZAP","defect","Skill","Channel 1 Lightning."),
  card("FROST_ONLY","defect","Skill","Channel 1 Frost."),
  card("FUSION","defect","Skill","Channel 1 Plasma."),
  card("HYPERBEAM","defect","Attack","Lose 3 Focus this turn."),
  card("DUALCAST","defect","Skill","Evoke your rightmost Orb twice."),
  card("DEFRAGMENT","defect","Power","Gain 1 Focus."),
  card("SACRIFICE","necrobinder","Skill","If Osty is alive, he dies and you gain Block equal to triple his Max HP."),
  card("UNLEASH","necrobinder","Attack","Osty deals 6 damage. Deals additional damage equal to Osty's current HP.",{tags:["OstyAttack"]}),
  card("SQUEEZE_ONLY_COUNT","necrobinder","Skill","Gain 5 Block for ALL your other Osty Attacks."),
  card("SPUR","necrobinder","Skill","Summon 3. Osty heals 5 HP."),
  card("REVIVE_ATTACK","necrobinder","Attack","Summon 3. Osty deals 5 damage."),
  card("CORRUPTION","ironclad","Power","Skills cost 0 [E]. Whenever you play a Skill, Exhaust it."),
  card("FIEND_FIRE","ironclad","Attack","Exhaust your Hand."),
  card("SECOND_WIND","ironclad","Skill","Exhaust all non-Attack cards in your Hand."),
  card("HEADBUTT","ironclad","Attack","Put a card from your Discard Pile on top of your Draw Pile."),
  card("BEAT_DOWN","colorless","Skill","Play 3 random Attacks from your Discard Pile."),
  card("NEOWS_FURY","event","Attack","Put up to 2 cards from your Discard Pile into your Hand."),
  card("ENLIGHTENMENT","event","Skill","Reduce the cost of ALL cards in your Hand to 1 this turn."),
  card("HELIX_DRILL","defect","Attack","Deal 3 damage for each [E] spent on other cards this turn."),
  card("ORBIT","regent","Power","Every [E][E][E][E] you spend, gain [E]."),
  card("GRAND_FINALE","silent","Attack","Can only be played if there are no cards in your Draw Pile.",{cost:0}),
  card("THINKING_AHEAD","colorless","Skill","Draw 2 cards. Put 1 card from your Hand on top of your Draw Pile."),
  card("SECRET_TECHNIQUE","colorless","Skill","Put a Skill from your Draw Pile into your Hand.")
];
const antiGraph=engine.build(conflictFixtures);
const anti=(from,to,kind,mode)=>antiGraph.findConflicts(from).filter(x=>x.from.id===from&&x.to.id===to&&(!kind||x.kind===kind)&&(!mode||x.mode===mode));
test("ranking promotes narrow mechanics and exact targets instead of ordinary card plays or resource affordability",()=>{
  const haunt=actual.find("HAUNT");
  assert(haunt[0].tier==="standout");
  assert.equal(haunt[0].links[0].event,"playSoul");
  assert(haunt.every((x,i)=>i===0||haunt[i-1].priority>=x.priority));
  const sly=actual.find("HIDDEN_DAGGERS").find(x=>x.to.id==="REFLEX"&&x.mode==="same");
  assert.equal(sly.tier,"standout");
  assert.equal(sly.links[0].event,"discard");
  assert(g.find("BASH").find(x=>x.to.id==="SNEAKY").tier==="general");
  const onlyExhaust=g.find("EXHAUST_ONLY").find(x=>x.to.id==="DARK_EMBRACE");
  assert.equal(onlyExhaust.tier,"situational");
  const exact=g.find("BURNING_PACT").find(x=>x.to.id==="DRUM_OF_BATTLE");
  assert(exact.priority>onlyExhaust.priority);
  const rated=actual.find("DARKNESS").find(x=>x.from.id==="SHADOW_SHIELD"&&x.mode==="same");
  assert(rated.tier==="standout");
  assert.equal(engine.rankPair(rated,"evidence").links[0].event,"dark");
  assert.equal(engine.rankPair(rated,"quality",[]),null);
  assert(actual.chains("REFLEX").every(g=>Number.isFinite(g.priority)&&g.rankReason));
});
test("draw anti-synergies honor ownership, direction, timing and global draw thresholds",()=>{
  assert(anti("BATTLE_TRANCE","POMMEL_STRIKE","draw-lock","same").length);
  assert(!anti("BATTLE_TRANCE","ACROBATICS","draw-lock").length);
  assert(anti("BULLET_TIME","ACROBATICS","draw-lock","same").length);
  assert(!anti("BULLET_TIME","PLOT","draw-lock").length);
  assert(!anti("BULLET_TIME","PREDATOR","draw-lock").length);
  assert(anti("BULLET_TIME","HUDDLE_UP","draw-lock","cross").some(x=>x.team));
  assert(anti("BULLET_TIME","CONSTELLATION","draw-lock","cross").some(x=>x.actor.includes("chosen recipient")));
  assert(anti("BULLET_TIME","CACOPHONY","draw-trigger","cross").some(x=>x.reason.includes("other players' draws still count")));
  assert(!anti("WELL_LAID_PLANS","ACROBATICS").length);
  assert(antiGraph.findConflicts("ACROBATICS").some(x=>x.from.id==="BULLET_TIME"));
});
test("Panic Button matches direct card-supplied Block, not Frost or another player's self Block",()=>{
  assert(anti("PANIC_BUTTON","DEFEND_IRONCLAD","block-lock","same").length);
  assert(!anti("PANIC_BUTTON","DEFEND_IRONCLAD","block-lock","cross").length);
  assert(anti("PANIC_BUTTON","CONSTELLATION","block-lock","cross").length);
  assert(!anti("PANIC_BUTTON","FROST_ONLY","block-lock").length);
  assert(anti("PANIC_BUTTON","GLACIER","block-lock","same").every(x=>x.affected.includes("Gain 6 Block")));
});
test("Osty death may suppress later attacks but does not erase owned card counts or prevent summoning",()=>{
  assert(anti("SACRIFICE","UNLEASH","osty-death","same").length);
  assert(!anti("SACRIFICE","SPUR","osty-death").length);
  assert(!anti("SACRIFICE","REVIVE_ATTACK","osty-death").length);
  assert(!anti("SACRIFICE","SQUEEZE_ONLY_COUNT","osty-death").length);
});
test("Focus loss is a conditional Orb tradeoff, not an anti-synergy with Plasma or Focus gain",()=>{
  assert(anti("HYPERBEAM","FROST_ONLY","focus-loss","same").length);
  assert(anti("HYPERBEAM","ZAP","focus-loss","same").length);
  assert(anti("HYPERBEAM","DUALCAST","focus-loss","same").some(x=>x.severity==="tradeoff"&&x.condition.includes("Plasma")));
  assert(!anti("HYPERBEAM","FUSION","focus-loss").length);
  assert(!anti("HYPERBEAM","DEFRAGMENT","focus-loss").length);
});
test("exhaust and cost tradeoffs apply only to relevant owner, target type and resource",()=>{
  assert(anti("CORRUPTION","HEADBUTT","exhaust-retrieval","same").length);
  assert(!anti("CORRUPTION","BEAT_DOWN","exhaust-retrieval").length);
  assert(anti("FIEND_FIRE","BEAT_DOWN","exhaust-retrieval","same").length);
  assert(!anti("SECOND_WIND","BEAT_DOWN","exhaust-retrieval").length);
  assert(anti("ENLIGHTENMENT","HELIX_DRILL","energy-cost","same").length);
  assert(!anti("ENLIGHTENMENT","HELIX_DRILL","energy-cost","cross").length);
  assert(anti("ENLIGHTENMENT","ORBIT","energy-cost","same").length);
  assert(!anti("BULLET_TIME","HELIX_DRILL","energy-cost").length);
});
test("Grand Finale needs an empty draw pile, not merely any card mentioning the draw pile",()=>{
  assert(anti("THINKING_AHEAD","GRAND_FINALE","fill-draw-pile","same").length);
  assert(!anti("SECRET_TECHNIQUE","GRAND_FINALE","fill-draw-pile").length);
  assert(anti("BULLET_TIME","GRAND_FINALE","empty-pile-draw","same").length);
});
test("all conflict records are distinct, evidence-backed, bidirectional in search, and multiplayer-safe",()=>{
  const seen=new Set();
  for(const c of [...actual.conflicts,...antiGraph.conflicts]){
    const key=[c.from.id,c.to.id,c.kind,c.mode].join("|");
    assert(c.from.id!==c.to.id&&c.blocking&&c.affected&&c.condition&&c.advice&&c.reason&&c.actor);
    if(c.mode==="cross"||engine.isTeamCard(c.from)||engine.isTeamCard(c.to))assert(c.team);
    const graph=actual.conflicts.includes(c)?actual:antiGraph;
    assert(graph.findConflicts(c.from.id).includes(c)&&graph.findConflicts(c.to.id).includes(c));
    // The two independent graphs can share the same fixture, so identify the graph.
    const scoped=(graph===actual?"catalogue|":"fixtures|")+key;
    assert(!seen.has(scoped));seen.add(scoped);
  }
});

test("actual catalogue wording retains exact timing and negative exclusions",()=>{
  if(!process.env.STS2_CARDS_FILE)return;
  const real=(a,b,k)=>actual.findConflicts(a).filter(c=>c.from.id===a&&c.to.id===b&&c.kind===k);
  assert(real("BATTLE_TRANCE","POMMEL_STRIKE","draw-lock").length);
  assert(!real("BULLET_TIME","PLOT","draw-lock").length);
  assert(!real("BULLET_TIME","PREDATOR","draw-lock").length);
  assert(real("BULLET_TIME","ACROBATICS","draw-lock").length);
  assert(real("PANIC_BUTTON","GLACIER","block-lock").length);
  assert(!real("PANIC_BUTTON","ZAP","block-lock").length);
  assert(real("SACRIFICE","UNLEASH","osty-death").length);
  assert(!real("SACRIFICE","SPUR","osty-death").length);
  assert(real("HYPERBEAM","GLACIER","focus-loss").length);
  assert(!real("HYPERBEAM","FUSION","focus-loss").length);
  assert(real("CORRUPTION","HEADBUTT","exhaust-retrieval").length);
  assert(real("THINKING_AHEAD","GRAND_FINALE","fill-draw-pile").length);
  assert(actual.find("CORRUPTION").find(p=>p.to.id==="DRUM_OF_BATTLE").tier==="standout");
  assert(actual.find("PANIC_BUTTON").find(p=>p.to.id==="DARK_EMBRACE").tier==="situational");
});

// Party-specific tests: seats are independent owners, even if their character matches.
const rosterCards=[...new Map([...conflictFixtures,...catalogue].map(c=>[c.id,c])).values()];
const partyCard=id=>rosterCards.find(c=>c.id===id);
const partyGraph=party=>engine.build(rosterCards,{party});
const partyPairs=(graph,from,to,event,mode)=>graph.find(from).filter(p=>p.from.id===from&&p.to.id===to&&(!mode||p.mode===mode)).flatMap(p=>p.links.filter(l=>!event||l.event===event));
test("solo mode excludes multiplayer cards, absent pools, and teammate links",()=>{
  const solo=partyGraph(["necrobinder"]);
  assert(solo.profiles.every(p=>!engine.isTeamCard(p.card)));
  assert(solo.pairs.every(p=>p.mode==="same"&&!p.team));
  assert(solo.conflicts.every(c=>c.mode==="same"&&!c.team));
  assert(solo.find("HAUNT").length);
  assert(solo.find("HAUNT").every(p=>p.from.id!=="GLIMPSE_BEYOND"&&p.from.id!=="SOULBOUND"));
  assert(!solo.find("ZAP").length);
  assert.deepEqual(engine.eligibleOwners(partyCard("SOUL"),["necrobinder"]),[0]);
  assert.deepEqual(engine.eligibleOwners(partyCard("SOUL"),["ironclad","silent"]),[]);
});
test("mixed parties allow only their card pools and actual Colorless owners",()=>{
  const roster=["ironclad","defect"],g=partyGraph(roster);
  assert(!g.find("HAUNT").length);
  assert.deepEqual(engine.eligibleOwners(partyCard("BASH"),roster),[0]);
  assert.deepEqual(engine.eligibleOwners(partyCard("GLACIER"),roster),[1]);
  assert.deepEqual(engine.eligibleOwners(partyCard("MIMIC"),roster),[0,1]);
  const link=partyPairs(g,"BASH","REND","debuffed","cross")[0];
  assert.deepEqual(link.assignments,[[0,1]]);
  assert.deepEqual(partyPairs(g,"BASH","REND","debuffed","same")[0].assignments,[[0,0]]);
  if(partyCard("DISMANTLE").color==="ironclad"){
    assert(!partyPairs(g,"BASH","DISMANTLE","vulnerable","cross").length);
    assert.deepEqual(partyPairs(g,"BASH","DISMANTLE","vulnerable","same")[0].assignments,[[0,0]]);
  }
  const shared=partyPairs(g,"GLACIER","MIMIC","blockState","cross")[0];
  assert.deepEqual(shared.assignments,[[1,0]]);
  assert(!partyPairs(g,"GLACIER","MIMIC","blockState","same").length);
});
test("duplicate characters do not turn owner-only Soul plays into cross-player triggers",()=>{
  const double=partyGraph(["necrobinder","necrobinder"]);
  const own=partyPairs(double,"GRAVE_WARDEN","HAUNT","playSoul","same")[0];
  assert.deepEqual(own.assignments,[[0,0],[1,1]]);
  assert(!partyPairs(double,"GRAVE_WARDEN","HAUNT","playSoul","cross").length);
  const share=partyPairs(double,"SOULBOUND","HAUNT","playSoul","cross")[0];
  assert(share&&share.p.scope==="ally");
  assert.deepEqual(share.assignments,[[0,1],[1,0]]);
  assert(share.conditions.some(s=>/actually play the Soul/i.test(s)));
  assert(!partyPairs(double,"SOULBOUND","HAUNT","playSoul","same").length);
  const normal=partyGraph(["ironclad","necrobinder"]);
  assert(!partyPairs(normal,"SOULBOUND","HAUNT","playSoul","cross").length);
  assert(!partyPairs(normal,"GLIMPSE_BEYOND","HAUNT","playSoul","cross").length);
  assert.deepEqual(partyPairs(normal,"GLIMPSE_BEYOND","HAUNT","playSoul","same")[0].assignments,[[1,1]]);
});
test("a duplicate-character teammate can satisfy a genuinely other-player trigger",()=>{
  const two=partyGraph(["silent","silent"]);
  const hit=partyPairs(two,"POISONED_STAB","SNEAKY","attackHit","cross")[0];
  assert(hit&&hit.n.scope==="other");
  assert.deepEqual(hit.assignments,[[0,1],[1,0]]);
  assert(!partyPairs(two,"POISONED_STAB","SNEAKY","attackHit","same").length);
});
test("ally-recipient other-player effects need a third slot when their card owners differ",()=>{
  const src=partyCard("DEMONIC_SHIELD"),payoff=partyCard("MIMIC");
  const out={scope:"ally"},respond={scope:"other"};
  const two=engine.ownerModes(src,payoff,out,respond,["ironclad","silent"]);
  assert(two.some(m=>m.mode==="same"&&m.assignments[0][0]===0));
  assert(!two.some(m=>m.mode==="cross"));
  const three=engine.ownerModes(src,payoff,out,respond,["ironclad","silent","defect"]);
  assert.deepEqual(three.find(m=>m.mode==="cross").assignments,[[0,1],[0,2]]);
  assert(three.find(m=>m.mode==="cross").actor.includes("third player"));
});
test("three-card combinations require a consistent assignment across all links and selected card owner",()=>{
  const a=partyCard("BASH"),b=partyCard("MIMIC"),c=partyCard("GLACIER");
  assert(!engine.feasibleChain([a,b,c],["cross","cross"],["ironclad","defect"]));
  assert(engine.feasibleChain([a,b,c],["cross","cross"],["ironclad","defect","silent"]));
  const roster=["necrobinder","necrobinder","ironclad"],g=partyGraph(roster);
  const results=g.chains("HAUNT",1);
  assert(results.length);
  for(const group of results)for(const assignment of group.assignments){
    const pos=group.cards.findIndex(c=>c.id==="HAUNT");
    assert.equal(assignment[pos],1);
    for(const [i,c] of group.cards.entries())assert(engine.eligibleOwners(c,roster).includes(assignment[i]));
    assert(group.links[0].assignments.some(([x,y])=>x===assignment[0]&&y===assignment[1]));
    const secondSource=group.kind==="shared"?assignment[0]:assignment[1];
    assert(group.links[1].assignments.some(([x,y])=>x===secondSource&&y===assignment[2]));
  }
});
test("conflicts use the restricting and affected seats in display order, including duplicate classes",()=>{
  const two=partyGraph(["silent","silent"]);
  const c=two.findConflicts("BULLET_TIME").find(x=>x.from.id==="BULLET_TIME"&&x.to.id==="ACROBATICS");
  assert(c&&c.mode==="same");
  assert.deepEqual(c.assignments,[[0,0],[1,1]]);
  assert(!two.findConflicts("BULLET_TIME").some(x=>x.to.id==="ACROBATICS"&&x.mode==="cross"));
  const mixed=partyGraph(["regent","silent"]);
  const ally=mixed.findConflicts("BULLET_TIME").find(x=>x.from.id==="BULLET_TIME"&&x.to.id==="CONSTELLATION");
  assert(ally&&ally.mode==="cross");
  assert.deepEqual(ally.assignments,[[1,0]]);
});
test("researched pathways can require a distinct third actor, same owner or co-op teammate",()=>{
  const cards=[partyCard("CONCOCT"),partyCard("UNDERWORLD")];
  const rules={minPlayers:3,spareActor:true};
  assert.deepEqual(engine.partyAssignments(cards,["silent","necrobinder"],rules),[]);
  assert.deepEqual(engine.partyAssignments(cards,["silent","necrobinder","ironclad"],rules),[[0,1]]);
  assert.deepEqual(engine.partyAssignments([partyCard("FURNACE"),partyCard("HAMMER_TIME")],["regent"],{minPlayers:2,same:[[0,1]]}),[]);
  assert.deepEqual(engine.partyAssignments([partyCard("FURNACE"),partyCard("HAMMER_TIME")],["regent","regent"],{minPlayers:2,same:[[0,1]]}),[[0,0],[1,1]]);
  assert.deepEqual(engine.partyAssignments([partyCard("HELLRAISER"),partyCard("SOULBOUND"),partyCard("SOUL")],["ironclad","necrobinder"],{minPlayers:2,same:[[0,2]],distinct:[[0,1]]}),[[0,1,0]]);
  assert.throws(()=>engine.build(rosterCards,{party:["mystery"]}),/valid character slots/);
  assert.throws(()=>engine.build(rosterCards,{party:["ironclad","silent","defect","regent","necrobinder"]}),/valid character slots/);
});

test("every roster-filtered link and conflict has a legal seat assignment",()=>{
  for(const roster of [["ironclad"],["silent","necrobinder"],["necrobinder","necrobinder","ironclad"],["ironclad","silent","defect","regent"]]){
    const graph=partyGraph(roster);
    for(const pair of graph.pairs){
      assert(pair.links.length);
      for(const link of pair.links){
        assert(link.assignments.length);
        for(const [a,b] of link.assignments){
          assert(engine.eligibleOwners(pair.from,roster).includes(a),pair.from.id);
          assert(engine.eligibleOwners(pair.to,roster).includes(b),pair.to.id);
          assert.equal(a===b,pair.mode==="same");
        }
      }
    }
    for(const conflict of graph.conflicts){
      assert(conflict.assignments.length);
      for(const [a,b] of conflict.assignments){
        assert(engine.eligibleOwners(conflict.from,roster).includes(a),conflict.from.id);
        assert(engine.eligibleOwners(conflict.to,roster).includes(b),conflict.to.id);
        assert.equal(a===b,conflict.mode==="same");
      }
    }
  }
});


// Upgrade views preserve base identity and use the archive's explicit text,
// absolute costs/keyword edits, and numeric deltas instead of guessing.
const uv=(id,color,type,description,upgrade,rest={})=>card(id,color,type,description,{upgrade,...rest});
const body=uv("BODY_SLAM","ironclad","Attack","Deal damage equal to your Block.",{cost:0});
const one=uv("ONE_FOR_ALL","defect","Power","EVERYONE'S 0 [E] Attacks deal 3 additional damage.",{one_for_all:1},{vars:{power_one_for_all:3},description_template:"EVERYONE'S 0 {energyPrefix:energyIcons(1)} Attacks deal {power_one_for_all} additional damage."});
const eth=uv("APPARITION","event","Skill","Gain 1 Intangible.",{remove_keywords:["Ethereal"]},{keywords:["Ethereal","Exhaust"]});
const spirit=uv("SPIRIT_OF_ASH","necrobinder","Power","Whenever you play an Ethereal card, gain 4 Block.",{block_on_exhaust:1},{vars:{block_on_exhaust:4},description_template:"Whenever you play an Ethereal card, gain {block_on_exhaust} Block."});
test("upgrade conversion replaces costs and keyword sets without altering originals",()=>{
  const up=engine.upgradeCard(body);
  assert.equal(up.id,body.id);assert.equal(up.name,"BODY_SLAM+");assert.equal(up.cost,0);assert.equal(body.cost,1);
  assert.equal(up.description,body.description);assert.equal(up.isUpgraded,true);
  const e=engine.upgradeCard(eth);assert.deepEqual(e.keywords,["Exhaust"]);assert.deepEqual(eth.keywords,["Ethereal","Exhaust"]);
  const added=engine.upgradeCard(uv("TEST","silent","Skill","Draw 1 card.",{add_keywords:["Sly"]},{keywords:["Retain"]}));
  assert(added.keywords.includes("Sly"));assert(engine.compile(added).needs.some(n=>n.evidence==="Sly keyword"));
  assert.equal(engine.upgradeCard(card("UNKNOWN","colorless","Skill","Draw 1 card.")),null);
});
test("explicit upgraded descriptions override deltas while validated templates retain unaffected fields",()=>{
  const ha=uv("HAUNT","necrobinder","Power","Whenever you play a Soul, a random enemy loses 7 HP.",{hp_loss:2},{vars:{hp_loss:7},description_template:"Whenever you play a Soul, a random enemy loses {hp_loss} HP."});
  assert.equal(engine.upgradeCard(ha).description,"Whenever you play a Soul, a random enemy loses 9 HP.");
  assert.equal(engine.upgradeCard(one).description,"EVERYONE'S 0 [E] Attacks deal 4 additional damage.");
  const explicit=uv("TRUE_GRIT","ironclad","Skill","Gain 7 Block.\nExhaust 1 card at random.",{block:2,description:"Gain 9 Block.\nExhaust 1 card."},{vars:{block:7}});
  assert.equal(engine.upgradeCard(explicit).description,explicit.upgrade.description);
  const uncertain=uv("UNCERTAIN","ironclad","Skill","Draw 2 cards. Lose 2 HP.",{new_unknown_field:2},{vars:{new_unknown_field:2}});
  const up=engine.upgradeCard(uncertain);
  assert.equal(up.description,uncertain.description);assert.deepEqual(up.upgradeDetails.unresolved,["new_unknown_field"]);
  assert.equal(engine.upgradeCard(uv("RES","regent","Skill","Gain [E][E].\nCards cost an additional [E].",{energy:1},{vars:{energy:2}})).description,"Gain [E][E][E].\nCards cost an additional [E].");
});
test("a zero-cost Attack acquires a new co-op modifier link only in its upgraded version",()=>{
  const cards=[body,one],party=["ironclad","defect"];
  const base=engine.build(cards,{party}),up=engine.build(engine.versionedCards(cards,{selectedId:body.id,selectedUpgraded:true}),{party});
  assert(!partyPairs(base,body.id,one.id,"zeroAttack","cross").length);
  const link=partyPairs(up,body.id,one.id,"zeroAttack","cross")[0];
  assert(link);assert.deepEqual(link.assignments,[[0,1]]);assert.equal(link.from.cost,0);assert(!link.to.isUpgraded);
  const d=engine.compareVersions(base,up,body.id,0);
  assert(d.added.some(l=>l.event==="zeroAttack"&&l.to.id===one.id));
  assert.equal(engine.compareVersions(base,up,body.id,1).added.length,0);
  assert(!engine.build(engine.versionedCards(cards,{selectedId:body.id,selectedUpgraded:true}),{party:["ironclad"]}).find(body.id).some(p=>p.to.id===one.id));
});
test("removing Ethereal removes the play-Ethereal interaction, but not a retained Exhaust keyword",()=>{
  const cards=[eth,spirit],party=["necrobinder"];
  const base=engine.build(cards,{party}),up=engine.build(engine.versionedCards(cards,{selectedId:eth.id,selectedUpgraded:true}),{party});
  assert(partyPairs(base,eth.id,spirit.id,"playEthereal","same").length);
  assert(!partyPairs(up,eth.id,spirit.id,"playEthereal","same").length);
  assert(engine.compile(up.cardById.get(eth.id)).provides.some(p=>p.event==="exhaust"&&p.evidence==="Exhaust keyword"));
  assert(engine.compareVersions(base,up,eth.id,0).removed.some(l=>l.event==="playEthereal"));
});
test("upgraded text preserves stronger repeated attacks/skills, damage multipliers, and X+1 Orb effects",()=>{
  const cards=[
    uv("ONE_TWO_PUNCH","ironclad","Skill","This turn, your next Attack is played an extra time.",{description:"This turn, your next 2 Attacks are played an extra time."}),
    uv("BURST","silent","Skill","This turn, your next Skill is played an extra time.",{description:"This turn, your next 2 Skills are played an extra time."}),
    uv("KNOCKDOWN","colorless","Attack","Deal 10 damage. The enemy takes double damage from other players this turn.",{description:"Deal 14 damage. The enemy takes triple damage from other players this turn."}),
    uv("TEMPEST","defect","Skill","Channel X Lightning.",{description:"Channel X+1 Lightning."},{cost:-1})
  ];
  const compiled=cards.map(c=>engine.compile(engine.upgradeCard(c)));
  assert(compiled[0].needs.some(n=>n.event==="playAttack"&&n.scope==="self"));
  assert(compiled[1].needs.some(n=>n.event==="playSkill"&&n.scope==="self"));
  assert(compiled[2].needs.some(n=>n.event==="attackDamage"&&n.scope==="other"));
  assert(compiled[3].provides.some(p=>p.event==="lightning"));
});
test("upgraded party graph keeps separate owners and recomputes both synergies and conflicts",()=>{
  const h=uv("HAUNT","necrobinder","Power","Whenever you play a Soul, a random enemy loses 7 HP.",{hp_loss:2},{vars:{hp_loss:7},description_template:"Whenever you play a Soul, a random enemy loses {hp_loss} HP."});
  const w=uv("GRAVE_WARDEN","necrobinder","Skill","Gain 8 Block. Add a Soul into your Draw Pile.",{description:"Gain 11 Block. Add a Soul+ into your Draw Pile."});
  const s=uv("SOULBOUND","necrobinder","Power","Choose an ally. Whenever you create a Soul, add a Soul to their Draw Pile.",{add_keywords:["Innate"]});
  const party=["necrobinder","necrobinder"],cards=[h,w,s];
  const a=engine.build(cards,{party}),b=engine.build(engine.versionedCards(cards,{selectedId:h.id,selectedUpgraded:true,otherUpgraded:true}),{party});
  assert(!partyPairs(b,w.id,h.id,"playSoul","cross").length);
  assert.deepEqual(partyPairs(b,w.id,h.id,"playSoul","same")[0].assignments,[[0,0],[1,1]]);
  assert.deepEqual(partyPairs(b,s.id,h.id,"playSoul","cross")[0].assignments,[[0,1],[1,0]]);
  assert.equal(engine.compareVersions(a,b,h.id,1).added.length,0);
  const lock=uv("TEST_LOCK","silent","Skill","You cannot draw additional cards this turn.",{description:"Gain 5 Block."});
  const draw=card("TEST_DRAW","silent","Skill","Draw 2 cards.");
  const base=engine.build([lock,draw]),up=engine.build(engine.versionedCards([lock,draw],{selectedId:lock.id,selectedUpgraded:true}));
  assert(base.findConflicts(lock.id).length);assert.equal(up.findConflicts(lock.id).length,0);
  assert(engine.compareVersions(base,up,lock.id).removedConflicts.length);
});
test("all available catalogue upgrades keep their ids, class, co-op metadata, and resolve without mutation",()=>{
  const cards=engine.versionedCards(catalogue,{otherUpgraded:true});
  for(let i=0;i<catalogue.length;i++){
    const c=catalogue[i],u=cards[i];
    assert.equal(c.id,u.id);assert.equal(c.color,u.color);assert.equal(c.type,u.type);assert.equal(engine.isTeamCard(c),engine.isTeamCard(u));
    if(engine.hasUpgrade(c)){
      assert(u.isUpgraded);assert(u.name.endsWith("+"));assert.equal(c.isUpgraded,undefined);
      if(typeof c.upgrade.cost==="number")assert.equal(u.cost,c.upgrade.cost,c.id);
      if(c.upgrade.description)assert.equal(u.description,c.upgrade.description,c.id);
      for(const kw of c.upgrade.add_keywords||[])assert(u.keywords.includes(kw),c.id);
      for(const kw of c.upgrade.remove_keywords||[])assert(!u.keywords.includes(kw),c.id);
      assert(!/\{\w+\}/.test(u.description),c.id);
    }else assert.equal(c,u);
  }
  const graph=engine.build(cards,{party:["ironclad","defect","necrobinder","necrobinder"]});
  for(const pair of graph.pairs)for(const l of pair.links)for(const [a,b] of l.assignments){
    assert(engine.eligibleOwners(l.from,graph.party).includes(a));
    assert(engine.eligibleOwners(l.to,graph.party).includes(b));
    assert.equal(a===b,l.mode==="same");
  }
});
