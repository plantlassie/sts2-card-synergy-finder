/* Rule-based interaction discovery. Card text is the evidence; a match is a candidate, not a simulation. */
(function(root){
  "use strict";
  const CLASSES = new Set(["ironclad","silent","defect","regent","necrobinder"]);
  // Co-op-only cards present in this version of the catalogue, plus explicit ally targeting.
  const TEAM_CARDS=new Set("TANK BLAZE DEMONIC_SHIELD OUTRAGE MIDNIGHT SNEAKY FLANKING BLADE_SYMPHONY CONCOCT FADE HAMMER_TIME TUTOR CONSTELLATION LARGESSE PLOT LEGION_OF_BONE GLIMPSE_BEYOND SOULBOUND UNDERWORLD CACOPHONY IGNITION ENERGY_SURGE HIBERNATE ONE_FOR_ALL IMITATION_LEARNING RALLY BEACON_OF_HOPE KNOCKDOWN MIMIC BELIEVE_IN_YOU COORDINATE GANG_UP HUDDLE_UP INTERCEPT LIFT TAG_TEAM THE_BALL".split(" "));
  const isTeamCard=c=>TEAM_CARDS.has(c.id)||/^(?:AnyAlly|AllAllies)$/.test(c.target||"");
  const EVENTS = {
    draw:"Draw cards", discard:"Discard cards", exhaust:"Exhaust a card", create:"Create a card",
    createSoul:"Create a Soul", playSoul:"Play a Soul", soulExhaust:"A Soul enters the Exhaust Pile",
    playShiv:"Play a Shiv", etherealExhaust:"An Ethereal card enters the Exhaust Pile", shivExhaust:"A Shiv enters the Exhaust Pile",
    play:"Play a card", playAttack:"Play an Attack", playSkill:"Play a Skill", playPower:"Play a Power",
    expensivePlay:"Play a card costing at least 2 Energy", playEthereal:"Play an Ethereal card",
    playCheap:"Play inexpensive or additional cards", attackDamage:"Deal attack damage", attackHit:"Attack an enemy",
    hpLoss:"Lose your own HP", block:"Gain Block", blockState:"Block currently on a player", energy:"Gain Energy", strength:"Gain Strength",
    dexterity:"Gain Dexterity", forge:"Forge", summon:"Summon Osty / increase his max HP", ostyAttack:"Osty attacks",
    starGain:"Gain Stars", starSpend:"Spend Stars", energySpend:"Spend Energy", channel:"Channel an Orb", frost:"Channel Frost",
    lightning:"Channel Lightning", dark:"A Dark Orb is present", evoke:"Evoke an Orb", evokeLightning:"Evoke Lightning",
    createStatus:"Create a Status card", drawStatus:"Draw a Status card", debuff:"Apply a debuff to an enemy",
    applyDoom:"Apply Doom to an enemy", applyVulnerable:"Apply Vulnerable to an enemy",
    poison:"Poison on an enemy", doom:"Doom on an enemy", vulnerable:"Vulnerable on an enemy",
    weak:"Weak on an enemy", debuffed:"A debuff on an enemy", shivSetup:"Have Shivs available",
    sovereignBlade:"A Sovereign Blade is available", orb:"Have an Orb available", focus:"Gain Focus",
    maxOsty:"Increase Osty's max HP", ostyCurrentHP:"Osty has current HP", ostyCard:"Own another Osty Attack card", defendCard:"Play a Defend card", strikeCard:"Own a card containing Strike", zeroAttack:"Play a 0-Energy Attack", powerCopy:"Play a Power", attackExtra:"Play an additional Attack"
  };
  const R=(event,scope,pattern,reason,options={})=>({event,scope,pattern,reason,...options});
  // Each rule describes the actor or enemy state demanded by the text, not a keyword in isolation.
  const DEMAND_RULES=[
    R("createSoul","self",/whenever you create a Soul/i,"The owner creates a Soul."),
    R("playSoul","self",/whenever you play a Soul/i,"The Soul must be played by this card's owner."),
    R("soulExhaust","self",/for each Soul in your Exhaust Pile/i,"The owner's Exhaust Pile must contain a Soul.",{conditional:"A Soul must actually reach that player's Exhaust Pile."}),
    R("shivExhaust","self",/play every Shiv in your Exhaust Pile/i,"The owner's exhausted Shivs are replayed.",{conditional:"A Shiv must already be in the owner's Exhaust Pile."}),
    R("shivSetup","self",/Shivs (?:deal|now hit|gain) |(?:first|next) Shiv you play/i,"The effect improves the owner's Shivs.",{conditional:"The owner must obtain and play a Shiv while the effect applies."}),
    R("draw","self",/whenever you draw a card(?:\b|s)|every \d+ cards you draw|for each card drawn (?:during your turn|this combat)/i,"This effect counts cards drawn by its owner."),
    R("draw","any",/every \d+ cards drawn by ALL players/i,"Draws by any player count toward the threshold.",{conditional:"Reach the stated total while the Power is active."}),
    R("draw","self",/whenever you draw a card containing [“"']?Strike/i,"The owner must draw a Strike card.",{conditional:"A card containing Strike must be in the actual cards drawn.",specific:true}),
    R("draw","self",/whenever you draw an Ethereal card/i,"The owner draws an Ethereal card.",{conditional:"An Ethereal card must be among the actual draws.",specific:true}),
    R("draw","self",/whenever you draw a Status|first time you draw a Status/i,"The owner draws a Status card.",{conditional:"A Status must be among the actual draws.",specific:true}),
    R("drawStatus","self",/whenever you draw a Status|first time you draw a Status/i,"The owner draws a Status card.",{specific:true}),
    R("discard","self",/for each card discarded this turn/i,"The owner has discarded cards earlier this turn."),
    R("exhaust","self",/whenever a card is Exhausted|if you have Exhausted a card this turn/i,"The owner's cards are Exhausted."),
    R("exhaust","self",/for each card in your Exhaust Pile|if you have \d+ or more cards in your Exhaust Pile/i,"The payoff depends on cards in the owner's Exhaust Pile.",{conditional:"The relevant number of cards must still be in the Exhaust Pile."}),
    R("exhaust","any",/for each card Exhausted this combat by ANYONE/i,"Cards Exhausted by any player count."),
    R("create","self",/whenever you create a card|for each card you created this combat/i,"The owner creates a card."),
    R("createStatus","self",/whenever you create a Status/i,"The owner creates a Status card."),
    R("hpLoss","self",/whenever you lose HP on your turn|if you lost HP this turn|for each time you lost HP this combat/i,"The owner must actually lose HP.",{conditional:"The HP loss must occur within the stated turn/combat window."}),
    R("block","self",/whenever you gain Block(?: on your turn)?/i,"The owner actually gains Block."),
    R("blockState","other",/gain Block equal to the Block on another player/i,"Another player has Block available to copy.",{conditional:"Choose the player who still has Block when this card resolves."}),
    R("blockState","self",/equal to your (?:current )?Block|^Double your Block\.?$|Block is not removed at the start of your turn/i,"The owner's current Block is the relevant resource.",{conditional:"Positive Block must remain at the relevant time, rather than merely having been gained earlier."}),
    R("block","self",/double your Block gain this turn|first time you gain Block from a card each turn/i,"This modifies qualifying Block gain by the owner.",{conditional:"Play the modifier first; observe the turn and first-gain restrictions."}),
    R("defendCard","self",/additional \d+ Block from Defend cards/i,"The owner plays a Defend card while the modifier applies.",{conditional:"The modifier must already be active."}),
    R("strikeCard","self",/for ALL your cards containing [“"']?Strike/i,"The owner's cards named Strike increase the damage.",{conditional:"The card must count among the owner's cards in combat; it need not be played."}),
    R("ostyCard","self",/for ALL your other Osty Attacks/i,"Other owned Osty Attack cards increase the payoff.",{conditional:"Count the owner's other Osty Attack cards, not the number of attacks Osty has made."}),
    R("zeroAttack","any",/EVERYONE'S 0 \[E\] Attacks/i,"Any player's qualifying zero-Energy Attacks are improved.",{conditional:"The effect must be active; the Attack must satisfy its zero-Energy restriction."}),
    R("strength","self",/for each Strength you have/i,"The owner's current Strength increases the payoff.",{conditional:"The Strength must still be present when the card resolves."}),
    R("forge","self",/whenever you Forge/i,"The owner performs Forge."),
    R("sovereignBlade","self",/Sovereign Blade (?:deals|now deals|now gains|gains)/i,"The effect modifies a Sovereign Blade owned by this player.",{conditional:"The player must have a Sovereign Blade to use the improvement."}),
    R("maxOsty","self",/equal to Osty's Max HP|triple his Max HP/i,"Osty's maximum HP increases the payoff.",{conditional:"Osty must be alive with the relevant maximum HP when this resolves."}),
    R("ostyCurrentHP","self",/equal to Osty's current HP/i,"Osty's actual remaining HP increases the payoff.",{conditional:"Osty must be alive and retain the current HP when this resolves; maximum HP alone does not count."}),
    R("ostyAttack","self",/if Osty has attacked this turn|for each other time he has attacked this turn|whenever Osty hits this enemy|Osty's attacks deal/i,"The owner's Osty attacks.",{conditional:"Osty must be alive; same-enemy and timing requirements still apply."}),
    R("starGain","self",/whenever you spend or gain \[S\]|for each \[S\] gained this turn/i,"The owner gains Stars."),
    R("starSpend","self",/whenever you spend (?:or gain )?\[S\]/i,"The owner spends Stars."),
    R("energySpend","self",/for each \[E\] spent on other cards this turn|every (?:\[E\]){2,} you spend/i,"The owner spends Energy on cards.",{conditional:"Energy must actually be spent during the stated window, and Helix Drill excludes its own cost."}),
    R("channel","self",/for each (?:unique|Channeled) Orb/i,"The owner has Orbs from Channeling.",{conditional:"The Orb must still be present; it adds to a unique-Orb count only if it is a different type from those already present."}),
    R("frost","self",/if you have Frost|your Frost grants/i,"The owner has a Frost Orb.",{conditional:"Frost must still be present when the effect applies."}),
    R("lightning","self",/Lightning already Channeled this combat/i,"The owner has previously Channeled Lightning."),
    R("dark","self",/trigger the passive ability of all Dark Orbs/i,"Only Dark Orbs have their passive ability triggered here.",{conditional:"The additional Dark Orb must still be present when Darkness resolves."}),
    R("orb","self",/\bevoke (?:your|all of your)\b|trigger the passive ability of (?:your|all)(?! Dark Orbs)\b/i,"The owner must have an Orb to Evoke or activate.",{conditional:"An appropriate Orb must be present."}),
    R("evokeLightning","self",/whenever you Evoke Lightning/i,"The owner Evokes Lightning.",{conditional:"Lightning must be among the actual Evoked Orbs."}),
    R("applyDoom","self",/whenever you apply Doom|if you applied Doom this turn/i,"The owner applies Doom, not an ally."),
    R("applyVulnerable","self",/whenever you apply Vulnerable/i,"The owner applies Vulnerable, not an ally."),
    R("debuff","self",/whenever you apply a debuff to an enemy/i,"The owner applies a debuff to an enemy."),
    R("poison","enemy",/Poison (?:is triggered|triggers immediately|on ALL enemies)|if the enemy has Poison/i,"An enemy has Poison for this effect to exploit.",{conditional:"Relevant enemies must still have Poison when the effect resolves."}),
    R("doom","enemy",/Doom already on this enemy|equal to the enemy's Doom|kill enemies with at least as much Doom as HP/i,"Doom on the enemy changes the payoff.",{conditional:"The target must still have Doom; the kill threshold must be met if applicable."}),
    R("vulnerable","enemy",/for each Vulnerable on the enemy|double the enemy's Vulnerable|if the enemy is Vulnerable|Vulnerable enemies take|damage from Vulnerable enemies|Vulnerable and Weak are twice/i,"The relevant enemy is Vulnerable.",{conditional:"The effect must overlap with Vulnerable on the same enemy."}),
    R("weak","enemy",/Weak enemies take|Vulnerable and Weak are twice/i,"The relevant enemy is Weak.",{conditional:"The effect must overlap with Weak on the same enemy."}),
    R("debuffed","enemy",/for each unique debuff on the enemy|apply any debuffs on the enemy/i,"The target has one or more debuffs.",{conditional:"The same enemy must retain the relevant debuffs."}),
    R("attackHit","other",/another player (?:has attacked|attacks) (?:the enemy|an enemy)/i,"Another player attacks the relevant enemy.",{broad:true,conditional:"For target-specific effects, use the same enemy and observe the stated timing."}),
    R("attackDamage","other",/whenever other players deal attack damage/i,"Another player deals attack damage.",{broad:true,conditional:"Attack damage actually dealt during this turn determines the payoff."}),
    R("attackDamage","other",/whenever their Attacks deal unblocked damage/i,"The chosen other player deals unblocked attack damage.",{broad:true,conditional:"Target the correct teammate and deal unblocked attack damage this turn."}),
    R("attackDamage","self",/whenever an Attack deals unblocked damage|whenever Attacks deal damage/i,"The owner's attack deals damage.",{broad:true,conditional:"Damage must actually be dealt; unblocked damage is required when specified."}),
    R("attackDamage","other",/takes (?:double|triple) (?:attack )?damage from other players/i,"Another player damages the affected enemy.",{broad:true,conditional:"Attack the same enemy during the effect's duration; non-attack damage is not inferred."}),
    R("attackHit","self",/whenever you attack an enemy|for every other time you've hit the enemy this turn/i,"The owner attacks the relevant enemy.",{broad:true,conditional:"Target and timing requirements still apply."}),
    R("play","self",/whenever you play a card(?: this turn)?(?:,| during)|every time you play \d+ cards|if you play \d+ or more cards in a turn/i,"Cards actually played by the owner count toward the effect.",{broad:true}),
    R("playAttack","self",/whenever you play an Attack|for each Attack (?:already )?played this turn|next Attack you play costs/i,"The owner plays an Attack.",{broad:true}),
    R("playSkill","self",/whenever you play a Skill|when you play a Skill|for each Skill (?:already )?played this turn|every \d+ Skills you play|next Skill you play costs/i,"The owner plays a Skill.",{broad:true}),
    R("playPower","self",/whenever you play a Power|next Power you play/i,"The owner plays a Power.",{broad:true}),
    R("playPower","other",/next \d+ times they play a Power/i,"The chosen teammate plays a Power.",{conditional:"Choose the player who owns the Power before they play it."}),
    R("playAttack","other",/next Attack another player plays on the enemy/i,"Another player plays an Attack on this enemy.",{conditional:"Play the enhancer first, then the teammate's Attack on that enemy."}),
    R("playAttack","self",/your next (?:Attack is|\d+ Attacks are) played an extra time/i,"The qualifying next Attack or Attacks the owner plays are repeated.",{broad:true,conditional:"Play the modifier before the qualifying Attack, during the same turn."}),
    R("playSkill","self",/your next (?:Skill is|\d+ Skills are) played an extra time/i,"The qualifying next Skill or Skills the owner plays are repeated.",{broad:true,conditional:"Play the modifier before the qualifying Skill, during the same turn."}),
    R("play","self",/first card you play each turn is played an extra time/i,"The first card the owner plays each turn is repeated.",{broad:true,conditional:"The Power must be active and the card must be the qualifying first play."}),
    R("expensivePlay","self",/whenever you play a card that costs \[E\]\[E\] or more/i,"The owner plays a card costing at least 2 Energy.",{conditional:"Its actual cost when played must still meet the threshold.",broad:true}),
    R("playEthereal","self",/for each Ethereal card played this combat|whenever you play an Ethereal card|next Ethereal card you play costs/i,"The owner plays an Ethereal card."),
    R("etherealExhaust","self",/play ALL Ethereal cards in your Exhaust Pile/i,"The owner's exhausted Ethereal cards can be played again.",{conditional:"The Ethereal card must have been Exhausted and still be in that pile."})
  ];

  const normalize=s=>String(s||"").replace(/[}]/g,"").replace(/\s+/g," ").trim();
  const sentences=s=>normalize(s).split(/(?<=[.!?])\s+/).filter(x=>x&&!/^\([^)]*\)\.?$/.test(x));
  const fixed=c=>CLASSES.has(String(c.color).toLowerCase())?String(c.color).toLowerCase():null;
  const playable=c=>["Attack","Skill","Power"].includes(c.type)&&!(c.keywords||[]).includes("Unplayable")&&c.cost!==null&&c.cost!==undefined;
  const special=c=>!fixed(c)&&c.color!=="colorless";
  const evidenceLabel=c=>c.name + " is a " + c.type + " card.";
  function compile(card){
    const provides=[],needs=[];
    const desc=normalize(card.description);
    function give(event,scope,evidence,opts={}){
      if(!EVENTS[event])throw new Error("Unknown event: "+event);
      const fact={event,scope,evidence,conditional:"",broad:false,requires:[],...opts};
      const key=[event,scope,evidence,fact.conditional,fact.requires.join(",")].join("|");
      if(!provides.some(x=>x.key===key))provides.push({...fact,key});
    }
    function need(event,scope,evidence,reason,opts={}){
      const key=[event,scope,evidence,reason].join("|");
      if(!needs.some(x=>x.key===key))needs.push({event,scope,evidence,reason,conditional:"",broad:false,...opts,key});
    }
    if(!playable(card))return {card,provides,needs};
    const kws=card.keywords||[];
    for(const sentence of sentences(desc)){
      for(const rule of DEMAND_RULES){
        if(!rule.pattern.test(sentence))continue;
        // Specialized draw triggers must not also emit a generic unrestricted draw requirement.
        if(rule.event==="draw"&&!rule.specific&&/containing [“"']?Strike|draw an Ethereal card|draw a Status/i.test(sentence))continue;
        // A conditional attack/precondition may require an actual same-target hit.
        need(rule.event,rule.scope,sentence,rule.reason,{conditional:rule.conditional||"",broad:!!rule.broad,specific:!!rule.specific});
      }
    }
    if(kws.includes("Sly"))need("discard","self","Sly keyword","Discard this specific Sly card during its owner's turn.",{conditional:"The Sly card must be in the owner's hand and actually be discarded before the end-of-turn discard.",specific:true,targetCard:card.id,targetType:card.type});
    // Card-specific Exhaust payoffs, rather than a trigger on every exhausted card.
    for(const sentence of sentences(desc))if(/when this card is Exhausted|if this is in your Exhaust Pile/i.test(sentence))need("exhaust","self",sentence,"Exhaust this specific card.",{conditional:"This particular card must be the card Exhausted (and be in the stated zone).",specific:true,targetCard:card.id,targetType:card.type});

    // Paying/playing the card is an ordinary enabler. Broad candidates are grouped separately.
    give("play","self",evidenceLabel(card),{broad:true});
    give("play"+card.type,"self",evidenceLabel(card),{broad:true});
    if(card.type==="Attack"&&card.cost===0)give("zeroAttack","self","Listed Energy cost: 0",{conditional:"The Attack must qualify as a zero-Energy Attack when played."});
    if((card.tags||[]).includes("Defend")&&card.id!=="FASTEN")give("defendCard","self","Defend card tag",{conditional:"Play the specific Defend card."});
    if(/Strike/i.test(card.name))give("strikeCard","self","Card name contains Strike",{conditional:"This card must count among the player's cards."});
    if((card.tags||[]).includes("OstyAttack"))give("ostyCard","self","OstyAttack card tag",{conditional:"This card must count among the owner's other Osty Attacks."});
    if(Number(card.cost)>=2)give("expensivePlay","self","Listed Energy cost: "+card.cost,{broad:true,conditional:"The actual cost when played must be at least 2 Energy."});
    if(Number(card.star_cost)>0){
      give("starSpend","self","Listed Star cost: "+card.star_cost,{conditional:"Pay the required Stars when playing this card."});
      need("starGain","self","Listed Star cost: "+card.star_cost,"The owner needs Stars to pay this card's additional cost.",{conditional:"The gained Stars must still be available; the full listed Star cost is needed."});
    }
    if(Number(card.cost)>0)give("energySpend","self","Listed Energy cost: "+card.cost,{broad:true,conditional:"The actual Energy cost must be paid; a free play does not spend this amount."});
    if(kws.includes("Ethereal")){
      give("playEthereal","self","Ethereal keyword",{conditional:"Play the card before it is Exhausted at turn end."});
      give("exhaust","self","Ethereal keyword",{targetCard:card.id,conditional:"Leave this card in hand when the turn ends; this is not an immediate Exhaust."});
      give("etherealExhaust","self","Ethereal keyword",{conditional:"This card must actually enter the Exhaust Pile (e.g. remain in hand when the turn ends)."});
    }
    if(kws.includes("Exhaust")){
      give("exhaust","self","Exhaust keyword",{targetCard:card.id,conditional:"Play the card; its Exhaust occurs as it resolves."});
      if(kws.includes("Ethereal"))give("etherealExhaust","self","Ethereal and Exhaust keywords",{conditional:"Play and Exhaust this Ethereal card."});
    }

    // Created cards are not automatically played. The generated-token facts encode that extra action.
    function token(kind,scope,evidence,opts={}){
      const soul=kind==="Soul", p=soul?"playSoul":"playShiv";
      const note="The recipient must obtain and actually play the "+kind+"; creation alone is not a play.";
      give(p,scope,evidence,{...opts,conditional:[opts.conditional,note].filter(Boolean).join(" ")});
      give(soul?"soulExhaust":"shivExhaust",scope,evidence,{...opts,conditional:[opts.conditional,note,"The token must actually reach that player's Exhaust Pile."].filter(Boolean).join(" ")});
      if(soul)give("draw",scope,evidence,{...opts,conditional:[opts.conditional,note,"Playing the Soul draws cards; its actual upgrade state determines the amount."].filter(Boolean).join(" ")});
      else {
        give("shivSetup",scope,evidence,{...opts,conditional:[opts.conditional,"The recipient must have the Shiv available to play."].filter(Boolean).join(" ")});
        give("playAttack",scope,evidence,{...opts,conditional:[opts.conditional,note].filter(Boolean).join(" ")});
        give("zeroAttack",scope,evidence,{...opts,conditional:[opts.conditional,note,"The Shiv must qualify as zero-Energy."].filter(Boolean).join(" ")});
        give("attackHit",scope,evidence,{...opts,conditional:[opts.conditional,note,"The Shiv must attack the relevant enemy."].filter(Boolean).join(" ")});
        give("attackDamage",scope,evidence,{...opts,conditional:[opts.conditional,note,"The Shiv must actually deal the required damage."].filter(Boolean).join(" ")});
      }
    }
    if(card.id==="SOUL"){
      give("playSoul","self",desc,{conditional:"The player must have obtained and played this token."});
      give("soulExhaust","self","Soul has Exhaust.",{conditional:"The player must play and Exhaust this token."});
    }
    if(card.id==="SHIV"){
      give("playShiv","self",desc,{conditional:"The player must have obtained and played this token."});
      give("shivSetup","self","Shiv token.",{conditional:"The player must obtain the token."});
      give("shivExhaust","self","Shiv has Exhaust.",{conditional:"The player must play and Exhaust the token."});
    }
    if(card.id==="SOVEREIGN_BLADE")give("sovereignBlade","self","Sovereign Blade token.",{conditional:"The player must acquire the Blade."});

    for(const sentence of sentences(desc)){
      // Identify the effect half; never match the verb in the 'whenever/if' trigger as a provider.
      let effect=sentence, condition="",requires=[];
      const pre=sentence.match(/^(?:whenever|when|if|every time|every (?:\d+|\[E\])|the first time)\b[\s\S]*?,\s*(.*)$/i);
      if(pre){
        effect=pre[1];condition="Requires the stated trigger or precondition.";
        requires=needs.filter(n=>n.evidence===sentence).map(n=>n.key);
      }else if(/^(?:whenever|when|if|every time|every (?:\d+|\[E\])|the first time)\b/i.test(sentence)){
        // No unambiguous boundary: omit instead of treating the trigger as an output.
        continue;
      }
      if(/\b(?:next turn|at the start of (?:your|the next)|at the end of (?:your|the next))\b/i.test(sentence))condition+=(condition?" ":"")+"Occurs at the stated later timing, not necessarily immediately.";
      // Explicit scaling effects have a dependency even without a leading if/whenever clause.
      const scaling=needs.filter(n=>n.evidence===sentence&&(
        (n.event==="channel"&&/for each unique Orb/i.test(sentence))||
        (n.event==="lightning"&&/Lightning already Channeled/i.test(sentence))||
        (n.event==="blockState"&&/equal to (?:your|the Block)|^Double your Block\.?$/i.test(sentence))
      ));
      if(scaling.length){
        requires=[...new Set([...requires,...scaling.map(n=>n.key)])];
        condition+=(condition?" ":"")+"Requires a positive amount of the stated resource when measured.";
      }
      if(card.cost==="X"||card.cost===-1)condition+=(condition?" ":"")+(/\bX\s*\+\s*\d+/i.test(effect)?"Use the resulting X-plus-bonus amount; the bonus is not conditional on positive X.":"If this effect scales with X, the resulting amount must be positive.");
      // Recipient scope. An ally recipient is not the same as the card owner.
      const initialScope=/\b(?:ALL players|EVERYONE(?:'S)?|all allies)\b/i.test(effect)?(/\ball allies\b/i.test(effect)?"ally":"all"):
        /^(?:another player|they|give another player)|\b(?:to (?:a random |another |an )?ally|to their (?:Draw Pile|Hand)|other players gain|another player gains)\b/i.test(effect)?"ally":"self";
      const opts={conditional:condition,requires};
      function add(event,scope=initialScope,extra={}){
        const fact={...opts,...extra,conditional:[opts.conditional,extra.conditional].filter(Boolean).join(" ")};
        give(event,scope,sentence,fact);
        // An immediate effect can also resolve because this exact Sly card was discarded.
        // Later triggers (e.g. Sneaky) are not made immediate by Sly.
        const sly=needs.find(n=>n.evidence==="Sly keyword");
        if(sly&&!condition&&!fact.requires.length&&card.type!=="Power"){
          give(event,scope,sentence,{...fact,requires:[sly.key],conditional:[fact.conditional,"Discard this exact Sly card on its owner's turn and let it play."].filter(Boolean).join(" ")});
        }
      }
      // Enemy HP loss / Max HP changes are not self HP loss.
      if(/(?:^|,\s*|\band\s+)lose (?:\d+|X) HP\b/i.test(effect)&&!/\benem(?:y|ies) lose/i.test(effect))add("hpLoss","self");
      if(/\b(?:gain|gains|give another player)\s+(?:\d+|X|half that much|that much|Block equal to|Block)\s*Block\b/i.test(effect)||/\b(?:gain|gains) Block equal to/i.test(effect)||/\bgive another player Block/i.test(effect)){
        add("block");add("blockState",initialScope,{conditional:"Positive Block must still remain when the payoff measures it."});
      }
      if(/^Double your Block\.?$/i.test(effect))add("blockState","self",{conditional:"The owner must have positive Block to double."});
      if(card.id==="BARRICADE"&&/Block is not removed at the start/i.test(sentence)){
        add("blockState","self",{requires:needs.filter(n=>n.event==="blockState"&&n.evidence===sentence).map(n=>n.key),conditional:"This preserves existing Block across turn starts, not a new Block gain."});
      }
      if(card.id==="SHADOWMELD"||card.id==="UNMOVABLE"||card.id==="FASTEN"){
        const dependency=needs.filter(n=>n.evidence===sentence&&["block","defendCard"].includes(n.event));
        if(dependency.length)add("blockState","self",{requires:dependency.map(n=>n.key),conditional:"The modifier must be active before the qualifying gain; positive Block must remain. This does not imply a separate Block gain event."});
      }
      if(/\b(?:gain|gains)\s+(?:\[E\]|\d+\s*\[E\]|X\s*\[E\])/i.test(effect)&&!/cannot gain/i.test(effect)){
        add("energy");
        add("energySpend",initialScope,{conditional:"The recipient must actually spend the Energy on qualifying cards; merely gaining it is not spending it."});
      }
      if(/\b(?:gain|gains|give another player)\s+(?:\d+|X)\s+Strength\b/i.test(effect)&&!/^the enemy gains/i.test(effect))add("strength");
      if(/\b(?:gain|gains|give another player)\s+(?:\d+|X)\s+Dexterity\b/i.test(effect)&&!/^the enemy gains/i.test(effect))add("dexterity");
      if(/\b(?:gain|gains)\s+(?:\d+|X)\s+Focus\b/i.test(effect))add("focus");
      if(/\b(?:gain|gains)\s+(?:\[S\]|\d+\s*\[S\]|X\s*\[S\])/i.test(effect))add("starGain");
      // Draws are explicit actions, unlike putting a known card into hand.
      if(/\b(?:draw|draws)\s+(?:\d+|X|a card|cards?\b|that many|up to\b)(?!\s+fewer)/i.test(effect)&&!/cannot draw|may not draw|draw pile|cards drawn|draw \d+ fewer/i.test(effect.replace(/\bDraw Pile\b/g,"pile"))){
        add("draw");
      }
      // Deliberate discards only, not the word "Discard" in "Discard Pile".
      if(/\bdiscard\s+(?:\d+|X|your Hand|a card|all cards|that many|any number)/i.test(effect)&&!/no longer discard|cannot discard/i.test(effect))add("discard");
      if(/\bexhaust\s+(?:\d+|X|a card|a random|up to|your Hand|all |any number|it\b)/i.test(effect)&&!/exhaust pile/i.test(effect)){
        const targetType=/\bnon-Attack cards/i.test(effect)?"non-Attack":/exhaust (?:a random|an) Attack/i.test(effect)?"Attack":/exhaust (?:all your |all )?Status cards/i.test(effect)?"Status":/exhaust it/i.test(effect)&&/play a Skill/i.test(sentence)?"Skill":null;
        add("exhaust","self",{targetType,conditional:targetType?"Only the stated type of card qualifies.":/at random|top card/i.test(effect)?"The random or top card must be the intended target.":""});
      }
      if(/\bforge\s+(?:\d+|X|as well)\b/i.test(effect)){
        add("forge");
        add("sovereignBlade",initialScope,{conditional:"First Forge creates a Blade; later Forge improves the damage of the Blade."});
      }
      if(/\bsummon\s+(?:\d+|X)\b/i.test(effect)){
        add("summon");add("maxOsty",initialScope,{conditional:"Summoning increases max HP if Osty is already alive; otherwise it summons him."});
        add("ostyCurrentHP",initialScope,{conditional:"Summoning must actually result in current HP, and Osty must retain that HP."});
      }
      if(/\bOsty heals \d+ HP\b/i.test(effect))add("ostyCurrentHP","self",{conditional:"Osty must actually recover HP and retain it until the payoff."});
      if(/\bOsty deals \d+ damage\b/i.test(effect)||(/If Osty is alive/i.test(sentence)&&/\bhe deals \d+ damage/i.test(effect)))add("ostyAttack","self",{conditional:"Osty must be alive."+(card.id==="BONE_SHARDS"?" Bone Shards kills Osty after the attack; summon him again if a later effect needs him alive.":"")});
      if(/\bchannel(?:s)?\s+(?:\d+|X|Plasma|Lightning|Frost|Dark|Glass|a random)/i.test(effect)){
        add("channel");add("orb",initialScope,{conditional:"The Channeled Orb must remain in an Orb slot."});
        if(/\bchannel(?:s)?\s+(?:\d+\s+|X(?:\+1)?\s+)?Frost\b/i.test(effect))add("frost",initialScope,{conditional:"Frost must remain available."});
        if(/\bchannel(?:s)?\s+(?:\d+\s+|X(?:\+1)?\s+)?Lightning\b/i.test(effect))add("lightning");
        if(/\bchannel(?:s)?\s+(?:\d+\s+|X(?:\+1)?\s+)?Dark\b/i.test(effect))add("dark",initialScope,{conditional:"Dark must still be in an Orb slot."});
      }
      if(/\bevoke\s+(?:your|all of your|all|an Orb)/i.test(effect)){
        add("evoke","self",{conditional:"The player must have an Orb available."});
        add("evokeLightning","self",{conditional:"A Lightning Orb must be among those actually Evoked."});
      }
      // Apply effects have an actor and a shared enemy state; exclude explicit self-debuffs.
      if(/\b(?:apply|applies)\s+/i.test(effect)&&!/\bto yourself\b/i.test(effect)){
        const tail=effect.slice(effect.search(/\b(?:apply|applies)\s+/i));
        for(const [name,event,actor] of [["Poison","poison",null],["Doom","doom","applyDoom"],["Vulnerable","vulnerable","applyVulnerable"],["Weak","weak",null]]){
          if(new RegExp("\\b"+name+"\\b","i").test(tail)){
            const ostyActor=/\bOsty (?:deals|applies)\b/i.test(effect);
            const actorNote=ostyActor?" Osty must be alive.":"";
            add(event,"enemy",{conditional:"The same relevant enemy must receive the effect."+actorNote});
            // Osty is an explicit separate actor; don't infer the owner's application trigger without validation.
            if(!ostyActor){
              add("debuff",initialScope,{conditional:"The debuff must successfully apply to an enemy."});
              if(actor)add(actor,initialScope,{conditional:"The debuff must actually apply to an enemy."});
            }
            add("debuffed","enemy",{conditional:"The enemy must still have the applied debuff."+actorNote});
          }
        }
      }
      // Creation: only explicit new cards, not moving existing cards, transforming them, or gaining keywords.
      const creates=/\b(?:add|adds)\s+(?:\d+|X|a|an|that many|1 random|a copy)\b[^.]*?\b(?:into|to)\s+(?:your|their|ALL players|EVERYONE)/i.test(effect)&&!/\badd (?:Sly|Ethereal|Retain|Replay)\b/i.test(effect);
      let made=/\b(?:add|adds)\s+(?:\d+|X|a|an)\s+(?:Inky\s+)?(Souls?|Shivs?)\b/i.exec(effect);
      if(made){
        const kind=/soul/i.test(made[1])?"Soul":"Shiv";
        token(kind,initialScope,sentence,opts);
        // Only count the creator's own creation. Sending a token to an ally does not prove the ally created it.
        if(initialScope!=="ally"){add("create","self");if(kind==="Soul")add("createSoul","self");}
      }else if(creates&&!/\bfrom (?:your|their|the)\b/i.test(effect)){
        add("create",/^another player adds/i.test(effect)?"ally":"self");
      }
      if(/\b(?:add|adds)\s+(?:\d+|X|a|an)\s+(?:Dazed|Wounds?|Slimed|Burns?|Void|Status(?:es)?|Soot)\b/i.test(effect)){
        add("createStatus","self");add("create","self");
        add("drawStatus",initialScope,{conditional:"The created Status must later actually be drawn."});
      }
      if(/\btransform\b[^.]*\binto (?:a )?Soul\b/i.test(effect)){
        token("Soul","self",sentence,{...opts,conditional:[condition,"Transforming a card supplies a Soul, but is not assumed to be a creation trigger."].filter(Boolean).join(" ")});
      }
      // A direct Attack is a broad enabler; do not label non-attack damage or Osty's separate damage as player attack damage.
      if(card.type==="Attack"&&/(?:^|,\s*)deal\s+(?:\d+|X|damage\b)/i.test(effect)&&!/Osty deals/i.test(effect)){
        add("attackHit","self",{broad:true,conditional:"The attack must hit the relevant enemy."});
        add("attackDamage","self",{broad:true,conditional:"Attack damage must actually be dealt; Block may prevent it."});
      }
    }
    return {card,provides,needs};
  }

  // A configured party uses numbered player slots, not just character pools.
  // Known shared tokens require their usual character to be present and an actual source.
  const TOKEN_CLASS={SOUL:"necrobinder",SHIV:"silent",SOVEREIGN_BLADE:"regent",SWEEPING_GAZE:"necrobinder",MINION_STRIKE:"regent",MINION_DIVE_BOMB:"regent",MINION_SACRIFICE:"regent",FUEL:"defect",GIANT_ROCK:"ironclad"};
  const TEAM_TOKENS=new Set(["SOUL","SHIV","SOVEREIGN_BLADE"]);
  function normalizeParty(party){
    if(party===null||party===undefined)return null;
    if(!Array.isArray(party)||party.length<1||party.length>4||party.some(c=>!CLASSES.has(c)))throw new Error("Party must contain 1–4 valid character slots.");
    return party.slice();
  }
  function eligibleOwners(card,party){
    if(!party)return [];
    if(party.length===1&&isTeamCard(card))return [];
    const fixedClass=fixed(card),tokenClass=TOKEN_CLASS[card.id];
    if(tokenClass&&!party.includes(tokenClass))return [];
    return party.map((_,i)=>i).filter(i=>fixedClass?party[i]===fixedClass:
      tokenClass&&!(party.length>1&&TEAM_TOKENS.has(card.id))?party[i]===tokenClass:true);
  }
  function partyAssignments(cards,party,rules={}){
    if(!party||party.length<(rules.minPlayers||1))return [];
    const results=[],slots=cards.map(c=>eligibleOwners(c,party));
    function visit(tuple){
      if(tuple.length===cards.length){
        if((rules.same||[]).some(group=>group.some(i=>tuple[i]!==tuple[group[0]])))return;
        if((rules.distinct||[]).some(group=>new Set(group.map(i=>tuple[i])).size!==group.length))return;
        if(rules.spareActor&&new Set(tuple).size>=party.length)return;
        results.push(tuple);return;
      }
      for(const seat of slots[tuple.length])visit([...tuple,seat]);
    }
    visit([]);return results;
  }
  function assignmentMatches(assignments,a,b){return !assignments||assignments.some(x=>x[0]===a&&x[1]===b);}
  function groupAssignments(cards,links,party,kind,selectedId,selectedSeat=null){
    const slots=partyAssignments(cards,party);
    const pos=cards.findIndex(c=>c.id===selectedId);
    return slots.filter(x=>(selectedSeat===null||pos<0||x[pos]===selectedSeat)&&
      assignmentMatches(links[0].assignments,x[0],x[1])&&
      assignmentMatches(links[1].assignments,kind==="shared"?x[0]:x[1],x[2]));
  }
  // Two card ownership is solved explicitly, not inferred from shared words.
  function ownerModes(a,b,p,n,party=null){
    const fa=fixed(a), fb=fixed(b), sameOK=!fa||!fb||fa===fb, crossOK=!fa||!fb||fa!==fb;
    const combos=party?partyAssignments([a,b],party):null;
    const modes=[];
    function accept(mode,actor){
      let assignments;
      if(party){
        if(party.length<2&&(mode==="cross"||p.scope==="ally"||n.scope==="other"))return;
        assignments=combos.filter(([x,y])=>mode==="same"?x===y:x!==y);
        if(!assignments.length)return;
        // An ally-recipient required to be "other" to a different payoff owner needs a third seat.
        if(mode==="cross"&&p.scope==="ally"&&n.scope==="other"&&party.length<3)return;
      }else if((mode==="same"&&!sameOK)||(mode==="cross"&&!crossOK))return;
      if(!modes.some(m=>m.mode===mode))modes.push({mode,actor,...(assignments?{assignments}:{})});
    }
    if(p.scope==="enemy"||n.scope==="enemy"){
      if(p.scope==="enemy"&&n.scope==="enemy"){
        accept("same","Both effects refer to an enemy state; use the same relevant target.");
        accept("cross","Both players act on the same relevant enemy; its state is shared.");
      }
      return modes;
    }
    if(p.scope==="self"){
      if(n.scope==="self"||n.scope==="any")accept("same","The same player owns both cards and performs the event.");
      if(n.scope==="other"||n.scope==="any")accept("cross","The source card's owner is another player relative to the payoff owner.");
    }else if(p.scope==="ally"){
      if(n.scope==="self"||n.scope==="any")accept("cross","The payoff owner must receive the event (choose them when the effect is targeted).");
      if(n.scope==="other"||n.scope==="any")accept("same","One owner holds both cards, and a different player must receive and perform the event.");
      if(party&&party.length>=3&&n.scope==="other")accept("cross","A third player, different from both card owners, must receive and perform the event.");
      // Without a configured roster, a third-player recipient is not inferred.
    }else if(p.scope==="all"){
      if(n.scope==="self"||n.scope==="any"){
        accept("same","Both cards have one owner; the all-player effect includes that owner.");
        accept("cross","The all-player effect includes the payoff owner.");
      }
      if(n.scope==="other"||n.scope==="any"){
        accept("same","Both cards have one owner; a different player must receive and perform the event.");
        accept("cross","The source owner or another included player performs the required other-player event.");
      }
    }
    return modes;
  }
  // Consistency across an entire chain: same-owner links unify players; cross-owner links separate them.
  function feasibleChain(cards,modes,party=null){
    if(party)return partyAssignments(cards,party).some(tuple=>modes.every((mode,i)=>mode==="same"?tuple[i]===tuple[i+1]:tuple[i]!==tuple[i+1]));
    const parent=cards.map((_,i)=>i);
    function find(i){while(parent[i]!==i){i=parent[i];}return i;}
    for(let i=0;i<modes.length;i++)if(modes[i]==="same")parent[find(i+1)]=find(i);
    // Two cards of a fixed character can be held by the same owner even when that
    // owner appears at non-adjacent positions in the chain (A -> B -> A).
    const firstByClass=new Map();
    for(let i=0;i<cards.length;i++){
      const k=fixed(cards[i]);if(!k)continue;
      if(firstByClass.has(k))parent[find(i)]=find(firstByClass.get(k));else firstByClass.set(k,i);
    }
    const fixedByGroup=new Map();
    for(let i=0;i<cards.length;i++){
      const k=fixed(cards[i]),g=find(i);if(!k)continue;
      if(fixedByGroup.has(g)&&fixedByGroup.get(g)!==k)return false;
      fixedByGroup.set(g,k);
    }
    return modes.every((mode,i)=>mode!=="cross"||find(i)!==find(i+1));
  }
  function unique(arr){return [...new Set(arr.filter(Boolean))];}
  function modeLabel(mode){return mode==="same"?"Same owner":"Different owners";}
  // Ranking measures the specificity/strategic relevance of the interaction, not combat power.
  const NAMED_EVENTS=new Set(["createSoul","playSoul","soulExhaust","shivExhaust","shivSetup","forge","sovereignBlade","dark","frost","evokeLightning","applyDoom","applyVulnerable","ostyCurrentHP","maxOsty","ostyAttack","ostyCard","etherealExhaust","playEthereal","createStatus","drawStatus","defendCard","strikeCard"]);
  const GENERIC_EVENTS=new Set(["play","playAttack","playSkill","playPower","playCheap","expensivePlay","attackHit","attackDamage","energySpend"]);
  function rateLink(link){
    const {event,p,n,level}=link;
    if(level==="general"||GENERIC_EVENTS.has(event))return {priority:12+(n.scope==="other"?5:0),tier:"general",rankReason:"Ordinary card plays, attacks or resource spending can meet this trigger."};
    let priority=44, rankReason="A direct resource or event matches the responding effect.";
    if(n.targetCard){
      priority=95;rankReason="Targets the exact card required by the responding effect.";
    }else if(event==="starGain"&&n.evidence.startsWith("Listed Star cost")){
      priority=30;rankReason="Helps afford the card; this is resource support rather than a special interaction.";
    }else if(event==="exhaust"&&/keyword/i.test(p.evidence)){
      priority=46;rankReason="A card Exhausts itself through a common keyword; it contributes to general Exhaust-based payoffs.";
    }else if(event==="zeroAttack"&&p.evidence.startsWith("Listed Energy cost")){
      priority=54;rankReason="A listed zero-Energy Attack qualifies for the cost-specific modifier.";
    }else if(["debuffed","debuff"].includes(event)){
      priority=55;rankReason="An applicable debuff contributes to an effect that accepts several debuff types.";
    }else if(NAMED_EVENTS.has(event)){
      priority=77;rankReason="A named mechanic or narrowly defined card type matches the other card's effect.";
    }else if(["poison","doom","vulnerable","weak","debuffed","debuff","hpLoss","discard","exhaust","zeroAttack","lightning"].includes(event)){
      priority=67;rankReason="A specific state or deliberate action enables the payoff.";
    }else if(event==="draw"&&n.specific){
      priority=47;rankReason="Draws may include the required card, but the actual drawn card matters.";
    }else if(event==="blockState"||event==="strength"||event==="channel"){
      priority=54;rankReason="The payoff scales with an existing resource or a distinct Orb type.";
    }else if(event==="draw"||event==="block"||event==="create"){
      priority=49;rankReason="An explicit gain or creation feeds another card's trigger.";
    }
    if(n.specific&&!n.targetCard&&event!=="draw")priority+=5;
    if(p.requires.length){priority+=8;rankReason+=" This source has a linked trigger or prerequisite.";}
    if(!p.conditional&&!n.conditional)priority+=3;
    if(special(link.from))priority-=4;
    if(special(link.to))priority-=4;
    return {priority,tier:priority>=65?"standout":"situational",rankReason};
  }
  const compareLinks=(a,b)=>b.priority-a.priority||b.score-a.score||a.event.localeCompare(b.event);
  const compareEvidence=(a,b)=>b.score-a.score||b.priority-a.priority||a.event.localeCompare(b.event);
  function rankPair(pair,order="quality",links=pair.links){
    const sorted=[...links].sort(order==="evidence"?compareEvidence:compareLinks);
    if(!sorted.length)return null;
    const best=sorted[0], strongest=[...sorted].sort(compareLinks)[0];
    return {...pair,links:sorted,level:best.level,score:best.score,priority:strongest.priority,tier:strongest.tier,rankReason:strongest.rankReason,team:sorted.some(l=>l.team)};
  }
  function rateGroup(group){
    const priorities=group.links.map(l=>l.priority);
    const priority=Math.round((Math.min(...priorities)+Math.max(...priorities))/2)+(group.kind==="chain"?12:3);
    return {priority,tier:priority>=65?"standout":"situational",rankReason:group.kind==="chain"?"A middle effect explicitly depends on the first interaction, then supplies the next.":"One precise event can satisfy two independent payoffs."};
  }
  // Anti-synergies are separate, directed and conditional. They never turn a positive edge into a negative score.
  function buildConflicts(profiles,party=null){
    const conflicts=new Map(), byCard=new Map();
    function add(from,to,kind,category,blocking,affected,reason,condition,advice,scope="self",severity="restriction"){
      if(from.id===to.id)return;
      // The event/recipient belongs to the affected card (to); the restriction belongs to from.
      // Invert the positive matching helper to preserve the real recipient.
      for(const owner of ownerModes(to,from,{scope},{scope:"self"},party)){
        const mode=owner.mode,team=mode==="cross"||isTeamCard(from)||isTeamCard(to);
        const actor=scope==="all"?(mode==="same"?"The same player owns both cards; ":"")+"Only the restricting player's share of an all-player effect is affected.":mode==="same"?"The same player owns both cards.":"The restricting player must be the affected card's chosen recipient.";
        const key=[from.id,to.id,mode,kind].join("|");
        if(conflicts.has(key))continue;
        conflicts.set(key,{from,to,kind,category,blocking,affected,reason,condition,advice,mode,team,actor,severity,...(owner.assignments?{assignments:owner.assignments.map(([x,y])=>[y,x])}:{}),
          conditions:unique([condition,isTeamCard(from)?from.name+" is multiplayer-only.":"",isTeamCard(to)?to.name+" is multiplayer-only.":"",special(from)?"Obtain the restricting special card first.":"",special(to)?"Obtain the affected token or special card first.":""])});
      }
    }
    const directBlock=p=>p.event==="block"&&!/at the start|at the end|next turn|whenever|every time/i.test(p.evidence);
    const fact=(profile,event,predicate=()=>true)=>profile.provides.find(p=>p.event===event&&predicate(p));
    const need=(profile,event)=>profile.needs.find(n=>n.event===event);
    for(const source of profiles){
      const a=source.card;if(!playable(a))continue;
      const lines=sentences(a.description);
      const drawLock=lines.find(s=>/you cannot draw additional cards this turn/i.test(s));
      const blockLock=lines.find(s=>/you cannot gain Block from cards for \d+ turns/i.test(s));
      const ostyDeath=lines.find(s=>/\bOsty dies\b|if Osty is alive, he dies/i.test(s));
      const focusLoss=lines.find(s=>/(?:^|,\s*)lose \d+ Focus this turn/i.test(s));
      const costReduction=lines.find(s=>/ALL cards in your Hand are free to play this turn|Skills cost 0 \[E\]|reduce the cost of ALL cards in your Hand to 1|the next (?:Skill|Power|Attack|Ethereal card) you play costs 0 \[E\]|first \d+ cards you play each turn are free/i.test(s));
      const exhaustEffect=lines.find(s=>/exhaust your Hand|exhaust all non-Attack cards in your Hand|whenever you play a Skill, Exhaust it/i.test(s));
      const putIntoPile=lines.find(s=>/(?:\badd\b[^.]*\binto|\bput\b[^.]*\bon top of) your Draw Pile/i.test(s));
      if(![drawLock,blockLock,ostyDeath,focusLoss,costReduction,exhaustEffect,putIntoPile].some(Boolean))continue;
      for(const target of profiles){
        const b=target.card;if(!playable(b)||a.id===b.id)continue;
        if(drawLock){
          // A same-turn lock cannot suppress an explicitly deferred next-turn draw.
          const draw=fact(target,"draw",p=>!/\bnext turn\b|at the start of (?:your|the next) turn|at the start of each turn/i.test(p.evidence));
          const drawNeed=need(target,"draw")||need(target,"drawStatus");
          if(draw){
            add(a,b,"draw-lock","Additional draws blocked",drawLock,draw.evidence,
              "Additional draws for the restricted player fail while the restriction is active.",
              "The draw must happen after the restriction begins, within that player's turn. "+draw.conditional,
              "Resolve the extra draw first, or use it on a later turn.",draw.scope,/creation alone|actually play the Soul/i.test(draw.conditional)?"tradeoff":"restriction");
          }else if(drawNeed){
            const all=drawNeed.scope==="any";
            add(a,b,"draw-trigger","Draw payoff limited",drawLock,drawNeed.evidence,
              all?"The restricted player's missing draws cannot advance the shared threshold; other players' draws still count.":"Fewer successful draws can mean fewer triggers or a smaller payoff.",
              "The draw-dependent effect must overlap with the restriction; earlier successful draws still count where relevant.",
              "Trigger the draw effects before the restriction, or wait until another turn.",all?"all":"self","tradeoff");
          }
          if(b.id==="GRAND_FINALE")add(a,b,"empty-pile-draw","Emptying the draw pile",drawLock,b.description,
            "Preventing additional draws can make it harder to empty the draw pile for Grand Finale.",
            "Only a problem if cards remain in the owner's draw pile and further draws are needed.",
            "Empty the draw pile before enabling the draw restriction.","self","tradeoff");
        }
        if(blockLock){
          // Card-sourced immediate Block only. Powers, delayed effects, and Frost can have different source attribution.
          const block= ["Attack","Skill"].includes(b.type)?target.provides.find(directBlock):null;
          if(block)add(a,b,"block-lock","Card Block blocked",blockLock,block.evidence,
            "This direct card-supplied Block can be prevented during the restriction.",
            "The affected player must be receiving Block from this card while the restriction is active. "+block.conditional,
            "Gain the other Block before Panic Button, or wait for the restriction to expire.",block.scope);
          else if(b.id==="UNMOVABLE")add(a,b,"block-trigger","Card Block trigger limited",blockLock,b.description,
            "Preventing Block from cards can prevent the qualifying gain that Unmovable modifies.",
            "The restriction and Unmovable's first qualifying gain must overlap.",
            "Use qualifying Block before the restriction or after it expires.","self","tradeoff");
        }
        if(ostyDeath){
          const attack=fact(target,"ostyAttack"), hpNeed=need(target,"maxOsty")||need(target,"ostyCurrentHP");
          // A card explicitly summoning before its own attack can restore Osty; don't assume it needs a living Osty already.
          const summonBefore=/summon \d+[\s\S]*Osty deals/i.test(b.description);
          if((attack||hpNeed)&&!summonBefore)add(a,b,"osty-death","Osty unavailable",ostyDeath,attack?.evidence||hpNeed.evidence,
            "The owner's Osty is killed, so later Osty attacks or living-HP payoffs cannot rely on the previous Osty.",
            "The death must resolve before the affected effect, and Osty must not have been summoned again.",
            "Use the Osty attack or HP payoff first, then sacrifice him; resummon before using another.","self");
        }
        if(focusLoss){
          const orb=fact(target,"channel",p=>/\bchannel(?:s)?\s+(?:\d+\s+|X\s+)?(?:Frost|Lightning|Dark|Glass)\b/i.test(p.evidence));
          if(orb)add(a,b,"focus-loss","Orb effectiveness reduced",focusLoss,orb.evidence,
            "Lower Focus can reduce the effectiveness of Focus-sensitive Orbs. Dark's passive growth is affected, not already stored damage.",
            "The affected Orb must activate while the temporary Focus loss is in effect; Channeling itself is not weakened. Plasma is excluded.",
            "Resolve the relevant Orb effect before losing Focus, or let the temporary loss expire.","self","tradeoff");
          else {
            const evoke=fact(target,"evoke");
            if(evoke)add(a,b,"focus-loss","Orb effectiveness reduced",focusLoss,evoke.evidence,
              "An Evoked Focus-sensitive Orb may produce less Block or damage while Focus is reduced.",
              "The actual Evoked Orb must be Focus-sensitive and the reduction must still apply. Plasma and Dark's already stored damage are not assumed to be reduced.",
              "Evoke qualifying Orbs before losing Focus, or after the temporary loss expires.","self","tradeoff");
          }
        }
        if(costReduction){
          const spendNeed=need(target,"energySpend"), expensiveNeed=need(target,"expensivePlay");
          if(spendNeed||expensiveNeed)add(a,b,"energy-cost","Energy-spend payoff reduced",costReduction,(spendNeed||expensiveNeed).evidence,
            spendNeed?"A cheaper or free qualifying play spends less Energy, so it contributes less to the Energy-spent payoff.":"A qualifying card made cheaper may no longer meet the stated cost threshold.",
            spendNeed?"Only reduced costs for qualifying plays matter. Extra plays may offset the lost spending; this is not a net-power judgment.":"Only if the affected card would otherwise meet the threshold and the game checks its reduced cost; exact trigger semantics may need an in-game test.",
            "Spend the needed Energy or play a qualifying costly card before applying the discount, where possible.","self","tradeoff");
        }
        if(exhaustEffect){
          const retrieve=sentences(b.description).find(s=>/\b(?:put|play)\b[^.]*\bfrom your Discard Pile/i.test(s));
          const attacksOnly=retrieve&&/\bAttacks?\b/i.test(retrieve);
          const nonAttackOnly=/non-Attack/i.test(exhaustEffect)||/play a Skill/i.test(exhaustEffect);
          if(retrieve&&!(attacksOnly&&nonAttackOnly))add(a,b,"exhaust-retrieval","Discard-pile retrieval lost",exhaustEffect,retrieve,
            "An Exhausted card is not in the Discard Pile for this retrieval effect.",
            "The actual card you intended to retrieve must be one of the cards Exhausted by this effect. Other eligible cards may still be retrieved.",
            "Retrieve and use the intended card before Exhausting it, or choose another target.","self","tradeoff");
        }
        if(putIntoPile&&b.id==="GRAND_FINALE")add(a,b,"fill-draw-pile","Draw pile must be empty",putIntoPile,b.description,
          "If this effect leaves a card in the draw pile, Grand Finale cannot be played until it is empty again.",
          "The added or returned card must still be in the owner's draw pile when Grand Finale is attempted.",
          "Play Grand Finale before refilling the pile, or empty the pile again.","self");
      }
    }
    const values=[...conflicts.values()];
    const sort=(a,b)=>(a.severity==="restriction"?0:1)-(b.severity==="restriction"?0:1)||a.category.localeCompare(b.category)||a.from.name.localeCompare(b.from.name)||a.to.name.localeCompare(b.to.name)||a.mode.localeCompare(b.mode);
    for(const c of values){for(const id of [c.from.id,c.to.id]){if(!byCard.has(id))byCard.set(id,[]);byCard.get(id).push(c);}}
    for(const list of byCard.values())list.sort(sort);
    return {conflicts:values,findConflicts:id=>byCard.get(id)||[]};
  }
  // Spire Archive's cost upgrade is a replacement cost; other numeric fields are deltas.
  // Never fabricate a changed effect: use explicit upgraded text first, then validated
  // template substitutions or unambiguous existing numeric fields. Report unresolved deltas.
  const hasUpgrade=c=>!!(c?.upgrade&&typeof c.upgrade==="object"&&!Array.isArray(c.upgrade)&&Object.keys(c.upgrade).length);
  const reEscape=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  function upgradeCard(card){
    if(!hasUpgrade(card))return null;
    const u=card.upgrade, original=String(card.description||""), vars={...(card.vars||{})};
    const deltas=Object.entries(u).filter(([k,v])=>typeof v==="number"&&!["cost","star_cost"].includes(k));
    const resolved=new Set(), changes=[], unresolved=[];
    const upgraded={...card,name:(card.name||card.id).replace(/\+$/,"")+"+",isUpgraded:true,baseName:card.name,vars,
      keywords:[...new Set([...(card.keywords||[]).filter(k=>!(Array.isArray(u.remove_keywords)&&u.remove_keywords.includes(k))),...(Array.isArray(u.add_keywords)?u.add_keywords:[])])]};
    // Costs are absolute values, including zero. The data uses -1 for X.
    for(const k of ["cost","star_cost"])if(Object.hasOwn(u,k)){
      if((typeof u[k]==="number"&&Number.isInteger(u[k])&&u[k]>=-1)||u[k]==="X"){
        upgraded[k]=u[k];if(u[k]!==card[k])changes.push({key:k,from:card[k],to:u[k]});
      }else unresolved.push(k);
    }
    if(Array.isArray(u.add_keywords))for(const k of u.add_keywords)if(!(card.keywords||[]).includes(k))changes.push({key:"add_keyword",to:k});
    if(Array.isArray(u.remove_keywords))for(const k of u.remove_keywords)if((card.keywords||[]).includes(k))changes.push({key:"remove_keyword",from:k});
    const variableFor=k=>{
      const candidates=[k,"power_"+k,k+"_var",...(k==="stars"?["stars_var"]:[])];
      return candidates.find(v=>typeof vars[v]==="number");
    };
    const specs=deltas.map(([key,delta])=>({key,delta,varKey:variableFor(key)})).map(d=>({...d,before:d.varKey?vars[d.varKey]:null,after:d.varKey?vars[d.varKey]+d.delta:null}));
    for(const d of specs)if(d.varKey)vars[d.varKey]=d.after;
    let result=original, textSource="base text with numeric deltas";
    if(typeof u.description==="string"&&u.description.trim()){
      result=u.description;textSource="supplied upgraded description";
      for(const d of specs)resolved.add(d.key);
    }else if(typeof card.description_template==="string"){
      // Align the template to the *actual* base text. Preserve every matched
      // literal/icon and non-upgraded placeholder exactly as displayed.
      const t=card.description_template, tokens=[...t.matchAll(/\{([^{}]+)\}/g)];
      if(tokens.length){
        let at=0,pattern="^";
        for(const token of tokens){pattern+=reEscape(t.slice(at,token.index))+"([\\s\\S]+?)";at=token.index+token[0].length;}
        pattern+=reEscape(t.slice(at))+"$";
        const m=original.match(new RegExp(pattern));
        if(m){
          let out="",last=0;
          for(let i=0;i<tokens.length;i++){
            const token=tokens[i],capture=m[i+1],spec=specs.find(d=>d.varKey===token[1]);
            let replacement=capture;
            if(spec&&spec.before!==null&&spec.after>=0){
              if(capture===String(spec.before)){replacement=String(spec.after);resolved.add(spec.key);}
              else for(const symbol of ["[E]","[S]"])if(spec.before>0&&capture===symbol.repeat(spec.before)&&Number.isInteger(spec.after)&&spec.after<=20){replacement=symbol.repeat(spec.after);resolved.add(spec.key);}
            }
            out+=t.slice(last,token.index)+replacement;last=token.index+token[0].length;
          }
          result=out+t.slice(last);textSource="validated description template";
        }
      }
    }
    if(typeof u.description!=="string"||!u.description.trim()){
      // A missing template is common for simple resource/scaling effects. Only
      // replace a value after confirming the old value and precise text context.
      const replacements=[];
      const resource=(s,icon)=>{
        if(!Number.isInteger(s.before)||s.before<1||!Number.isInteger(s.after)||s.after<1||s.after>20)return [];
        const p=icon==="[E]"?/(?:\[E\])+/g:/(?:\[S\])+/g;
        const hits=[...result.matchAll(p)].filter(m=>{
          if(m[0]!==icon.repeat(s.before))return false;
          const clause=result.slice(0,m.index).split(/[.!?]/).pop();
          return /\bgain(?:s)?\b[^.!?]*$/i.test(clause)&&!/\bcosts?\b|\bspend\b/i.test(clause.slice(clause.search(/\bgain(?:s)?\b/i)));
        });
        // Cost icons may coexist with gain icons; only a unique matching value is accepted.
        return hits.length===1?[{start:hits[0].index,end:hits[0].index+hits[0][0].length,value:icon.repeat(s.after)}]:[];
      };
      const numeric=(s,pattern,all=false)=>{
        const hits=[...result.matchAll(pattern)].filter(m=>m[1]===String(s.before));
        if(!hits.length||(!all&&hits.length!==1))return [];
        return hits.map(m=>{const start=m.index+m[0].indexOf(m[1]);return {start,end:start+m[1].length,value:String(s.after)};});
      };
      function contextual(s){
        const key=s.key;
        if(key==="energy")return resource(s,"[E]");
        if(key==="stars"||key==="stars_per_turn"||key==="star_next_turn")return resource(s,"[S]");
        const map={
          damage:/\b(?:deal|deals) (\d+) damage\b/gi,
          osty_damage:/\bOsty deals (\d+) damage\b/gi,
          extra_damage:/\b(?:deal|deals) (\d+) (?:additional|extra|less) damage\b/gi,
          block:/\b(?:gain|gains) (\d+) Block\b/gi,
          cards:/\b(?:draw|draws) (\d+) cards?\b/gi,
          forge:/\bForge (\d+)\b/gi,
          summon:/\bSummon (\d+)\b/gi,
          strength:/\b(?:gain|gains|lose|loses) (\d+) Strength\b/gi,
          increase:/\bpermanently increase this card's (?:Block|damage) by (\d+)\b/gi,
          calculation_base:card.id==="BEAT_INTO_SHAPE"?/\bForge (\d+)\b/gi:card.id==="NO_ESCAPE"?/\bApply (\d+) Doom\b/gi:/\b(?:deal|deals|gain|gains) (\d+) (?:damage|Block)\b/gi,
          calculation_extra:card.id==="BEAT_INTO_SHAPE"?/\bForges an additional (\d+)\b/gi:/\b(?:gain|gains) (\d+) (?:additional Block|Focus this turn)\b/gi,
          danse_macabre:/\bgain (\d+) Block\b/gi
        };
        if(map[key]){
          const found=numeric(s,map[key],key==="calculation_base"&&card.id==="NO_ESCAPE");
          if(found.length)return found;
        }
        // No validated text context: keep the base value and report the delta.
        return [];
      }
      for(const s of specs){
        if(resolved.has(s.key)||s.before===null||!Number.isFinite(s.after)||s.after<0)continue;
        const hits=contextual(s);
        if(hits.length&&hits.every(h=>!replacements.some(r=>h.start<r.end&&r.start<h.end))){
          replacements.push(...hits);resolved.add(s.key);
        }
      }
      for(const r of replacements.sort((a,b)=>b.start-a.start))result=result.slice(0,r.start)+r.value+result.slice(r.end);
      if(replacements.length&&textSource!=="validated description template")textSource="validated numeric fields";
    }
    for(const s of specs){
      if(!resolved.has(s.key))unresolved.push(s.key);
      changes.push({key:s.key,delta:s.delta,from:s.before,to:s.after,resolved:resolved.has(s.key)});
    }
    for(const k of Object.keys(u))if(!["cost","star_cost","description","add_keywords","remove_keywords"].includes(k)&&typeof u[k]!=="number")unresolved.push(k);
    upgraded.description=result;
    upgraded.upgradeDetails={textSource,changes,unresolved:[...new Set(unresolved)],descriptionChanged:result!==original};
    return upgraded;
  }
  function versionedCards(cards,{selectedId=null,selectedUpgraded=false,otherUpgraded=false}={}){
    return cards.map(c=>(c.id===selectedId?selectedUpgraded:otherUpgraded)?upgradeCard(c)||c:c);
  }
  // Compare event relationships, not strings or numeric values, so a larger
  // number in the same effect isn't misrepresented as an entirely new synergy.
  function interactionKey(link){return [link.from.id,link.to.id,link.mode,link.event,link.p.scope,link.n.scope,link.p.targetCard||"",link.n.targetCard||"",link.p.targetType||"",link.n.targetType||""].join("|");}
  function conflictKey(c){return [c.from.id,c.to.id,c.mode,c.kind].join("|");}
  function compareVersions(base,current,id,seat=null){
    const valid=(cards,owners)=>seat===null||owners?.some(a=>a[cards.findIndex(c=>c.id===id)]===seat);
    const get=g=>{
      const links=new Map(),conflicts=new Map();
      for(const p of g.find(id))for(const l of p.links)if(valid([l.from,l.to],l.assignments))links.set(interactionKey(l),l);
      for(const c of g.findConflicts(id))if(valid([c.from,c.to],c.assignments))conflicts.set(conflictKey(c),c);
      return {links,conflicts};
    };
    const a=get(base),b=get(current);
    const only=(x,y)=>[...x].filter(([k])=>!y.has(k)).map(([,v])=>v);
    return {added:only(b.links,a.links),removed:only(a.links,b.links),addedConflicts:only(b.conflicts,a.conflicts),removedConflicts:only(a.conflicts,b.conflicts)};
  }

  function build(cards,options={}){
    const party=normalizeParty(options.party);
    const selectedCards=party?cards.filter(c=>eligibleOwners(c,party).length):cards;
    const profiles=selectedCards.map(compile), cardById=new Map(cards.map(c=>[c.id,c]));
    const providers=new Map(), consumers=new Map(), outgoing=new Map(), incoming=new Map();
    const put=(map,key,item)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(item);};
    for(const {card,provides,needs} of profiles){
      for(const p of provides)put(providers,p.event,{card,p});
      for(const n of needs)put(consumers,n.event,{card,n});
    }
    const groups=new Map();
    for(const [event,items] of providers){
      for(const {card:a,p} of items)for(const {card:b,n} of consumers.get(event)||[]){
        if(a.id===b.id)continue;
        if(n.targetCard&&p.targetCard&&n.targetCard!==p.targetCard)continue;
        if(n.targetType&&p.targetType&&(p.targetType==="non-Attack"?n.targetType==="Attack":p.targetType!==n.targetType))continue;
        for(const owner of ownerModes(a,b,p,n,party)){
          const broad=p.broad||n.broad;
          const conditional=!!(p.conditional||n.conditional);
          const level=broad?"general":conditional?"conditional":"specific";
          const score=(broad?0:40)+(n.specific?15:0)+(conditional?0:10)+(p.requires.length?3:0);
          const team=owner.mode==="cross"||p.scope==="ally"||n.scope==="other"||isTeamCard(a)||isTeamCard(b);
          const link={from:a,to:b,event,p,n,mode:owner.mode,actor:owner.actor,team,level,score,...(owner.assignments?{assignments:owner.assignments}:{}),
            conditions:unique([p.conditional,n.conditional,isTeamCard(a)?a.name+" is multiplayer-only.":"",isTeamCard(b)?b.name+" is multiplayer-only.":"",special(a)?"Obtain the source token or special card first.":"",special(b)?"Obtain the payoff token or special card first.":""])};
          Object.assign(link,rateLink(link));
          const pair=a.id+"|"+b.id+"|"+owner.mode;
          if(!groups.has(pair))groups.set(pair,{from:a,to:b,mode:owner.mode,team,links:[]});
          groups.get(pair).links.push(link);
        }
      }
    }
    const pairs=[...groups.values()].map(pair=>{
      const byEvent=new Map();
      for(const l of pair.links){
        const k=l.event+"|"+l.n.key+"|"+l.p.requires.join(",")+(party?"|"+l.p.scope:"");
        if(!byEvent.has(k)||compareLinks(l,byEvent.get(k))<0)byEvent.set(k,l);
      }
      Object.assign(pair,rankPair(pair,"quality",[...byEvent.values()]));
      put(outgoing,pair.from.id,pair);put(incoming,pair.to.id,pair);
      return pair;
    });
    const sort=(a,b)=>b.priority-a.priority||b.score-a.score||a.from.name.localeCompare(b.from.name)||a.to.name.localeCompare(b.to.name)||a.mode.localeCompare(b.mode);
    for(const v of outgoing.values())v.sort(sort);
    for(const v of incoming.values())v.sort(sort);

    function find(id){
      return [...(outgoing.get(id)||[]),...(incoming.get(id)||[])].sort(sort);
    }
    function chains(id,selectedSeat=null){
      // Require causal continuity: the middle card's output must explicitly depend on the first link's trigger.
      // Broad attack/card-play matches are excluded from chains to avoid floods of trivial combinations.
      const results=new Map();
      const touching=new Set([id]);
      for(const p of outgoing.get(id)||[])touching.add(p.to.id);
      for(const p of incoming.get(id)||[])touching.add(p.from.id);
      for(const middle of touching){
        for(const first of incoming.get(middle)||[])for(const next of outgoing.get(middle)||[]){
          if(first.from.id===next.to.id||![first.from.id,middle,next.to.id].includes(id))continue;
          if(!feasibleChain([first.from,first.to,next.to],[first.mode,next.mode],party))continue;
          for(const a of first.links)for(const b of next.links){
            if(a.level==="general"||b.level==="general"||!b.p.requires.includes(a.n.key))continue;
            const key=[first.from.id,middle,next.to.id,first.mode,next.mode].join("|");
            const score=a.score+b.score;
            const candidate={kind:"chain",cards:[first.from,first.to,next.to],links:[a,b],modes:[first.mode,next.mode],team:a.team||b.team,score};
            if(party){
              candidate.assignments=groupAssignments(candidate.cards,candidate.links,party,"chain",id,selectedSeat);
              if(!candidate.assignments.length)continue;
            }
            Object.assign(candidate,rateGroup(candidate));
            if(!results.has(key)||results.get(key).priority<candidate.priority)results.set(key,candidate);
          }
        }
      }
      // Common-event groups: one precise supplier can feed two different payoff cards.
      // Restrict to a single self-owned event or shared enemy state; targeted ally events
      // could require two different recipients and therefore are not combined.
      for(const source of touching){
        const list=outgoing.get(source)||[];
        for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
          const first=list[i],second=list[j];
          if(first.to.id===second.to.id||![source,first.to.id,second.to.id].includes(id))continue;
          if(!feasibleChain([first.to,first.from,second.to],[first.mode,second.mode],party))continue;
          for(const a of first.links)for(const b of second.links){
            if(a.level==="general"||b.level==="general"||a.p.key!==b.p.key||!["self","enemy"].includes(a.p.scope))continue;
            if((a.n.targetCard&&b.n.targetCard&&a.n.targetCard!==b.n.targetCard)||(a.n.specific&&b.n.specific))continue;
            if(a.event==="starGain"&&a.n.evidence.startsWith("Listed Star cost")&&b.n.evidence.startsWith("Listed Star cost"))continue;
            const key=["shared",source,...[first.to.id+"|"+first.mode,second.to.id+"|"+second.mode].sort()].join("|");
            const score=a.score+b.score;
            const candidate={kind:"shared",cards:[first.from,first.to,second.to],links:[a,b],modes:[first.mode,second.mode],team:a.team||b.team,score};
            if(party){
              candidate.assignments=groupAssignments(candidate.cards,candidate.links,party,"shared",id,selectedSeat);
              if(!candidate.assignments.length)continue;
            }
            Object.assign(candidate,rateGroup(candidate));
            if(!results.has(key)||results.get(key).priority<candidate.priority)results.set(key,candidate);
          }
        }
      }
      return [...results.values()].sort((a,b)=>b.priority-a.priority||b.score-a.score||a.cards.map(c=>c.name).join("|").localeCompare(b.cards.map(c=>c.name).join("|")));
    }
    const anti=buildConflicts(profiles,party);
    return {party,profiles,cardById,pairs,find,chains,...anti,stats:{eligibleCards:selectedCards.length,conflicts:anti.conflicts.length,cards:cards.length,classified:profiles.filter(x=>x.provides.length||x.needs.length).length,triggerCards:profiles.filter(x=>x.needs.length).length,pairs:pairs.length,rules:DEMAND_RULES.length}};
  }
  const api={build,compile,hasUpgrade,upgradeCard,versionedCards,compareVersions,interactionKey,conflictKey,EVENTS,modeLabel,ownerModes,feasibleChain,isTeamCard,rankPair,rateLink,rateGroup,buildConflicts,eligibleOwners,partyAssignments,groupAssignments,normalizeParty};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.STS2SynergyEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this);

