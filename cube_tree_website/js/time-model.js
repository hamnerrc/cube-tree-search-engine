/* Written by research/tools/export-scorer.js: the time model of the alg lists, for typed and suggested steps. */
'use strict';
const TimeModel = (() => {
  const FILES = {"model/time-model-v6.json":"{\"kinds\":[\"first\",\"intuitive\",\"alg\"],\"names\":[\"m_all\",\"n_first\",\"n_intuitive\",\"n_alg\",\"t_R\",\"t_L\",\"t_F\",\"t_B\",\"t_D\",\"t_M\",\"t_ES\",\"t_rl\",\"t_udfb\",\"t_rot\",\"t_aU\",\"t_aR\",\"t_aL\",\"t_aF\",\"t_aB\",\"t_aD\",\"t_aM\",\"t_aES\",\"t_arl\",\"t_audfb\",\"t_arot\",\"t_aU2\",\"t_aR2\",\"t_aD2\",\"t_aM2\",\"h_bits\",\"c_alg\"],\"w\":{\"m_all\":0.021937474543132836,\"n_first\":0.6986065770506077,\"n_intuitive\":0.0046346974300127295,\"n_alg\":-0.17578057833528835,\"t_R\":0.04882384505892692,\"t_L\":0.05983662246307748,\"t_F\":0.0780975180921965,\"t_B\":0.07550567203468428,\"t_D\":0.044115477942962236,\"t_M\":0.08465621795222088,\"t_ES\":0.10021464630158816,\"t_rl\":0.05229041237727379,\"t_udfb\":0.05015351410148904,\"t_rot\":0.04967058083337992,\"t_aU\":0.0262227426907957,\"t_aR\":0.014378836133523467,\"t_aL\":0.017530963117993317,\"t_aF\":0.005079887481612641,\"t_aB\":0.046578133455802515,\"t_aD\":0.01989175447157952,\"t_aM\":0.03692462160400431,\"t_aES\":0.056179773240479354,\"t_arl\":0.011867839333670003,\"t_audfb\":0.06992236043766738,\"t_arot\":0.026851204565121658,\"t_aU2\":0.024718314233929072,\"t_aR2\":0.01492312316404765,\"t_aD2\":-0.009778481023386205,\"t_aM2\":0.08949041075943927,\"h_bits\":0.01662474672470687,\"c_alg\":0.005455541721031854},\"solvers\":{\"Yiheng Wang\":1,\"Ruihang Xu\":1.0980225280955835,\"Dylan Miller\":1.151462049886184,\"Max Park\":1.2531980746316929,\"Teodor Zajder\":1.2051450143382123,\"Brian Johnson\":1.4476538801071552,\"Matty Hiroto Inaba\":1.1200002298001324,\"Seung Hyuk Nahm\":1.321397762055601,\"Kyle Santucci\":1.1718254876200997,\"Leo Borromeo\":1.3046210319621498,\"Luke Garrett\":1.1669441139867398,\"Patrick Ponce\":1.4443537794725354,\"Feliks Zemdegs\":1.381535041838587,\"Luke Griesser\":1.372739741496833,\"Tymon Kolasiński\":1.2551283300478941,\"Ben Baron\":1.581779623401059,\"Asher Kim-Magierek\":1.251169130441676,\"Andrey Che\":1.4623576768932876,\"Twan Dullemond\":1.4345286889771682,\"Juliette Sébastien\":1.503425720845162,\"Bill Wang\":1.4085363017364136,\"Jayden McNeill\":1.611082716036233,\"Brina Sun\":1.5384560799032294,\"Antonie Paterakis\":1.5305099086240432,\"Brody Lassner\":1.545038112487116,\"Lukas Shelley\":1.4010400303194634,\"Sebastian Weyer\":1.4203953461445198,\"Lucas Etter\":1.429778755474906,\"Sei Sugama\":1.6070450334866195,\"Kevin Gerhardt\":1.416800374867384,\"Mats Valk\":1.5690393225007426,\"Cornelius Dieckmann\":1.656025758660255,\"Christopher Olson\":1.9823096432763412,\"Breandan Vallance\":1.8346765853119076,\"Andrew Ricci\":1.880098091993197,\"Dwyane Ramos\":1.6568402191290614,\"Crimson Arradaza\":1.6270298344596466,\"Alexey Tsvetkov\":1.6295831285617324,\"eff\":1.5489423425812683,\"Sean Patrick Villanueva\":1.661795012377175,\"Jasper Murray\":1.634757689434925,\"Zhouheng Sun\":2.000542967862581,\"Fahmi Aulia Rachman\":1.8304064516587886,\"Kian Mansour\":1.9303041705956978,\"Vincent Wong\":1.968087479990089,\"Austin Moore\":1.9737684830504665,\"Thom Barlow\":2.378189832994438,\"Alexander Lau\":2.1319741958340135,\"Krzysztof Bloch\":1.5661784825444174,\"Xuanyi Geng\":1.121664903843137,\"Yi Shen\":1.2486900071828688,\"Qixian Cao\":1.354466036884866},\"lse\":\"alg\",\"mcc\":{\"variant\":\"x-shift\",\"algOnly\":true,\"xIn\":2.25,\"xLead\":0},\"tokalg\":true,\"halves2\":true,\"xalg\":\"none\",\"cons\":{\"from\":\"model/consistency.json (tools/choice-rank.js --feats=classes,gens,ft,seq --nonneg=classes --lambda=3 on the v4 time score)\",\"cost\":{\"U\":2.180851515595647,\"U2\":5.037740432012108,\"R\":0,\"R2\":0,\"L\":1.7051798962870075,\"L2\":0,\"F\":3.7203074855889953,\"F2\":7.2859159303499625,\"B\":6.513498807525777,\"D\":0,\"D2\":0,\"rl\":1.6901283757809047,\"udfb\":3.730238115098463,\"M\":0,\"M2\":0,\"ES\":6.2536894133122924,\"xin\":1.0295765696664825,\"xend\":6.231877932530306,\"yz\":8.484002524358111,\"gens\":4.1401051863128595,\"regrip\":4.316475215938906,\"thumb\":-3.4638641397716516,\"push\":0.20765710483340188,\"ring\":3.423147643819028,\"flick2\":-1.0506179178198287,\"twofinger\":3.810682423209719,\"hands\":0.30173055961589096,\"h2pair\":-1.4218970949446263,\"r2u\":1.093829190570321}},\"rank\":{\"from\":\"choice-rank.js --fit --addpro on complete lists to bound 66 (OLL, PLL, COLL, CMLL, ZBLL), 2026-12-23\",\"fitsets\":[\"OLL\",\"PLL\",\"COLL\",\"CMLL\",\"ZBLL\"],\"lambda\":3,\"beta\":0.29260370035539496,\"ll\":-9786.60589571425,\"cost\":{\"U\":1.1724469147023593,\"U2\":0,\"R\":0.8612137285525676,\"R2\":0,\"L\":2.263271671082675,\"L2\":3.0107070829404337,\"F\":3.572326206143223,\"F2\":3.291868544298882,\"B\":5.201004665236378,\"D\":0.8408582629909473,\"D2\":0,\"rl\":2.7997069057723074,\"udfb\":3.6823611910069847,\"M\":1.7499136537149005,\"M2\":0,\"ES\":5.14244918967485,\"xin\":11.425801613533954,\"xend\":4.685918218173263,\"yz\":7.030781459855771,\"gens\":4.015201104098393,\"regrip\":2.2509733804602337,\"thumb\":-3.609759440374539,\"push\":0.10834650758709786,\"ring\":2.1187531047856325,\"flick2\":1.7946829927371375,\"twofinger\":3.1693326462814784,\"hands\":-0.023360519766484324,\"h2pair\":-0.269676925340373,\"r2u\":1.2861643136889722}}}","model/time-model-oh.json":"{\"note\":\"one-handed model: model/mccoh.js DP, costs fitted by tools/fit-oh.js on OH-tagged community algs; seconds (m_all, pauses) fitted by tools/fit-oh-time.js on reco.nz OH reconstructions\",\"oh\":true,\"mcc\":{\"variant\":\"oh\",\"params\":{\"regrip\":0.6037,\"rep\":0.257,\"start\":0.1038,\"U\":1,\"Up\":0.6,\"U2\":1.36,\"Uoff\":0,\"Ualt\":0.5184,\"R\":0.6867,\"Rp\":1.0482,\"R2\":1.9,\"R2mid\":0.1586,\"wide\":1.3107,\"M\":4.703,\"Mp\":2.1466,\"M2\":3.1452,\"F\":2.576,\"Fp\":2.5156,\"F2\":4.8657,\"Foff\":0,\"D\":1.8652,\"Dp\":4.0249,\"D2\":2.4793,\"B\":5.3985,\"B2\":6.4,\"L\":3.12,\"L2\":4.1216,\"S\":3.0358,\"S2\":8,\"E\":3.6008,\"E2\":8,\"x\":2.576,\"x2\":8,\"rot\":1.8915,\"rot2\":7.5659,\"rotLead\":1.5132}},\"w\":{\"m_all\":0.04133718683691066,\"n_first\":0.869420058527948,\"n_intuitive\":0,\"n_alg\":0,\"h_bits\":0.0166,\"t_turn\":0.052030660930450966,\"t_rot_lead\":0,\"t_rot_alg\":0.05381063554784656,\"t_rot_int\":0.1295150772211631},\"fit\":{\"sets\":[\"OLL\",\"PLL\",\"COLL\",\"CMLL\",\"ZBLL\",\"2GLL\",\"OLLCP\",\"ZBLS\",\"OCLL\",\"EPLL\"],\"loss_pct\":9.274676484178919,\"perSet\":{\"OLL\":{\"oh\":{\"pct\":13.598178513853975,\"rank\":24.995664983164982,\"top1\":0.12131781473886735,\"n\":57},\"v5_2h\":{\"pct\":16.742619596128364,\"rank\":26.11392939419255,\"top1\":0.16209178248651937,\"n\":57}},\"PLL\":{\"oh\":{\"pct\":12.05674622305431,\"rank\":13.663522984951559,\"top1\":0.19104308390022676,\"n\":21},\"v5_2h\":{\"pct\":28.55224428486985,\"rank\":26.694526901669764,\"top1\":0.12190270047412904,\"n\":21}},\"COLL\":{\"oh\":{\"pct\":13.16712115123801,\"rank\":27.340483201009533,\"top1\":0.12121727847070614,\"n\":42},\"v5_2h\":{\"pct\":24.59345510406619,\"rank\":37.86885398477062,\"top1\":0.16602057029412182,\"n\":42}},\"CMLL\":{\"oh\":{\"pct\":14.215666255529646,\"rank\":30.455514704194766,\"top1\":0.11205921302394095,\"n\":42},\"v5_2h\":{\"pct\":22.521257418846982,\"rank\":34.781886128270465,\"top1\":0.16452765654169899,\"n\":42}},\"ZBLL\":{\"oh\":{\"pct\":7.649113290432215,\"rank\":4.625635696079621,\"top1\":0.41988762794837575,\"n\":428},\"v5_2h\":{\"pct\":22.830126055504444,\"rank\":10.056028745397906,\"top1\":0.31867591131609824,\"n\":428}},\"2GLL\":{\"oh\":{\"pct\":2.880153827916043,\"rank\":2.510615079365079,\"top1\":0.6688492063492064,\"n\":84},\"v5_2h\":{\"pct\":6.396123688103774,\"rank\":3.6996031746031752,\"top1\":0.5783730158730159,\"n\":84}},\"OLLCP\":{\"oh\":{\"pct\":13.195520272673418,\"rank\":16.53390502398458,\"top1\":0.18547367433248352,\"n\":215},\"v5_2h\":{\"pct\":20.198615218121322,\"rank\":22.19236527454434,\"top1\":0.2378804303431706,\"n\":215}},\"ZBLS\":{\"oh\":{\"pct\":2.917120219390707,\"rank\":5.8033096926713945,\"top1\":0.6378250591016549,\"n\":47},\"v5_2h\":{\"pct\":7.370070878982124,\"rank\":8.4774231678487,\"top1\":0.5328605200945625,\"n\":47}},\"OCLL\":{\"oh\":{\"pct\":13.424925229280548,\"rank\":29.489285714285717,\"top1\":0.07142857142857144,\"n\":7},\"v5_2h\":{\"pct\":21.014285714285712,\"rank\":32.52142857142857,\"top1\":0.07142857142857142,\"n\":7}},\"EPLL\":{\"oh\":{\"pct\":5.22107951707815,\"rank\":6.441666666666667,\"top1\":0.35833333333333334,\"n\":4},\"v5_2h\":{\"pct\":20.444964838314235,\"rank\":20.222916666666666,\"top1\":0.22916666666666666,\"n\":4}}},\"date\":\"2026-12-22T20:35:15.435Z\",\"respell\":{\"K\":3,\"iters\":2}},\"timeFit\":{\"n\":510,\"solvers\":39,\"rmse\":0.9144721966318056,\"r2\":0.6968657411090797,\"byMethod\":{\"CFOP\":{\"n\":247,\"e\":-43.09721879044938},\"Roux\":{\"n\":240,\"e\":-29.737987225505467},\"ZZ\":{\"n\":13,\"e\":-5.936054446991666},\"ZB\":{\"n\":10,\"e\":0.42401553774684597}},\"m_all_anchored\":0.019150025902567678,\"date\":\"2026-12-22T20:36:02.135Z\"},\"solvers\":{\"Patrick Ponce\":1.0863620469543516,\"Yiheng Wang\":1.1091607333234386,\"Zhen Chen\":1.0173177625592453,\"Leon Marcell Alamanda\":1.3606849299651145,\"Andrey Che\":1.1788599853743116,\"Luke Garrett\":1.1687608283768443,\"Muhammad Faeyza Koda\":1.089139541236799,\"Radosław Marcinek\":1.187449333883038,\"Jonas Pilhöfer\":1.235709695996099,\"Johnny Morello Kerlaff\":1.2319032633287588,\"Seung Hyuk Nahm\":1.2308564721700066,\"Max Park\":1.137505867783414,\"Brian Johnson\":1.309041262320055,\"Alejandro Daniel Salceda Corvera\":1.2106820974987536,\"Ruihang Xu\":1.2712876315877046,\"Yoochan Hong\":1.1789301114540836,\"Yibo Wang\":1.6362292727525198,\"Dhruva Sai Meruva\":1.0371046908355444,\"Tee Kai Yang\":1.3148321966967054,\"Knut Skaug Haraldsen\":1.3496063308115676,\"Juliette Sébastien\":1.3245840767601735,\"Crimson Arradaza\":1.1062073515433373,\"Akash Sreedharan\":1.3784841033944575,\"Elijah La Porte\":1.207210459050725,\"Dwyane Ramos\":1.2956011185151743,\"Reuel Franz Ramirez Magracia\":1.3049266900106666,\"Nicholas Archer\":1.2856678609443803,\"Fahmi Aulia Rachman\":1.2102423161382498,\"Takumi Kato\":1.4540760279493588,\"Eden Robinson-Rechavi\":1.08422250159433,\"Alexey Tsvetkov\":1.3399818733817157,\"Fouzan Zayn\":1.3624854002828932,\"Zhouheng Sun\":1.4043741323676069,\"Magnus Lensch\":1.276916608755319,\"Pranav Gadge\":1.1835040577329887,\"Tyler Gee\":1.4523856007761275,\"Phil Yu\":1.5798985295857078,\"Neil Morales\":1.528218129108792,\"Kim Roger Haraldsen\":1}}","model/token-mcc.json":"{\"U\":1.033,\"U'\":0.965,\"U2\":3.146,\"D\":1.934,\"D'\":1.871,\"D2\":5.54,\"R\":0.965,\"R'\":0.979,\"R2\":2.815,\"L\":1.438,\"L'\":1.05,\"L2\":3.513,\"F\":1.605,\"F'\":1.255,\"F2\":4.489,\"B\":2.405,\"B'\":2.286,\"B2\":4.719,\"u\":1.447,\"u'\":1.269,\"u2\":0.565,\"d\":6.078,\"d'\":5.833,\"d2\":0.439,\"r\":1.531,\"r'\":1.638,\"r2\":2.963,\"l\":1.518,\"l'\":1.308,\"l2\":2.747,\"f\":0.995,\"f'\":1.181,\"f2\":0.071,\"b\":0,\"b'\":0.017,\"b2\":0,\"M\":1.519,\"M'\":1.396,\"M2\":3.322,\"E\":0.387,\"E'\":0.416,\"E2\":4.941,\"S\":0.673,\"S'\":1.975,\"S2\":0,\"x\":5.442,\"x'\":5.696,\"x2\":3.772,\"y\":4.465,\"y'\":4.431,\"y2\":15.048,\"z\":1.437,\"z'\":0.892,\"z2\":0.61}","model/step-habits.json":"{\"slices\":[\"cross\",\"xcross\",\"xxcross\",\"eocross\",\"eoline\",\"222\",\"223\",\"eopair\"],\"pair\":[\"pair1\",\"pair2\",\"pair3\",\"pair4\"],\"2h\":{\"slices\":{\"each\":{\"M\":0.17,\"E\":0.17,\"S\":0.17},\"start\":{\"r\":0,\"l\":0,\"R\":0.15,\"L\":0.15,\"*\":0.11}},\"start\":{\"start\":{\"r\":0,\"l\":0,\"R\":0.15,\"L\":0.15,\"*\":0.11}},\"pair\":{\"each\":{\"y\":-0.11,\"r\":0.1,\"l\":0.1}}},\"oh\":{\"slices\":{\"each\":{\"M\":0.22,\"E\":0.22,\"S\":0.22},\"start\":{\"r\":0,\"l\":0,\"R\":0.15,\"L\":0.15,\"*\":0.11}},\"start\":{\"start\":{\"r\":0,\"l\":0,\"R\":0.15,\"L\":0.15,\"*\":0.11}},\"pair\":{\"each\":{\"u\":0.17,\"d\":0.17,\"M\":0.16,\"E\":0.16,\"S\":0.16}}},\"source\":\"seconds, REPORT section 12. slices, start: tools/first-step.js and .py. The start is counted from the cheapest turn (r or l) and holds for every first step; slices: first steps whose pieces are placed by the centres (pros use a slice in 1% of CFOP crosses, 0 of 58 in ZZ, 1 of 26 in Petrus, but in 24% and 40% of Roux first blocks). pair: tools/pair-habits.js and .py, the pairs of CFOP\"}"};
  FILES['script.js'] = "const ALG_SPEED_DEFAULTS = { wristMult: 0.836, pushMult: 1.2, ringMult: 1.72, destabilize: 0.245, addRegrip: 0.25, double: 3.23, sesliceMult: 1.25, overWorkMult: 0.395, moveblock: 0.28, rotation: 4.8 };\n\nconst STEP_PENALTIES = { D: 0, F: 2.41, B: 3.5, wideRL: 2.3, wideUDFB: 3.02, wideOther: 3.31, rotMidY: 0, natural: 1.68 };\n\nconst PLANNING_OFF_SCORING = {\n    mcc: { ...ALG_SPEED_DEFAULTS },\n    pen: { ...STEP_PENALTIES },\n};\nconst DEFAULT_SCORING = { mcc: ALG_SPEED_DEFAULTS, pen: STEP_PENALTIES };\nfunction scoringFor(settings) {\n    return settings && settings.planning === false ? PLANNING_OFF_SCORING : DEFAULT_SCORING;\n}\n\nfunction stepPenalty(alg, P = STEP_PENALTIES) {\n    let total = 0;\n    // (A plain loop: this runs for every candidate of every search.)\n    const text = String(alg || '');\n    // Plain single spaces (every generated alg) split without a regex.\n    const tokens = /[^\\S ]/.test(text) ? text.split(/\\s+/) : text.split(' ');\n    let i = 0;\n    for (const t of tokens) {\n        if (!t) continue;\n        const c = t[0];\n        if (c === 'D') total += P.D;\n        else if (c === 'F') total += P.F;\n        else if (c === 'B') total += P.B;\n        else if (c === 'r' || c === 'l') total += P.wideRL;\n        else if (c === 'u' || c === 'd' || c === 'f' || c === 'b') total += P.wideUDFB;\n        else if (c === 'M' || c === 'E' || c === 'S') total += P.wideOther;\n        else if (c === 'y' && i > 0) total += P.rotMidY;\n        i++;\n    }\n    if (i && P.natural) total += P.natural * algSurprise(tokens);\n    return total;\n}\n\n// Standard human F2L algorithms (front-right slot unless noted), one per line;\n// left-right mirrors are added by code. Lines starting with # are headings.\nconst HUMAN_F2L_ALGS = `\n# --- basic inserts and triggers\nR U R'\nR U' R'\nR U2 R'\nR' U R\nR' U' R\nR' U2 R\nF' U' F\nF' U F\nF' U2 F\nF U F'\nF U' F'\nU R U' R'\nU' R U R'\nU R U R'\nU' R U' R'\nU' F' U F\nU F' U' F\nU R U2 R'\nU' R U2 R'\nR U R' U' R U R'\nR U' R' U R U' R'\nR U R' U' R U R' U' R U R'\nR' F R F'\nF R' F' R\nR U R' U'\nR' F' R\nr U' r'\nr U r'\nr U2 r'\nr' U' r\nr' U r\nd R' U R\nd R' U' R\nd R' U2 R\ny' U' R' U R\ny' U R' U' R\ny' R' U' R\ny' R' U R\ny U' L' U L\ny U L' U' L\ny L' U' L\nd' L' U L\nR U R' F R' F' R\nR U' R' F R' F' R\n# --- the 41 cases, FR slot (with common alternatives)\nU R U' R'\ny' U' R' U R\nU' F' U F\ny' R' U' R\nF' U' F\nR U R'\nU' R U R' U2 R U' R'\ny' U R' U' R U2 R' U R\nU F' U' F U2 F' U F\nU' R U2 R' U2 R U' R'\ny' U R' U2 R U2 R' U R\nd R' U2 R U2 R' U R\nU' R U' R' U F' U' F\nU' R U R' U R U R'\nU' R U2 R' U F' U' F\nR U' R' U R U' R' U2 R U' R'\nR U R' U2 R U' R' U R U' R'\ny' R' U2 R U R' U' R\ny' U R' U R U' R' U' R\nd R' U R U' R' U' R\nU' R U' R' U R U R'\nR' D' R U' R' D R U R U' R'\ny' R' U R U2 R' U R\nR U' R' U2 F' U' F\nR U2 R' U' R U R'\ny' R' U2 R U R' U' R\nU R U2 R' U R U' R'\ny' U' R' U2 R U' R' U R\nU2 R U R' U R U' R'\ny' U2 R' U' R U' R' U R\nr U' r' U2 r U r'\nU R U' R' U' R U' R' U R U' R'\nU2 R2 U2 R' U' R U' R2\nF U R U' R' F' R U' R'\nU F R' F' R U R U' R'\nU' R' F R F' R U' R'\nU' F' R U R' U' R' F R\nU R U' R' U' F' U F\nR U' R' U R U' R'\nR U R' U' F R' F' R\nR U R' U' R U R'\nR U' R' U' R U R' U2 R U' R'\nR' F R F' R U' R' U R U' R'\nR U' R' d R' U R\nR U R' U' R U R' U' R U R'\nU' R U' R' U2 R U' R'\nU R U R' U2 R U R'\nU' R U R' d R' U' R\nU F' U F U' F' U' F\nR2 U2 F R2 F' U2 R' U R'\nR U' R' U' R U R' U2 R U' R'\nR U' R' U R U2 R' U R U' R'\nR U' R' F' L' U2 L F\nR U2 R U R' U R U2 R2\nR U' R' r U' r' U2 r U r'\nR2 U2 R' U' R U' R' U2 R'\nR U R' U2 R U2 R' U R U' R'\nR U2 R' U R U2 R' U F' U' F\n# --- more common alternatives\nU' R U' R' U R U R'\nU R U' R' U R U' R' U R U' R'\nU' R U R' U R U R'\nR U R' U2 R U R' U' R U R'\nU R' F R F' U R U' R'\nU2 R U R' U F' U' F\nR' F' R U R U' R' F\nU' R' U2 R U R' U R\nF U2 F' U' R U R'\nR' U2 R2 U R2 U R\nR U2 R2 F R F'\nR2 U R2 U R2 U2 R2\ny' U2 R' U R U' R' U' R\ny' U R' U R U' R' U' R\nd R' U' R U2 R' U R\ny' U' R' U R U R' U R\nR U' R2 F R F'\nU2 R U' R' U' F' U' F\nF' U F U2 R U R'\nU' F' U F U R U R'\nR U' R' U F' U F\nD R U' R' D'\nD' R U R' D\nD R U R' D'\nD' R U' R' D\nD R U2 R' D'\nD' R U2 R' D\n# --- back-right slot without rotation\nR' U R U' R' U R\nR' U' R U R' U' R\nU R' U R\nU' R' U' R\nU R' U' R U2 R' U R\nU' R' U2 R U2 R' U R\nR' U2 R U R' U' R\nU R' U2 R U' R' U R\nU2 R' U' R U' R' U R\nU' R' U R U' R' U' R\nR' U' R U2 R' U R\nU R' U R U' R' U' R\nR' U R U2 R' U' R\nB U B'\nB' U B\nB' U' B\nU' B U' B'\nU B' U B\nR' U R U2 R' U R\nr' U r U2 r' U r\n# --- front-left / back-left slot without rotation (written out, besides generated mirrors)\nL' U' L\nL' U L\nU' L' U L\nU L' U' L\nL U L'\nL U' L'\nU L U' L'\nU' L U L'\nL' U2 L U L' U' L\nU L' U2 L U' L' U L\nL U2 L' U' L U L'\n# --- keyhole / multislot style\nD R U R' D'\nD' R U' R' D\nR U' R' D R U R' D'\nF' U F U' R U R'\nR U R' F' U' F\nU' R' F R F'\nF R U R' U' F'\nF' U' F R U R'\n`;\n\nfunction proStepAlgs() {\n    return typeof PRO_STEP_ALGS !== 'undefined' ? PRO_STEP_ALGS : require('./pro-steps.js').PRO_STEP_ALGS;\n}\n\nconst NATURALNESS = { order: 3, discount: 0.95, floor: 0.02, proWeight: 3 };\n\n// Every move token (faces, wide turns, slices, rotations; plain, ' and 2) and the end token.\nconst NATURAL_VOCAB = [...'UDFBRLudfbrlMESxyz'].flatMap(f => [f, `${f}'`, `${f}2`]).concat('</s>');\nconst NATURAL_VOCAB_SIZE = NATURAL_VOCAB.length;\n\nfunction naturalTokens(alg) {\n    const raw = Array.isArray(alg) ? alg : String(alg || '').split(/\\s+/);\n    const out = [];\n    for (const t of raw) {\n        if (!t) continue;\n        const c = t[0];\n        out.push(t.length === 3 && t[1] === '2' ? t.slice(0, 2) : t === `${c}'2` ? `${c}2` : t);\n    }\n    return out;\n}\n\nfunction mirrorMove(t) {\n    const c = t[0];\n    const face = { R: 'L', L: 'R', r: 'l', l: 'r' }[c] || c;\n    if (c === 'x' || c === 'M') return t;\n    const suffix = t.slice(1);\n    return face + (suffix === '2' ? '2' : suffix === \"'\" ? '' : \"'\");\n}\n\nfunction buildNaturalnessModel({ excludeSolve = 0, proWeight = NATURALNESS.proWeight, proSteps = null, order = NATURALNESS.order, discount = NATURALNESS.discount, corpus = null } = {}) {\n    const { floor } = NATURALNESS;\n    const D = discount;\n    let algs;\n    if (corpus) algs = corpus.slice();\n    else {\n        algs = HUMAN_F2L_ALGS.split('\\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));\n        (proSteps || proStepAlgs()).forEach((steps, k) => {\n            if (k + 1 === excludeSolve) return;\n            for (let n = 0; n < proWeight; n++) algs.push(...steps);\n        });\n    }\n    // counts[n]: context (n previous tokens, space-joined) -> Map(token -> count);\n    // the highest order holds raw counts, lower orders Kneser-Ney continuation counts.\n    const counts = Array.from({ length: order }, () => new Map());\n    const add = (m, ctx, w) => {\n        let c = m.get(ctx);\n        if (!c) m.set(ctx, (c = new Map()));\n        c.set(w, (c.get(w) || 0) + 1);\n    };\n    const start = Array(order - 1).fill('<s>');\n    for (const alg of algs) {\n        const toks = naturalTokens(alg);\n        for (const seq of [toks, toks.map(mirrorMove)]) {\n            const s = [...start, ...seq, '</s>'];\n            for (let i = order - 1; i < s.length; i++) add(counts[order - 1], s.slice(i - order + 1, i).join(' '), s[i]);\n        }\n    }\n    for (let n = order - 2; n >= 0; n--) {\n        const seen = new Set();\n        for (const [ctx, ws] of counts[n + 1]) {\n            const lower = ctx.split(' ').slice(1).join(' ');\n            for (const w of ws.keys()) {\n                const key = `${lower}\\u0001${w}`;\n                if (seen.has(key)) continue;\n                seen.add(key);\n                add(counts[n], lower, w);\n            }\n        }\n    }\n    const totals = counts.map(m => new Map([...m].map(([ctx, ws]) => [ctx, [...ws.values()].reduce((a, b) => a + b, 0)])));\n    function bits(ctx, w) {\n        let p = 1 / NATURAL_VOCAB_SIZE;\n        for (let n = 0; n < order; n++) {\n            const cx = n === 0 ? '' : ctx.slice(ctx.length - n).join(' ');\n            const c = counts[n].get(cx);\n            if (!c) continue;\n            const tot = totals[n].get(cx);\n            p = Math.max((c.get(w) || 0) - D, 0) / tot + (D * c.size / tot) * p;\n        }\n        return -Math.log2((1 - floor) * p + floor / NATURAL_VOCAB_SIZE);\n    }\n    const fast = order === 3;\n    const ids = new Map(NATURAL_VOCAB.map((t, i) => [t, i]));\n    const V = NATURAL_VOCAB.length; // ids 0..V-1; V = '<s>'\n    const table = fast ? new Float64Array((V + 1) * (V + 1) * V).fill(-1) : null;\n    const names = [...NATURAL_VOCAB, '<s>'];\n    const END = ids.get('</s>');\n    function surprise(alg) {\n        const toks = naturalTokens(alg);\n        if (!toks.length) return 0;\n        if (fast) {\n            let a = V, b = V, total = 0;\n            for (let i = 0; i <= toks.length; i++) {\n                const w = i < toks.length ? ids.get(toks[i]) : END;\n                if (w === undefined) return slowSurprise(toks);\n                const k = (a * (V + 1) + b) * V + w;\n                let x = table[k];\n                if (x < 0) x = table[k] = bits([names[a], names[b]], names[w]);\n                total += x;\n                a = b;\n                b = w;\n            }\n            return total;\n        }\n        return slowSurprise(toks);\n    }\n    function slowSurprise(toks) {\n        const s = [...start, ...toks, '</s>'];\n        let total = 0;\n        for (let i = order - 1; i < s.length; i++) total += bits(s.slice(i - order + 1, i), s[i]);\n        return total;\n    }\n    function trigramBits(a, b, w) {\n        const k = (a * (V + 1) + b) * V + w;\n        let x = table[k];\n        if (x < 0) x = table[k] = bits([names[a], names[b]], names[w]);\n        return x;\n    }\n    const incremental = fast ? { trigramBits, tokenId: t => ids.get(t), START: V, END } : null;\n    return { surprise, bits, algs: algs.length, incremental };\n}\n\nlet f2lCorpusCache = null;\nfunction f2lCorpusAlgs() {\n    if (!f2lCorpusCache) {\n        const set = new Set();\n        const add = (alg) => {\n            const toks = naturalTokens(alg);\n            if (toks.length) for (const seq of [toks, toks.map(mirrorMove)]) set.add(seq.join(' '));\n        };\n        HUMAN_F2L_ALGS.split('\\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).forEach(add);\n        for (const steps of proStepAlgs()) steps.slice(1).forEach(add);\n        f2lCorpusCache = [...set];\n    }\n    return f2lCorpusCache;\n}\n\nconst PAIR_CHOICE_LOOK = [0.54, 0.78, 0.45, -1.43, -5.66];\nconst PAIR_PLANNING = { look: [0.4, -0.8, 0.24, -1.4, -5.58], plan: [0.6, -1.59, 0.78, 2.54] };\n\nlet naturalnessModel = null;\nfunction algSurprise(alg) {\n    if (!naturalnessModel) naturalnessModel = buildNaturalnessModel();\n    return naturalnessModel.surprise(alg);\n}\nfunction currentNaturalnessModel() {\n    if (!naturalnessModel) naturalnessModel = buildNaturalnessModel();\n    return naturalnessModel;\n}\nfunction useNaturalnessModel(model) {\n    naturalnessModel = model;\n}\n\nconst MCC_UPPER = new Map();\nfunction mccUpper(t) {\n    let u = MCC_UPPER.get(t);\n    if (u === undefined) {\n        u = Object.keys({ [t.toUpperCase()]: 0 })[0];\n        if (MCC_UPPER.size < 4096) MCC_UPPER.set(t, u);\n    }\n    return u;\n}\n\nfunction algSpeed(sequence, ignoreErrors = false, ignoreauf = false, wristMult = ALG_SPEED_DEFAULTS.wristMult, pushMult = ALG_SPEED_DEFAULTS.pushMult, ringMult = ALG_SPEED_DEFAULTS.ringMult, destabilize = ALG_SPEED_DEFAULTS.destabilize, addRegrip = ALG_SPEED_DEFAULTS.addRegrip, double = ALG_SPEED_DEFAULTS.double, sesliceMult = ALG_SPEED_DEFAULTS.sesliceMult, overWorkMult = ALG_SPEED_DEFAULTS.overWorkMult, moveblock = ALG_SPEED_DEFAULTS.moveblock, rotation = ALG_SPEED_DEFAULTS.rotation, resume = null, stopAt = undefined) {\n    function test(splitSeq, upperSeq, lGrip, rGrip, speed) {\n        let lThumb = [-1, \"home\"];\n        let lIndex = [-1, \"home\"];\n        let lMiddle = [-1, \"home\"];\n        let lRing = [-1, \"home\"];\n        let rThumb = [-1, \"home\"];\n        let rIndex = [-1, \"home\"];\n        let rMiddle = [-1, \"home\"];\n        let rRing = [-1, \"home\"];\n        let lOhCool = -1;\n        let rOhCool = -1;\n        let lWrist = lGrip;\n        let rWrist = rGrip;\n        let grip = 1;\n        let udgrip = -1;\n        let prevSpeed = null;\n        let firstMoveSpeed = null;\n\n        function overwork(finger, locationPrefer, penalty = overWorkMult) {\n            if (finger[1] != locationPrefer) {\n                if (speed - finger[0] < penalty) {\n                    return penalty - speed + finger[0]\n                }\n            }\n            return 0\n        }\n        for (let j = 0; j < splitSeq.length; j++) {\n            let move = splitSeq[j];\n            let normalMove = upperSeq[j];\n            let prevMove = j == 0 ? \" \" : upperSeq[j - 1];\n            if (prevSpeed !== null) {\n                firstMoveSpeed = speed\n                speed = prevSpeed\n            }\n            if (j < splitSeq.length - 1) {\n                if ((move[0] == \"U\" && splitSeq[j + 1][0] == \"D\") || (move[0] == \"D\" && splitSeq[j + 1][0] == \"U\")) {\n                    prevSpeed = speed;\n                }\n            }\n            switch (normalMove) {\n                case \"R'\":\n                    if (rWrist == 2) { rWrist = 0 } else if (rWrist > -1 && !(lWrist >= 1 && rWrist <= 0)) { rWrist-- } else { return [j, speed, lWrist, rWrist - 1, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += wristMult;\n                    break;\n                case \"R\":\n                    if (rWrist < 2 && !(lWrist <= -1 && rWrist >= 0)) { rWrist++ } else { return [j, speed, lWrist, rWrist + 1, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += wristMult;\n                    break;\n                // three quarters the long way round: the wrist goes from one end of its range to the other\n                case \"R3\":\n                    if (rWrist == -1) { rWrist = 2 } else { return [j, speed, lWrist, rWrist + 3, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += (2 * double - 1) * wristMult;\n                    break;\n                case \"R3'\":\n                    if (rWrist >= 1) { rWrist = -1 } else { return [j, speed, lWrist, rWrist - 3, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += (2 * double - 1) * wristMult;\n                    break;\n                case \"R2\":\n                    if (rWrist >= 1 && lWrist < 1) { rWrist = -1 } else if (lWrist > -1) { rWrist += 2 } else { return [j, speed, lWrist, (rWrist > 0) ? rWrist - 2 : rWrist + 2, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += double * wristMult;\n                    break;\n                case \"U\":\n                    if (rWrist == 0 && (rThumb[0] + overWorkMult <= speed || rThumb[1] != \"top\") && rIndex[1] != \"m\") {\n                        if (overwork(rIndex, \"home\") <= overwork(rMiddle, \"home\")) {\n                            speed += overwork(rIndex, \"home\");\n                            speed++;\n                            rIndex = [speed, \"uflick\"];\n                        } else {\n                            speed += overwork(rMiddle, \"home\");\n                            speed++;\n                            rIndex = [speed, \"uflick\"];\n                            rMiddle = [speed, \"uflick\"];\n                        }\n                    } else if (rWrist == 1 && lWrist == 0) {\n                        speed += overwork(lIndex, \"uflick\");\n                        if (prevMove == \"B'\") { speed += moveblock + pushMult } else if (prevMove[0] == \"B'\") { speed += moveblock * 0.5 + pushMult } else { speed += pushMult }\n                        lIndex = [speed, \"home\"];\n                    } else if (lWrist == 0 && prevMove[0] != \"F\" && prevMove[0] != \"B\") {\n                        if (lIndex[1] == \"uflick\") {\n                            speed += overwork(lIndex, \"eido\", 0.75 * overWorkMult);\n                            speed = Math.max(speed, lOhCool + 2.5);\n                        } else {\n                            speed += overwork(lIndex, \"eido\", 1.25 * overWorkMult);\n                        }\n                        speed += 1.15 * pushMult;\n                        lIndex = [speed, \"uflick\"];\n                        lOhCool = speed;\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"U'\":\n                    if (lWrist == 0 && (lThumb[0] + overWorkMult <= speed || lThumb[1] != \"top\") && lIndex[1] != \"m\") {\n                        if (overwork(lIndex, \"home\") <= overwork(lMiddle, \"home\")) {\n                            speed += overwork(lIndex, \"home\");\n                            speed++;\n                            lIndex = [speed, \"uflick\"];\n                        } else {\n                            speed += overwork(lMiddle, \"home\");\n                            speed++;\n                            lIndex = [speed, \"uflick\"];\n                            lMiddle = [speed, \"uflick\"];\n                        }\n                    } else if (lWrist == 1 && rWrist == 0) {\n                        speed += overwork(rIndex, \"uflick\");\n                        if (prevMove == \"B\") { speed += moveblock + pushMult } else if (prevMove[0] == \"B'\") { speed += moveblock * 0.5 + pushMult } else { speed += pushMult }\n                        rIndex = [speed, \"home\"];\n                    } else if (rWrist == 0 && prevMove[0] != \"F\" && prevMove[0] != \"B\") {\n                        if (rIndex[1] == \"uflick\") {\n                            speed += overwork(rIndex, \"eido\", 0.75 * overWorkMult);\n                            speed = Math.max(speed, rOhCool + 2.5);\n                        } else {\n                            speed += overwork(rIndex, \"eido\", 1.25 * overWorkMult);\n                        }\n                        speed += 1.15 * pushMult;\n                        rIndex = [speed, \"uflick\"];\n                        rOhCool = speed;\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"U2\":\n                    if (rWrist == 0 && (lIndex[1] == \"m\" || lWrist != 0 || (Math.max(overwork(rIndex, \"home\"), overwork(rMiddle, \"home\"), overwork(rRing, \"u2grip\")) <= Math.max(overwork(lIndex, \"home\"), overwork(lMiddle, \"home\"), overwork(lRing, \"u2grip\"))))) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"u2grip\", moveblock * overWorkMult);\n                        speed += double;\n                        rIndex = [speed, \"uflick\"];\n                        rMiddle = [speed, \"uflick\"];\n                    } else if (lWrist == 0) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"u2grip\", moveblock * overWorkMult);\n                        speed += double;\n                        lIndex = [speed, \"uflick\"];\n                        lMiddle = [speed, \"uflick\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"D\":\n                    if (lWrist == 0 && (rWrist != 0 || (Math.max(overwork(lRing, \"home\"), overwork(lMiddle, \"home\")) <= Math.max(overwork(rRing, \"dflick\"), overwork(rMiddle, \"home\"))))) {\n                        speed += overwork(lRing, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        if (prevMove[0] == \"B\") { speed += moveblock * 0.5 + ringMult } else { speed += ringMult }\n                        lRing = [speed, \"dflick\"];\n                    } else if (rWrist == 0 && prevMove[0] != \"B\") {\n                        speed += overwork(rRing, \"dflick\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += ringMult * pushMult;\n                        rRing = [speed, \"home\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"D'\":\n                    if (rWrist == 0 && (lWrist != 0 || (Math.max(overwork(rRing, \"home\"), overwork(rMiddle, \"home\")) <= Math.max(overwork(lRing, \"dflick\"), overwork(lMiddle, \"home\"))))) {\n                        speed += overwork(rRing, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        if (prevMove[0] == \"B\") { speed += moveblock * 0.5 + ringMult } else { speed += ringMult }\n                        rRing = [speed, \"dflick\"]\n                    } else if (lWrist == 0 && prevMove[0] != \"B\") {\n                        speed += overwork(lRing, \"dflick\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += ringMult * pushMult;\n                        lRing = [speed, \"home\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"D2\":\n                    if (rWrist == 0 && (lWrist != 0 || (Math.max(overwork(rMiddle, \"home\"), overwork(rRing, \"home\")) <= Math.max(overwork(lMiddle, \"home\"), overwork(lRing, \"home\"))))) {\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"home\");\n                        if (prevMove[0] == \"B\") { speed += moveblock * 0.5 + double * ringMult } else { speed += double * ringMult }\n                        rRing = [speed, \"dflick\"]\n                    } else if (lWrist == 0) {\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"home\");\n                        if (prevMove[0] == \"B\") { speed += moveblock * 0.5 + double * ringMult } else { speed += double * ringMult }\n                        lRing = [speed, \"dflick\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"F\":\n                    if (rWrist == -1) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += 1;\n                        rIndex = [speed, \"uflick\"]\n                    } else if (lWrist == 1 && move != \"f\") {\n                        speed += overwork(lRing, \"home\");\n                        if (prevMove[0] == \"D\") { speed += moveblock * 0.5 + ringMult } else { speed += 1 }\n                        lRing = [speed, \"dflick\"];\n                    } else if (rWrist == 1 && prevMove[0] != \"D\" && move != \"f\") {\n                        speed += overwork(rRing, \"dflick\");\n                        speed += ringMult * pushMult;\n                        rRing = [speed, \"home\"]\n                    } else if (lWrist == -1 && rWrist == 0 && overwork(rIndex, \"uflick\") == 0) {\n                        speed += 1;\n                        rIndex = [speed, \"fflick\"];\n                    } else if (lWrist == -1 && overwork(lIndex, \"uflick\") == 0 && prevMove[0] != \"U\") {\n                        speed += pushMult;\n                        lIndex = [speed, \"home\"]\n                    } else if (lWrist == -1 && grip == -1) {\n                        speed += overwork(lThumb, \"top\", 0.9 * overWorkMult)\n                        speed += overwork(lIndex, \"top\");\n                        if (prevMove[0] == \"D\") { speed += 1.8 } else { speed += 1 };\n                        lWrist++;\n                        lThumb = [speed, \"leftu\"];\n                        lIndex = [speed, \"top\"];\n                    } else if (lWrist == 0 && grip == -1) {\n                        speed += overwork(lThumb, \"bottom\");\n                        speed += overwork(lIndex, \"top\");\n                        if (prevMove[0] == \"D\") { speed += 2.05 } else { speed += 1.25 };\n                        lThumb = [speed, \"top\"]\n                        lIndex = [speed, \"top\"]\n                    } else if (rWrist == 0 && lWrist == 0 && move == \"f\") {\n                        speed += overwork(rIndex, \"uflick\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += 1;\n                        rIndex = [speed, \"fflick\"];\n                    } else if (j == 0 && rWrist == 0 && lWrist == 0) {\n                        speed += overwork(rThumb, \"top\");\n                        speed += 1;\n                        rThumb = [speed, \"rdown\"];\n                        rMiddle = [speed, \"uflick\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"F'\":\n                    if (lWrist == -1) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += 1;\n                        lIndex = [speed, \"uflick\"]\n                    } else if (rWrist == 1 && move != \"f\") {\n                        speed += overwork(rRing, \"home\");\n                        if (prevMove[0] == \"D\") { speed += moveblock * 0.5 + ringMult } else { speed += 1 }\n                        rRing = [speed, \"dflick\"];\n                    } else if (lWrist == 1 && prevMove[0] != \"D\" && move != \"f\") {\n                        speed += overwork(lRing, \"dflick\");\n                        speed += ringMult * pushMult;\n                        lRing = [speed, \"home\"]\n                    } else if (rWrist == -1 && lWrist == 0 && overwork(lIndex, \"uflick\") == 0) {\n                        speed += 1;\n                        lIndex = [speed, \"fflick\"];\n                    } else if (rWrist == -1 && overwork(rIndex, \"uflick\") == 0 && prevMove[0] != \"U\") {\n                        speed += pushMult;\n                        rIndex = [speed, \"home\"]\n                    } else if (rWrist == -1 && grip == 1) {\n                        speed += overwork(rThumb, \"top\", 0.9 * overWorkMult)\n                        speed += overwork(rIndex, \"top\");\n                        if (prevMove[0] == \"D\") { speed += 1.8 } else { speed += 1 };\n                        rWrist++;\n                        rThumb = [speed, \"rightu\"];\n                        rIndex = [speed, \"top\"]\n                    } else if (rWrist == 0 && grip == 1) {\n                        speed += overwork(rThumb, \"bottom\")\n                        speed += overwork(rIndex, \"top\");\n                        if (prevMove[0] == \"D\") { speed += 2.05 } else { speed += 1.25 };\n                        rThumb = [speed, \"top\"]\n                        rIndex = [speed, \"top\"]\n                    } else if (lWrist == 0 && rWrist == 0 && move == \"f'\") {\n                        speed += overwork(lIndex, \"uflick\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += 1;\n                        lIndex = [speed, \"fflick\"];\n                    }\n                    else if (j == 0 && rWrist == 0 && lWrist == 0) {\n                        speed += overwork(lThumb, \"top\");\n                        speed += 1;\n                        lThumb = [speed, \"rdown\"];\n                        lMiddle = [speed, \"uflick\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"F2\":\n                    if (rWrist == -1 && (lWrist != -1 || (Math.max(overwork(rIndex, \"home\"), overwork(rMiddle, \"home\"), overwork(rRing, \"u2grip\")) <= Math.max(overwork(lIndex, \"home\"), overwork(lMiddle, \"home\"), overwork(lRing, \"u2grip\"))))) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"u2grip\");\n                        speed += double;\n                        rIndex = [speed, \"uflick\"];\n                        rMiddle = [speed, \"uflick\"]\n                    } else if (lWrist == -1) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"u2grip\");\n                        speed += double;\n                        lIndex = [speed, \"uflick\"];\n                        lMiddle = [speed, \"uflick\"];\n                    } else if (rWrist == 1 && (lWrist != 1 || (Math.max(overwork(rMiddle, \"home\"), overwork(rRing, \"home\")) <= Math.max(overwork(lMiddle, \"home\"), overwork(lRing, \"home\"))))) {\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"home\");\n                        if (prevMove[0] == \"D\") { speed += double * ringMult + moveblock * 0.5 } else { speed += double * ringMult }\n                        rRing = [speed, \"dflick\"]\n                    } else if (lWrist == 1) {\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"home\");\n                        if (prevMove[0] == \"D\") { speed += double * ringMult + moveblock * 0.5 } else { speed += double * ringMult }\n                        lRing = [speed, \"dflick\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"L\":\n                    if (lWrist == 2) { lWrist = 0 } else if (lWrist > -1 && !(rWrist >= 1 && lWrist <= 0)) { lWrist-- } else { return [j, speed, lWrist - 1, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += wristMult;\n                    break;\n                case \"L'\":\n                    if (lWrist < 2 && !(rWrist <= -1 && lWrist >= 0)) { lWrist++ } else { return [j, speed, lWrist + 1, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += wristMult;\n                    break;\n                case \"L3'\":\n                    if (lWrist == -1) { lWrist = 2 } else { return [j, speed, lWrist + 3, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += (2 * double - 1) * wristMult;\n                    break;\n                case \"L3\":\n                    if (lWrist >= 1) { lWrist = -1 } else { return [j, speed, lWrist - 3, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += (2 * double - 1) * wristMult;\n                    break;\n                case \"L2\":\n                    if (lWrist >= 1 && rWrist < 1) { lWrist = -1 } else if (rWrist > -1) { lWrist += 2 } else { return [j, speed, (lWrist > 0) ? lWrist - 2 : lWrist + 2, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])] }\n                    speed += double * wristMult;\n                    break;\n                case \"B\":\n                    if (rWrist == 1) {\n                        speed += overwork(rIndex, \"home\");\n                        speed++;\n                        rIndex = [speed, \"uflick\"];\n                    } else if (lWrist == -1) {\n                        speed += overwork(lRing, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + ringMult } else { speed += ringMult }\n                        lRing = [speed, \"dflick\"];\n                    } else if (lWrist == 1 && prevMove[0] != \"U\" && prevMove[0] != \"D\") {\n                        if (lIndex[1] == \"uflick\") {\n                            speed += overwork(lIndex, \"eido\", 0.75 * overWorkMult);\n                            speed = Math.max(speed, lOhCool + 2.5);\n                        } else {\n                            speed += overwork(lIndex, \"eido\", 1.25 * overWorkMult);\n                        }\n                        speed += 1.15 * pushMult;\n                        lIndex = [speed, \"uflick\"];\n                        lOhCool = speed;\n                    } else if (lWrist == 0 && (rWrist == 1 || rWrist == -1)) {\n                        speed += overwork(lIndex, \"top\", 0.9 * overWorkMult);\n                        if (prevMove[0] == \"U\") { speed += 1.45 } else { speed += 1 }\n                        lIndex = [speed, \"leftdb\"];\n                    } else if (rWrist == -1 && prevMove[0] != \"U\") {\n                        speed += overwork(rRing, \"dflick\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += ringMult * pushMult;\n                        rRing = [speed, \"home\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"B'\":\n                    if (lWrist == 1) {\n                        speed += overwork(lIndex, \"home\");\n                        speed++;\n                        lIndex = [speed, \"uflick\"];\n                    } else if (rWrist == -1) {\n                        speed += overwork(rRing, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + ringMult } else { speed += ringMult }\n                        rRing = [speed, \"dflick\"];\n                    } else if (rWrist == 1 && prevMove[0] != \"U\" && prevMove[0] != \"D\") {\n                        if (rIndex[1] == \"uflick\") {\n                            speed += overwork(rIndex, \"eido\", 0.75 * overWorkMult);\n                            speed = Math.max(speed, rOhCool + 2.5);\n                        } else {\n                            speed += overwork(rIndex, \"eido\", 1.25 * overWorkMult);\n                        }\n                        speed += 1.15 * pushMult;\n                        rIndex = [speed, \"uflick\"];\n                        rOhCool = speed;\n                    } else if (rWrist == 0 && (lWrist == 1 || lWrist == -1)) {\n                        speed += overwork(rIndex, \"top\", 0.9 * overWorkMult);\n                        if (prevMove[0] == \"U\") { speed += 1.45 } else { speed += 1 }\n                        rIndex = [speed, \"rightdb\"];\n                    } else if (lWrist == -1 && prevMove[0] != \"U\") {\n                        speed += overwork(lRing, \"dflick\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += ringMult * pushMult;\n                        lRing = [speed, \"home\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"B2\":\n                    if (rWrist == 1 && (lWrist != 1 || (Math.max(overwork(rIndex, \"home\"), overwork(rMiddle, \"home\"), overwork(rRing, \"u2grip\")) <= Math.max(overwork(lIndex, \"home\"), overwork(lMiddle, \"home\"), overwork(lRing, \"u2grip\"))))) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"u2grip\");\n                        speed += double;\n                        rIndex = [speed, \"uflick\"];\n                        rMiddle = [speed, \"uflick\"]\n                    } else if (lWrist == 1) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"u2grip\");\n                        speed += double;\n                        lIndex = [speed, \"uflick\"];\n                        lMiddle = [speed, \"uflick\"];\n                    } else if (lWrist == -1 && (rWrist != -1 || (Math.max(overwork(rMiddle, \"home\"), overwork(rRing, \"home\")) > Math.max(overwork(lMiddle, \"home\"), overwork(lRing, \"home\"))))) {\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"home\");\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + double * ringMult } else { speed += double * ringMult }\n                        lRing = [speed, \"dflick\"]\n                    } else if (rWrist == -1) {\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"home\");\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + double * ringMult } else { speed += double * ringMult }\n                        rRing = [speed, \"dflick\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"S\":\n                    if (rWrist == 0 && (lWrist != 0 || overwork(rIndex, \"top\", 1.25 * overWorkMult) <= (moveblock * 0.5 + pushMult - 1) * sesliceMult)) {\n                        speed += overwork(rIndex, \"top\", 1.25 * overWorkMult);\n                        speed += sesliceMult;\n                        rIndex = [speed, \"sflick\"];\n                    } else if (lWrist == 0 && rWrist == -1) {\n                        speed += overwork(rIndex, \"home\", 1.25 * overWorkMult);\n                        speed += overwork(rThumb, \"top\", 1.25 * overWorkMult);\n                        speed += overwork(rMiddle, \"home\", 1.25 * overWorkMult)\n                        speed += sesliceMult;\n                        rThumb = [speed, \"top\"];\n                        rMiddle = [speed, \"eflick\"];\n                    } else if (lWrist == 0 && (rWrist == 0 || (rWrist == 1 && (prevMove == \"R\" || prevMove == \"L\")))) {\n                        speed += overwork(lIndex, \"uflick\", 1.25 * overWorkMult);\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + pushMult * sesliceMult } else { speed += pushMult * sesliceMult }\n                        lIndex = [speed, \"top\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])];\n                    }\n                    break;\n                case \"S'\":\n                    if (lWrist == 0 && (rWrist != 0 || overwork(lIndex, \"top\", 1.25 * overWorkMult) <= (moveblock * 0.5 + pushMult - 1) * sesliceMult)) {\n                        speed += overwork(lIndex, \"top\", 1.25 * overWorkMult);\n                        speed += sesliceMult;\n                        lIndex = [speed, \"sflick\"];\n                    } else if (rWrist == 0 && lWrist == -1) {\n                        speed += overwork(lIndex, \"home\", 1.25 * overWorkMult);\n                        speed += overwork(lThumb, \"bottom\", 1.25 * overWorkMult);\n                        speed += overwork(lMiddle, \"home\", 1.25 * overWorkMult);\n                        speed += sesliceMult;\n                        lThumb = [speed, \"top\"];\n                        lMiddle = [speed, \"eflick\"];\n                    } else if (rWrist == 0 && (lWrist == 0 || (lWrist == 1 && (prevMove == \"R\" || prevMove == \"L\")))) {\n                        speed += overwork(rIndex, \"uflick\", 1.25 * overWorkMult);\n                        if (prevMove[0] == \"U\") { speed += moveblock * 0.5 + pushMult * sesliceMult } else { speed += pushMult * sesliceMult }\n                        rIndex = [speed, \"top\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])];\n                    }\n                    break;\n                case \"S2\":\n                    if ((rWrist == -1 || rWrist == 1) && lWrist == 0) {\n                        speed += overwork(rThumb, \"home\");\n                        speed += overwork(rIndex, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"u2grip\");\n                        speed += sesliceMult * double;\n                        rMiddle = [speed, \"e\"];\n                        rIndex = [speed, \"e\"];\n                    } else if ((lWrist == -1 || lWrist == 1) && rWrist == 0) {\n                        speed += overwork(lThumb, \"home\");\n                        speed += overwork(lIndex, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"u2grip\");\n                        speed += sesliceMult * double;\n                        rMiddle = [speed, \"e\"];\n                        rIndex = [speed, \"e\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"E\":\n                    if ((rWrist == 1 || rWrist == -1) && lWrist == 0) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += sesliceMult;\n                        lIndex = [speed, \"e\"];\n                    } else if ((lWrist == 1 || lWrist == -1) && rWrist == 0 && prevMove[0] != \"B\") {\n                        speed += overwork(rIndex, \"e\");\n                        speed += sesliceMult * pushMult;\n                        rIndex = [speed, \"home\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"E'\":\n                    if ((lWrist == 1 || lWrist == -1) && rWrist == 0) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += sesliceMult;\n                        rIndex = [speed, \"e\"];\n                    } else if ((rWrist == 1 || rWrist == -1) && lWrist == 0 && prevMove[0] != \"B\") {\n                        speed += overwork(lIndex, \"e\");\n                        speed += sesliceMult * pushMult;\n                        lIndex = [speed, \"home\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"E2\":\n                    if ((lWrist == 1 || lWrist == -1) && rWrist == 0) {\n                        speed += overwork(rIndex, \"home\");\n                        speed += overwork(rMiddle, \"home\");\n                        speed += overwork(rRing, \"u2grip\");\n                        speed += sesliceMult * double;\n                        rIndex = [speed, \"e\"];\n                        rMiddle = [speed, \"e\"];\n                    } else if ((rWrist == 1 || rWrist == -1) && lWrist == 0) {\n                        speed += overwork(lIndex, \"home\");\n                        speed += overwork(lMiddle, \"home\");\n                        speed += overwork(lRing, \"u2grip\");\n                        speed += sesliceMult * double;\n                        lIndex = [speed, \"e\"];\n                        lMiddle = [speed, \"e\"];\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"M'\":\n                    if (lWrist == 0) {\n                        speed += overwork(lThumb, \"home\");\n                        speed += overwork(lIndex, \"m\");\n                        speed += overwork(lMiddle, \"m\");\n                        speed += overwork(lRing, \"m\");\n                        if (prevMove[0] == \"B\") { speed += 1.8 } else { speed += 1 }\n                        lThumb = [speed, \"home\"];\n                        lIndex = [speed, \"m\"];\n                        lMiddle = [speed, \"mflick\"];\n                        lRing = [speed, \"m\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"M\":\n                    if (lWrist == 0 && prevMove[0] != \"B\") {\n                        speed += overwork(lThumb, \"home\");\n                        speed += overwork(lIndex, \"m\");\n                        speed += overwork(lMiddle, \"mflick\", 1.25 * overWorkMult);\n                        speed += overwork(lRing, \"m\");\n                        speed += pushMult;\n                        lThumb = [speed, \"home\"];\n                        lIndex = [speed, \"m\"];\n                        lMiddle = [speed, \"m\"];\n                        lRing = [speed, \"m\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"M2\":\n                    if (lWrist == 0) {\n                        speed += overwork(lThumb, \"home\");\n                        speed += overwork(lIndex, \"m\");\n                        speed += overwork(lMiddle, \"m\");\n                        speed += overwork(lRing, \"m\");\n                        if (prevMove[0] == \"B\") { speed += moveblock + double } else { speed += double }\n                        lThumb = [speed, \"home\"];\n                        lIndex = [speed, \"m\"];\n                        lMiddle = [speed, \"mflick\"];\n                        lRing = [speed, \"m\"]\n                    } else {\n                        return [j, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                // Every action costs time: MCC models x as a free wrist shift,\n                // but a whole-cube rotation is charged like y/z.\n                case \"X\":\n                    speed += rotation;\n                    lWrist += 1;\n                    rWrist += 1;\n                    if (lWrist > 1 || rWrist > 1) {\n                        return [j + 1, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"X'\":\n                    speed += rotation;\n                    lWrist -= 1;\n                    rWrist -= 1;\n                    if (lWrist < -1 || rWrist < -1) {\n                        return [j + 1, speed, lWrist, rWrist, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"X2\":\n                    // Charged only where the token is consumed: the other\n                    // branches hand back to the grip search, which re-runs it.\n                    if (lWrist >= 1 && rWrist >= 1) {\n                        speed += rotation * double;\n                        lWrist -= 2;\n                        rWrist -= 2;\n                    } else if (lWrist <= -1 && rWrist <= -1) {\n                        speed += rotation * double;\n                        lWrist += 2;\n                        rWrist += 2;\n                    } else if (lWrist + rWrist > 0) {\n                        return [j, speed, lWrist - 2, rWrist - 2, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    } else {\n                        return [j, speed, lWrist + 2, rWrist + 2, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    }\n                    break;\n                case \"Y\": case \"Y'\": case \"Z\": case \"Z'\":\n                    speed += rotation;\n                    return [j + 1, speed, 0, 0, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    break;\n                case \"Y2\": case \"Z2\":\n                    speed += rotation * double;\n                    return [j + 1, speed, 0, 0, Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])]\n                    break;\n                default:\n                    return \"Unknown move: \" + move\n            }\n            if (firstMoveSpeed !== null) {\n                speed = Math.max(firstMoveSpeed, speed) + 0.5;\n                prevSpeed = null;\n                firstMoveSpeed = null;\n            }\n            if ((move[0] == \"R\" || move[0] == \"l\") && grip == -1) {\n                grip = 1;\n                speed += 0.65;\n            } else if ((move[0] == \"r\" || move[0] == \"L\") && grip == 1) {\n                grip = -1;\n                speed += 0.65;\n            }\n            if ((move[0] == \"d\") && udgrip == -1) {\n                udgrip = 1;\n                speed += 2.25;\n            } else if ((move[0] == \"U\" || move[0] == \"u\") && udgrip == 1) {\n                udgrip = -1;\n                speed += 2.25;\n            }\n            if (j >= 2) {\n                if ((normalMove == \"R\" && move == splitSeq[j - 2] && upperSeq[j - 1] == \"U'\") || (normalMove == \"R'\" && move == splitSeq[j - 2] && upperSeq[j - 1] == \"U\")) {\n                    speed -= 0.5;\n                } else if ((normalMove == \"R\" && move == splitSeq[j - 2] && upperSeq[j - 1] == \"D'\" && rWrist == 1) || (normalMove == \"R'\" && move == splitSeq[j - 2] && upperSeq[j - 1] == \"D\")) {\n                    speed -= 0.3;\n                }\n            }\n            if (normalMove == \"U\" && (lWrist == -1 || rWrist == -1)) {\n                speed += destabilize;\n            }\n            if (normalMove == \"B\" && (lWrist == 0 || rWrist == 0)) {\n                speed += destabilize;\n            }\n            if (normalMove == \"D\" && (lWrist == 1 || rWrist == 1)) {\n                speed += destabilize;\n            }\n            if (normalMove == \"S\" && (lWrist == 1 || rWrist == 1 || lWrist == -1 || rWrist == -1)) {\n                speed += destabilize;\n            }\n            if (normalMove == \"E\" && (lWrist == 0 || rWrist == 0)) {\n                speed += destabilize;\n            }\n        }\n        return [-1, speed, lGrip, rGrip]\n    }\n    let splitSeq = Array.isArray(sequence) ? sequence : sequence.split(\" \");\n    let trueSplitSeq = [];\n    for (let i = 0; i < splitSeq.length; i++) {\n        if (ignoreErrors) {\n            if ([\"r3\", \"r3'\", \"l3\", \"l3'\", \"r\", \"r2\", \"r'\", \"u\", \"u'\", \"u2\", \"f\", \"f2\", \"f'\", \"d\", \"d2\", \"d'\", \"l\", \"l2\", \"l'\", \"b\", \"b2\", \"b'\", \"m\", \"m2\", \"m'\", \"s\", \"s2\", \"s'\", \"e\", \"e2\", \"e'\", \"x\", \"x'\", \"x2\", \"y\", \"y'\", \"y2\", \"z\", \"z'\", \"z2\"].includes(splitSeq[i].toLowerCase())) {\n                trueSplitSeq.push(splitSeq[i])\n            }\n        } else {\n            if (splitSeq[i] != \"\") {\n                trueSplitSeq.push(splitSeq[i])\n            }\n        }\n    }\n    splitSeq = trueSplitSeq.slice()\n    if (ignoreauf) {\n        if (splitSeq.length >= 1) {\n            if (splitSeq[0][0] == \"U\") {\n                splitSeq.shift()\n            } else if (splitSeq.length >= 2) {\n                if (splitSeq[0][0].toLowerCase() == \"d\" && splitSeq[1][0] == \"U\") {\n                    splitSeq[1] = splitSeq[0]\n                    splitSeq.shift()\n                }\n            }\n        }\n        if (splitSeq.length >= 1) {\n            if (splitSeq[splitSeq.length - 1][0] == \"U\") {\n                splitSeq.pop()\n            } else if (splitSeq.length >= 2) {\n                if (splitSeq[splitSeq.length - 1][0].toLowerCase() == \"d\" && splitSeq[splitSeq.length - 2][0] == \"U\") {\n                    splitSeq[splitSeq.length - 2] = splitSeq[splitSeq.length - 1]\n                    splitSeq.pop()\n                }\n            }\n        }\n    }\n    const fullSeq = splitSeq;\n    const fullUpper = fullSeq.map(mccUpper);\n    let offset = resume ? resume.offset : 0;\n    let starts = resume ? resume.starts : [[0, 0, 0], [0, -1, 1 + addRegrip], [0, 1, 1 + addRegrip], [-1, 0, 1 + addRegrip], [1, 0, 1 + addRegrip]];\n    // (no alg needs near this many regrips: a sequence no hand position can turn)\n    for (let round = 0; ; round++) {\n        if (round > 200) return NaN;\n        splitSeq = offset ? fullSeq.slice(offset) : fullSeq;\n        const upperSeq = offset ? fullUpper.slice(offset) : fullUpper;\n        const tests = new Array(starts.length);\n        for (let i = 0; i < starts.length; i++) tests[i] = test(splitSeq, upperSeq, starts[i][0], starts[i][1], starts[i][2]);\n        // A test that failed at k looked at moves up to k + 1 at most.\n        if (stopAt !== undefined && !tests.every(t => typeof t[0] === 'number' && t[0] >= 0 && offset + t[0] + 1 < stopAt)) {\n            return { offset, starts };\n        }\n        for (let i = 0; i < tests.length; i++) {\n            if (tests[i][0] === \"U\") { // (never true: test() returns numeric indices; was ==, which coerced on every call)\n                return tests[i]\n            }\n        }\n        let bestTest = tests[0]\n        for (let i = 1; i < tests.length; i++) {\n            let compTest = tests[i];\n            if (compTest[0] == -1 && (bestTest[0] != -1 || bestTest[1] > compTest[1])) { bestTest = compTest }\n            else if (compTest[0] > bestTest[0] && bestTest[0] != -1) { bestTest = compTest }\n            else if (compTest[0] == bestTest[0] && compTest[1] < bestTest[1] && bestTest[0] != -1) { bestTest = compTest }\n        }\n        if (bestTest[0] == -1) { return Math.round(bestTest[1] * 10) / 10 }\n        starts = [];\n\n        let prevMoveType = bestTest[0] >= 1 ? splitSeq[bestTest[0] - 1][0] : \" \";\n        let prev2Type = bestTest[0] >= 2 ? splitSeq[bestTest[0] - 2][0] : \" \";\n        let doubleRegrip = false;\n\n        if ((bestTest[2] > 1 || bestTest[2] < -1) && (bestTest[3] > 1 || bestTest[3] < -1)) {\n            doubleRegrip = true;\n        }\n\n        const prevIsRotation = prevMoveType === \"X\" || prevMoveType === \"x\" || prevMoveType === \"Y\" || prevMoveType === \"y\" || prevMoveType === \"Z\" || prevMoveType === \"z\";\n        for (let leftWrist = -1; leftWrist < 2; leftWrist++) {\n            for (let rightWrist = -1; rightWrist < 2; rightWrist++) {\n                let leftMatch = (bestTest[2] == leftWrist);\n                let rightMatch = (bestTest[3] == rightWrist);\n                if (prevIsRotation) {\n                    starts.push([leftWrist, rightWrist, bestTest[1]]);\n                }\n                else {\n                    let penalty = doubleRegrip ? (rotation * double) : 2;\n                    let rMoveLatency;\n                    if (prevMoveType == \"R\" || prev2Type == \"R\" || prevMoveType == \"r\" || prev2Type == \"r\") { rMoveLatency = 1 } else { rMoveLatency = 0 }\n                    let lMoveLatency;\n                    if (prevMoveType == \"L\" || prev2Type == \"L\" || prevMoveType == \"l\" || prev2Type == \"l\") { lMoveLatency = 1 } else { lMoveLatency = 0 }\n                    if (leftMatch || doubleRegrip) {\n                        let rHandLatency = Math.max(0, 2 - (bestTest[1] - bestTest[5]));\n                        penalty = Math.max(rHandLatency, rMoveLatency, lMoveLatency * 2)\n                        starts.push([leftWrist, rightWrist, bestTest[1] + penalty + addRegrip])\n                    } else if (rightMatch || doubleRegrip) {\n                        let lHandLatency = Math.max(0, 2 - (bestTest[1] - bestTest[4]));\n                        penalty = Math.max(lHandLatency, lMoveLatency, rMoveLatency * 2)\n                        starts.push([leftWrist, rightWrist, bestTest[1] + penalty + addRegrip])\n                    }\n                }\n            }\n        }\n        offset += bestTest[0];\n    }\n}\n\nfunction algSpeedPrefix(";
  const MODULES = {
    'model/score.js': function (module, exports, require, process, __dirname) {
'use strict';
 const fs = require('fs');
 const path = require('path');
 const FIT_TEXT = fs.readFileSync(process.env.TIME_MODEL || path.join(__dirname, 'time-model.json'), 'utf8');
 const FIT = JSON.parse(FIT_TEXT);
 const MODEL_ID = require('crypto').createHash('sha1').update(FIT_TEXT).digest('hex').slice(0, 12);
 const M_ALL = FIT.w.m_all;
 const OHMOD = require('./mccoh.js');
 const OHM = FIT.oh ? OHMOD.compile(FIT.mcc.params) : null;
 const CLASS_COEF = { R: FIT.w.t_R, L: FIT.w.t_L, F: FIT.w.t_F, B: FIT.w.t_B, D: FIT.w.t_D, M: FIT.w.t_M, ES: FIT.w.t_ES, rl: FIT.w.t_rl, udfb: FIT.w.t_udfb, rot: FIT.w.t_rot, U: 0 };
 function tokClass(t) {
  const c = t[0];
  if ('xyz'.includes(c)) return 'rot';
  if ('rl'.includes(c)) return 'rl';
  if ('udfb'.includes(c)) return 'udfb';
  if (c === 'E' || c === 'S') return 'ES';
  return c;
}
 const OHT = OHM ? (() => { const w = FIT.w, r = w.t_rot || 0, q = v => (v != null ? v : r) / M_ALL; return { turn: (w.t_turn || 0) / M_ALL, rot: r / M_ALL, lead: q(w.t_rot_lead), alg: q(w.t_rot_alg), int: q(w.t_rot_int) }; })() : null;
 const pen = OHM ? (t => ('xyz'.includes(t[0]) ? OHT.int : OHT.turn)) : (t => CLASS_COEF[tokClass(t)] / M_ALL);
 const PAUSE = { first: FIT.w.n_first, int: FIT.w.n_intuitive, alg: FIT.w.n_alg };
 const H_BITS = FIT.w.h_bits || 0;
 const recognition = n => (n > 0 ? H_BITS * Math.log2(n + 1) : 0);
 const TOKMCC = JSON.parse(fs.readFileSync(path.join(__dirname, 'token-mcc.json'), 'utf8'));
 const RESPELL = OHM && +process.env.OH_RESPELL > 0 ? +process.env.OH_RESPELL : 0;
 const RSP = RESPELL ? require('./respell.js') : null;
 const relaxedCache = new Map();
 function relaxedMin(t) {
  if (relaxedCache.has(t)) return relaxedCache.get(t);
  let m = OHMOD.tokenMin(OHM, t);
  const bm = RSP.bodyMoves(t);
  if (bm && bm.length === 1) for (const r of RSP.ROTNAMES) {
    const rc = OHMOD.tokenMin(OHM, r);
    if (!isFinite(rc)) continue;
    const o = RSP.ORI.findIndex(x => x.join() === RSP.ROTS[r].join());
    const c = rc + OHMOD.tokenMin(OHM, RSP.tokenAt(o, bm[0]));
    if (c < m) m = c;
  }
  relaxedCache.set(t, m);
  return m;
}
 function addCost(t) {
  if (OHM && RESPELL) { if ('xyz'.includes(t[0])) return 99; const m = relaxedMin(t); return !isFinite(m) ? 99 : m + pen(t); }
  if (OHM) { const m = OHMOD.tokenMin(OHM, t); return !isFinite(m) ? 99 : ('xyz'.includes(t[0]) ? Math.max(m, 4.8) : m) + pen(t); }
  const base = { U: 1, R: 0.9, L: 1.1, F: 1.3, B: 2.3, D: 1.9, M: 1.4, E: 1.25, S: 1.25, r: 1.5, l: 1.5, u: 1.4, d: 1.9, f: 1.3, b: 2.3, x: 4.8, y: 4.8, z: 4.8 }[t[0]];
  let m = TOKMCC[t];
  const dbl = t.endsWith('2') ? 2.5 : 1;
  if (!(m >= 0.6 * base * dbl)) m = base * dbl;   // rare tokens: the plain estimate
  return m + pen(t);
}
 let algSpeed = null;
 function mcc(moves) {
  if (OHM) { const v = OHMOD.speedOf(OHM, moves); return isFinite(v) ? v : NaN; }
  if (!algSpeed) { const g = {}; Object.assign(g, require('/Users/rc/ML_projects/CF2L_AI/cube_tree_website/js/script.js')); algSpeed = g.algSpeed; }
  return moves.trim() ? algSpeed(moves, true) : 0;
}
 function score(moves) {
  const toks = moves.split(' ').filter(Boolean);
  return mcc(moves) + toks.reduce((a, t) => a + pen(t), 0);
}
 const MCC_CONSTS = '0.836 1.2 1.72 0.245 0.25 3.23 1.25 0.395 0.28 4.8';
 const XS = FIT.mcc && FIT.mcc.variant === 'x-shift' ? { xLead: FIT.mcc.xLead, xIn: FIT.mcc.xIn } : null;
 const TOKALG = !!FIT.tokalg;
 const isXq = t => /^x'?$/.test(t);
 function algClass(t) {
  if (XS && FIT.xalg === 'none' && isXq(t)) return null;
  const c = tokClass(t);
  if (FIT.halves2 && t.endsWith('2') && 'URDM'.includes(c)) return 'a' + c + '2';
  return 'a' + c;
}
 const penAlg = OHM ? (() => 0) : !TOKALG ? (t => (XS && FIT.xalg === 'none' && isXq(t) ? 0 : pen(t))) : (t => { const c = algClass(t); return c ? (FIT.w['t_' + c] || 0) / M_ALL : 0; });
 let algSpeedX = null;
 function mccAlg(moves) {
  if (!XS) return mcc(moves);
  if (!algSpeedX) algSpeedX = require('./mcc.js').algSpeedOf('x-shift', { xCost: XS.xIn, xLead: XS.xLead });
  return moves.trim() ? algSpeedX(moves, true) : 0;
}
 function scoreAlg(moves) {
  const toks = moves.split(' ').filter(Boolean);
  return mccAlg(moves) + toks.reduce((a, t) => a + penAlg(t), 0);
}
 const XSEARCH = process.env.ALG_XSEARCH != null ? +process.env.ALG_XSEARCH : null;
 const CF = require('./consistency.js');
 const KAPPA = FIT.cons && FIT.w.c_alg != null ? FIT.w.c_alg / M_ALL : 0;
 const W_TIME = FIT.cons ? Object.fromEntries(Object.entries(FIT.cons.cost).map(([k, v]) => [k, KAPPA * v])) : null;
 const W_RANK = W_TIME ? { ...W_TIME } : null;
if (W_RANK && FIT.rank) for (const [k, v] of Object.entries(FIT.rank.cost)) W_RANK[k] = (W_RANK[k] || 0) + v;
 const split = W => (W ? { eng: Object.fromEntries(Object.entries(W).filter(([k]) => !CF.FT.includes(k))), ft: Object.fromEntries(Object.entries(W).filter(([k]) => CF.FT.includes(k))) } : null);
 const SPLIT_RANK = split(W_RANK);
 const consCache = { time: new Map(), rank: new Map(), eng: new Map() };
 function clearCaches() { for (const m of Object.values(consCache)) m.clear(); }
 const consOf = (moves, W, cache) => { if (!W) return 0; let v = cache.get(moves); if (v === undefined) { v = CF.cost(moves, W); cache.set(moves, v); } return v; };
 const ohExtra = moves => { if (!OHM) return 0; let a = 0, lead = true; for (const t of moves.split(' ')) { if (!t) continue; if ('xyz'.includes(t[0])) a += lead ? OHT.lead : OHT.alg; else { a += OHT.turn; if (t[0] !== 'U') lead = false; } } return a; };
 function timeAlgRaw(moves) { return scoreAlg(moves) + consOf(moves, W_TIME, consCache.time) + ohExtra(moves); }
 function rankAlgRaw(moves) { return scoreAlg(moves) + consOf(moves, W_RANK, consCache.rank); }
 const LAYERS = { R: 'x001', L: 'x300', M: 'x030', r: 'x011', l: 'x330', U: 'y001', D: 'y300', E: 'y030', u: 'y011', d: 'y330', F: 'z001', B: 'z300', S: 'z010', f: 'z011', b: 'z330' };
 const quarters = t => (/2/.test(t) ? 2 : /'/.test(t) ? 3 : 1), axisOf = t => (LAYERS[t[0]] || '')[0];
 function asRotations(moves) {
  const t = moves.split(' ').filter(Boolean), out = [];
  for (let i = 0; i + 1 < t.length; i++) {
    const a = axisOf(t[i]); if (!a) continue; const l = [0, 0, 0];
    for (let j = i; j < Math.min(t.length, i + 3) && axisOf(t[j]) === a; j++) {
      for (let k = 0; k < 3; k++) l[k] = (l[k] + quarters(t[j]) * +LAYERS[t[j][0]][k + 1]) % 4;
      if (j > i && l[0] && l[0] === l[1] && l[1] === l[2]) out.push([...t.slice(0, i), a + ['', '', '2', "'"][l[0]], ...t.slice(j + 1)].join(' '));
    }
  }
  return out;
}
 const honest = f => { const g = m => asRotations(m).reduce((v, r) => { const w = g(r); return w > v ? w : v; }, f(m)); return g; };
 const timeAlg = honest(timeAlgRaw), rankAlg = honest(rankAlgRaw), scoreStep = honest(score);
 function engineAlg(moves) { return scoreAlg(moves) + (SPLIT_RANK ? consOf(moves, SPLIT_RANK.eng, consCache.eng) : 0); }
 const consTok = t => { if (!SPLIT_RANK || isXq(t)) return 0; const c = CF.classOf(t, 1, ['R', t, 'R']); return c ? SPLIT_RANK.eng[c] || 0 : 0; };
 const CONS_SPEC = SPLIT_RANK ? { gens: SPLIT_RANK.eng.gens || 0, xin: SPLIT_RANK.eng.xin || 0, xend: SPLIT_RANK.eng.xend || 0, h2pair: SPLIT_RANK.eng.h2pair || 0, r2u: SPLIT_RANK.eng.r2u || 0, tok: consTok } : null;
 function addCostAlg(t) {
  if (XS && isXq(t)) return XSEARCH != null ? XSEARCH : addCost(t);
  return Math.max(0.5, addCost(t) - pen(t) + penAlg(t) + consTok(t));
}
 const XSHIFT = XS ? `1 ${XS.xLead} ${XS.xIn}` : '0 0 0';
 const LSE_SETS = new Set(['EOLR', 'L5E', 'L5EP', 'LSE-EO', 'LSE-ULUR', 'LSE-EP']);
 const PRO_ALG_KINDS = new Set(['oll', 'pll', 'coll', 'cmll', 'll1', 'lsalg', 'auf']);   // model/fit-time.js
 const algScored = set => !LSE_SETS.has(String(set || '').replace(/-M$/, ''));
 const AS_ALG = { alg: true, raw: rankAlgRaw, score: rankAlg, time: timeAlg, engine: engineAlg, mcc: mccAlg, pen: penAlg, addCost: addCostAlg, xshift: XSHIFT, cons: CONS_SPEC,
  consRank: m => consOf(m, W_RANK, consCache.rank), consTime: m => consOf(m, W_TIME, consCache.time) };
 const AS_INT = { alg: false, raw: score, score: scoreStep, time: scoreStep, engine: score, mcc, pen, addCost, xshift: '0 0 0', cons: null, consRank: () => 0, consTime: () => 0 };
 const PAIR_HABIT = (JSON.parse(fs.readFileSync(path.join(__dirname, 'step-habits.json'), 'utf8'))[OHM ? 'oh' : '2h'].pair || {}).each || {};
 const habitTok = t => (PAIR_HABIT[t[0]] || 0) / M_ALL, habits = moves => moves.split(' ').reduce((a, t) => a + (t ? habitTok(t) : 0), 0);
 const AS_PAIR = { ...AS_ALG, habits, raw: m => rankAlgRaw(m) + habits(m), score: m => rankAlg(m) + habits(m), engine: m => engineAlg(m) + habits(m), pen: t => penAlg(t) + habitTok(t), addCost: t => Math.max(0.5, addCostAlg(t) + habitTok(t)) };
 const ohSpec = tokens => (OHM ? OHMOD.engineSpec(OHM, tokens) : null);
 const forSet = set => (/^F2L-/.test(set) ? AS_PAIR : algScored(set) ? AS_ALG : AS_INT);
 const forProKind = kind => (PRO_ALG_KINDS.has(kind) ? AS_ALG : AS_INT);
module.exports = { OH: !!OHM, RESPELL, ohSpec, M_ALL, pen, tokClass, PAUSE, H_BITS, recognition, addCost, score: scoreStep, engineScore: score, asRotations, mcc, MCC_CONSTS, FIT,
  penAlg, mccAlg, scoreAlg, addCostAlg, algClass, XSHIFT, ALGSCORE: !!(XS || TOKALG), MODEL_ID,
  forSet, forProKind, algScored, LSE_SETS, KAPPA, W_TIME, W_RANK, timeAlg, rankAlg, engineAlg, clearCaches };

    },
    'model/mcc.js': function (module, exports, require, process, __dirname) {
'use strict';
 const fs = require('fs');
 const CT = '/Users/rc/ML_projects/CF2L_AI/cube_tree_website/js/script.js';

 function cut(all, from, to) {
  const a = all.indexOf(from), b = all.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('mcc: cube_tree script.js changed: ' + from);
  return all.slice(a, b);
}
 function sub(s, old, neu) {
  if (s.split(old).length !== 2) throw new Error('mcc: expected one match of ' + old.slice(0, 60));
  return s.replace(old, () => neu);
}
 const RET = 'Math.max(lThumb[0], lIndex[0], lMiddle[0], lRing[0]), Math.max(rThumb[0], rIndex[0], rMiddle[0], rRing[0])';
 function applyXShift(f, P = {}) {
    const xCost = +(P.xCost || 0), xLead = +(P.xLead != null ? P.xLead : xCost);
    const lead = `(offset + j === 0 || fullUpper.slice(0, offset + j).every(t => t[0] === "U"))`;
    f = sub(f, `                case "X":
                    speed += rotation;
                    lWrist += 1;
                    rWrist += 1;
                    if (lWrist > 1 || rWrist > 1) {
                        return [j + 1, speed, lWrist, rWrist, ${RET}]
                    }
                    break;`, `                case "X":
                    speed += ${lead} ? ${xLead} : ${xCost};
                    lWrist += 1;
                    rWrist += 1;
                    if (lWrist > 1 || rWrist > 1) {
                        return [j + 1, speed, lWrist, rWrist, ${RET}]
                    }
                    break;`);
    f = sub(f, `                case "X'":
                    speed += rotation;
                    lWrist -= 1;
                    rWrist -= 1;
                    if (lWrist < -1 || rWrist < -1) {
                        return [j + 1, speed, lWrist, rWrist, ${RET}]
                    }
                    break;`, `                case "X'":
                    speed += ${lead} ? ${xLead} : ${xCost};
                    lWrist -= 1;
                    rWrist -= 1;
                    if (lWrist < -1 || rWrist < -1) {
                        return [j + 1, speed, lWrist, rWrist, ${RET}]
                    }
                    break;`);
    f = sub(f, 'const prevIsRotation = prevMoveType === "X" || prevMoveType === "x" || prevMoveType === "Y"',
      'const prevIsRotation = (prevMoveType === "X" || prevMoveType === "x") ? splitSeq[bestTest[0] - 1].endsWith("2") : prevMoveType === "Y"');
  return f;
}
 function build(variant, P = {}) {
  const all = fs.readFileSync(CT, 'utf8');
  const defaults = cut(all, 'const ALG_SPEED_DEFAULTS', '\n') + '\n';
  const upper = cut(all, 'const MCC_UPPER', 'function algSpeed(');
  let f = cut(all, 'function algSpeed(', 'function algSpeedPrefix(');
  if (variant === 'x-shift') f = applyXShift(f, P);
  else if (variant !== 'base') throw new Error('mcc: unknown variant ' + variant);
  const src = defaults + upper + f + '\nreturn algSpeed;';
  return new Function(src)();
}

 const cache = {};
 function algSpeedOf(variant = 'base', P = {}) {
  const k = variant + JSON.stringify(P);
  return cache[k] || (cache[k] = build(variant, P));
}
 function fromEnv() {
  const v = process.env.MCC_VARIANT || 'base';
  const P = {};
  if (process.env.MCC_XCOST) P.xCost = +process.env.MCC_XCOST;
  if (process.env.MCC_XLEAD) P.xLead = +process.env.MCC_XLEAD;
  return { variant: v, P, algSpeed: algSpeedOf(v, P) };
}
module.exports = { build, algSpeedOf, fromEnv, applyXShift };


    },
    'model/mccoh.js': function (module, exports, require, process, __dirname) {
'use strict';
 const FINGERS = ['none', 'thumb', 'index', 'middle', 'ring', 'palm'];
 const NF = FINGERS.length, NG = 3, NS = NF * NG;   // state s = (g + 1) * NF + f
 const F = Object.fromEntries(FINGERS.map((n, i) => [n, i]));

 const DEFAULTS = {
  regrip: 2.0, rep: 0.6, start: 0.5,
  U: 1.0, Up: 1.0, U2: 1.7, Uoff: 0.4, Ualt: 0.2,
  R: 1.0, Rp: 1.0, R2: 1.9, R2mid: 1.0, wide: 0.4,
  M: 1.8, Mp: 1.6, M2: 3.2,
  F: 1.8, Fp: 1.8, F2: 3.4, Foff: 0.5,
  D: 1.8, Dp: 1.8, D2: 3.2,
  B: 3.0, B2: 5.0, L: 2.6, L2: 4.5, S: 3.0, S2: 5.0, E: 3.0, E2: 5.0,
  x: 2.5, x2: 5.0, rot: 3.5, rot2: 6.0, rotLead: 1.0,
};
 function tricksOf(tok, P) {
  const p = { ...DEFAULTS, ...P };
  const T = [];
  const all = (f, c, off) => { for (let g = -1; g <= 1; g++) T.push([f, g, g, c + (off || 0) * Math.abs(g)]); };
  const wide = 'udfbrl'.includes(tok[0]) ? p.wide : 0;
  const face = tok[0].toUpperCase(), suf = tok.slice(1).replace("2'", '2');
  const q = suf === '' ? 1 : suf === "'" ? -1 : suf === '2' ? 2 : 0;
  if (!q) return null;
  if (tok[0] === 'x') {
    for (let g = -1; g <= 1; g++) T.push([F.palm, g, g, q === 2 ? p.x2 : p.x]);
    return T;
  }
  if (tok[0] === 'y' || tok[0] === 'z') {
    for (let g = -1; g <= 1; g++) T.push([F.none, g, 0, q === 2 ? p.rot2 : p.rot]);
    return T;
  }
  switch (face) {
    case 'R':
      if (q === 1) { T.push([F.thumb, -1, 0, p.R + wide], [F.thumb, 0, 1, p.R + wide]); }
      else if (q === -1) { T.push([F.ring, 1, 0, p.Rp + wide], [F.ring, 0, -1, p.Rp + wide]); }
      else { T.push([F.thumb, -1, 1, p.R2 + wide], [F.ring, 1, -1, p.R2 + wide], [F.ring, 0, 0, p.R2 + p.R2mid + wide]); }
      break;
    case 'U':
      if (q === 2) all(F.middle, p.U2 + wide, p.Uoff);
      else { const c = (q === 1 ? p.U : p.Up) + wide; all(F.index, c, p.Uoff); all(F.middle, c + p.Ualt, p.Uoff); }
      break;
    case 'F':
      if (q === 2) all(F.index, p.F2 + wide, p.Foff);
      else all(q === 1 ? F.index : F.thumb, (q === 1 ? p.F : p.Fp) + wide, p.Foff);
      break;
    case 'D': all(F.ring, (q === 2 ? p.D2 : q === 1 ? p.D : p.Dp) + wide, p.Foff); break;
    case 'B': all(F.ring, (q === 2 ? p.B2 : p.B) + wide, p.Foff); break;
    case 'L': all(F.palm, (q === 2 ? p.L2 : p.L) + wide); break;
    case 'M': all(q === -1 ? F.ring : F.thumb, q === 2 ? p.M2 : q === 1 ? p.M : p.Mp); break;
    case 'S': all(F.palm, q === 2 ? p.S2 : p.S); break;
    case 'E': all(F.palm, q === 2 ? p.E2 : p.E); break;
    default: return null;
  }
  return T;
}
 function compile(P = {}) {
  const p = { ...DEFAULTS, ...P };
  const cache = new Map();
  const get = tok => { let t = cache.get(tok); if (t === undefined) { t = tricksOf(tok, p); cache.set(tok, t); } return t; };
  return { p, get, regrip: p.regrip, rep: p.rep, start: p.start, rotLead: p.rotLead };
}
 function initState(M) {
  const v = new Float64Array(NS).fill(Infinity);
  v[1 * NF + 0] = 0; v[0 * NF + 0] = M.start; v[2 * NF + 0] = M.start;
  return v;
}
 function step(M, v, T) {
  let m = Infinity;
  for (let s = 0; s < NS; s++) if (v[s] < m) m = v[s];
  const w = new Float64Array(v);
  const rg = m + M.regrip;
  for (let g = 0; g < NG; g++) if (rg < w[g * NF]) w[g * NF] = rg;
  const out = new Float64Array(NS).fill(Infinity);
  for (let s = 0; s < NS; s++) {
    const val = w[s];
    if (val === Infinity) continue;
    const g = Math.floor(s / NF) - 1, f = s % NF;
    for (let k = 0; k < T.length; k++) {
      const t = T[k];
      if (t[1] !== g) continue;
      let c = val + t[3];
      if (f === t[0] && f !== 0) c += M.rep;
      const d = (t[2] + 1) * NF + t[0];
      if (c < out[d]) out[d] = c;
    }
  }
  return out;
}
 const isLeadRot = t => t[0] === 'y' || t[0] === 'z';
 function stepLead(M, v, tok) {
  const c = tok.endsWith('2') ? M.rotLead + M.rotLead : M.rotLead;
  const out = new Float64Array(NS).fill(Infinity);
  for (let s = 0; s < NS; s++) { if (v[s] === Infinity) continue; const x = v[s] + c; if (x < out[NF]) out[NF] = x; }
  return out;
}
 const minOf = v => { let m = Infinity; for (let s = 0; s < NS; s++) if (v[s] < m) m = v[s]; return m; };
 const isRot = t => 'xyz'.includes(t[0]);
 const body = toks => toks;
 function speedOf(M, moves) {
  const toks = body(typeof moves === 'string' ? moves.split(' ').filter(Boolean) : moves);
  if (!toks.length) return 0;
  let v = initState(M), lead = true;
  for (const tok of toks) {
    const T = M.get(tok);
    if (!T) return Infinity;
    lead = lead && isLeadRot(tok);
    v = lead ? stepLead(M, v, tok) : step(M, v, T);
  }
  return minOf(v);
}
 function tokenMin(M, tok) { const T = M.get(tok); return T ? Math.min(...T.map(t => t[3])) : Infinity; }
 function engineSpec(M, tokens) {
  const parts = [M.regrip, M.rep, M.start, M.rotLead, tokens.length];
  for (const tok of tokens) {
    const T = M.get(tok) || [];
    parts.push(T.length);
    for (const t of T) parts.push(t[0], t[1], t[2], t[3]);
  }
  return parts.map(String).join(' ');
}
 const compiled = new Map();
 function model(P) { const k = JSON.stringify(P || {}); let M = compiled.get(k); if (!M) { M = compile(P); compiled.set(k, M); } return M; }
module.exports = { body, isRot, DEFAULTS, FINGERS, NS, NF, tricksOf, compile, model, step, initState, minOf, speedOf, tokenMin, engineSpec };


    },
    'model/consistency.js': function (module, exports, require, process, __dirname) {
'use strict';
 const CLASSES = ['U', 'U2', 'R', 'R2', 'L', 'L2', 'F', 'F2', 'B', 'D', 'D2', 'rl', 'udfb', 'M', 'M2', 'ES', 'xin', 'xend', 'yz'];
 const FT = ['regrip', 'thumb', 'push', 'ring', 'flick2', 'twofinger', 'hands'];
 const HAS = ['F', 'B', 'D', 'L', 'M', 'S', 'E', 'r', 'l', 'f', 'u', 'd', 'b'].map(p => 'has' + p);
 const AXIS = { R: 'x', L: 'x', r: 'x', l: 'x', M: 'x', F: 'z', B: 'z', f: 'z', b: 'z', S: 'z', D: 'y', d: 'y', E: 'y', u: 'y' };
 const SEQ = ['h2pair', 'r2u'];
 const NONLIN = ['Fsq', 'offsq', 'gens2'];
 const GROUPS = { classes: CLASSES, gens: ['gens'], axis: ['axis'], stm: ['stm'], ft: FT, has: HAS, seq: SEQ, nonlin: NONLIN, fsq: ['Fsq'] };
 const namesOf = groups => groups.flatMap(g => { if (!GROUPS[g]) throw new Error('consistency: no feature group ' + g); return GROUPS[g]; });

 const bodyOf = a => { const T = String(a || '').split(' ').filter(Boolean); while (T.length && T[0][0] === 'U') T.shift(); while (T.length && T[T.length - 1][0] === 'U') T.pop(); return T; };
 function classOf(t, j, T) {
  const f = t[0], two = t.endsWith('2');
  if (f === 'x') {
    if (two) return 'yz';
    if (T.slice(0, j).every(u => u[0] === 'U')) return null;   // a leading x: the grip the alg starts in
    return T.slice(j + 1).every(u => u[0] === 'U') ? 'xend' : 'xin';
  }
  if (f === 'y' || f === 'z') return 'yz';
  if (f === 'r' || f === 'l') return 'rl';
  if ('udfb'.includes(f)) return 'udfb';
  if (f === 'E' || f === 'S') return 'ES';
  if (f === 'B') return 'B';
  if ('URLFDM'.includes(f)) return f + (two ? '2' : '');
  return null;
}
 let ftrace = null;
 function features(alg, names) {
  const T = bodyOf(alg);
  const want = new Set(names);
  const f = Object.fromEntries(names.map(n => [n, 0]));
  if (CLASSES.some(c => want.has(c))) T.forEach((t, j) => { const c = classOf(t, j, T); if (c && want.has(c)) f[c]++; });
  if (want.has('axis')) { let prev = null; for (const t of T) { const ax = AXIS[t[0]]; if (!ax) continue; if (prev && ax !== prev) f.axis++; prev = ax; } }
  if (want.has('gens')) f.gens = new Set(T.filter(t => !'xyz'.includes(t[0])).map(t => t[0])).size;
  if (want.has('stm')) f.stm = T.filter(t => !'xyz'.includes(t[0])).length;
  for (const t of T) if (want.has('has' + t[0])) f['has' + t[0]] = 1;
  if (want.has('Fsq') || want.has('offsq')) {
    const nF = T.filter(t => 'FfB'.includes(t[0])).length, nOff = T.filter(t => !'RUDxyz'.includes(t[0])).length;
    f.Fsq = nF * nF / 4; f.offsq = nOff * nOff / 4;
  }
  if (want.has('gens2')) f.gens2 = Math.max(0, new Set(T.filter(t => !'xyz'.includes(t[0])).map(t => t[0])).size - 3);
  if (want.has('h2pair') || want.has('r2u')) for (let j = 1; j < T.length; j++) {
    const a = T[j - 1], b = T[j];
    if (/2/.test(a) && /2/.test(b) && a[0] !== b[0] && !'xyz'.includes(a[0]) && !'xyz'.includes(b[0])) f.h2pair = (f.h2pair || 0) + 1;
    if ((a === 'R2' && b[0] === 'U') || (b === 'R2' && a[0] === 'U')) f.r2u = (f.r2u || 0) + 1;
  }
  if (FT.some(c => want.has(c))) {
    if (!ftrace) ftrace = require('../tools/fingertricks.js').trace;
    const tr = T.length ? ftrace(T.join(' '), true) : null;
    if (tr) {
      for (const m of Object.values(tr.marks)) if (m.some(x => x.why === 'regrip')) f.regrip++;
      let prevHand = null;
      for (const o of tr.tokens) {
        if (o.auf || !o.kind || o.kind === 'rotation') continue;
        if (o.thumb) f.thumb++;
        if (o.push) f.push++;
        if ((o.fingers || []).some(x => x.finger === 'ring')) f.ring++;
        if ((o.fingers || []).length >= 2) { if (/2$/.test(o.t)) f.flick2++; else f.twofinger++; }
        if (prevHand && o.hand !== prevHand) f.hands++;
        prevHand = o.hand;
      }
    }
  }
  return names.map(n => f[n]);
}
 function cost(alg, weights) {
  const names = Object.keys(weights);
  const x = features(alg, names);
  return names.reduce((a, n, i) => a + weights[n] * x[i], 0);
}
module.exports = { CLASSES, FT, HAS, GROUPS, namesOf, features, cost, bodyOf, classOf };

    },
    'tools/fingertricks.js': function (module, exports, require, process, __dirname) {
 const fs = require('fs');
 const path = require('path');
 const CT = '/Users/rc/ML_projects/CF2L_AI/cube_tree_website/js/script.js';

 function cut(all, from, to) {
  const a = all.indexOf(from), b = all.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('fingertricks: cube_tree script.js changed: ' + from);
  return all.slice(a, b);
}
 function sub(s, old, neu) {
  if (s.split(old).length !== 2) throw new Error('fingertricks: expected one match of ' + old.slice(0, 60));
  return s.replace(old, () => neu);
}
 function instrumentedSource() {
  const all = fs.readFileSync(CT, 'utf8');
  const defaults = cut(all, 'const ALG_SPEED_DEFAULTS', '\n') + '\n';
  const upper = cut(all, 'const MCC_UPPER', 'function algSpeed(');
  let f = cut(all, 'function algSpeed(', 'function algSpeedPrefix(');
  const SC = require('../model/score.js');
  if (SC.XSHIFT.startsWith('1')) { const [, lead, xin] = SC.XSHIFT.split(' ').map(Number); f = require('../model/mcc.js').applyXShift(f, { xLead: lead, xCost: xin }); }
  f = f.replace('function algSpeed(', 'function ftAlgSpeed(');
  f = sub(f, 'stopAt = undefined) {', 'stopAt = undefined) {\n    const __stages = []; let __last = null;');
  f = sub(f, 'function test(splitSeq, upperSeq, lGrip, rGrip, speed) {', 'function test(splitSeq, upperSeq, lGrip, rGrip, speed) {\n        const __tr = []; __last = __tr;');
  f = sub(f, '            let move = splitSeq[j];', '            let move = splitSeq[j];\n            const __f0 = [lThumb, lIndex, lMiddle, lRing, rThumb, rIndex, rMiddle, rRing]; let __push = false;');
  f = f.replace(/speed \+= ([^;\n}]*pushMult[^;\n}]*)/g, (m, e) => `(__push = true, speed += ${e})`);
  f = sub(f, `                speed += destabilize;
            }
        }
        return [-1, speed, lGrip, rGrip]`, `                speed += destabilize;
            }
            { const __f1 = [lThumb, lIndex, lMiddle, lRing, rThumb, rIndex, rMiddle, rRing]; const used = [];
              for (let q = 0; q < 8; q++) if (__f1[q] !== __f0[q]) used.push([q, __f1[q][1]]);
              __tr.push({ j, used, push: __push, lw: lWrist, rw: rWrist, t: speed }); }
        }
        return [-1, speed, lGrip, rGrip]`);
  f = sub(f, 'for (let i = 0; i < starts.length; i++) tests[i] = test(splitSeq, upperSeq, starts[i][0], starts[i][1], starts[i][2]);',
    'for (let i = 0; i < starts.length; i++) { tests[i] = test(splitSeq, upperSeq, starts[i][0], starts[i][1], starts[i][2]); if (Array.isArray(tests[i])) { tests[i].trace = __last; tests[i].start = starts[i]; } }');
  f = sub(f, 'if (bestTest[0] == -1) { return Math.round(bestTest[1] * 10) / 10 }',
    'if (bestTest[0] == -1) { __stages.push({ offset, start: bestTest.start, trace: bestTest.trace }); return { score: Math.round(bestTest[1] * 10) / 10, stages: __stages, seq: fullSeq }; }');
  f = sub(f, '        starts = [];\n', '        __stages.push({ offset, start: bestTest.start, trace: bestTest.trace, fail: bestTest[0], need: [bestTest[2], bestTest[3]], prevRot: /^[xyzXYZ]/.test(bestTest[0] >= 1 ? splitSeq[bestTest[0] - 1] : " ") });\n        starts = [];\n');
  return defaults + upper + f + '\n' + annotate.toString() + '\n';
}
 function annotate(alg, ignoreauf) {
  const FING = ['thumb', 'index', 'middle', 'ring', 'thumb', 'index', 'middle', 'ring'];
  const toks = String(alg || '').split(' ').filter(Boolean);
  const keep = [];
  const VALID = /^[RUFDLBMSErufdlbxyz][2']?$|^[RLrl]3'?$|^[RUFDLBMSErufdlbxyz]2'$/;
  toks.forEach((t, i) => { if (VALID.test(t)) keep.push(i); });
  let idx = keep.slice();
  if (ignoreauf) {
    const T = idx.map(i => toks[i]);
    if (T.length && T[0][0] === 'U') idx.shift();
    else if (T.length >= 2 && T[0][0].toLowerCase() === 'd' && T[1][0] === 'U') idx.splice(1, 1);
    const T2 = idx.map(i => toks[i]);
    if (T2.length && T2[T2.length - 1][0] === 'U') idx.pop();
    else if (T2.length >= 2 && T2[T2.length - 1][0].toLowerCase() === 'd' && T2[T2.length - 2][0] === 'U') idx.splice(idx.length - 2, 1);
  }
  const r = ftAlgSpeed(idx.map(i => toks[i]), true, false);
  if (!r || typeof r !== 'object') return null;
  const out = toks.map(t => ({ t, auf: true }));
  idx.forEach(i => (out[i].auf = false));
  const marks = {};   // token index -> marks before it: [{ hand: 'R'|'L', grip: -1|0|1 }]
  const glyph = g => (g > 0 ? '↑' : g < 0 ? '↓' : '·');
  const mark = (k, hand, grip, why) => { (marks[k] = marks[k] || []).push({ hand, grip, glyph: glyph(grip), why }); };
  let prevT = 0;
  r.stages.forEach((s, n) => {
    const [lg, rg] = s.start;
    const at = idx[s.offset];
    if (n === 0) {
      if (rg) mark(at, 'R', rg, 'starting grip');
      if (lg) mark(at, 'L', lg, 'starting grip');
      prevT = s.start[2] || 0;
    } else {
      const p = r.stages[n - 1];
      const why = p.prevRot ? 'grip after the rotation' : 'regrip';
      if (p.prevRot) { if (lg !== 0) mark(at, 'L', lg, why); if (rg !== 0 || lg === 0) mark(at, 'R', rg, why); }
      else {
        if (lg !== p.need[0]) mark(at, 'L', lg, why);
        if (rg !== p.need[1]) mark(at, 'R', rg, why);
      }
      prevT = s.start[2];
    }
    const upto = s.fail === undefined ? r.seq.length - s.offset : s.fail;
    for (let j = 0; j < upto; j++) {
      const e = s.trace && s.trace[j];
      const o = out[idx[s.offset + j]];
      if (!e) { o.kind = 'rotation'; continue; }
      const fingers = e.used.map(([q, where]) => ({ hand: q < 4 ? 'L' : 'R', finger: FING[q], where }));
      const thumb = fingers.some(x => x.finger === 'thumb');
      Object.assign(o, {
        kind: /^[xyz]/.test(o.t) ? 'rotation' : fingers.length ? 'finger' : 'wrist',
        hand: fingers.length ? fingers[0].hand : (/[LlM]/.test(o.t[0]) && !/[Rr]/.test(o.t[0]) ? 'L' : 'R'),
        fingers, push: e.push, thumb, lw: e.lw, rw: e.rw, cost: +(e.t - prevT).toFixed(2)
      });
      prevT = e.t;
    }
  });
  const text = out.map((o, i) => (marks[i] || []).map(m => m.glyph + (m.hand === 'L' ? ' ' : '')).join('') + o.t).join(' ');
  return { score: r.score, tokens: out, marks, text };
}

 let ftAlgSpeed = null;
 function load() {
  if (ftAlgSpeed) return;
  const src = instrumentedSource() + '\nreturn { ftAlgSpeed, annotate };';
  const m = new Function(src)();
  ftAlgSpeed = m.ftAlgSpeed;
  module.exports.annotate = m.annotate;
}
 function trace(alg, ignoreauf = true) { load(); return module.exports.annotate(alg, ignoreauf); }

module.exports = { instrumentedSource, trace };


    },
  };
  const HANDS = { '2h': { model: 'model/time-model-v6.json', id: 'fffc94ae2f7c' }, oh: { model: 'model/time-model-oh.json', id: '79b89edf156d' } };
  function load(hand) {
    const cache = {}, H = HANDS[hand], process = { env: { TIME_MODEL: H.model }, argv: [] };
    const norm = p => p.split('/').reduce((o, x) => (x === '..' ? o.slice(0, -1) : x === '.' || !x ? o : [...o, x]), []).join('/');
    const own = {
      fs: { readFileSync: (f) => { const k = /script\.js$/.test(f) ? 'script.js' : norm(f); if (FILES[k] === undefined) throw new Error('time model: no file ' + f); return FILES[k]; } },
      path: { join: (...a) => norm(a.join('/')) },
      crypto: { createHash: () => ({ update() { return this; }, digest: () => H.id }) },
    };
    const need = (from) => (name) => {
      if (own[name]) return own[name];
      if (/script\.js$/.test(name)) return { algSpeed: need('model')('./mcc.js').algSpeedOf('base') };
      const key = norm(from + '/' + name);
      if (!cache[key]) { cache[key] = { exports: {} }; MODULES[key](cache[key], cache[key].exports, need(key.split('/')[0]), process, key.split('/')[0]); }
      return cache[key].exports;
    };
    const M = need('model')('./score.js');
    M.trace = (alg, bare = true) => need('model')('../tools/fingertricks.js').trace(alg, bare);
    return M;
  }
  // what a whole solve takes: a factor on the turning per kind of step, and what a step costs besides (none: the model's own pauses)
  const WHOLE = { '2h': {"factor":{"first":1.01,"found":1.012,"alg":1.125,"edges":1.125},"first":0.5953,"found":-0.0016,"edges":-0.0994,"afterOll":-0.2173,"sets":{"EPLL":-0.0813,"COLL":-0.1036,"OLL":-0.0651,"2GLL":-0.0329,"OLLCP":-0.0045,"ZBLL":0.0552,"ZBLS":-0.1819},"line":[-0.1624,0.0199]} };
  const models = {}, model = hand => models[hand] || (models[hand] = load(hand));
  // seconds of execution for the fastest solver; alg: a memorised alg, else a step found while solving
  function seconds(moves, hand = '2h', alg = false) {
    const M = model(hand), v = M.M_ALL * (alg ? M.timeAlg(moves) : M.score(moves));
    return Number.isFinite(v) ? v : null;
  }
  // two-handed: the grip marks before each move, [[{ glyph, hand }], ...]; null when the alg cannot be traced
  const grips = new Map();
  function marks(alg, all = false) {
    const key = all ? alg + ' all' : alg; if (!grips.has(key)) { const r = model('2h').trace(alg, !all); grips.set(key, r && alg.split(' ').map((t, i) => (r.marks[i] || []).map(m => ({ glyph: m.glyph, hand: m.hand })))); }
    return grips.get(key);
  }
  return { model, seconds, marks, whole: hand => WHOLE[hand] || null };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { TimeModel };
