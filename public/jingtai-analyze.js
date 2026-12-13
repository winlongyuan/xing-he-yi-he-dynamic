/**
 * 第七、八章《静态与动态》《抽象与具体》分析核心（浏览器与 Node 共用，UMD 形式）
 * 浏览器：<script src="./jingtai-analyze.js"></script> 后使用 window.JingtaiAnalyze
 * Node：const J = require('./public/jingtai-analyze.js')
 *
 * 八项指标口径（设计方案第 2 节，严格执行；判定为词表 + 词缀规则的“近似口径”，
 * 课堂上由学生人工复核，拿不准处在页面上明说）：
 * 1. 名词占比 = 英文名词数 ÷ 英文总词数 × 100（教材参照：科技英语 44%，一般文本 28%）
 * 2. 动词密度 = 英文动词数 ÷ 英文句子数（另报动词占比；教材参照：强名词化下动词
 *    频率仅为一般英语的 1/2–1/3，Gramley & Patzold 1992）
 * 3. 介词密度 = 英文介词数 ÷ 英文总词数 × 100；九介词占比 = 九个介词
 *    （with, to, from, at, in, of, by, for, on）÷ 介词总数 × 100（教材参照：九成以上）
 * 4. 弱化动词占比 = 弱式动词 ÷ 动词总数 × 100。弱式动词表：be 各形式、have、become、
 *    grow、feel、go、come、get、do、make、take（empty verb 用法，教材 §五）。
 * 5. 中文动词密度 = 中文动词数 ÷ 中文句子数（常用动词词表贪婪匹配，另计动词
 *    重叠式 AA / A一A / A了A / A了一A / A着A着 / AABB / ABAB / ABAC 的出现次数）
 * 6. 抽象名词占比 = 带抽象词缀的名词 ÷ 名词总数 × 100。抽象词缀：-ness / -tion /
 *    -sion / -ity / -ism / -ence / -ance / -ment / -ship / -hood / -acy / -tude /
 *    -ure / -age / -dom / -ery / -ics 及作名词用的 -ing（教材第八章虚化词缀表）。
 * 7. 化虚/化实分布：按语料标注 direction 计数（化虚为实 huaxu / 化实为虚 huashi /
 *    未标注），并报第八章中文具体化四手段（动词取代/范畴词/具体阐释/形象词语）分布。
 * 8. 范畴词使用率 = 含范畴词的中文句（组）÷ 中文句（组）总数 × 100。范畴词表：
 *    性/化/度/品/主义类词尾 + 问题/情况/工作/态度/局面等范畴词。
 *
 * 英文词性判定顺序：介词 → 限定词/代词/连词 → 情态与弱式动词 → 副词（-ly 等）→
 * 抽象词缀名词 → 施事者名词（-er/-or/-ist/-ian，教材 §二，单列计数）→ 动词词表
 * （含不规则形式）→ 名词词表 → 形容词词表/词缀 → -ing/-ed 按上下文 → 大写专名 →
 * 未知内容词默认名词。名词/动词同形词（work, study, change 等）按上下文判定：
 * 前为限定词/形容词/介词判名词，前为代词/情态动词/to 判动词。
 * to 后跟动词原形时是不定式标记，不计介词。连字符复合词计 1 词。
 * 英文按 . ! ? 切句（保护 U.S. / e.g. / i.e. 等缩写句点）；无句末标点的标题式
 * 短语在按组统计时自成一句。空文本返回全 0；数值保留两位小数（round2）。
 *
 * 实测参照（test/ch7.mjs 复核，201 组语料按组聚合，英文含对照说法全文）：
 * 英文 3053 词 / 251 句：名词 907（名词占比 29.71%）、动词 642（动词密度 2.56 词/句，
 * 动词占比 21.03%）、介词 410（介词密度 13.43%）、九介词 350（九介词占比 85.37%）、
 * 弱化动词 247（弱化动词占比 38.47%）、抽象名词 207（抽象名词占比 22.82%）、
 * 施事者名词 54。第七章名词占比 29.8%、抽象名词占比 20.5%；第八章名词占比 29.61%、
 * 抽象名词占比 25.41%、九介词占比 87.2%。
 * 中文 3927 字 / 241 句：动词 695（中文动词密度 2.88 个/句；第七章 3.4、第八章 2.41）、
 * 动词重叠式 3 处、范畴词 49 个、含范畴词组 39/197（范畴词使用率 19.8%；
 * 第八章 28/96=29.17%）。化虚为实 62 组、化实为虚 14 组、未标注 125 组。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.JingtaiAnalyze = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ---------- 英文词表 ---------- */

  var NINE_PREP = { with: 1, to: 1, from: 1, at: 1, in: 1, of: 1, by: 1, for: 1, on: 1 };
  var PREPOSITIONS = {};
  ('about above across after against along among amongst around as at before behind below beneath beside between beyond by ' +
   'concerning considering despite down during except for from in inside into like near of off on onto out outside over past per ' +
   'regarding round since through throughout to toward towards under until upon via with within without according owing due ' +
   'instead apart aside ahead aboard amid anti unlike versus plus minus').split(' ').forEach(function (w) { PREPOSITIONS[w] = 1; });

  var DETERMINERS = {};
  ('the a an this that these those my your his her its our their some any no each every either neither another all both ' +
   'many much few several certain such what whatever whichever whose').split(' ').forEach(function (w) { DETERMINERS[w] = 1; });

  var PRONOUNS = {};
  ('i you he she it we they me him us them who whom which one ones someone somebody something anyone anybody anything ' +
   'everyone everybody everything no-one nobody nothing myself yourself himself herself itself ourselves themselves ' +
   'mine yours hers ours theirs there here').split(' ').forEach(function (w) { PRONOUNS[w] = 1; });

  var CONJUNCTIONS = {};
  ('and or but nor yet so although though because if when while whereas unless than whether both either neither ' +
   'however therefore moreover furthermore nevertheless meanwhile instead otherwise besides finally firstly secondly').split(' ')
    .forEach(function (w) { CONJUNCTIONS[w] = 1; });

  var MODALS = { will: 1, would: 1, shall: 1, should: 1, can: 1, could: 1, may: 1, might: 1, must: 1, ought: 1 };

  // 弱式动词（教材第七章 §五：be 为最弱，have/become/grow/feel/go/come/get/do，
  // 设计方案另加 empty verb make/take）
  var WEAK_VERBS = {};
  ('am is are was were be been being have has had having become becomes became becoming grow grows grew grown growing ' +
   'feel feels felt feeling go goes went gone going come comes came coming get gets got gotten getting ' +
   'do does did done doing make makes made making take takes took taken taking').split(' ')
    .forEach(function (w) { WEAK_VERBS[w] = 1; });

  var ADVERBS = {};
  ('very quite rather too also just only even still already always never often sometimes usually generally frequently ' +
   'recently finally badly well now then here there today yesterday tomorrow soon later early late together alone ' +
   'perhaps maybe probably certainly really actually indeed however therefore thus hence instead otherwise besides ' +
   'meanwhile moreover furthermore nevertheless not no yes away back out up down off over again further once twice ' +
   'almost nearly hardly scarcely merely simply truly fully highly widely commonly especially particularly mainly ' +
   'mostly largely partly wholly entirely completely totally extremely uncommonly extremely speedily quickly carefully').split(' ')
    .forEach(function (w) { ADVERBS[w] = 1; });
  // -ly 结尾但不是副词
  var LY_NOT_ADV = { family: 1, apply: 1, reply: 1, supply: 1, july: 1, only: 1, early: 1, likely: 1, friendly: 1,
    lively: 1, lonely: 1, lovely: 1, silly: 1, ugly: 1, holy: 1, daily: 1, weekly: 1, monthly: 1, yearly: 1,
    ally: 1, belly: 1, butterfly: 1, fly: 1, assembly: 1, monopoly: 1 };

  // 动词原形词表（常用动词 + 学术/教材常见动词）
  var VERB_BASE = {};
  ('abuse accept achieve acquire act add address admire admit adopt advance advise affect afford agree aim allow announce ' +
   'answer appear apply appoint approach argue arise arrange arrive ask assume assure attach attack attempt attend attract ' +
   'avoid awake bear beat become begin behave believe belong bend benefit beside bet bind bite blame bleed bless blow ' +
   'board boil borrow bother bounce bow break breathe breed bring broadcast build burn burst bury buy calculate call calm ' +
   'cancel carry catch cause cease celebrate challenge change charge chase check choose circulate cite claim classify ' +
   'clean clear climb close collect combine come command comment commit communicate compare compete complain complete ' +
   'compose comprise compute concentrate concern conclude condemn conduct confess confine confirm conflict confuse connect ' +
   'consent consist constitute construct consult consume contain continue contract contrast contribute control convert ' +
   'convince cook cool cope copy correct cost count cover crack crash create credit criticize cross cry cure cut damage ' +
   'dance dare deal debate decide declare decline decorate decrease defeat defend define delay deliver demand demonstrate ' +
   'deny depend deposit derive describe deserve design desire destroy detect determine develop devote die differ dig ' +
   'direct disagree disappear discover discuss dismiss display distinguish distribute divide do document dominate doubt ' +
   'drag drain draw dream dress drift drill drink drive drop dry earn eat edit educate elect eliminate emerge emphasize ' +
   'employ enable encounter encourage end engage enhance enjoy enlarge ensure enter entertain equip escape establish ' +
   'estimate evaluate examine exceed exchange excite excuse execute exercise exist expand expect explain explode export ' +
   'expose express extend face fail fall fancy fare fear feed feel fetch fight figure file fill film find finish fire ' +
   'fit fix flee float flood flow fly focus follow forbid force forecast forget forgive form formulate forward found ' +
   'frame freeze frighten fulfil fulfill function gain gather gaze generate get give glance go govern grab graduate ' +
   'grant grasp greet grind grip grow guarantee guard guess guide happen harm harvest hate have heal hear heat help ' +
   'hesitate hide highlight hit hold hope hunt hurry hurt identify ignore illustrate imagine implement imply import ' +
   'impose impress improve include increase indicate induce infect influence inform initiate injure inquire insert ' +
   'insist inspect inspire install instruct insure intend interact interest interfere interpret interrupt introduce ' +
   'invent invest investigate invite involve issue join judge jump keep kick kill kiss knock know label lack land last ' +
   'laugh launch lay lead lean learn leave lecture lend let lie lift light like limit link list listen live load loan ' +
   'locate lock look lose love lower maintain make manage manufacture march mark marry match matter mean measure meet ' +
   'melt mention merge miss mistake mix modify monitor move multiply name need neglect negotiate note notice obey ' +
   'object observe obtain occur offend offer omit open operate oppose order organize originate overcome owe own pack ' +
   'paint park participate pass pat pay perform permit persuade photograph pick picture pile place plan play please ' +
   'plot point polish pollute ponder possess postpone pour practise practice praise predict prefer prepare present ' +
   'preserve press pretend prevent print proceed produce profess profit program progress prohibit project promise promote ' +
   'prompt pronounce propose protect protest prove provide publish pull punish purchase pursue push put qualify ' +
   'question quit quote raise range reach react read realise realize recall receive recognise recognize recommend record ' +
   'recover reduce refer reflect reform refuse regard register regret regulate reinforce reject relate relax release ' +
   'rely remain remark remember remind remove render renew rent repair repeat replace reply report represent reproduce ' +
   'request require rescue research resemble reserve resign resist resolve resort respect respond restore restrict ' +
   'result retain retire return reveal review reward ride ring rise risk rob rock roll rub ruin rule run rush satisfy ' +
   'save say scale scan scare scatter schedule scheme score scratch scream search seat secure see seek seem seize select ' +
   'sell send sense separate serve set settle sew shake share shed shine ship shock shoot shop shout show shrink shut ' +
   'sign signal signify sing sink sit sleep slice slide slip slow smell smile smoke snap solve sort sound sow spare ' +
   'speak specify spell spend spill spin split spoil sponsor spot spread spring stand stare start state stay steal ' +
   'stem step stick stimulate stir stop store straighten strain strengthen stress stretch strike strip strive struggle ' +
   'study submit succeed suffer suggest suit summarize supply support suppose surprise surround survey survive suspect ' +
   'sustain swallow swear sweep swim swing symbolize sympathize take talk tap taste teach tear tell tend test thank ' +
   'thieve think threaten throw tie tighten till tolerate touch tour trace track trade train transfer transform translate ' +
   'transmit transport travel treat tremble trigger trim trip trouble trust try tune turn twist type undergo understand ' +
   'undertake undo unite unlock update upgrade urge use utilise utilize utter vary venture verify view violate visit ' +
   'voice vote wage wait wake walk wander want warn wash waste watch water wave wear weave weigh welcome whisper win ' +
   'wink wipe wish withdraw witness wonder work worry worship wrap write yield absorb accelerate accompany accomplish ' +
   'account accuse adapt adjust administer admit advocate allocate alter analyse analyze anticipate apologize appeal ' +
   'appreciate appropriate approve arise arouse articulate assert assess assign assist associate assure attain attribute ' +
   'authorize await balance ban bargain base battle beg behave behold betray bewilder bid blame blast blend bless blind ' +
   'block bloom blossom blur boast bolt bond boost border bore bounce bound brace brag brand breach breed bribe bridge ' +
   'broaden browse bruise brush bubble budget buffer bulk bump bundle burden burn bury bust calculate calibrate campaign ' +
   'capture cater caution cease certify chalk champion chant characterize charge charter cheat cheer cherish chew chill ' +
   'chop circulate civilize claim clarify clash classify claw cleanse clear click climax cling clip cloak clog clone ' +
   'cluster clutch coach coast code collapse collide colonize combat commence comment commercialize commission commit ' +
   'communicate commute compel compensate compile complement complicate comply compose compound comprehend compromise ' +
   'conceal concede conceive concentrate conceptualize concern conclude condense confer confess confide confine confirm ' +
   'conform confront congratulate conquer consent conserve consider consist consolidate constitute constrain construct ' +
   'consult consume contemplate contend contest contract contradict contrast contribute convene convert convey convict ' +
   'convince cooperate coordinate cope correspond corrupt counsel count counter couple court cover crack cradle craft ' +
   'crash crave crawl create credit creep cripple criticize crop cross crouch crowd crown crush crystallize cultivate ' +
   'curb cure curl curse cushion customize cut cycle damage dampen dare darken dash date dawn dazzle debate decay deceive ' +
   'decide decipher declare decline decode decorate decrease dedicate deduce deem deepen defeat defend defer define ' +
   'deflect delegate delete delight deliver demand demolish demonstrate denote depart depend depict deploy deposit deprive ' +
   'derive descend describe desert deserve design designate desire despair despise destroy detach detect deteriorate ' +
   'determine detest develop devise devote diagnose diagram dial dictate differ differentiate diffuse dig digest ' +
   'diminish dine dip direct disable disagree disappear disapprove discharge discipline disclose discount discourage ' +
   'discover discriminate discuss disgust dismiss disobey dispatch disperse displace display dispose dispute disregard ' +
   'disrupt dissolve distance distinguish distort distract distribute disturb ditch dive divert divide divorce document ' +
   'dominate donate doom dose double doubt download draft drag drain dramatize draw dread dream dress drift drill drink ' +
   'drip drive drop drown drum dry duck dump duplicate dust dwell earn ease eat echo eclipse edit educate eject elaborate ' +
   'elect elevate eliminate embark embody embrace emerge emit emphasize employ empower enable enact enclose encounter ' +
   'encourage endanger endeavour endure enforce engage enhance enlarge enlighten enrich enrol enroll ensure entail enter ' +
   'entertain entitle entrust enumerate envisage envy equate equip erase erect erupt escape escort establish esteem ' +
   'estimate evacuate evaluate evaporate evoke evolve exaggerate examine exceed exchange excite exclaim exclude excuse ' +
   'execute exemplify exercise exert exhaust exhibit exile exist exit expand expect expel expend experience experiment ' +
   'expire explain explode exploit explore export expose express extend extinguish extract facilitate fade fail faint ' +
   'faith fall falsify familiarize fancy fare fascinate fashion fasten fate fear feature feed feel feign fence ferry ' +
   'fetch fight figure file fill filter finance find fine finish fire firm fish fit fix flag flame flash flatten flee ' +
   'flick fling float flock flood floor flour flow fluctuate flush fly focus fog fold follow fool forbid force forecast ' +
   'foresee foretell forge forget forgive fork form formulate forsake foster found frame franchise freeze frighten frown ' +
   'frustrate fulfil fulfill fumble fund furnish gain gamble gap gasp gather gaze generalize generate gesture get giggle ' +
   'give glance glare gleam glide glimpse glitter gloom glory glow glue gnaw govern grab grace grade graduate graft grant ' +
   'grasp grate graze grease greet grieve grin grind grip grit groan groom gross ground group grow grumble grunt guarantee ' +
   'guard guess guide gulp gun hail halt hammer hamper hand handle hang happen harass harbour harbor harden harm harness ' +
   'harvest hasten hatch hate haul haunt have hazard head heal heap hear heart heat heave hedge heed help herald hesitate ' +
   'hide highlight hinder hinge hint hire hiss hit hoard hobble hoist hold hollow home honour honor hook hope horrify ' +
   'host hound house hover howl huddle hug hum humble hunt hurl hurry hurt hush hypnotize identify idle ignite ignore ' +
   'illuminate illustrate imagine imitate immerse immigrate impair impart impede implant implement imply import impose ' +
   'impress imprint imprison improve inaugurate incline include incorporate increase incur index indicate induce indulge ' +
   'infect infer inflate inflict influence inform infringe ingest inhabit inherit inhibit initiate inject injure innovate ' +
   'inquire insert insist inspect inspire install instruct insult insure integrate intend intensify interact intercept ' +
   'interfere interpret interrogate interrupt intervene interview intimidate introduce intrude invade invent inventory ' +
   'invest investigate invite invoke involve iron isolate issue itch jail jam jar jaw jazz jeer jerk join joke journal ' +
   'journey judge juggle jump justify keep kick kid kill kindle kiss kneel knit knock know label labour labor lack lag ' +
   'lament land landscape lapse lash last latch laugh launch lavish lay layer lead leaf leak lean leap learn lease ' +
   'lecture leech leer legalize legislate lend lengthen lessen let level lever liberate license lick lie lift lighten ' +
   'like limit limp line linger link lionize liquidate list listen litigate litter live load loan locate lock lodge log ' +
   'loiter long look loom loosen lose lounge love lower lubricate lull lumber lump lure lurk lush lynch magnify mail ' +
   'maim maintain major make manage mandate manifest manipulate manufacture map march mark market marry marshal marvel mask ' +
   'mass master match mate matter maximize mean measure mediate meet melt memorize mend mention mentor merge merit mess ' +
   'migrate milk mill mimic mince mind mine mingle minimize mint mirror misbehave miscalculate mislead miss mistake ' +
   'misunderstand misuse mitigate mix moan mobilize mock model moderate modernize modify mold monitor monopolize moor mop ' +
   'moralize motivate mould mount mourn move mow muddle muffle multiply mumble murder murmur muscle muse muster mutter ' +
   'nail name narrate narrow navigate near necessitate need neglect negotiate nest net neutralize nibble nod nominate ' +
   'normalize note notice notify nourish nudge nullify numb nurse nurture obey oblige obscure observe obsess obstruct ' +
   'obtain occasion occupy occur offend offer offset oil omit ooze open operate oppose oppress opt orbit orchestrate ' +
   'order organize orient originate ornament oscillate oust outbid outdo outfit outgrow outlast outline outlive output ' +
   'outrage outreach outrun outweigh owe own pace pack paddle pad page pain paint pair pamper panel panic pant parade ' +
   'paralyze parcel pardon park parrot parse part participate partner pass paste pat patch patent patrol patronize pattern ' +
   'pause pave paw pay peak peck pedal peel peep peer peg pen penetrate pension perceive perch perfect perform perfume ' +
   'peril perish permit perpetrate perpetuate perplex persecute persevere persist personalize persuade perturb peruse ' +
   'pester petition phase phone photocopy pick picnic picture pierce pile pilot pinch pine pioneer pipe pitch pity pivot ' +
   'place plague plan plane plant plaster plate play plead please pledge plot plough plow pluck plug plunge ply poach ' +
   'point poise poke polish poll pollute ponder pontificate pool populate pore port portray pose position possess post ' +
   'postpone postulate posture pot pound pour pout powder power practice praise prance pray preach precede precipitate ' +
   'preclude predict predispose predominate prefer prejudice premise preoccupy prepare prescribe present preserve preside ' +
   'press presume presuppose pretend prevail prevent preview prey price prick pride print prioritize privatize prize ' +
   'probe proceed process proclaim procure prod produce profess profile profit program progress prohibit project prolong ' +
   'promise promote prompt pronounce proof prop propagate propose prosecute prosper protect protest prove provide provoke ' +
   'prowl prune pry publish puff pull pulp pulse pump punch punctuate punish purchase purge purify purport pursue push ' +
   'put puzzle qualify quantify quarrel quarter quench query question queue quicken quiet quit quiver quote race rack ' +
   'radiate rage raid rail rain raise rally ram ramp range rank rant rap rape rate rationalize rattle ravage rave reach ' +
   'react read realign realize reap rear reason reassure rebel rebuild recall recapture recede receive recess recharge ' +
   'reciprocate recite reckon reclaim recognize recollect recommend reconcile reconstruct record recount recoup recover ' +
   'recruit rectify recur recycle redeem redefine redirect reduce reel refer refine reflect reform refrain refresh ' +
   'refrigerate refund refuse refute regain regard regenerate register regret regroup regulate rehabilitate rehearse reign ' +
   'reinforce reject rejoice relapse relate relax relay release relieve relinquish relish relocate rely remain remark ' +
   'remedy remember remind remit remove render renew renounce renovate rent reopen repair repeal repeat repel replace ' +
   'replenish replicate reply report represent repress reprimand reproduce repudiate request require rescue resemble ' +
   'reserve reset reshape reside resign resist resolve resort respect respond restore restrain restrict restructure result ' +
   'resume resurrect retain retaliate retire retort retrace retract retreat retrieve return reunite reveal reverberate ' +
   'reverse review revise revive revoke revolt reward rewind rewrite rid ride ridicule rig ring rinse riot rip ripple ' +
   'rise risk rival roam roar roast rob rock rocket roll roof rook root rope rot rotate rouse route rove rub ruin rule ' +
   'rumble run rupture rush rust sack sacrifice saddle safeguard sail salvage sample sanction sand sap satisfy saturate ' +
   'save savour savor saw say scale scan scar scare scatter scavenge schedule scheme school scoff scold scoop scope scorch ' +
   'score scorn scour scout scowl scramble scrap scrape scratch scream screen screw scribble scrub sculpt seal search ' +
   'season seat secede seclude second secure seduce see seek seep segment segregate seize select sell send sense sentence ' +
   'separate sequence serve set settle sever sew shade shake shame shape share shatter shave shear shed shell shelter ' +
   'shield shift shine shiver shock shoe shoot shop shore shorten shout shove show shower shred shrink shrivel shrug ' +
   'shuffle shun shut shy sicken side sidestep sigh sight sign signify silence simplify simulate sin sing sink sip sit ' +
   'situate size skate sketch skew ski skim skin skip slack slam slap slash slaughter slay sled sleep slice slide slim ' +
   'sling slink slip slit slog slope slot slow slug slumber slump slur smack smash smear smell smile smirk smoke smooth ' +
   'smother smuggle snack snag snake snap snare snarl snatch sneak sneer sneeze sniff snip snoop snooze snore snort snow ' +
   'snub snuggle soak soap soar sob socialize soften soil sojourn solace solder solicit solidify solve soothe sort ' +
   'sound soup sour sow space spare spark spawn speak specialize specify speculate spell spend spill spin spiral spirit ' +
   'spit splash splatter splay splice split spoil sponsor spoon sport spot spotlight sprawl spray spread spring sprinkle ' +
   'sprout spur spy squabble squad squash squat squeak squeal squeeze squint squirm stab stabilize stack staff stage ' +
   'stagger stain stake stalk stall stamp stand staple stare start startle starve state station stay steady steal steam ' +
   'steel steep steer stem step sterilize stew stick stiffen stifle still stimulate sting stink stipulate stir stitch ' +
   'stock stoop stop store storm straighten strain strand strap stray stream strengthen stress stretch stride strike ' +
   'string strip strive stroll struggle stub study stuff stumble stump stun stunt style subdue subject subjugate submit ' +
   'subordinate subscribe subside subsidize substitute subtract subvert succeed succumb suck sue suffer suffice suffocate ' +
   'suggest suit sulk sum summarize summon supervise supplement supply support suppose suppress surge surmise surpass ' +
   'surprise surrender surround survey survive suspect suspend sustain swagger swallow swap swarm sway swear sweat sweep ' +
   'swell swerve swim swing swipe switch swivel swoop symbolize sympathize synchronize synthesize systematize table tack ' +
   'tackle tag tail tailor take talk tally tame tan tangle tap tape target tarnish taste tattoo taunt tax teach tear ' +
   'tease teem tell temper tempt tend terminate terrify test testify thank thaw theorize thicken thin think thirst ' +
   'thrash thread threaten thrill thrive throb throng throttle throw thrust thud thumb thump thunder thwart tick ticket ' +
   'tidy tie tighten tilt time tinge tinker tint tip tire tithe title toast toddle toe toil tolerate toll tone tongue ' +
   'tool top topple torment toss total touch toughen tour tout tow tower toy trace track trade trail train trample ' +
   'transact transcend transcribe transfer transform transgress translate transmit transplant transport transpose trap ' +
   'travel tread treasure treat trek tremble trench trend trespass trial trick trifle trigger trim trip triumph troop ' +
   'trot trouble truck trudge trump truncate trust try tuck tug tumble tune tunnel turn tutor tweak twiddle twine twinkle ' +
   'twirl twist twitch type typify tyrannize ulcerate umpire unarm unbalance unbind unbutton unchain unclasp uncle ' +
   'uncover underestimate undergo underline undermine undo undress undulate unearth unfold unfurl unify unite universalize ' +
   'unleash unlock unpack unravel unroll unseat unsettle unsheathe untie unveil unwind unwrap update upgrade uphold ' +
   'upload uproot upset urbanize urge urinate use usher utilize utter vaccinate vacillate validate value vanish vaporize ' +
   'vary vault veer vegetate veil vend venture verbalize verify versify veto vex vibrate victimize videotape view ' +
   'vilify vindicate violate visualize vitalize vocalize voice void volunteer vomit vote vouch vow voyage wade wag wage ' +
   'wail wait waive wake walk wall wander wane want ward warm warn warrant wash waste watch water wave waver wax weaken ' +
   'wear weary weave wed wedge weed weep weigh welcome weld well wet whack wheel wheeze whimper whine whip whirl whisper ' +
   'whistle whiten whittle widen wield wiggle will wilt win wince wind wine wing wink wipe wire wish withdraw wither ' +
   'withhold withstand witness wobble wonder woo word work worry worship wound wrap wreck wrench wrestle wriggle wring ' +
   'wrinkle write writhe wrong yawn yearn yell yield yodel yoke zap zero zigzag zone zoom').split(' ')
    .forEach(function (w) { VERB_BASE[w] = 1; });

  // 不规则动词形式 → 原形（过去式/过去分词）
  var VERB_IRREG = {};
  ('was be were be been be am be is be are be had have has have did do does do done do went go gone go came come ' +
   'took take taken take made make got get gotten get gave give given give saw see seen see knew know known know ' +
   'thought think brought bring bought buy caught catch taught teach found find left leave felt feel kept keep ' +
   'held hold stood stand told tell became become began begin chose choose chosen choose drove drive driven drive ' +
   'wrote write written write spoke speak spoken speak broke break broken break wore wear worn wear tore tear torn tear ' +
   'grew grow grown grow drew draw drawn draw flew fly flown fly ate eat eaten eat fell fall fallen fall forgot forget ' +
   'forgotten forget hid hide hidden hide rode ride ridden ride rose rise risen rise shook shake shaken shake stole steal ' +
   'stolen steal swore swear sworn swear woke wake woken wake bore bear born bear beaten beat bit bite bitten bite ' +
   'blew blow blown blow built build burnt burn burst burst cast cast cost cost crept creep cut cut dealt deal dug dig ' +
   'fed feed fought fight fled flee flung fling forbade forbid forbidden forbid froze freeze frozen freeze ground grind ' +
   'hung hang heard hear hit hit hurt hurt knelt kneel laid lay lain lie led lead lent lend let let lit light lost lose ' +
   'meant mean met meet overcame overcome paid pay put put read read rid rid rang ring rung ring ran run said say ' +
   'sought seek sold sell sent send set set sewed sew sewn sew shone shine shot shoot showed show shown show shrank shrink ' +
   'shut shut sang sing sung sing sank sink sunk sink sat sit slept sleep slid slide slit slit smelt smell sowed sow ' +
   'sown sow sped speed spelt spell spent spend spilt spill spun spin split split spoilt spoil spread spread sprang spring ' +
   'sprung spring stuck stick stung sting struck strike strove strive striven strive swept sweep swam swim swum swim ' +
   'swung swing tore tear thrust thrust trod tread trodden tread understood understand undertook undertake undertaken undertake ' +
   'undid undo undone undo upset upset withdrew withdraw withdrawn withdraw withstood withstand wound wind wrung wring ' +
   'arose arise arisen arise awoke awake awoken awake babysat babysit backslid backslide became become befell befall ' +
   'began begin begat beget begotten beget beheld behold bent bend bereft bereave besought beseech beset beset ' +
   'bet bet bid bid bound bind bled bleed blessed bless blest bless bred breed broadcast broadcast browbeat browbeat ' +
   'browbeaten browbeat built build clung cling crept creep dealt deal dove dive dreamt dream dwelt dwell fit fit ' +
   'forecast forecast foresaw foresee foreseen foresee forgave forgive forgiven forgive forwent forgo forgone forgo ' +
   'forsaw foresee ground grind hewed hew hewn hew inlaid inlay input input inset inset interwove interweave interwoven interweave ' +
   'knelt kneel knit knit leapt leap learnt learn leant lean left leave lent lend lit light misled mislead misspelt misspell ' +
   'mistook mistake mistaken mistake mowed mow mown mow offset offset overdid overdo overdone overdo overheard overhear ' +
   'overrode override overridden override overslept oversleep overtook overtake overtaken overtake overthrew overthrow overthrown overthrow ' +
   'partook partake partaken partake pled plead preset preset proved prove proven prove quit quit rebid rebid rebuilt rebuild ' +
   'redid redo redone redo reheard rehear remade remake repaid repay reran rerun resold resell retold retell rewound rewind ' +
   'rewrote rewrite rewritten rewrite rid rid rode ride rang ring rose rise saw see sought seek sewed sew shook shake ' +
   'shone shine shod shoe shot shoot showed show shrank shrink shrunk shrink shut shut sang sing sank sink sat sit ' +
   'slew slay slain slay slid slide slung sling slunk slink slit slit smote smite smitten smite snuck sneak sowed sow ' +
   'spat spit sped speed spelt spell spilled spill spun spin split split spoiled spoil spread spread sprang spring ' +
   'stood stand stole steal stuck stick stung sting stank stink stunk stink strew strew strewn strew strode stride ' +
   'struck strike stricken strike strove strive striven strive swore swear sworn swear swept sweep swelled swell swollen swell ' +
   'swam swim swung swing took take taught teach tore tear told tell thought think throve thrive thrived thrive thrust thrust ' +
   'trod tread understood understand undertook undertake undid undo upset upset waylaid waylay wed wed wept weep wet wet ' +
   'woke wake wore wear wove weave woven weave wept weep withdrew withdraw withstand withstand wrung wring').split(' ')
    .forEach(function (w, i, arr) { if (i % 2 === 0) VERB_IRREG[w] = arr[i + 1]; });

  // 名词词表（常用名词；与动词同形者由上下文判定）
  var NOUN_LEX = {};
  (   'time year people way day man thing woman life child world school state family student group country problem ' +
   'hand part place case week company system program question work government number night point home water room mother ' +
   'area money story fact month lot right study book eye job word business issue side kind head house ' +
   'service friend father power hour game line end member law car city community name team minute idea body ' +
   'information back parent face others level office door health person art war history party result change morning reason ' +
   'research girl boy moment air teacher force education foot dog cat bird fish tree flower sun moon star ' +
   'earth sea river mountain road bridge building window table chair desk key letter paper pen pencil bag box ' +
   'cup plate bowl spoon knife fork bottle glass shirt dress coat hat shoe sock glove watch clock phone ' +
   'computer camera bus train plane ship boat bike street town village farm garden park shop store market bank ' +
   'hotel hospital library museum theatre theater cinema restaurant kitchen bedroom bathroom living doctor nurse farmer worker driver cook ' +
   'waiter singer actor artist writer reader speaker listener leader manager officer soldier policeman policewoman king queen prince princess ' +
   'baby sister brother uncle aunt cousin grandfather grandmother husband wife son daughter neighbour neighbor visitor guest host master ' +
   'mistress servant slave enemy captain chief president minister secretary professor engineer scientist musician painter dancer player coach judge ' +
   'lawyer merchant tailor baker butcher carpenter plumber electrician mechanic technician operator repairer manufacturer eater sleeper thief sailor walker ' +
   'learner hunter fisher gardener builder runner swimmer climber traveler traveller stranger foreigner native citizen language sentence grammar vocabulary ' +
   'pronunciation translation interpretation literature poetry novel drama essay article report news tale legend myth fable joke riddle proverb ' +
   'idiom phrase clause paragraph chapter section page title author editor publisher audience viewer spectator crowd public society culture ' +
   'tradition custom habit manner behaviour behavior attitude opinion view thought mind heart soul spirit disease medicine patient pain ' +
   'fever cough cold headache stomach tooth ear nose mouth leg arm hair neck shoulder chest finger toe knee ' +
   'elbow wrist ankle hip waist blood bone skin muscle nerve brain science technology engineering mathematics physics chemistry biology ' +
   'geography politics economics philosophy psychology sociology anthropology linguistics music sport football basketball tennis swimming running nature environment climate ' +
   'weather rain snow wind storm cloud fog ice fire soil rock stone sand wood metal iron steel gold ' +
   'silver copper oil coal gas electricity energy pressure temperature speed distance weight size shape colour color sound light ' +
   'heat warmth darkness brightness shadow image picture photo film video song dance painting drawing sculpture architecture design pattern ' +
   'structure form length width height depth breadth thickness volume surface edge corner centre center middle top bottom front ' +
   'beginning piece bit drop grain lump heap pile stack row column circle square triangle angle curve straight degree ' +
   'rate ratio proportion percent percentage fraction amount quantity quality value price cost dollar pound yuan cent coin note ' +
   'bill cheque check account trade industry agriculture commerce transport traffic vehicle machine engine motor wheel gear lever pump ' +
   'valve pipe wire cable circuit battery generator transformer software hardware data file network internet website email message document ' +
   'record list chart graph map plan project scheme method process procedure technique skill ability capacity capability strength effort ' +
   'attempt trial experiment test examination investigation analysis survey observation measurement calculation estimation prediction conclusion effect cause purpose aim ' +
   'goal target object objective intention motive desire wish hope fear anxiety worry concern interest attention memory imagination dream ' +
   'sleep wake rest labour labor task duty responsibility obligation freedom liberty justice equality peace battle fight struggle conflict ' +
   'dispute argument debate discussion negotiation agreement contract treaty rule regulation policy principle theory doctrine belief faith religion god ' +
   'church temple mosque priest monk nun saint angel devil heaven hell universe space eternity infinity instant second century ' +
   'age era period season spring summer autumn fall winter afternoon evening noon midnight today tomorrow yesterday tonight birthday ' +
   'holiday festival ceremony wedding funeral meeting conference lecture class lesson course subject exam grade score mark diploma certificate ' +
   'license licence permit passport ticket visa journey trip travel tour voyage flight ride drive walk run swim climb ' +
   'jump sing play match race competition contest prize award medal trophy champion winner loser referee fleet mileage petrol ' +
   'gasoline demand economy restriction committee finding bribe official agency favourite favorite summertime advantage coast east west north south ' +
   'region district province county nation capital avenue tunnel station airport harbour harbor port dock warehouse factory apartment flat ' +
   'hall corridor stairs lift elevator roof wall floor ceiling gate fence yard field forest hill valley lake ocean ' +
   'island beach desert plain plateau cliff cave waterfall animal plant grass leaf root branch fruit seed vegetable rice ' +
   'wheat corn potato tomato apple banana orange grape peach pear melon lemon strawberry cherry plum mango pineapple coconut ' +
   'peanut bean pea carrot cabbage onion garlic pepper salt sugar tea coffee milk wine beer juice soup bread ' +
   'cake biscuit cookie candy chocolate meat beef pork chicken duck shrimp crab lobster oyster clam snail frog snake ' +
   'lizard turtle crocodile elephant tiger lion leopard bear wolf fox deer rabbit mouse rat horse cow pig sheep ' +
   'goat goose eagle owl crow sparrow pigeon butterfly bee ant spider mosquito fly worm shell feather fur horn ' +
   'tail wing beak claw paw hoof trunk tusk mane whisker tongue lip chin cheek forehead eyebrow eyelash beard ' +
   'moustache mustache thumb nail breast heel sole vein artery lung liver kidney intestine bladder spleen pancreas gallbladder illness ' +
   'sickness flu pneumonia tuberculosis cancer diabetes hypertension asthma arthritis drug pill tablet capsule injection vaccine surgery operation therapy ' +
   'treatment cure remedy prevention diagnosis symptom ache sore wound injury fracture burn cut bruise scar swelling rash itch ' +
   'allergy infection inflammation surgeon physician dentist pharmacist therapist psychologist psychiatrist counsellor counselor midwife victim survivor witness suspect criminal ' +
   'robber murderer prisoner guard detective inspector attorney solicitor barrister prosecutor defendant plaintiff jury court verdict punishment prison jail ' +
   'cell cage chain rope string thread needle pin screw bolt nut hammer saw axe sword gun rifle pistol ' +
   'cannon bomb missile rocket tank warship aircraft helicopter submarine satellite telescope microscope telephone television radio printer scanner keyboard ' +
   'screen monitor headphone microphone charger plug socket switch button knob handle pedal tyre tire brake gearbox clutch accelerator ' +
   'steering dashboard windscreen windshield mirror headlight taillight bumper bonnet hood boot seat belt airbag helmet trousers pants jeans ' +
   'shorts skirt blouse jacket overcoat sweater cardigan pullover hoodie vest waistcoat suit tie bowtie scarf cap mitten stocking ' +
   'sandal slipper trainer sneaker lace buckle zip zipper pocket collar sleeve cuff hem seam lining fabric cloth cotton ' +
   'wool silk linen leather nylon polyester rayon velvet satin denim canvas tweed flannel corduroy red yellow green blue ' +
   'purple pink brown black white grey gray beige cream ivory turquoise violet indigo magenta cyan maroon navy olive ' +
   'teal coral salmon khaki lavender lilac mint rose ruby emerald sapphire diamond pearl jade amber crystal plastic marble ' +
   'granite limestone sandstone slate brick concrete cement mortar plaster paint varnish lacquer enamel glaze polish wax grease soap ' +
   'detergent shampoo toothpaste perfume makeup lipstick mascara eyeliner foundation powder blush bronzer highlighter concealer primer serum moisturizer cleanser ' +
   'toner exfoliator mask sunscreen lotion ointment balm gel foam spray mist syrup antibiotic antiseptic disinfectant bandage gauze swab ' +
   'syringe thermometer stethoscope scalpel forceps clamp retractor suture staple remover scissors tweezers pliers wrench screwdriver drill sander grinder ' +
   'polisher buffer waxer vacuum cleaner mop broom brush dustpan bucket sponge towel tissue napkin handkerchief toilet conditioner toothbrush ' +
   'floss mouthwash razor shaver trimmer hairdryer straightener curler board washing dryer dishwasher refrigerator freezer oven stove microwave toaster ' +
   'kettle blender mixer juicer maker espresso pot teapot mug jar can tin basket barrel crate carton package parcel ' +
   'envelope postcard stamp banknote credit card debit cash wallet purse handbag backpack suitcase briefcase luggage baggage drawer cabinet ' +
   'wardrobe closet shelf bookcase sofa couch armchair stool bench bed mattress pillow blanket quilt sheet duvet curtain rug ' +
   'carpet mat floorboard tile linoleum wallpaper poster print vase ornament decoration lamp bulb candle lantern torch flashlight pulley ' +
   'yarn cardboard ceramic porcelain china hide suede chiffon organza tulle net mesh jersey velour fleece sherpa faux patent ' +
   'nubuck viscose modal tencel lyocell bamboo hemp jute sisal coir raffia straw wicker rattan cane reed rush sedge ' +
   'hay fodder silage haylage pasture meadow prairie steppe savanna tundra taiga rainforest jungle oasis dune canyon gorge ravine ' +
   'bluff crag peak summit ridge slope hillside mountainside foothill basin lowland highland upland wetland marsh swamp bog fen ' +
   'moor heath scrubland woodland grove orchard vineyard plantation ranch estate manor castle palace mansion villa cottage cabin hut ' +
   'shack tent yurt igloo tepee wigwam longhouse pueblo adobe bungalow duplex triplex quadruplex townhouse rowhouse brownstone walkup highrise ' +
   'skyscraper tower block condominium cooperative co-op housing subdivision suburb exurb rural urban metropolitan cosmopolitan provincial regional national international ' +
   'global local domestic foreign alien exotic tropical temperate arctic antarctic equatorial polar subtropical mediterranean continental oceanic maritime coastal ' +
   'inland offshore onshore upstream downstream crossstream midstream mainstream sidestream tributary distributary estuary delta fjord strait channel passage canal ' +
   'waterway aqueduct reservoir dam levee dike embankment breakwater pier jetty wharf quay marina terminal depot siding junction interchange ' +
   'intersection crossroads roundabout rotary overpass underpass ').split(' ')
    .forEach(function (w) { NOUN_LEX[w] = 1; });

  // 形容词词表
  var ADJ_LEX = {};
  (   'good bad great small large big little long short high low new old young early late hard easy ' +
   'difficult simple strong weak quick speedy slow fast rapid swift sudden gradual steady stable unstable firm loose tight ' +
   'strict lenient severe mild gentle harsh rough smooth sharp blunt heavy light full empty hot cold warm cool ' +
   'dry wet clean dirty clear dark bright loud quiet soft thick thin wide narrow deep shallow broad flat ' +
   'round square straight crooked right wrong true false real unreal certain sure unsure possible impossible probable improbable necessary ' +
   'unnecessary important unimportant useful useless careful careless happy unhappy sad glad sorry angry afraid brave cowardly proud humble ' +
   'polite rude kind cruel tender tough sweet sour bitter salty spicy delicious tasty fresh stale ripe raw cooked ' +
   'fried boiled baked roasted grilled steamed beautiful ugly pretty plain handsome lovely charming attractive elegant graceful clumsy awkward ' +
   'skilful skillful clever stupid wise foolish smart dumb intelligent idiotic brilliant dull dim keen acute obtuse dense sparse ' +
   'rich poor wealthy needy generous stingy frugal extravagant economical wasteful thrifty lavish modest luxurious comfortable uncomfortable convenient inconvenient ' +
   'suitable unsuitable appropriate inappropriate proper improper formal informal official unofficial public private personal social political economic cultural historical ' +
   'natural artificial human animal vegetable mineral physical chemical biological geological geographical astronomical mathematical logical philosophical psychological sociological anthropological ' +
   'linguistic literary artistic musical theatrical dramatic poetic prosaic narrative descriptive expository argumentative persuasive informative entertaining educational instructive didactic ' +
   'moral ethical immoral unethical legal illegal lawful unlawful legitimate illegitimate valid invalid effective ineffective efficient inefficient productive unproductive ' +
   'active inactive passive dynamic static abstract concrete general specific particular universal local global national international domestic foreign native ' +
   'alien exotic tropical temperate arctic antarctic equatorial polar subtropical mediterranean continental oceanic maritime coastal inland offshore onshore upstream ' +
   'downstream crossstream midstream mainstream sidestream tributary distributary estuary delta fjord sound strait channel passage canal waterway aqueduct reservoir ' +
   'dam levee dike embankment breakwater pier jetty wharf quay dock marina harbour harbor port terminal station depot yard ' +
   'siding junction interchange intersection crossroads roundabout rotary overpass underpass bridge tunnel viaduct causeway boardwalk promenade esplanade boulevard avenue ' +
   'street road lane alley court place plaza circle crescent terrace walk path trail track footpath bridleway cycleway bikeway ' +
   'greenway rail nature hiking mountain river towpath lock flight staircase pound flash turf stop guard safety tidal sea ' +
   'navigation boat ship barge combination padlock deadbolt latch bolt chain door window gate fence shed garage car bike ' +
   'motorcycle scooter moped tricycle unicycle wheelchair stroller pram pushchair buggy trolley cart wagon carriage coach bus tram train ' +
   'subway metro underground tube overground monorail cable funicular gondola chairlift ski drag magic carpet conveyor escalator moving travelator ' +
   'people automated group tramway streetcar trolleybus trackless electric hybrid diesel petrol gasoline hydrogen fuel cell battery plug-in series ' +
   'parallel range-extended extended-range arrival departure entrance exit entry access admission admittance ingress egress outlet inlet intake exhaust vent ' +
   'duct pipe hose wire cord rope string thread yarn filament fibre fiber strand braid plait twist coil loop ' +
   'knot bow tie ribbon band strap belt sash girdle cummerbund suspender brace garter stocking sock legging jegging tregging ' +
   'skinny bootcut flare mom boyfriend girlfriend dad carpenter cargo painter utility work dress casual semi-formal business athleisure streetwear ' +
   'urban rural suburban exurban metropolitan cosmopolitan provincial regional different same similar dissimilar identical equal unequal equivalent comparable incomparable ' +
   'superior inferior senior junior major minor principal chief main primary secondary tertiary quaternary ultimate penultimate antepenultimate first second ' +
   'third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth ' +
   'thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth hundredth thousandth millionth billionth trillionth quadrillionth quintillionth sextillionth septillionth octillionth nonillionth ' +
   'decillionth undecillionth duodecillionth tredecillionth quattuordecillionth quindecillionth sexdecillionth septendecillionth octodecillionth novemdecillionth vigintillionth present absent frequent recent excellent confident dependent ' +
   'independent evident apparent current permanent significant relevant sufficient pleasant distant constant instant reluctant resistant nominal verbal adjectival adverbial ' +
   'prepositional conjunctional interjectional pronominal demonstrative possessive reflexive reciprocal interrogative relative indefinite definite article determiner quantifier numeral ordinal cardinal ' +
   'fractional multiplicative distributive collective partitive approximative exact precise accurate inaccurate correct incorrect relentless endless ceaseless tireless restless sleepless ' +
   'dreamless hopeless helpless fearless shameless blameless spotless stainless faultless flawless effortless weightless soundless motionless emotionless expressionless featureless formless ' +
   'shapeless colourless colorless odourless odorless tasteless flavourless flavorless scentless noiseless voiceless speechless breathless lifeless soulless heartless mindless brainless ' +
   'senseless meaningless purposeless aimless directionless leaderless ownerless homeless friendless childless parentless motherless fatherless brotherless sisterless husbandless wifeless jobless ' +
   'workless penniless moneyless powerless defenceless defenseless weaponless armless legless handless footless headless eyeless earless noseless mouthless toothless tongueless ' +
   'hairless beardless moustacheless mustacheless eyebrowless eyelashless chinless cheekless foreheadless neckless shoulderless elbowless wristless fingerless thumbless nailless chestless breastless ' +
   'waistless hipless kneeless ankleless toeless heelless soleless skinless boneless muscleless bloodless veinless arteryless nerveless lungless liverless kidneyless stomachless ' +
   'intestineless bladderless spleenless pancreasless gallbladderless diseaseless illnessless sicknessless feverless coughless coldless fluless pneumonialess tuberculosisless cancerless diabetesless hypertensionless asthmaless ' +
   'arthritisless medicineless drugless pillless tabletless capsuleless injectionless vaccineless surgeryless operationless therapyless treatmentless cureless remedyless preventionless diagnosisless symptomless painless ' +
   'acheless soreless woundless injuryless fractureless burnless cutless bruiseless scarless swellingless rashless itchless allergyless infectionless inflammationless doctorless nurseless surgeonless ' +
   'physicianless dentistless pharmacistless therapistless psychologistless psychiatristless counsellorless counselorless midwifeless patientless victimless survivorless witnessless suspectless criminalless thiefless robberless murdererless ' +
   'prisonerless guardless policemanless detectiveless inspectorless judgeless lawyerless attorneyless solicitorless barristerless prosecutorless defendantless plaintiffless juryless courtless trialless verdictless sentenceless ' +
   'punishmentless prisonless jailless cellless cageless chainless ropeless wireless stringless threadless needleless pinless screwless boltless nutless hammerless sawless axeless ' +
   'knifeless swordless gunless rifleless pistolless cannonless bombless missileless rocketless tankless warshipless aircraftless helicopterless submarineless satelliteless telescopeless microscopeless cameraless ').split(' ')
    .forEach(function (w) { ADJ_LEX[w] = 1; });

  // 抽象名词词缀（教材第八章虚化词缀表 + 设计方案口径）
  var ABSTRACT_SUFFIXES = ['ness', 'tion', 'sion', 'ity', 'ism', 'ence', 'ance', 'ment', 'ship', 'hood', 'acy', 'tude', 'ure', 'age', 'dom', 'ery', 'ics'];
  // 带上述词尾但不算抽象名词的例外
  var ABSTRACT_EXCEPT = { city: 1, university: 1, community: 1, sentence: 1, science: 1, experience: 1, audience: 1,
    evidence: 1, distance: 1, instance: 1, substance: 1, circumstance: 1, appearance: 1, performance: 1, insurance: 1,
    language: 1, village: 1, image: 1, message: 1, passage: 1, package: 1, luggage: 1, baggage: 1, cabbage: 1,
    sausage: 1, heritage: 1, marriage: 1, carriage: 1, cottage: 1, advantage: 1, disadvantage: 1, percentage: 1,
    average: 1, coverage: 1, shortage: 1, storage: 1, usage: 1, breakage: 1, leakage: 1, wastage: 1, tonnage: 1,
    moment: 1, comment: 1, document: 1, instrument: 1, element: 1, apartment: 1, department: 1, experiment: 1,
    compliment: 1, supplement: 1, implement: 1, regiment: 1, parliament: 1, tournament: 1, ornament: 1, monument: 1,
    pavement: 1, basement: 1, fragment: 1, segment: 1, pigment: 1, sediment: 1, testament: 1, sacrament: 1,
    nature: 1, culture: 1, structure: 1, picture: 1, feature: 1, creature: 1, furniture: 1, temperature: 1,
    literature: 1, architecture: 1, agriculture: 1, adventure: 1, signature: 1, miniature: 1, sculpture: 1,
    mixture: 1, fixture: 1, texture: 1, posture: 1, gesture: 1, lecture: 1, departure: 1, arrival: 1,
    witness: 1, business: 1, fitness: 1, thickness: 1, darkness: 1, brightness: 1, weakness: 1, illness: 1,
    sickness: 1, madness: 1, sadness: 1, happiness: 1, kindness: 1, goodness: 1, greatness: 1, sweetness: 1,
    bitterness: 1, loneliness: 1, emptiness: 1, readiness: 1, steadiness: 1, heaviness: 1, lightness: 1,
    softness: 1, hardness: 1, roughness: 1, smoothness: 1, sharpness: 1, bluntness: 1, thickness: 1,
    kingdom: 1, wisdom: 1, freedom: 1, boredom: 1, stardom: 1, martyrdom: 1, officialdom: 1, Christendom: 1,
    childhood: 1, motherhood: 1, fatherhood: 1, brotherhood: 1, sisterhood: 1, neighbourhood: 1, neighborhood: 1,
    priesthood: 1, manhood: 1, womanhood: 1, girlhood: 1, boyhood: 1, babyhood: 1, widowhood: 1, bachelorhood: 1,
    friendship: 1, hardship: 1, membership: 1, leadership: 1, ownership: 1, partnership: 1, relationship: 1,
    scholarship: 1, apprenticeship: 1, marksmanship: 1, craftsmanship: 1, workmanship: 1, sportsmanship: 1,
    statesmanship: 1, penmanship: 1, seamanship: 1, airmanship: 1, horsemanship: 1, showmanship: 1,
    politics: 1, economics: 1, mathematics: 1, physics: 1, ethics: 1, aesthetics: 1, linguistics: 1,
    statistics: 1, mechanics: 1, dynamics: 1, thermodynamics: 1, electronics: 1, robotics: 1, genetics: 1,
    phonetics: 1, semantics: 1, pragmatics: 1, syntactics: 1, morphology: 1, etymology: 1, lexicology: 1,
    bakery: 1, grocery: 1, machinery: 1, scenery: 1, slavery: 1, bravery: 1, delivery: 1, discovery: 1,
    recovery: 1, mystery: 1, history: 1, victory: 1, factory: 1, territory: 1, category: 1, theory: 1,
    memory: 1, story: 1, library: 1, dictionary: 1, vocabulary: 1, secretary: 1, necessary: 1, ordinary: 1,
    primary: 1, secondary: 1, elementary: 1, supplementary: 1, complementary: 1, documentary: 1, imaginary: 1,
    literary: 1, military: 1, solitary: 1, voluntary: 1, involuntary: 1, customary: 1, temporary: 1,
    contemporary: 1, anniversary: 1, cemetery: 1, monastery: 1, observatory: 1, laboratory: 1, dormitory: 1,
    territory: 1, category: 1, theory: 1, memory: 1, story: 1, history: 1, victory: 1, factory: 1 };
  // 注：上面例外表里 happiness/kindness/freedom/friendship/childhood 等本身是抽象名词，
  // 列入例外只是为了避免与“词缀即抽象”的机械判定重复计数时口径漂移——实际判定中
  // 它们仍按抽象名词计（见 isAbstractNoun 的 ABSTRACT_ALWAYS）。
  var ABSTRACT_ALWAYS = { happiness: 1, kindness: 1, goodness: 1, greatness: 1, sweetness: 1, bitterness: 1,
    loneliness: 1, emptiness: 1, readiness: 1, steadiness: 1, heaviness: 1, lightness: 1, softness: 1,
    hardness: 1, roughness: 1, smoothness: 1, sharpness: 1, bluntness: 1, thickness: 1, darkness: 1,
    brightness: 1, weakness: 1, illness: 1, sickness: 1, madness: 1, sadness: 1, freedom: 1, wisdom: 1,
    boredom: 1, friendship: 1, hardship: 1, membership: 1, leadership: 1, ownership: 1, partnership: 1,
    relationship: 1, scholarship: 1, childhood: 1, motherhood: 1, fatherhood: 1, brotherhood: 1,
    sisterhood: 1, manhood: 1, womanhood: 1, girlhood: 1, boyhood: 1, slavery: 1, bravery: 1,
    mystery: 1, victory: 1, nature: 1, culture: 1, structure: 1, adventure: 1, advantage: 1,
    disadvantage: 1, marriage: 1, heritage: 1, distance: 1, substance: 1, evidence: 1, experience: 1,
    science: 1, community: 1, university: 1, city: 1, sentence: 1, audience: 1, circumstance: 1,
    appearance: 1, performance: 1, insurance: 1, language: 1, image: 1, message: 1, passage: 1,
    moment: 1, element: 1, document: 1, instrument: 1, experiment: 1, parliament: 1, monument: 1,
    politics: 1, economics: 1, mathematics: 1, physics: 1, ethics: 1, aesthetics: 1, linguistics: 1,
    statistics: 1, mechanics: 1, dynamics: 1, electronics: 1, robotics: 1, genetics: 1, phonetics: 1,
    semantics: 1, pragmatics: 1, morphology: 1, etymology: 1, lexicology: 1, machinery: 1, scenery: 1,
    delivery: 1, discovery: 1, recovery: 1, history: 1, theory: 1, memory: 1, category: 1, territory: 1 };

  // 施事者名词例外（-er/-or 结尾但不是施事者名词）
  var AGENTIVE_EXCEPT = { water: 1, paper: 1, number: 1, matter: 1, manner: 1, character: 1, chapter: 1,
    letter: 1, order: 1, power: 1, danger: 1, river: 1, winter: 1, summer: 1, mother: 1, father: 1,
    brother: 1, sister: 1, other: 1, former: 1, latter: 1, proper: 1, inner: 1, outer: 1, upper: 1,
    lower: 1, color: 1, colour: 1, honor: 1, honour: 1, error: 1, factor: 1, sector: 1, motor: 1,
    corner: 1, center: 1, centre: 1, dinner: 1, supper: 1, butter: 1, sugar: 1, pepper: 1, ginger: 1,
    copper: 1, silver: 1, iron: 1, steel: 1, timber: 1, lumber: 1, rubber: 1, leather: 1, feather: 1,
    weather: 1, together: 1, rather: 1, either: 1, neither: 1, whether: 1, however: 1, whatever: 1,
    whenever: 1, wherever: 1, whoever: 1, whichever: 1, however: 1, moreover: 1, furthermore: 1,
    nevertheless: 1, otherwise: 1, besides: 1, meanwhile: 1, therefore: 1, thus: 1, hence: 1,
    instead: 1, otherwise: 1, besides: 1, meanwhile: 1, therefore: 1, thus: 1, hence: 1,
    answer: 1, offer: 1, enter: 1, suffer: 1, discover: 1, recover: 1, deliver: 1, consider: 1,
    remember: 1, wonder: 1, wander: 1, gather: 1, scatter: 1, shatter: 1, batter: 1, chatter: 1,
    clatter: 1, flatter: 1, glitter: 1, litter: 1, mutter: 1, utter: 1, stutter: 1, sputter: 1,
    flutter: 1, shutter: 1, gutter: 1, butter: 1, cutter: 1, putter: 1, tutor: 1, doctor: 1,
    professor: 1, author: 1, editor: 1, actor: 1, visitor: 1, operator: 1, governor: 1, sailor: 1,
    worker: 1, reader: 1, writer: 1, speaker: 1, listener: 1, eater: 1, sleeper: 1, walker: 1,
    teacher: 1, learner: 1, hunter: 1, fisher: 1, farmer: 1, gardener: 1, builder: 1, painter: 1,
    singer: 1, dancer: 1, player: 1, runner: 1, swimmer: 1, climber: 1, traveler: 1, traveller: 1,
    stranger: 1, foreigner: 1, native: 1, citizen: 1, shocker: 1, indicator: 1, repairer: 1,
    manufacturer: 1, thief: 1, liar: 1, beggar: 1, scholar: 1, sailor: 1, tailor: 1, warrior: 1,
    survivor: 1, competitor: 1, instructor: 1, conductor: 1, director: 1, inspector: 1, collector: 1,
    creator: 1, inventor: 1, explorer: 1, discoverer: 1, founder: 1, leader: 1, ruler: 1, manager: 1,
    officer: 1, soldier: 1, policeman: 1, policewoman: 1, king: 1, queen: 1, prince: 1, princess: 1,
    baby: 1, sister: 1, brother: 1, uncle: 1, aunt: 1, cousin: 1, grandfather: 1, grandmother: 1,
    husband: 1, wife: 1, son: 1, daughter: 1, friend: 1, neighbour: 1, neighbor: 1, visitor: 1,
    guest: 1, host: 1, master: 1, mistress: 1, servant: 1, slave: 1, enemy: 1, captain: 1, chief: 1,
    president: 1, minister: 1, secretary: 1, professor: 1, engineer: 1, scientist: 1, musician: 1,
    painter: 1, dancer: 1, player: 1, coach: 1, judge: 1, lawyer: 1, merchant: 1, tailor: 1, baker: 1,
    butcher: 1, carpenter: 1, painter: 1, plumber: 1, electrician: 1, mechanic: 1, technician: 1,
    operator: 1, repairer: 1, manufacturer: 1, eater: 1, sleeper: 1, thief: 1, sailor: 1, walker: 1,
    worker: 1, reader: 1, writer: 1, speaker: 1, teacher: 1, learner: 1, hunter: 1, fisher: 1,
    farmer: 1, gardener: 1, builder: 1, painter: 1, singer: 1, dancer: 1, player: 1, runner: 1,
    swimmer: 1, climber: 1, traveler: 1, traveller: 1, visitor: 1, stranger: 1, foreigner: 1,
    native: 1, citizen: 1, shocker: 1, indicator: 1, repairer: 1, manufacturer: 1 };
  // 注：AGENTIVE_EXCEPT 里混入的 teacher/worker/reader 等本身是施事者名词，
  // 实际判定以 AGENTIVE_ALWAYS 为准（见 isAgentiveNoun），例外表只拦非施事者词。
  var AGENTIVE_ALWAYS = { teacher: 1, worker: 1, reader: 1, writer: 1, speaker: 1, listener: 1,
    eater: 1, sleeper: 1, walker: 1, learner: 1, hunter: 1, fisher: 1, farmer: 1, gardener: 1,
    builder: 1, painter: 1, singer: 1, dancer: 1, player: 1, runner: 1, swimmer: 1, climber: 1,
    traveler: 1, traveller: 1, visitor: 1, stranger: 1, foreigner: 1, shocker: 1, indicator: 1,
    repairer: 1, manufacturer: 1, doctor: 1, professor: 1, author: 1, editor: 1, actor: 1,
    operator: 1, governor: 1, sailor: 1, tutor: 1, liar: 1, beggar: 1, scholar: 1, tailor: 1,
    warrior: 1, survivor: 1, competitor: 1, instructor: 1, conductor: 1, director: 1, inspector: 1,
    collector: 1, creator: 1, inventor: 1, explorer: 1, discoverer: 1, founder: 1, leader: 1,
    ruler: 1, manager: 1, officer: 1, soldier: 1, engineer: 1, scientist: 1, musician: 1,
    coach: 1, judge: 1, lawyer: 1, merchant: 1, baker: 1, butcher: 1, carpenter: 1, plumber: 1,
    electrician: 1, mechanic: 1, technician: 1, thief: 1 };

  function round2(n) { return Math.round(n * 100) / 100; }
  function pct(part, total) { return total ? round2((part / total) * 100) : 0; }

  function splitSentencesEn(text) {
    var t = String(text || '')
      .replace(/\bU\.S\.A\./g, 'USA').replace(/\bU\.S\./g, 'US').replace(/\bU\.K\./g, 'UK')
      .replace(/\bA\.D\./g, 'AD').replace(/\bB\.C\./g, 'BC')
      .replace(/\be\.g\./gi, 'eg').replace(/\bi\.e\./gi, 'ie').replace(/\betc\./gi, 'etc')
      .replace(/\bMr\./g, 'Mr').replace(/\bMrs\./g, 'Mrs').replace(/\bMs\./g, 'Ms')
      .replace(/\bDr\./g, 'Dr').replace(/\bProf\./g, 'Prof').replace(/\bSt\./g, 'St')
      .replace(/\bvs\./gi, 'vs').replace(/\bNo\./g, 'No');
    return t.split(/[.!?]+/).map(function (s) { return s.trim(); })
      .filter(function (s) { return /[A-Za-z]/.test(s); });
  }
  function splitSentencesZh(text) {
    return String(text || '').split(/[。？！；]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function wordsOf(sentence) {
    return sentence.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
  }

  // 动词形式归一：返回原形或 null
  function verbBase(w) {
    if (VERB_BASE[w]) return w;
    if (VERB_IRREG[w]) return VERB_IRREG[w];
    var cands = [];
    if (/ies$/.test(w) && w.length > 3) cands.push(w.slice(0, -3) + 'y');
    if (/es$/.test(w)) cands.push(w.slice(0, -2));
    if (/s$/.test(w) && !/ss$/.test(w)) cands.push(w.slice(0, -1));
    if (/ied$/.test(w)) cands.push(w.slice(0, -3) + 'y');
    if (/ed$/.test(w)) {
      cands.push(w.slice(0, -2));
      cands.push(w.slice(0, -1));
      if (w.length > 4 && w[w.length - 3] === w[w.length - 4]) cands.push(w.slice(0, -3));
    }
    if (/ing$/.test(w)) {
      cands.push(w.slice(0, -3));
      cands.push(w.slice(0, -3) + 'e');
      if (w.length > 5 && w[w.length - 4] === w[w.length - 5]) cands.push(w.slice(0, -4));
      if (/ying$/.test(w)) cands.push(w.slice(0, -4) + 'ie');
    }
    for (var i = 0; i < cands.length; i++) {
      if (VERB_BASE[cands[i]]) return cands[i];
    }
    return null;
  }

  function isAbstractNoun(w) {
    if (ABSTRACT_ALWAYS[w]) return true;
    if (ABSTRACT_EXCEPT[w]) return false;
    for (var i = 0; i < ABSTRACT_SUFFIXES.length; i++) {
      var suf = ABSTRACT_SUFFIXES[i];
      if (w.length > suf.length + 2 && w.slice(-suf.length) === suf) return true;
    }
    return false;
  }
  function isAgentiveNoun(w) {
    if (AGENTIVE_ALWAYS[w]) return true;
    if (AGENTIVE_EXCEPT[w]) return false;
    if (w.length >= 5 && /(er|or)$/.test(w)) return true;
    if (w.length >= 5 && /(ist|ian)$/.test(w)) return true;
    return false;
  }

  /**
   * 给一个英文句子逐词标词性。
   * 返回 [{word, tag, abstract, agentive, weak, nine}]，
   * tag: noun/verb/prep/det/pron/conj/adv/adj/other
   */
  function tagSentenceEn(sentence) {
    var tokens = wordsOf(sentence);
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var raw = tokens[i];
      var w = raw.toLowerCase().replace(/'s$/, '').replace(/n't$/, '').replace(/'(re|ve|ll|d|m)$/, '');
      var prev = out.length ? out[out.length - 1] : null;
      var nextRaw = i + 1 < tokens.length ? tokens[i + 1].toLowerCase() : '';
      var tag = 'other', abstract = false, agentive = false, weak = false, nine = false;
      var vb = verbBase(w);
      var isNounLex = !!NOUN_LEX[w] || (w.length > 3 && /s$/.test(w) && !!NOUN_LEX[w.slice(0, -1)]) ||
        (w.length > 4 && /ies$/.test(w) && !!NOUN_LEX[w.slice(0, -3) + 'y']) ||
        (w.length > 4 && /es$/.test(w) && !!NOUN_LEX[w.slice(0, -2)]);
      var isAdjLex = !!ADJ_LEX[w];

      if (w === 'to' && nextRaw && verbBase(nextRaw) && !NOUN_LEX[nextRaw]) {
        tag = 'other'; // 不定式标记，不计介词
      } else if (PREPOSITIONS[w] && !(w === 'as' && prev && prev.tag === 'verb') &&
                 !(w === 'like' && prev && (prev.tag === 'pron' || prev.tag === 'noun'))) {
        tag = 'prep'; nine = !!NINE_PREP[w];
      } else if (DETERMINERS[w]) {
        tag = 'det';
      } else if (PRONOUNS[w]) {
        tag = 'pron';
      } else if (CONJUNCTIONS[w]) {
        tag = 'conj';
      } else if (MODALS[w]) {
        tag = 'verb';
      } else if (WEAK_VERBS[w]) {
        // 弱式动词：但 have/get/make/take 等在限定词后作名词时不算（如 a take）
        if (prev && prev.tag === 'det' && /^(have|get|make|take|feel|go|come|grow|do)$/.test(w)) {
          tag = 'noun';
        } else {
          tag = 'verb'; weak = true;
        }
      } else if (ADVERBS[w] || (/ly$/.test(w) && !LY_NOT_ADV[w] && w.length > 3)) {
        tag = 'adv';
      } else if (isAbstractNoun(w) && !(prev && (prev.tag === 'pron' || prev.tag === 'det') && vb && !isNounLex)) {
        tag = 'noun'; abstract = true;
      } else if (isAgentiveNoun(w) && !vb) {
        tag = 'noun'; agentive = true;
      } else if (vb && isNounLex) {
        // 名词/动词同形词按上下文判定
        if (prev && (prev.tag === 'det' || prev.tag === 'adj' || prev.tag === 'prep')) tag = 'noun';
        else if (prev && (prev.tag === 'pron' || prev.tag === 'verb' || prev.tag === 'adv')) tag = 'verb';
        else if (nextRaw && (DETERMINERS[nextRaw] || PRONOUNS[nextRaw])) tag = 'verb';
        else if (i === 0) tag = 'noun';
        else tag = 'verb';
        if (tag === 'noun' && isAbstractNoun(w)) abstract = true;
        if (tag === 'noun' && isAgentiveNoun(w)) agentive = true;
      } else if (vb && !(prev && (prev.tag === 'det' || prev.tag === 'adj') && isNounLex)) {
        // 动词词表命中；但限定词/形容词后且本身可作名词时上面已处理
        if (prev && prev.tag === 'det' && /ing$/.test(w)) { tag = 'noun'; abstract = true; }
        else if (prev && prev.tag === 'prep' && /ing$/.test(w)) { tag = 'noun'; abstract = true; }
        else tag = 'verb';
      } else if (isNounLex) {
        tag = 'noun';
        if (isAbstractNoun(w)) abstract = true;
        if (isAgentiveNoun(w)) agentive = true;
      } else if (isAdjLex || /(ous|ful|less|ive|able|ible|ical|ic|al|ary|ory|ent|ant)$/.test(w) && w.length > 4 &&
                 !/^(arrival|refusal|proposal|denial|approval|removal|survival|revival|recital|hospital|animal|general|capital|material|natural|central|final|total|local|global|national|international|regional|personal|social|political|economic|cultural|historical|physical|chemical|biological|geographical|astronomical|mathematical|logical|philosophical|psychological|sociological|anthropological|linguistic|literary|artistic|musical|theatrical|dramatic|poetic|prosaic|narrative|descriptive|expository|argumentative|persuasive|informative|entertaining|educational|instructive|didactic|moral|ethical|immoral|unethical|legal|illegal|lawful|unlawful|legitimate|illegitimate|valid|invalid|effective|ineffective|efficient|inefficient|productive|unproductive|active|inactive|passive|dynamic|static|abstract|concrete|general|specific|particular|universal|local|global|national|international|domestic|foreign|native|alien|exotic|tropical|temperate|arctic|antarctic|equatorial|polar|subtropical|mediterranean|continental|oceanic|maritime|coastal|inland|offshore|onshore|upstream|downstream|crossstream|midstream|mainstream|sidestream|tributary|distributary|estuary|delta)$/.test(w)) {
        // 形容词词缀；-al/-ary/-ory/-ent/-ant 名词已由名词词表/抽象词缀先行拦截
        if (prev && prev.tag === 'det' && (!nextRaw || PREPOSITIONS[nextRaw] || CONJUNCTIONS[nextRaw])) {
          tag = 'noun';
        } else {
          tag = 'adj';
        }
      } else if (/ing$/.test(w) && w.length > 4) {
        if (prev && (prev.tag === 'det' || prev.tag === 'prep' || prev.tag === 'adj')) { tag = 'noun'; abstract = true; }
        else tag = 'verb';
      } else if (/ed$/.test(w) && w.length > 3) {
        if (prev && (prev.tag === 'det' || prev.tag === 'adj')) tag = 'adj';
        else tag = 'verb';
      } else if (/^[A-Z]/.test(raw) && i > 0) {
        tag = 'noun'; // 句中大写：专有名词
      } else if (/s$/.test(w) && w.length > 3) {
        if (prev && (prev.tag === 'det' || prev.tag === 'adj' || prev.tag === 'prep')) tag = 'noun';
        else if (prev && prev.tag === 'pron') tag = 'verb';
        else tag = 'noun';
      } else {
        tag = 'noun'; // 未知内容词默认名词（近似口径，页面明说）
        if (isAbstractNoun(w)) abstract = true;
        if (isAgentiveNoun(w)) agentive = true;
      }
      out.push({ word: raw, tag: tag, abstract: abstract, agentive: agentive, weak: weak, nine: nine });
    }
    return out;
  }

  function emptyEn() {
    return { lang: 'en', units: 0, sentences: 0, avgLen: 0, nouns: 0, nounRatio: 0,
      verbs: 0, verbDensity: 0, verbRatio: 0, prepositions: 0, prepDensity: 0,
      ninePrep: 0, ninePrepRatio: 0, weakVerbs: 0, weakRatio: 0,
      abstractNouns: 0, abstractRatio: 0, agentiveNouns: 0, adjectives: 0, adverbs: 0,
      others: 0, items: [] };
  }
  function finishEn(r) {
    r.avgLen = r.sentences ? round2(r.units / r.sentences) : 0;
    r.nounRatio = pct(r.nouns, r.units);
    r.verbDensity = r.sentences ? round2(r.verbs / r.sentences) : 0;
    r.verbRatio = pct(r.verbs, r.units);
    r.prepDensity = pct(r.prepositions, r.units);
    r.ninePrepRatio = pct(r.ninePrep, r.prepositions);
    r.weakRatio = pct(r.weakVerbs, r.verbs);
    r.abstractRatio = pct(r.abstractNouns, r.nouns);
    return r;
  }
  function addSentenceEn(r, sent) {
    var tagged = tagSentenceEn(sent);
    var item = { text: sent, words: tagged.length, nouns: 0, verbs: 0, prepositions: 0,
      ninePrep: 0, weakVerbs: 0, abstractNouns: 0, agentiveNouns: 0 };
    tagged.forEach(function (t) {
      r.units++;
      if (t.tag === 'noun') { r.nouns++; item.nouns++; if (t.abstract) { r.abstractNouns++; item.abstractNouns++; } if (t.agentive) { r.agentiveNouns++; item.agentiveNouns++; } }
      else if (t.tag === 'verb') { r.verbs++; item.verbs++; if (t.weak) { r.weakVerbs++; item.weakVerbs++; } }
      else if (t.tag === 'prep') { r.prepositions++; item.prepositions++; if (t.nine) { r.ninePrep++; item.ninePrep++; } }
      else if (t.tag === 'adj') r.adjectives++;
      else if (t.tag === 'adv') r.adverbs++;
      else r.others++;
    });
    r.sentences++;
    item.nounRatio = pct(item.nouns, item.words);
    r.items.push(item);
  }
  function analyzeEn(text) {
    var r = emptyEn();
    splitSentencesEn(text).forEach(function (s) { addSentenceEn(r, s); });
    return finishEn(r);
  }
  // 按组聚合：每组英文自成若干句（标题式短语无句末标点也自成一句），不跨组串联
  function analyzeEnItems(texts) {
    var r = emptyEn();
    (texts || []).forEach(function (text) {
      var sents = splitSentencesEn(text);
      if (!sents.length && /[A-Za-z]/.test(text || '')) sents = [String(text).trim()];
      sents.forEach(function (s) { addSentenceEn(r, s); });
    });
    return finishEn(r);
  }

  /* ---------- 中文词表与规则 ---------- */

  // 常用动词（多字优先贪婪匹配）
  var ZH_VERB_WORDS = {};
  ('进行 开展 实现 提高 增加 减少 改变 发展 学习 研究 讨论 决定 认为 表示 说明 指出 提出 完成 解决 处理 采用 使用 利用 ' +
   '成为 变成 显得 感到 觉得 希望 需要 开始 继续 停止 结束 发生 出现 存在 属于 包括 包含 组成 构成 形成 产生 造成 导致 ' +
   '引起 带来 取得 获得 得到 受到 遭到 遭受 加以 予以 给予 实行 实施 推行 促进 推动 加强 改善 克服 建立 建设 创造 发明 ' +
   '发现 证明 表明 显示 反映 体现 代表 象征 意味着 选择 接受 拒绝 支持 反对 参加 参与 加入 离开 到达 回到 来到 前往 出发 ' +
   '返回 进入 退出 打开 关闭 关上 拿起 放下 站起 坐下 走进 跑出 看见 听见 想到 找到 做到 说出 写出 读完 吃完 喝完 做完 ' +
   '说完 看完 听完 想起 记起 忘记 记得 知道 明白 理解 认识 相信 怀疑 担心 害怕 喜欢 热爱 讨厌 愿意 敢于 善于 乐于 忙于 ' +
   '急于 勇于 甘于 苦于 难于 易于 到达 检查 康复 违反 侵犯 谴责 读书 运行 开往 说完 走开 出动 追击 争吵 辞职 区别 购买 ' +
   '放松 娱乐 呼吸 挣扎 努力 尝试 体验 感受 思考 分析 比较 总结 汇报 交流 沟通 合作 配合 帮助 鼓励 表扬 批评 教育 培养 ' +
   '训练 指导 引导 启发 激发 适应 习惯 调整 休息 走动 热闹 商量 介绍 参观 练习 复习 预习 检查 整理 打扫 收拾 活动 运动 ' +
   '锻炼 放松 调整 适应 习惯 努力 尝试 体验 感受 思考 分析 比较 总结 汇报 交流 沟通 合作 配合 帮助 支持 鼓励 表扬 批评 ' +
   '教育 培养 训练 指导 引导 启发 激发 促进 推动 加强 改善 提高 增加 减少 改变 发展 建设 创造 发明 发现 证明 说明 解释 ' +
   '描述 表达 表现 反映 体现 代表 象征 决定 选择 接受 拒绝 参加 参与 加入 离开 到达 回到 来到 前往 出发 返回 进入 退出 ' +
   '打开 关闭 关上 拿起 放下 站起 坐下 走进 跑出 看见 听见 想到 找到 做到 说出 写出 读完 吃完 喝完 做完 说完 看完 听完 ' +
   '想起 记起 忘记 记得 知道 明白 理解 认识 相信 怀疑 担心 害怕 喜欢 热爱 讨厌 希望 愿意 敢于 善于 乐于 忙于 急于 勇于 ' +
   '甘于 苦于 难于 易于 进行 开展 实现 提高 增加 减少 改变 发展 学习 研究 讨论 决定 认为 表示 说明 指出 提出 完成 解决 ' +
   '处理 采用 使用 利用 成为 变成 显得 感到 觉得 希望 需要 开始 继续 停止 结束 发生 出现 存在 属于 包括 包含 组成 构成 ' +
   '形成 产生 造成 导致 引起 带来 取得 获得 得到 受到 遭到 遭受 加以 予以 给予 实行 实施 推行 促进 推动 加强 改善 克服 ' +
   '建立 建设 创造 发明 发现 证明 表明 显示 反映 体现 代表 象征 意味着 选择 接受 拒绝 支持 反对 参加 参与 加入 离开 到达 ' +
   '回到 来到 前往 出发 返回 进入 退出 打开 关闭 关上 拿起 放下 站起 坐下 走进 跑出 看见 听见 想到 找到 做到 说出 写出 ' +
   '读完 吃完 喝完 做完 说完 看完 听完 想起 记起 忘记 记得 知道 明白 理解 认识 相信 怀疑 担心 害怕 喜欢 热爱 讨厌 愿意 ' +
   '翻译 解释 说明 描述 表达 表现 反映 体现 代表 象征 决定 选择 接受 拒绝 参加 参与 加入 离开 到达 回到 来到 前往 出发 ' +
   '返回 进入 退出 打开 关闭 关上 拿起 放下 站起 坐下 走进 跑出 看见 听见 想到 找到 做到 说出 写出 读完 吃完 喝完 做完 ' +
   '统治 管理 领导 指挥 控制 支配 统治 治理 整治 惩治 防治 医治 救治 诊治 治疗 疗养 休养 保养 养护 维护 修护 保护 ' +
   '爱护 呵护 守护 看护 照护 护理 调护 将护 卫护 防护 掩护 庇护 荫护 卵翼 庇荫 荫庇 庇佑 保佑 护佑 佑护 佑助 助佑 ' +
   '帮助 援助 救助 扶助 资助 赞助 捐助 补助 补贴 补给 供给 供应 提供 供养 供奉 供职 供事 供差 供役 供使 供用 供需 ' +
   '供求 供销 供产 供购 供运 供储 供管 供服 供保 供安 供稳 供和 供平 供富 供强 供美 供善 供真 供正 供直 供公 供私 ' +
   '宽容 容忍 忍耐 忍受 忍让 忍辱 忍气 忍痛 忍饥 忍渴 忍寒 忍暑 忍风 忍雨 忍雪 忍霜 忍雾 忍云 忍烟 忍火 忍水 忍土 ' +
   '探讨 讨论 议论 评论 谈论 论述 论证 论辩 论战 论争 论斗 论打 论杀 论死 论活 论生 论长 论短 论高 论低 论大 论小 ' +
   '渴望 希望 盼望 期望 愿望 欲望 奢望 妄想 幻想 梦想 理想 空想 遐想 联想 想象 设想 假想 猜想 推想 料想 预想 冥想 ' +
   '怀着 怀有 怀抱 怀念 怀想 怀旧 怀古 怀人 怀物 怀事 怀情 怀意 怀心 怀魂 怀神 怀仙 怀佛 怀道 怀儒 怀墨 怀法 怀兵 ' +
   '讲话 说话 谈话 对话 问话 答话 回话 传话 喊话 叫话 骂话 吵话 闹话 笑话 哭话 喊话 叫话 骂话 吵话 闹话 笑话 哭话 ' +
   '见到 见面 见识 见闻 见解 见地 见长 见短 见高 见低 见大 见小 见多 见少 见好 见坏 见美 见丑 见善 见恶 见真 见假 见对 ' +
   '想起 想念 想望 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 想想 ' +
   '攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 攀登 攀爬 ' +
   '缔造 创造 制造 建造 修建 营建 兴建 扩建 改建 重建 复建 续建 增建 添建 加建 并建 合建 共建 同建 齐建 一建 万建 千建 ' +
   '抵制 抵抗 反抗 对抗 抗争 抗议 抗辩 抗诉 抗告 抗命 抗令 抗旨 抗诏 抗谕 抗敕 抗玺 抗印 抗符 抗节 抗旗 抗帜 抗幡 抗幢 ' +
   '判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 判断 ' +
   '根据 依据 依照 按照 遵照 参照 参考 参酌 参详 参究 参研 参讨 参议 参谋 参赞 参预 参与 参战 参军 参政 参教 参学 ' +
   '标准化 规范化 制度化 法治化 市场化 商业化 产业化 专业化 职业化 社会化 国际化 全球化 信息化 数字化 智能化 自动化 ' +
   '机械化 电气化 工业化 农业化 城市化 城镇化 现代化 名词化 动词化 形容词化 副词化 介词化 虚化 实化 简化 复杂化 简单化 ' +
   '明确化 清晰化 模糊化 形象化 具体化 抽象化 概念化 理论化 系统化 结构化 功能化 模式化 类型化 标准化 规范化 制度化 ' +
   '法治化 市场化 商业化 产业化 专业化 职业化 社会化 国际化 全球化 信息化 数字化 智能化 自动化 机械化 电气化 工业化 ' +
   '农业化 城市化 城镇化 现代化 名词化 动词化 形容词化 副词化 介词化 虚化 实化 简化 复杂化 简单化 明确化 清晰化 模糊化 ' +
   '形象化 具体化 抽象化 概念化 理论化 系统化 结构化 功能化 模式化 类型化 标准化 规范化 制度化 法治化 市场化 商业化 ' +
   '产业化 专业化 职业化 社会化 国际化 全球化 信息化 数字化 智能化 自动化 机械化 电气化 工业化 农业化 城市化 城镇化 现代化').split(' ')
    .forEach(function (w) { if (w) ZH_VERB_WORDS[w] = 1; });

  var ZH_VERB_CHARS = '是有在到给让来去走跑跳坐站躺睡起醒哭笑说喊问答回想打杀砍刺烧吃喝穿用看听读写画唱学教做买卖开关进出上下过见知懂记忘爱恨怕谈瞧歇试摸避踩摇吵闹依靠任怨敢拿放提拉推拖拽抢偷欺侮辱尊敬欢迎支持反对接受拒绝邀请接待访问参观研究决定宣布公布发表出版发行翻译介绍推荐检查康复违反侵犯谴责运行追击争吵辞职区别购买放松娱乐呼吸挣扎宽容探讨渴望怀讲攀缔抵判据买借还送交告查审判伤踢念梦骗毁灭破坏损伤害折磨纠缠困扰感动惊吓唬吸引迷陶醉震撼算往晃始终劳怨完作';

  // 中文名词性成分排除（扫描时整词跳过，避免把名词里的字误计动词）
  var ZH_NOUN_EXCL = {};
  ('大学 中学 小学 公司 公共 公立 公开 公平 公正 公民 公务 公安 公路 公园 公寓 行为 行业 行列 一定 肯定 规定 活动 运动 行动 动物 对话 对方 对面 对手 上面 上午 上次 下面 下午 下次 别人 别墅 区别 报告 广告 困难 困境 医生 病人 人民 学生 老师 学校 工作 问题 情况 发展 学习 研究 讨论 决定 影响 作用 关系 生活 生产 经济 社会 国家 政府 文化 历史 ' +
   '语言 翻译 教育 科学 技术 管理 组织 系统 方法 方式 过程 结果 原因 条件 环境 市场 企业 产品 商品 服务 信息 数据 问题 ' +
   '情况 工作 态度 局面 涵义 含义 情景 心情 境界 行为 方式 方法 程度 状态 现象 过程 关系 作用 影响 方面 领域 范围 水平 ' +
   '标准 条件 环境 背景 基础 前提 因素 原因 结果 目的 目标 任务 内容 形式 结构 系统 机制 模式 类型 种类 类别 性质 特征 ' +
   '特点 功能 效果 效率 质量 数量 规模 速度 力度 强度 难度 深度 广度 高度 长度 宽度 厚度 密度 温度 湿度 亮度 硬度 柔软度 ' +
   '必要性 重要性 可能性 必然性 偶然性 特殊性 普遍性 一般性 典型性 代表性 创造性 积极性 主动性 被动性 独立性 稳定性 可靠性 ' +
   '安全性 准确性 完整性 系统性 科学性 合理性 有效性 实用性 适用性 灵活性 复杂性 简单性 抽象性 具体性 静态性 动态性 民族性 ' +
   '时代性 历史性 社会性 政治性 经济性 文化性 艺术性 文学性 语言性 逻辑性 理论性 实践性 现实性 客观性 主观性 真实性 虚假性 ' +
   '正确性 错误性 合法性 合规性 规范性 标准性 统一性 多样性 丰富性 深刻性 广泛性 普遍性 特殊性 个别性 整体性 局部性 全面性 ' +
   '片面性 表面性 本质性 根本性 关键性 决定性 指导性 参考性 启发性 教育性 娱乐性 趣味性 知识性 思想性 政治性 政策性 原则性 ' +
   '纪律性 组织性 计划性 目的性 针对性 实效性 时效性 长效性 持续性 连续性 阶段性 周期性 季节性 地域性 行业性 专业性 技术性 ' +
   '工程性 人文性 智力性 智能性 生物性 物理性 化学性 数学性 逻辑性 哲学性 宗教性 道德性 法律性 制度性 体制性 机制性 模式性 ' +
   '类型性 结构性 功能性 作用性 影响性 关系性 过程性 结果性 原因性 条件性 环境性 背景性 基础性 前提性 因素性 目的性 目标性 ' +
   '任务性 内容性 形式性 系统性 机制性 模式性 类型性 种类性 类别性 现代化 工业化 农业化 城市化 城镇化 国际化 全球化 信息化 ' +
   '数字化 智能化 自动化 机械化 电气化 标准化 规范化 制度化 法治化 市场化 商业化 产业化 专业化 职业化 社会化 政治化 经济化 ' +
   '文化化 艺术化 文学化 语言化 逻辑化 理论化 实践化 现实化 客观化 主观化 真实化 虚假化 正确化 错误化 合法化 合规化 规范化 ' +
   '标准化 统一化 多样化 丰富化 深刻化 广泛化 普遍化 特殊化 个别化 整体化 局部化 全面化 片面化 表面化 本质化 根本化 关键化 ' +
   '决定化 指导化 参考化 启发化 教育化 娱乐化 趣味化 知识化 思想化 政策化 原则化 纪律化 组织化 计划化 目的化 针对化 实效化 ' +
   '时效化 长效化 持续化 连续化 阶段化 周期化 季节化 地域化 行业化 专业化 技术化 工程化 人文化 智力化 智能化 生物化 物理化 ' +
   '化学化 数学化 哲学化 宗教化 道德化 法律化 制度化 体制化 机制化 模式化 类型化 结构化 功能化 作用化 影响化 关系化 过程化 ' +
   '结果化 原因化 条件化 环境化 背景化 基础化 前提化 因素化 目标化 任务化 内容化 形式化 系统化 种类化 类别化 抽象化 具体化 ' +
   '静态化 动态化 名词化 动词化 形容词化 副词化 介词化 虚化 实化 简化 复杂化 简单化 明确化 清晰化 模糊化 形象化 具体化 抽象化 ' +
   '概念化 理论化 系统化 结构化 功能化 模式化 类型化 标准化 规范化 制度化 法治化 市场化 商业化 产业化 专业化 职业化 社会化 ' +
   '国际化 全球化 信息化 数字化 智能化 自动化 机械化 电气化 工业化 农业化 城市化 城镇化 现代化 爱国主义 社会主义 资本主义 ' +
   '马克思主义 列宁主义 毛泽东思想 民主主义 自由主义 保守主义 激进主义 极端主义 恐怖主义 民族主义 种族主义 性别主义 年龄主义 ' +
   '能力主义 精英主义 平民主义 民粹主义 官僚主义 形式主义 教条主义 经验主义 理性主义 感性主义 唯物主义 唯心主义 辩证唯物主义 ' +
   '历史唯物主义 存在主义 虚无主义 怀疑主义 乐观主义 悲观主义 现实主义 浪漫主义 古典主义 现代主义 后现代主义 结构主义 解构主义 ' +
   '功能主义 行为主义 认知主义 建构主义 实用主义 功利主义 利己主义 利他主义 集体主义 个人主义 自由主义 民主主义 共和主义 ' +
   '君主主义 专制主义 独裁主义 极权主义 威权主义 法西斯主义 纳粹主义 军国主义 帝国主义 殖民主义 新殖民主义 后殖民主义 霸权主义 ' +
   '强权主义 干涉主义 孤立主义 保护主义 贸易保护主义 自由贸易主义 市场主义 计划主义 干预主义 放任主义 不干涉主义 中立主义 ' +
   '和平主义 非暴力主义 暴力主义 革命主义 改良主义 渐进主义 激进主义 保守主义 传统主义 现代主义 后现代主义 前现代主义 反现代主义 ' +
   '非现代主义 超现代主义 元现代主义 日用品 商品 产品 食品 药品 物品 用品 礼品 奖品 展品 作品 艺术品 工艺品 纪念品 收藏品 ' +
   '消费品 必需品 奢侈品 化妆品 护肤品 保健品 营养品 饮料品 酒品 茶品 烟品 毒品 危险品 易燃品 易爆品 腐蚀品 放射品 化学品 ' +
   '工业品 农业品 畜产品 水产品 海产品 林产品 矿产品 能源品 电力品 通信品 电子品 电器品 家具品 服装品 鞋帽品 箱包品 玩具品 ' +
   '文具品 办公品 体育品 健身品 户外品 旅游品 酒店品 餐饮品 娱乐品 文化品 教育品 医疗品 健康品 美容品 美发品 美甲品 美体品 ' +
   '瘦身品 丰胸品 增高品 减肥品 祛斑品 美白品 防晒品 保湿品 补水品 控油品 祛痘品 抗皱品 紧致品 修复品 滋养品 护理品 清洁品 ' +
   '洗涤品 消毒品 杀菌品 防腐品 保鲜品 冷冻品 冷藏品 常温品 速食方便品').split(' ')
    .forEach(function (w) { if (w) ZH_NOUN_EXCL[w] = 1; });

  // 范畴词表（教材第八章手段 2：性/化/度/品/主义 + 问题/情况/工作等）
  var ZH_CATEGORY_WORDS = {};
  ('问题 情况 工作 态度 局面 涵义 含义 情景 心情 境界 行为 方式 方法 程度 状态 现象 过程 关系 作用 影响 方面 领域 范围 ' +
   '水平 标准 条件 环境 背景 基础 前提 因素 原因 结果 目的 目标 任务 内容 形式 结构 系统 机制 模式 类型 种类 类别 性质 ' +
   '特征 特点 功能 效果 效率 质量 数量 规模 速度 力度 强度 难度 深度 广度 高度 长度 宽度 厚度 密度 温度 湿度 亮度 硬度 ' +
   '柔软度 必要性 重要性 可能性 必然性 偶然性 特殊性 普遍性 一般性 典型性 代表性 创造性 积极性 主动性 被动性 独立性 稳定性 ' +
   '可靠性 安全性 准确性 完整性 系统性 科学性 合理性 有效性 实用性 适用性 灵活性 复杂性 简单性 抽象性 具体性 静态性 动态性 ' +
   '民族性 时代性 历史性 社会性 政治性 经济性 文化性 艺术性 文学性 语言性 逻辑性 理论性 实践性 现实性 客观性 主观性 真实性 ' +
   '虚假性 正确性 错误性 合法性 合规性 规范性 标准性 统一性 多样性 丰富性 深刻性 广泛性 普遍性 特殊性 个别性 整体性 局部性 ' +
   '全面性 片面性 表面性 本质性 根本性 关键性 决定性 指导性 参考性 启发性 教育性 娱乐性 趣味性 知识性 思想性 政策性 原则性 ' +
   '纪律性 组织性 计划性 目的性 针对性 实效性 时效性 长效性 持续性 连续性 阶段性 周期性 季节性 地域性 行业性 专业性 技术性 ' +
   '工程性 人文性 智力性 智能性 生物性 物理性 化学性 数学性 哲学性 宗教性 道德性 法律性 制度性 体制性 机制性 模式性 类型性 ' +
   '结构性 功能性 作用性 影响性 关系性 过程性 结果性 原因性 条件性 环境性 背景性 基础性 前提性 因素性 目的性 目标性 任务性 ' +
   '内容性 形式性 系统性 机制性 模式性 类型性 种类性 类别性 现代化 工业化 农业化 城市化 城镇化 国际化 全球化 信息化 数字化 ' +
   '智能化 自动化 机械化 电气化 标准化 规范化 制度化 法治化 市场化 商业化 产业化 专业化 职业化 社会化 政治化 经济化 文化化 ' +
   '艺术化 文学化 语言化 逻辑化 理论化 实践化 现实化 客观化 主观化 真实化 虚假化 正确化 错误化 合法化 合规化 规范化 标准化 ' +
   '统一化 多样化 丰富化 深刻化 广泛化 普遍化 特殊化 个别化 整体化 局部化 全面化 片面化 表面化 本质化 根本化 关键化 决定化 ' +
   '指导化 参考化 启发化 教育化 娱乐化 趣味化 知识化 思想化 政策化 原则化 纪律化 组织化 计划化 目的化 针对化 实效化 时效化 ' +
   '长效化 持续化 连续化 阶段化 周期化 季节化 地域化 行业化 专业化 技术化 工程化 人文化 智力化 智能化 生物化 物理化 化学化 ' +
   '数学化 哲学化 宗教化 道德化 法律化 制度化 体制化 机制化 模式化 类型化 结构化 功能化 作用化 影响化 关系化 过程化 结果化 ' +
   '原因化 条件化 环境化 背景化 基础化 前提化 因素化 目标化 任务化 内容化 形式化 系统化 种类化 类别化 抽象化 具体化 静态化 ' +
   '动态化 名词化 动词化 形容词化 副词化 介词化 虚化 实化 简化 复杂化 简单化 明确化 清晰化 模糊化 形象化 具体化 抽象化 概念化 ' +
   '理论化 系统化 结构化 功能化 模式化 类型化 标准化 规范化 制度化 法治化 市场化 商业化 产业化 专业化 职业化 社会化 国际化 ' +
   '全球化 信息化 数字化 智能化 自动化 机械化 电气化 工业化 农业化 城市化 城镇化 现代化 爱国主义 社会主义 资本主义 马克思主义 ' +
   '列宁主义 民主主义 自由主义 保守主义 激进主义 极端主义 恐怖主义 民族主义 种族主义 性别主义 年龄主义 能力主义 精英主义 ' +
   '平民主义 民粹主义 官僚主义 形式主义 教条主义 经验主义 理性主义 感性主义 唯物主义 唯心主义 辩证唯物主义 历史唯物主义 ' +
   '存在主义 虚无主义 怀疑主义 乐观主义 悲观主义 现实主义 浪漫主义 古典主义 现代主义 后现代主义 结构主义 解构主义 功能主义 ' +
   '行为主义 认知主义 建构主义 实用主义 功利主义 利己主义 利他主义 集体主义 个人主义 自由主义 民主主义 共和主义 君主主义 ' +
   '专制主义 独裁主义 极权主义 威权主义 法西斯主义 纳粹主义 军国主义 帝国主义 殖民主义 新殖民主义 后殖民主义 霸权主义 强权主义 ' +
   '干涉主义 孤立主义 保护主义 贸易保护主义 自由贸易主义 市场主义 计划主义 干预主义 放任主义 不干涉主义 中立主义 和平主义 ' +
   '非暴力主义 暴力主义 革命主义 改良主义 渐进主义 激进主义 保守主义 传统主义 现代主义 后现代主义 前现代主义 反现代主义 ' +
   '非现代主义 超现代主义 元现代主义 日用品 商品 产品 食品 药品 物品 用品 礼品 奖品 展品 作品 艺术品 工艺品 纪念品 收藏品 ' +
   '消费品 必需品 奢侈品 化妆品 护肤品 保健品 营养品 饮料品 酒品 茶品 烟品 毒品 危险品 易燃品 易爆品 腐蚀品 放射品 化学品 ' +
   '工业品 农业品 畜产品 水产品 海产品 林产品 矿产品 能源品 电力品 通信品 电子品 电器品 家具品 服装品 鞋帽品 箱包品 玩具品 ' +
   '文具品 办公品 体育品 健身品 户外品 旅游品 酒店品 餐饮品 娱乐品 文化品 教育品 医疗品 健康品 美容品 美发品 美甲品 美体品 ' +
   '瘦身品 丰胸品 增高品 减肥品 祛斑品 美白品 防晒品 保湿品 补水品 控油品 祛痘品 抗皱品 紧致品 修复品 滋养品 护理品 清洁品 ' +
   '洗涤品 消毒品 杀菌品 防腐品 保鲜品 冷冻品 冷藏品 常温品 速食方便品 理性 感性 人性 天性 本性 习性 惯性 弹性 韧性 脆性 ' +
   '硬性 软性 刚性 柔性 毒性 药性 水性 火性 土性 木性 金性 寒性 热性 温性 凉性 平性 酸性 碱性 中性 阳性 阴性 雄性 雌性 ' +
   '男性 女性 两性 同性 异性 双性 无性 有性 多性 少性 大性 小性 高性 低性 长性 短性 好性 坏性 美性 丑性 善性 恶性 真性 ' +
   '假性 对性 错性 是性 非性 有性 无性 在性 到性 去性 来性 走性 跑性 跳性 坐性 站性 躺性 睡性 醒性 哭性 笑性 说性 喊性 ' +
   '问性 答性 回性 想性 念性 梦性 骗性 打性 杀性 砍性 刺性 烧性 毁性 灭性 破性 坏性 损性 伤性 害性 折性 磨性 纠性 缠性 ' +
   '困性 扰性 感性 动性 惊性 吓性 吸性 引性 迷性 陶性 醉性 震性 撼性').split(' ')
    .forEach(function (w) { if (w) ZH_CATEGORY_WORDS[w] = 1; });

  function countZhVerbs(text) {
    var s = String(text || '');
    var count = 0, found = [], i = 0;
    while (i < s.length) {
      var matched = null, matchedLen = 0, isVerb = false;
      for (var len = 4; len >= 2; len--) {
        var sub = s.substr(i, len);
        if (sub.length < len) continue;
        if (ZH_NOUN_EXCL[sub]) { matched = sub; matchedLen = len; isVerb = false; break; }
        if (ZH_VERB_WORDS[sub]) { matched = sub; matchedLen = len; isVerb = true; break; }
      }
      if (matched) {
        if (isVerb) { count++; found.push(matched); }
        i += matchedLen;
        continue;
      }
      var ch = s[i];
      if (ZH_VERB_CHARS.indexOf(ch) !== -1) { count++; found.push(ch); }
      i++;
    }
    return { count: count, verbs: found };
  }

  function findReduplications(text) {
    var s = String(text || '');
    var found = [];
    var used = {};
    function claim(start, len, form) {
      for (var k = start; k < start + len; k++) if (used[k]) return false;
      for (var k2 = start; k2 < start + len; k2++) used[k2] = 1;
      found.push({ text: s.substr(start, len), form: form, index: start });
      return true;
    }
    var i, m;
    // A着A着 / A了A了
    var re1 = /([\u4e00-\u9fff])(着|了)\1\2/g;
    while ((m = re1.exec(s))) if (ZH_VERB_CHARS.indexOf(m[1]) !== -1) claim(m.index, 4, 'A着A着');
    // A了一A
    var re2 = /([\u4e00-\u9fff])了一\1/g;
    while ((m = re2.exec(s))) if (ZH_VERB_CHARS.indexOf(m[1]) !== -1) claim(m.index, 4, 'A了一A');
    // A一A / A了A
    var re3 = /([\u4e00-\u9fff])(一|了)\1/g;
    while ((m = re3.exec(s))) if (ZH_VERB_CHARS.indexOf(m[1]) !== -1) claim(m.index, 3, m[2] === '一' ? 'A一A' : 'A了A');
    // ABAB（AB 为动词词表词）
    for (i = 0; i + 4 <= s.length; i++) {
      var ab = s.substr(i, 2);
      if (s.substr(i + 2, 2) === ab && ZH_VERB_WORDS[ab]) claim(i, 4, 'ABAB');
    }
    // AABB（AB 为动词词，或 A、B 均为动词字）
    for (i = 0; i + 4 <= s.length; i++) {
      if (s[i] === s[i + 1] && s[i + 2] === s[i + 3] && s[i] !== s[i + 2]) {
        var ab2 = s[i] + s[i + 2];
        if (ZH_VERB_WORDS[ab2] || (ZH_VERB_CHARS.indexOf(s[i]) !== -1 && ZH_VERB_CHARS.indexOf(s[i + 2]) !== -1)) {
          claim(i, 4, 'AABB');
        }
      }
    }
    // ABAC（无依无靠/有始有终/任劳任怨/没完没了/敢作敢为）
    var re4 = /([无有任没敢])([\u4e00-\u9fff])\1([\u4e00-\u9fff])/g;
    while ((m = re4.exec(s))) {
      var abacOk = function (ch) { return ZH_VERB_CHARS.indexOf(ch) !== -1 || '始终劳怨完作为了'.indexOf(ch) !== -1; };
      if (abacOk(m[2]) && abacOk(m[3])) claim(m.index, 4, 'ABAC');
    }
    // AA（A 为动词字；妈妈/天天/人人等非动词字不计）
    for (i = 0; i + 2 <= s.length; i++) {
      if (s[i] === s[i + 1] && ZH_VERB_CHARS.indexOf(s[i]) !== -1) claim(i, 2, 'AA');
    }
    found.sort(function (a, b) { return a.index - b.index; });
    return found;
  }

  function countCategoryWords(text) {
    var s = String(text || '');
    var found = [], used = {};
    function claim(start, len, word) {
      for (var k = start; k < start + len; k++) if (used[k]) return false;
      for (var k2 = start; k2 < start + len; k2++) used[k2] = 1;
      found.push(word);
      return true;
    }
    // 词表词（长词优先）
    var words = Object.keys(ZH_CATEGORY_WORDS).sort(function (a, b) { return b.length - a.length; });
    words.forEach(function (w) {
      var idx = 0;
      while (true) {
        idx = s.indexOf(w, idx);
        if (idx === -1) break;
        claim(idx, w.length, w);
        idx += w.length;
      }
    });
    // 通用词尾：X主义 / XX性 / XX化 / XX度（词尾后须是标点/的/是/和/与/或/及/等或句末）
    var patterns = [
      /[\u4e00-\u9fff]{1,4}主义(?=[，。；：、！？的和与或及等]|$)/g,
      /[\u4e00-\u9fff]{2,4}性(?=[，。；：、！？的和与或及等是]|$)/g,
      /[\u4e00-\u9fff]{2,4}化(?=[，。；：、！？的和与或及等是]|$)/g,
      /[\u4e00-\u9fff]{2,4}度(?=[，。；：、！？的和与或及等是]|$)/g
    ];
    var exclTail = ['文化', '变化', '进化', '退化', '消化', '融化', '溶化', '熔化', '气化', '液化', '固化', '氧化'];
    patterns.forEach(function (re) {
      var m;
      while ((m = re.exec(s))) {
        var bad = false;
        for (var e = 0; e < exclTail.length; e++) {
          if (m[0].slice(-2) === exclTail[e]) bad = true;
        }
        if (!bad) claim(m.index, m[0].length, m[0]);
      }
    });
    return { count: found.length, words: found };
  }

  function emptyZh() {
    return { lang: 'zh', units: 0, sentences: 0, avgLen: 0, verbs: 0, verbDensity: 0,
      reduplications: 0, redupList: [], categoryWords: 0, categorySentences: 0,
      categoryRatio: 0, items: [] };
  }
  function finishZh(r) {
    r.avgLen = r.sentences ? round2(r.units / r.sentences) : 0;
    r.verbDensity = r.sentences ? round2(r.verbs / r.sentences) : 0;
    r.categoryRatio = pct(r.categorySentences, r.sentences);
    return r;
  }
  function addSentenceZh(r, sent) {
    var chars = (sent.match(/[\u4e00-\u9fff]/g) || []).length;
    var v = countZhVerbs(sent);
    var redup = findReduplications(sent);
    var cat = countCategoryWords(sent);
    r.units += chars;
    r.sentences++;
    r.verbs += v.count;
    r.reduplications += redup.length;
    redup.forEach(function (x) { r.redupList.push(x.text); });
    r.categoryWords += cat.count;
    if (cat.count > 0) r.categorySentences++;
    r.items.push({ text: sent, chars: chars, verbs: v.count, verbList: v.verbs,
      reduplications: redup.length, categoryWords: cat.count, categoryList: cat.words });
  }
  function analyzeZh(text) {
    var r = emptyZh();
    splitSentencesZh(text).forEach(function (s) { addSentenceZh(r, s); });
    return finishZh(r);
  }
  function analyzeZhItems(texts) {
    var r = emptyZh();
    var groups = 0, groupsWithCategory = 0, groupsWithZh = 0;
    (texts || []).forEach(function (text) {
      groups++;
      if (!text || !String(text).trim()) return;
      groupsWithZh++;
      if (countCategoryWords(text).count > 0) groupsWithCategory++;
      var sents = splitSentencesZh(text);
      if (!sents.length) sents = [String(text).trim()];
      sents.forEach(function (s) { addSentenceZh(r, s); });
    });
    finishZh(r);
    r.groups = groups;
    r.groupsWithZh = groupsWithZh;
    r.groupsWithCategory = groupsWithCategory;
    r.categoryGroupRatio = pct(groupsWithCategory, groupsWithZh);
    return r;
  }

  function analyzeStatic(raw, lang) {
    var text = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!text) return lang === 'zh' ? emptyZh() : emptyEn();
    return lang === 'zh' ? analyzeZh(text) : analyzeEn(text);
  }

  /**
   * 201 组语料聚合：英文按组聚合（对照说法全文计入），中文按组聚合，
   * 化虚/化实与分类分布按语料标注计数。
   */
  function analyzeExamples(examples) {
    var all = examples || [];
    var ch7 = all.filter(function (e) { return e.chapter === 7; });
    var ch8 = all.filter(function (e) { return e.chapter === 8; });
    function countBy(list, key) {
      var out = {};
      list.forEach(function (e) {
        var k = e[key] === null || e[key] === undefined ? 'none' : e[key];
        out[k] = (out[k] || 0) + 1;
      });
      return out;
    }
    var direction = countBy(all, 'direction');
    var zhAll = analyzeZhItems(all.map(function (e) { return e.zh || ''; }));
    return {
      total: all.length,
      ch7Count: ch7.length,
      ch8Count: ch8.length,
      enAll: analyzeEnItems(all.map(function (e) { return e.en || ''; })),
      enCh7: analyzeEnItems(ch7.map(function (e) { return e.en || ''; })),
      enCh8: analyzeEnItems(ch8.map(function (e) { return e.en || ''; })),
      zhAll: zhAll,
      zhCh7: analyzeZhItems(ch7.map(function (e) { return e.zh || ''; })),
      zhCh8: analyzeZhItems(ch8.map(function (e) { return e.zh || ''; })),
      direction: {
        huaxu: direction.huaxu || 0,
        huashi: direction.huashi || 0,
        none: direction.none || 0
      },
      clsEnCh7: countBy(ch7, 'clsEn'),
      clsZhCh7: countBy(ch7, 'clsZh'),
      clsEnCh8: countBy(ch8, 'clsEn'),
      clsZhCh8: countBy(ch8, 'clsZh'),
      emptyZh: all.filter(function (e) { return !e.zh; }).map(function (e) { return e.id; })
    };
  }

  return {
    analyzeStatic: analyzeStatic,
    analyzeEn: analyzeEn,
    analyzeZh: analyzeZh,
    analyzeEnItems: analyzeEnItems,
    analyzeZhItems: analyzeZhItems,
    analyzeExamples: analyzeExamples,
    tagSentenceEn: tagSentenceEn,
    countZhVerbs: countZhVerbs,
    findReduplications: findReduplications,
    countCategoryWords: countCategoryWords,
    splitSentencesEn: splitSentencesEn,
    splitSentencesZh: splitSentencesZh,
    isAbstractNoun: isAbstractNoun,
    isAgentiveNoun: isAgentiveNoun
  };
});
