/* =========================================================================
   Chinese player-name resolver
   -------------------------------------------------------------------------
   ESPN feeds only publish English names, so leaguePlayers / leagueInjuries /
   leagueSeasonStats have no nameZh. Instead of leaking English names in zh
   mode, this module resolves every name to Chinese:

     1) EXACT  — hand-checked renderings for the league top-100 scoring board,
                 the tracked roster and household names (also supplies the
                 short name used on charts).
     2) SUR / GIVEN — surname + given-name tables for the long tail of the
                 30-team rosters.
     3) translit() — syllable-based phonetic fallback, so a player added by
                 tomorrow's data refresh always gets a Chinese label.

   Loaded before app.js on every page; app.js calls it from pname()/pshort().
   ========================================================================= */
(function (global) {
  'use strict';

  /* key = normalized English name, value = [full Chinese name, short name] */
  var EXACT = {
    // ---- League top 100 scorers (2026-27) ----
    'luka doncic': ['卢卡·东契奇', '东契奇'],
    'victor wembanyama': ['维克托·文班亚马', '文班亚马'],
    'shai gilgeous-alexander': ['谢伊·吉尔杰斯-亚历山大', '亚历山大'],
    'scottie barnes': ['斯科蒂·巴恩斯', '巴恩斯'],
    'giannis antetokounmpo': ['扬尼斯·阿德托昆博', '阿德托昆博'],
    'jayson tatum': ['杰森·塔图姆', '塔图姆'],
    'jamal murray': ['贾马尔·穆雷', '穆雷'],
    'donovan mitchell': ['多诺万·米切尔', '米切尔'],
    'jalen brunson': ['杰伦·布伦森', '布伦森'],
    'darius acuff': ['达里厄斯·阿卡夫', '阿卡夫'],
    'cooper flagg': ['库珀·弗拉格', '弗拉格'],
    'franz wagner': ['弗朗茨·瓦格纳', '瓦格纳'],
    'tyrese maxey': ['泰雷斯·马克西', '马克西'],
    'austin reaves': ['奥斯汀·里夫斯', '里夫斯'],
    'devin booker': ['德文·布克', '布克'],
    'anthony davis': ['安东尼·戴维斯', '戴维斯'],
    'deni avdija': ['德尼·阿夫迪亚', '阿夫迪亚'],
    'nikola jokic': ['尼古拉·约基奇', '约基奇'],
    'zion williamson': ['锡安·威廉森', '威廉森'],
    'julius randle': ['朱利叶斯·兰德尔', '兰德尔'],
    'pascal siakam': ['帕斯卡尔·西亚卡姆', '西亚卡姆'],
    'alperen sengun': ['阿尔佩伦·申京', '申京'],
    'ty jerome': ['泰·杰罗姆', '杰罗姆'],
    'tyler herro': ['泰勒·希罗', '希罗'],
    'karl-anthony towns': ['卡尔-安东尼·唐斯', '唐斯'],
    'kevin durant': ['凯文·杜兰特', '杜兰特'],
    'damian lillard': ['达米安·利拉德', '利拉德'],
    'keyonte george': ['基昂特·乔治', '乔治'],
    'michael porter': ['小迈克尔·波特', '波特'],
    'nickeil alexander-walker': ['尼凯尔·亚历山大-沃克', '亚历山大-沃克'],
    'zach lavine': ['扎克·拉文', '拉文'],
    'kyrie irving': ['凯里·欧文', '欧文'],
    'darius garland': ['达里厄斯·加兰', '加兰'],
    'jalen johnson': ['杰伦·约翰逊', '约翰逊'],
    'yaxel lendeborg': ['亚克塞尔·伦德博格', '伦德博格'],
    'brandon miller': ['布兰登·米勒', '米勒'],
    'joel embiid': ['乔尔·恩比德', '恩比德'],
    'dylan harper': ['迪伦·哈珀', '哈珀'],
    'desmond bane': ['德斯蒙德·贝恩', '贝恩'],
    'bam adebayo': ['巴姆·阿德巴约', '阿德巴约'],
    'james harden': ['詹姆斯·哈登', '哈登'],
    'paul george': ['保罗·乔治', '乔治'],
    'ayo dosunmu': ['阿约·多苏穆', '多苏穆'],
    'kyshawn george': ['凯肖恩·乔治', '乔治'],
    'lebron james': ['勒布朗·詹姆斯', '詹姆斯'],
    // Bronny James must not share the short name "詹姆斯" with LeBron —
    // the injury board lists both, and a Lakers row reading "詹姆斯" reads
    // as if LeBron were still on the Lakers.
    'bronny james': ['布朗尼·詹姆斯', '布朗尼'],
    'naz reid': ['纳兹·里德', '里德'],
    'stephon castle': ['斯蒂芬·卡斯尔', '卡斯尔'],
    'trae young': ['特雷·杨', '杨'],
    'ajay mitchell': ['阿杰·米切尔', '米切尔'],
    'dillon brooks': ['狄龙·布鲁克斯', '布鲁克斯'],
    'lamelo ball': ['拉梅洛·鲍尔', '鲍尔'],
    'jaden mcdaniels': ['杰登·麦克丹尼尔斯', '麦克丹尼尔斯'],
    'aj dybantsa': ['AJ·迪班萨', '迪班萨'],
    'amen thompson': ['阿门·汤普森', '汤普森'],
    'brandin podziemski': ['布兰丁·波杰姆斯基', '波杰姆斯基'],
    'immanuel quickley': ['伊曼纽尔·奎克利', '奎克利'],
    'og anunoby': ['OG·阿努诺比', '阿努诺比'],
    'darryn peterson': ['达林·彼得森', '彼得森'],
    'cedric coward': ['塞德里克·考沃德', '考沃德'],
    'davion mitchell': ['戴维恩·米切尔', '米切尔'],
    'duncan robinson': ['邓肯·罗宾逊', '罗宾逊'],
    'matas buzelis': ['马塔斯·布泽利斯', '布泽利斯'],
    'jabari smith': ['小贾巴里·史密斯', '史密斯'],
    'jeremiah fears': ['杰里迈亚·费尔斯', '费尔斯'],
    'deandre hunter': ['德安德烈·亨特', '亨特'],
    'daniss jenkins': ['丹尼斯·詹金斯', '詹金斯'],
    'jaime jaquez': ['小海梅·哈克斯', '哈克斯'],
    'saddiq bey': ['萨迪克·贝', '贝'],
    'jared mccain': ['贾里德·麦凯恩', '麦凯恩'],
    'miles bridges': ['迈尔斯·布里奇斯', '布里奇斯'],
    'klay thompson': ['克莱·汤普森', '汤普森'],
    'rui hachimura': ['八村塁', '八村塁'],
    'tristan da silva': ['特里斯坦·达席尔瓦', '达席尔瓦'],
    'jonathan kuminga': ['乔纳森·库明加', '库明加'],
    'grayson allen': ['格雷森·艾伦', '艾伦'],
    'onyeka okongwu': ['奥涅卡·奥孔古', '奥孔古'],
    'pj washington': ['PJ·华盛顿', '华盛顿'],
    'aaron wiggins': ['阿隆·威金斯', '威金斯'],
    'ace bailey': ['埃斯·贝利', '贝利'],
    'domantas sabonis': ['多曼塔斯·萨博尼斯', '萨博尼斯'],
    'mikel brown': ['小米克尔·布朗', '布朗'],
    'jrue holiday': ['朱·霍勒迪', '霍勒迪'],
    'payton pritchard': ['佩顿·普里查德', '普里查德'],
    'vj edgecombe': ['VJ·埃奇库姆', '埃奇库姆'],
    'terrence shannon': ['小特伦斯·香农', '香农'],
    'andrew nembhard': ['安德鲁·内姆哈德', '内姆哈德'],
    'anthony black': ['安东尼·布莱克', '布莱克'],
    'christian braun': ['克里斯蒂安·布劳恩', '布劳恩'],
    'cam spencer': ['卡姆·斯宾塞', '斯宾塞'],
    'jalen smith': ['杰伦·史密斯', '史密斯'],
    'derrick white': ['德里克·怀特', '怀特'],
    'brook lopez': ['布鲁克·洛佩斯', '洛佩斯'],
    'walker kessler': ['沃克·凯斯勒', '凯斯勒'],
    'jalen green': ['杰伦·格林', '格林'],
    'toumani camara': ['图马尼·卡马拉', '卡马拉'],
    'kelly oubre': ['小凯利·乌布雷', '乌布雷'],
    'kyle kuzma': ['凯尔·库兹马', '库兹马'],
    'deaaron fox': ['达龙·福克斯', '福克斯'],
    'jarrett allen': ['贾勒特·艾伦', '艾伦'],
    'bones hyland': ['博恩斯·海兰', '海兰'],
    // ---- Tracked roster / other familiar names ----
    'anthony edwards': ['安东尼·爱德华兹', '爱德华兹'],
    'stephen curry': ['斯蒂芬·库里', '库里'],
    'steph curry': ['斯蒂芬·库里', '库里'],
    'kawhi leonard': ['科怀·伦纳德', '伦纳德'],
    'jimmy butler': ['吉米·巴特勒', '巴特勒'],
    'ben simmons': ['本·西蒙斯', '西蒙斯'],
    'ja morant': ['贾·莫兰特', '莫兰特'],
    'devin vassell': ['德文·瓦塞尔', '瓦塞尔'],
    'deandre ayton': ['德安德烈·艾顿', '艾顿'],
    'bradley beal': ['布拉德利·比尔', '比尔'],
    'jaren jackson': ['小贾伦·杰克逊', '杰克逊'],
    'luguentz dort': ['吕冈茨·多尔特', '多尔特'],
    'shai gilgeous alexander': ['谢伊·吉尔杰斯-亚历山大', '亚历山大']
  };

  /* Common surnames — Chinese renderings used by the 30-team roster long tail. */
  var SUR = {
    'achiuwa':'阿丘瓦','acuff':'阿卡夫','adams':'亚当斯','adebayo':'阿德巴约','aidoo':'艾杜','ajayi':'阿贾伊','akins':'艾金斯','aldama':'阿尔达马','alexander-walker':'亚历山大-沃克','allen':'艾伦','alvarado':'阿尔瓦拉多','ament':'阿门特','anderson':'安德森','antetokounmpo':'阿德托昆博','anunoby':'阿努诺比','austin':'奥斯汀','avdija':'阿夫迪亚','awaka':'阿瓦卡','ayton':'艾顿',
    'bagley':'巴格利','bailey':'贝利','ball':'鲍尔','bamba':'班巴','banchero':'班凯罗','bane':'贝恩','barlow':'巴洛','barnes':'巴恩斯','barnhizer':'巴恩海泽','barrett':'巴雷特','bassey':'巴锡','battle':'巴特尔','beal':'比尔','beringer':'贝林格','bey':'贝','biberovic':'比贝罗维奇','bilodeau':'比洛多','bitadze':'比塔泽','bittle':'比特尔','black':'布莱克','bogdanovic':'博格达诺维奇','bona':'博纳','booker':'布克','boozer':'布泽','boswell':'博斯韦尔','bouyea':'布耶','bradley':'布拉德利','braun':'布劳恩','brazile':'布拉齐莱','bridges':'布里奇斯','brooks':'布鲁克斯','broome':'布鲁姆','brown':'布朗','brunson':'布伦森','bryant':'布莱恩特','bufkin':'巴夫金','burries':'伯里斯','butler':'巴特勒','buzelis':'布泽利斯',
    'cain':'凯恩','caldwell-pope':'考德威尔-波普','camara':'卡马拉','capela':'卡佩拉','cardwell':'卡德韦尔','carlson':'卡尔森','carr':'卡尔','carrington':'卡林顿','carter':'卡特','caruso':'卡鲁索','castle':'卡斯尔','castleton':'卡斯尔顿','castro':'卡斯特罗','cenac':'塞纳克','champagnie':'尚帕尼','christie':'克里斯蒂','cisse':'西塞','cissoko':'西索科','clark':'克拉克','clarkson':'克拉克森','claxton':'克拉克斯顿','clayton':'克莱顿','clifford':'克利福德','clingan':'克林根','clowney':'克劳尼','collier':'科利尔','collins':'科林斯','conley':'康利','conwell':'康韦尔','cooper':'库珀','copeland':'科普兰','coulibaly':'库利巴利','coward':'考沃德','crawford':'克劳福德','cryer':'克莱尔','cunningham':'坎宁安','curry':'库里',
    'dadiet':'达迪耶','daniels':'丹尼尔斯','davis':'戴维斯','derozan':'德罗赞','demin':'德明','dennis':'丹尼斯','divincenzo':'迪文琴佐','dia':'迪亚','diabate':'迪亚巴特','diallo':'迪亚洛','diawara':'迪亚瓦拉','dick':'迪克','dieng':'迪昂','diop':'迪奥普','dix':'迪克斯','donaldson':'唐纳森','doncic':'东契奇','dort':'多尔特','dosunmu':'多苏穆','drummond':'德拉蒙德','dunn':'邓恩','durant':'杜兰特','duren':'杜伦','dybantsa':'迪班萨',
    'eason':'伊森','edey':'埃迪','edgecombe':'埃奇库姆','edwards':'爱德华兹','ejiofor':'埃吉奥福','ellis':'埃利斯','embiid':'恩比德','essengue':'埃森格','evans':'埃文斯',
    'fall':'法尔','fears':'费尔斯','filipowski':'菲利波夫斯基','finney-smith':'芬尼-史密斯','flagg':'弗拉格','fleming':'弗莱明','flemings':'弗莱明斯','fontecchio':'丰泰基奥','fox':'福克斯','furphy':'弗菲',
    'gafford':'加福德','garcia':'加西亚','gardner':'加德纳','garland':'加兰','garza':'加尔扎','george':'乔治','giddey':'吉迪','gilgeous-alexander':'吉尔杰斯-亚历山大','gill':'吉尔','gillespie':'吉莱斯皮','gobert':'戈贝尔','goldin':'戈尔丁','gonzalez':'冈萨雷斯','goodwin':'古德温','gordon':'戈登','grant':'格兰特','graves':'格雷夫斯','green':'格林','grimes':'格赖姆斯','gueye':'盖耶',
    'hachimura':'八村塁','haliburton':'哈利伯顿','hall':'霍尔','hansen':'汉森','hardaway':'哈达威','harden':'哈登','hardy':'哈迪','harkless':'哈克利斯','harper':'哈珀','harris':'哈里斯','hart':'哈特','hartenstein':'哈尔滕施泰因','hauser':'豪泽','hawkins':'霍金斯','hayes':'海斯','henderson':'亨德森','hendricks':'亨德里克斯','herro':'希罗','hezonja':'海佐尼亚','hield':'希尔德','holiday':'霍勒迪','holland':'霍兰','holmes':'霍姆斯','holmgren':'霍姆格伦','hopkins':'霍普金斯','horford':'霍福德','howard':'霍华德','huerter':'许尔特','huff':'赫夫','hukporti':'胡克波尔蒂','hunter':'亨特','hyland':'海兰',
    'ighodaro':'伊戈达罗','ike':'艾克','ingram':'英格拉姆','irving':'欧文','isaac':'艾萨克','ishchenko':'伊什琴科',
    'jackson':'杰克逊','jackson-davis':'杰克逊-戴维斯','jakucionis':'雅库乔尼斯','james':'詹姆斯','jaquez':'哈克斯','jefferson':'杰斐逊','jenkins':'詹金斯','jerome':'杰罗姆','joe':'乔','johnson':'约翰逊','jokic':'约基奇','jones':'琼斯','jordan':'乔丹','jovic':'约维奇',
    'kalkbrenner':'卡尔克布伦纳','kaluma':'卡卢马','karaban':'卡拉班','kaufman-renn':'考夫曼-伦','kayil':'卡伊尔','kennard':'肯纳德','kent':'肯特','kessler':'凯斯勒','kispert':'基斯珀特','knecht':'克内希特','knueppel':'克尼佩尔','kolek':'科莱克','kornet':'科内特','krejci':'克雷伊奇','kuminga':'库明加','kuzma':'库兹马',
    'laravia':'拉拉维亚','lavine':'拉文','landale':'兰代尔','lanier':'拉尼尔','larrea':'拉雷亚','larsson':'拉尔松','lawal':'拉瓦尔','levert':'勒韦尔','lendeborg':'伦德博格','leonard':'伦纳德','leons':'莱昂斯','lewis':'刘易斯','lillard':'利拉德','lively':'莱夫利','looney':'卢尼','lopez':'洛佩斯','love':'乐福','lovering':'洛夫林','lyles':'莱尔斯',
    'maluach':'马卢阿奇','mamukelashvili':'马穆凯拉什维利','mann':'曼','manon':'马农','mara':'马拉','markkanen':'马尔卡宁','markovic':'马尔科维奇','marshall':'马歇尔','martin':'马丁','martinelli':'马丁内利','mashack':'马沙克','mathurin':'马蒂兰','matkovic':'马特科维奇','maxey':'马克西','mcbride':'麦克布莱德','mccain':'麦凯恩','mccollum':'麦科勒姆','mcconnell':'麦康奈尔','mccullar':'麦卡勒','mcdaniels':'麦克丹尼尔斯','mcgowens':'麦高恩','mclaughlin':'麦克劳克林','mcneeley':'麦克尼利','melton':'梅尔顿','merrill':'梅里尔','middleton':'米德尔顿','miller':'米勒','minott':'米诺特','missi':'米西','mitchell':'米切尔','mobley':'莫布利','mogbo':'莫格博','monk':'蒙克','moody':'穆迪','morales':'莫拉莱斯','morant':'莫兰特','murphy':'墨菲','murray':'穆雷','murray-boyles':'默里-博伊尔斯','mykhailiuk':'米哈伊柳克',
    'nance':'南斯','nelson':'纳尔逊','nembhard':'内姆哈德','nesmith':'内史密斯','newell':'纽厄尔','ngoy':'恩戈伊','niang':'尼昂','nickel':'尼克尔','niederhauser':'尼德豪泽','nnaji':'恩纳吉','nurkic':'努尔基奇',
    "o'neale":'奥尼尔','okereke':'奥凯雷克','okogie':'奥科吉','okongwu':'奥孔古','okorie':'奥科里','okoro':'奥科罗','okpara':'奥克帕拉','omier':'奥米尔','onyenso':'奥尼恩索','oubre':'乌布雷','oweh':'奥韦',
    'payton':'佩顿','peat':'皮特','peavy':'皮维','pedulla':'佩杜拉','penda':'彭达','peterson':'彼得森','phillips':'菲利普斯','philon':'菲隆','pickett':'皮克特','pierre':'皮埃尔','pippen':'皮蓬','plowden':'普劳登','podziemski':'波杰姆斯基','poeltl':'珀尔特尔','poole':'普尔','porter':'波特','portis':'波蒂斯','porzingis':'波尔津吉斯','post':'波斯特','potter':'波特','powell':'鲍威尔','prince':'普林斯','pritchard':'普里查德','proctor':'普罗克特','prosper':'普罗斯珀','pullin':'普林',
    'quaintance':'昆坦斯','queen':'奎因','queta':'奎塔','quickley':'奎克利',
    'randle':'兰德尔','raynaud':'雷诺','reath':'里斯','reaves':'里夫斯','reed':'里德','reese':'里斯','reid':'里德','richard':'理查德','richards':'理查兹','richardson':'理查森','riley':'莱利','risacher':'里萨谢','robinson':'罗宾逊','rollins':'罗林斯','rupert':'鲁珀特','ryan':'瑞安',
    'sabonis':'萨博尼斯','salaun':'萨隆','sanders':'桑德斯','santos':'桑托斯','saraf':'萨拉夫','sarr':'萨尔','sasser':'萨瑟','saunders':'桑德斯','scheierman':'沙伊尔曼','schroder':'施罗德','sellers':'塞勒斯','sengun':'申京','sensabaugh':'森萨博','sexton':'塞克斯顿','shamet':'沙梅特','shannon':'香农','sharp':'夏普','sharpe':'夏普','shead':'谢德','sheppard':'谢泼德','siakam':'西亚卡姆','silva':'席尔瓦','simmons':'西蒙斯','simons':'西蒙斯','sims':'西姆斯','slawson':'斯劳森','small':'斯莫尔','smart':'斯马特','smith':'史密斯','sorber':'索伯','spencer':'斯宾塞','steinbach':'施泰因巴赫','stewart':'斯图尔特','stirtz':'施蒂茨','strawther':'斯特劳瑟','strus':'斯特鲁斯','suggs':'萨格斯','swain':'斯温',
    'tate':'泰特','tatum':'塔图姆','thiero':'蒂耶罗','thomas':'托马斯','thompson':'汤普森','thornton':'桑顿','thybulle':'塞布尔','timme':'蒂米','tomlin':'汤姆林','tonje':'通耶','topic':'托皮奇','toppin':'托平','towns':'唐斯','traore':'特拉奥雷','trent':'特伦特','tshiebwe':'齐布韦','turner':'特纳','tyson':'泰森',
    'udeh':'乌德','ukomadu':'乌科马杜','vanvleet':'范弗利特','vanderbilt':'范德比尔特','vassell':'瓦塞尔','veesaar':'维萨尔','vincent':'文森特','vucevic':'武切维奇','vukcevic':'武克切维奇',
    'wade':'韦德','wagler':'瓦格勒','wagner':'瓦格纳','walker':'沃克','wallace':'华莱士','walsh':'沃尔什','walter':'沃尔特','ware':'韦尔','washington':'华盛顿','watford':'沃特福德','watkins':'沃特金斯','wells':'韦尔斯','wembanyama':'文班亚马','wesley':'韦斯利','white':'怀特','whitmore':'惠特莫尔','wiggins':'威金斯','williams':'威廉姆斯','williamson':'威廉森','wilson':'威尔逊','wiseman':'怀斯曼','wolf':'沃尔夫',
    'young':'杨','youngblood':'扬布拉德','zikarsky':'齐卡尔斯基','zubac':'祖巴茨'
  };

  /* Common given names. */
  var GIVEN = {
    'aj':'AJ','cj':'CJ','og':'OG','pj':'PJ','p.j':'PJ','rj':'RJ','tj':'TJ','vj':'VJ','gg':'GG','lj':'LJ','ak':'AK',
    'aaron':'阿隆','ace':'埃斯','adem':'阿德姆','adou':'阿杜','ajay':'阿杰','al':'阿尔','alex':'亚历克斯','alijah':'阿利亚','allen':'艾伦','alperen':'阿尔佩伦','alpha':'阿尔法','amari':'阿马里','amen':'阿门','andre':'安德烈','andrew':'安德鲁','anfernee':'安芬尼','anthony':'安东尼','ariel':'阿里尔','arthur':'阿瑟','asa':'阿萨','ausar':'奥萨尔','austin':'奥斯汀','ayo':'阿约',
    'bam':'巴姆','baylor':'贝勒','ben':'本','bennedict':'本尼迪克特','bennett':'贝内特','bilal':'比拉尔','blake':'布莱克','bobby':'鲍比','bogdan':'博格丹','bones':'博恩斯','braden':'布雷登','bradley':'布拉德利','branden':'布兰登','brandin':'布兰丁','brandon':'布兰登','brayden':'布雷登','brice':'布莱斯','bronny':'布朗尼','brook':'布鲁克','brooks':'布鲁克斯','bruce':'布鲁斯','bryce':'布莱斯','bub':'布布','buddy':'巴迪',
    'cade':'凯德','caleb':'凯莱布','cam':'卡姆','cameron':'卡梅伦','caris':'卡里斯','carson':'卡森','carter':'卡特','cason':'卡森','cedric':'塞德里克','chaney':'钱尼','charles':'查尔斯','chaz':'查兹','chet':'切特','chris':'克里斯','christian':'克里斯蒂安','clint':'克林特','coby':'科比','cody':'科迪','colin':'科林','collin':'科林','cooper':'库珀','corey':'科里','cormac':'科马克','craig':'克雷格',
    'daron':'达龙','daeqwon':'达克沃恩','dailyn':'戴林','dalton':'道尔顿','damian':'达米安','daniel':'丹尼尔','daniss':'丹尼斯','danny':'丹尼','darius':'达里厄斯','darryn':'达林','david':'大卫','davion':'戴维恩','dayron':'戴龙','deaaron':'达龙','deandre':'德安德烈','deanthony':'德安东尼','demar':'德马尔','dean':'迪恩','dejounte':'德章泰','deni':'德尼','dennis':'丹尼斯','dereck':'德里克','derik':'德里克','derrick':'德里克','desmond':'德斯蒙德','devin':'德文','dillon':'狄龙','domantas':'多曼塔斯','dominick':'多米尼克','donovan':'多诺万','donte':'唐特','dorian':'多里安','drake':'德雷克','draymond':'德雷蒙德','drew':'德鲁','dru':'德鲁','duncan':'邓肯','duop':'杜奥普','dylan':'迪伦','dyson':'戴森',
    'ebuka':'埃布卡','egor':'叶戈尔','elijah':'以利亚','emanuel':'伊曼纽尔','ernest':'欧内斯特','evan':'埃文',
    'felix':'费利克斯','franz':'弗朗茨','fred':'弗雷德','gabe':'加布','gary':'加里','georges':'乔治','giannis':'扬尼斯','goga':'戈加','gradey':'格雷迪','graham':'格雷厄姆','grant':'格兰特','grayson':'格雷森','gui':'吉',
    'hannes':'汉内斯','harrison':'哈里森','henri':'亨利','herbert':'赫伯特','hugo':'雨果',
    'immanuel':'伊曼纽尔','isaac':'艾萨克','isaiah':'以赛亚','ivica':'伊维察','izaiyah':'伊扎亚',
    'ja':'贾','jakobe':'贾科比','jakobi':'贾科比','jabari':'贾巴里','jack':'杰克','jaden':'杰登','jaesean':'杰肖恩','jahmai':'贾迈','jaime':'海梅','jake':'杰克','jakob':'雅各布','jalen':'杰伦','jalon':'杰伦','jamal':'贾马尔','jamaree':'贾马里','james':'詹姆斯','jamir':'贾米尔','jamison':'贾米森','jarace':'贾雷斯','jared':'贾里德','jaren':'贾伦','jaron':'贾伦','jarred':'贾里德','jarrett':'贾勒特','jase':'杰斯','javon':'贾文','javonte':'贾冯特','jaxson':'贾克森','jay':'杰伊','jayden':'杰登','jaylen':'杰伦','jaylin':'杰林','jaylon':'杰隆','jayson':'杰森','jerami':'杰拉米','jeremiah':'杰里迈亚','jericho':'杰里科','jett':'杰特','jevon':'杰文','jimmy':'吉米','joan':'霍安','jock':'乔克','joel':'乔尔','john':'约翰','johni':'约翰尼','johnny':'约翰尼','jonas':'约纳斯','jonathan':'乔纳森','jordan':'乔丹','jose':'何塞','josh':'乔什','joshua':'约书亚','jrue':'朱','julian':'朱利安','julius':'朱利叶斯','justin':'贾斯汀','jusuf':'尤素福',
    'kam':'卡姆','karim':'卡里姆','karl-anthony':'卡尔-安东尼','karlo':'卡洛','kasparas':'卡斯帕拉斯','kawhi':'科怀','keaton':'基顿','keegan':'基根','kele':'凯莱尔','keldon':'凯尔登','kelly':'凯利','kenrich':'肯里奇','kentavious':'肯塔维厄斯','keon':'基恩','keshad':'凯沙德','kevin':'凯文','kevon':'凯文','keyonte':'基昂特','khalifa':'哈利法','khaman':'哈曼','khris':'克里斯','kingston':'金斯顿','klay':'克莱','koa':'科阿','kobe':'科比','kon':'康','konan':'科南','kris':'克里斯','kristaps':'克里斯塔普斯','kylan':'凯兰','kyle':'凯尔','kyrie':'凯里','kyshawn':'凯肖恩',
    'labaron':'拉巴伦','lamelo':'拉梅洛','landry':'兰德里','larry':'拉里','lauri':'劳里','lawson':'劳森','lebron':'勒布朗','leaky':'利基','leonard':'伦纳德','liam':'利亚姆','luguentz':'吕冈茨','luka':'卢卡','luke':'卢克',
    'malachi':'马拉基','malevy':'马莱维','malik':'马利克','maliq':'马利克','marcus':'马库斯','mario':'马里奥','mark':'马克','marvin':'马文','matas':'马塔斯','matisse':'马蒂斯','max':'马克斯','maxime':'马克西姆','meleek':'梅利克','micah':'迈卡','michael':'迈克尔','mikal':'米卡尔','mike':'迈克','mikel':'米克尔','miles':'迈尔斯','mitchell':'米切尔','mo':'莫','mohamed':'穆罕默德','morez':'莫雷兹','moritz':'莫里茨','moses':'摩西','mouhamed':'穆罕默德','moussa':'穆萨','myles':'迈尔斯','myron':'迈伦',
    'naeqwan':'纳克万','naji':'纳吉','narcisse':'纳西塞','nate':'内特','naz':'纳兹','neemias':'尼米亚斯','nic':'尼克','nickeil':'尼凯尔','nikola':'尼古拉','nique':'尼克','noa':'诺亚','noah':'诺亚','nolan':'诺兰','norchad':'诺查德','norman':'诺曼',
    'obi':'奥比','olivier-maxence':'奥利维耶-马克桑斯','onyeka':'奥涅卡','orlando':'奥兰多','oscar':'奥斯卡','oso':'奥索','otega':'奥泰加','ousmane':'奥斯曼',
    'pacome':'帕科姆','paolo':'保罗','pascal':'帕斯卡尔','pat':'帕特','patrick':'帕特里克','paul':'保罗','payton':'佩顿','pelle':'佩莱','pete':'皮特','peyton':'佩顿','precious':'普雷舍斯',
    'quadir':'卡迪尔','quentin':'昆廷','quenton':'昆顿','quinten':'昆滕','rafael':'拉斐尔','raje':'拉杰','rasheer':'拉希尔','rayj':'雷杰','rayan':'拉扬','reed':'里德','richie':'里奇','robert':'罗伯特','rocco':'罗科','ron':'罗恩','ronald':'罗纳德','royce':'罗伊斯','rudy':'鲁迪','rui':'塁','ryan':'瑞安',
    'saddiq':'萨迪克','sam':'萨姆','sandro':'桑德罗','santi':'桑蒂','scoot':'斯库特','scottie':'斯科蒂','scotty':'斯科蒂','sean':'肖恩','sergio':'塞尔吉奥','shaedon':'谢登','shai':'谢伊','sidy':'西迪','simone':'西蒙娜','sion':'锡安','spencer':'斯宾塞','stephen':'斯蒂芬','stephon':'斯蒂芬','steven':'史蒂文','svi':'斯维',
    'tacko':'塔科','tari':'塔里','tarik':'塔里克','tarris':'塔里斯','taurean':'托里安','taylor':'泰勒','terance':'特伦斯','terrence':'特伦斯','thomas':'托马斯','tidjane':'蒂贾内','tim':'蒂姆','tobe':'托比','tobi':'托比','tobias':'托比亚斯','toby':'托比','tolu':'托卢','toumani':'图马尼','trae':'特雷','trayce':'特雷斯','tre':'特雷','trendon':'特伦登','trevon':'特雷冯','trey':'特雷','tristan':'特里斯坦','ty':'泰','tyler':'泰勒','tyrese':'泰雷斯','tyus':'泰厄斯',
    'ugonna':'乌戈纳','victor':'维克托','vit':'维特','vladislav':'弗拉迪斯拉夫','vsevolod':'弗谢沃洛德',
    'walker':'沃克','walter':'沃尔特','wendell':'温德尔','will':'威尔',
    'yaxel':'亚克塞尔','yves':'伊夫','zaccharie':'扎卡里','zach':'扎克','zack':'扎克','zeke':'齐克','ziaire':'齐艾尔','zion':'锡安','zuby':'祖比','zyon':'齐翁'
  };

  /* Phonetic fallback: consonant onset + vowel -> common Chinese characters,
     with a small coda table. Guarantees a Chinese label for any new name. */
  var ONSET = {
    b:['巴','贝','比','博','布'], c:['卡','凯','西','科','库'], d:['达','德','迪','多','杜'],
    f:['法','费','菲','福','弗'], g:['加','格','吉','戈','古'], h:['哈','赫','希','霍','胡'],
    j:['贾','杰','吉','乔','朱'], k:['卡','凯','基','科','库'], l:['拉','勒','利','洛','卢'],
    m:['马','梅','米','莫','穆'], n:['纳','内','尼','诺','努'], p:['帕','佩','皮','波','普'],
    q:['夸','奎','奎','科','库'], r:['拉','雷','里','罗','鲁'], s:['萨','塞','西','索','苏'],
    t:['塔','特','蒂','托','图'], v:['瓦','维','维','沃','武'], w:['瓦','韦','维','沃','伍'],
    x:['克萨','克塞','克西','克索','克苏'], y:['亚','耶','伊','约','尤'], z:['扎','泽','齐','佐','祖']
  };
  var BARE = ['阿','埃','伊','奥','乌'];
  var VIDX = { a:0, e:1, i:2, o:3, u:4 };
  var CODA = { n:'恩', m:'姆', l:'尔', r:'尔', s:'斯', t:'特', k:'克', d:'德', p:'普', g:'格', z:'兹' };
  var VOWELS = 'aeiouy';

  function translit(word) {
    word = String(word || '').toLowerCase().replace(/[^a-z-]/g, '');
    if (!word) return '';
    if (word.indexOf('-') >= 0) return word.split('-').map(translit).join('-');
    var out = '', i = 0;
    while (i < word.length) {
      var start = i;
      while (i < word.length && VOWELS.indexOf(word.charAt(i)) < 0) i++;
      var cons = word.slice(start, i);
      var vowel = i < word.length ? word.charAt(i) : 'u';
      if (i < word.length) i++;
      var coda = '';
      if (i < word.length && VOWELS.indexOf(word.charAt(i)) < 0 && i === word.length - 1) {
        coda = word.charAt(i); i++;
      }
      var lead = cons.charAt(cons.length - 1);
      var vi = VIDX[vowel] == null ? 4 : VIDX[vowel];
      out += (ONSET[lead] ? ONSET[lead][vi] : BARE[vi]) + (CODA[coda] || '');
      if (!cons && start === 0 && word.length === 1) return ONSET[lead] ? ONSET[lead][vi] : BARE[vi];
    }
    return out;
  }

  /** Normalize an English name into the dictionary key form. */
  function norm(s) {
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/i, '')
      .replace(/[.']/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function parts(name) {
    var k = norm(name);
    if (!k) return null;
    var p = k.split(' ');
    return { key: k, sur: p[p.length - 1], given: p.slice(0, -1) };
  }

  function toZh(name) {
    var q = parts(name);
    if (!q) return '';
    if (EXACT[q.key]) return EXACT[q.key][0];
    var s = SUR[q.sur] || translit(q.sur);
    var g = q.given.map(function (w) { return GIVEN[w] || translit(w); }).join('');
    return g ? g + '·' + s : s;
  }

  function toShort(name) {
    var q = parts(name);
    if (!q) return '';
    if (EXACT[q.key]) return EXACT[q.key][1];
    return SUR[q.sur] || translit(q.sur);
  }

  /* ESPN injury body parts are short English phrases ("Left Ankle Sprain").
     Translate them word-by-word in zh mode; descriptions stay verbatim. */
  var INJ_PHRASE = {
    'not specified': '未说明', 'not specified rest': '未说明·轮休',
    'lower leg': '小腿', 'foot plantar fasciitis': '足底筋膜炎',
    'pinched nerve': '神经压迫', 'personal': '个人事务', 'rest': '轮休',
    'not injury related': '非伤病原因',
    'right knee · patellar tendon': '右膝·髌腱',
    'left fibula / ankle': '左腓骨/脚踝',
    'right knee · mcl': '右膝·内侧副韧带',
    'right knee · acl': '右膝·前十字韧带',
    'right oblique strain': '右腹斜肌拉伤',
    'neck': '颈部'
  };
  var INJ_WORD = {
    'left':'左','right':'右','ankle':'脚踝','knee':'膝','hamstring':'腿筋',
    'strain':'拉伤','sprain':'扭伤','surgery':'手术','soreness':'酸痛',
    'illness':'疾病','shoulder':'肩部','achilles':'跟腱','calf':'小腿',
    'back':'背部','foot':'足部','fracture':'骨折','toe':'脚趾','hand':'手',
    'thumb':'拇指','heel':'脚跟','inflammation':'发炎','groin':'腹股沟',
    'bruise':'挫伤','wrist':'手腕','spasms':'痉挛','leg':'腿','lower':'下',
    'thigh':'大腿','hip':'髋部','pinched':'压迫','nerve':'神经','rest':'轮休',
    'not':'未','specified':'说明','fasciitis':'筋膜炎','plantar':'足底',
    'contusion':'挫伤','tear':'撕裂','injury':'伤势','management':'管理',
    'concussion':'脑震荡','protocol':'保护程序','rib':'肋骨','abdomen':'腹部',
    'head':'头部','elbow':'肘部','quad':'股四头肌','shin':'胫骨',
    'finger':'手指','covid':'新冠','swelling':'肿胀','tendinitis':'肌腱炎',
    'rupture':'断裂','stress':'应力性','rehabilitation':'康复',
    'patellar':'髌腱','tendon':'肌腱','fibula':'腓骨','mcl':'内侧副韧带',
    'acl':'前十字韧带','oblique':'腹斜肌','related':'原因','neck':'颈部',
    'face':'面部','pectoral':'胸肌','nose':'鼻部','orbital':'眼眶',
    'sternum':'胸骨','collarbone':'锁骨','pelvis':'骨盆',
    'ruptured':'撕裂','teared':'撕裂','sprained':'扭伤','strained':'拉伤',
    'torn':'撕裂','fractured':'骨折','bruised':'挫伤','soreness':'酸痛',
    'tendinitis':'肌腱炎','injur':'受伤'
  };
  var INJ_PHRASES = Object.keys(INJ_PHRASE).sort(function (a, b) { return b.length - a.length; });

  function zhInjury(s) {
    var t = String(s || '').toLowerCase().trim();
    if (!t) return '';
    if (INJ_PHRASE[t]) return INJ_PHRASE[t];
    INJ_PHRASES.forEach(function (p) {
      t = t.replace(new RegExp('\\b' + p + '\\b', 'g'), '\u0001' + INJ_PHRASE[p] + '\u0001');
    });
    return t.split(/\s+/).map(function (w) {
      return w.indexOf('\u0001') >= 0 ? w.replace(/\u0001/g, '') : (INJ_WORD[w] || w);
    }).join('');
  }

  global.ZH_NAMES = { toZh: toZh, toShort: toShort, zhInjury: zhInjury, norm: norm, translit: translit };
})(window);
