/* Exterior-only fictional prop art. The painter batches the shapes; player pose,
   visual effect anchors and every rule remain supplied by the game. */
export function buildCompactFieldProp(id,g,style,paint,{longShell,tallCell,lowerPad,badge}){
  const {solid:p,sculpt:q,paint:d,signal:s}=paint;
  const {frame,dark,ceramic,inlay}=style;
  if(id==='glock18'){
    const ink=0x3e7592,mint=0x83fff0,pearl=0xcedfdc;
    g.userData.tip=[0,.032,longShell?-.43:-.28];
    g.userData.visualMuzzle=[0,.032,longShell?-.431:-.276];
    q('z','shoulder','faceted',dark,.080,.076,.253,0,.022,-.069);
    q('y','heel',true,frame,.061,.143,.093,0,-.068,.019,.24);
    q('z','shard','faceted',pearl,.087,.030,.195,0,.057,-.106);
    q('z','crest',true,ink,.088,.037,.112,0,.047,-.152);
    p(frame,.052,.047,.049,0,.028,-.246);
    for(const side of [-1,1]){
      q('z','fold',false,ink,.016,.037,.074,side*.033,.012,-.073);
      d(inlay,.001,.025,.066,side*.042,.036,-.085);
      d(0x567787,.001,.016,.034,side*.042,.009,-.064);
      s(mint,.004,.012,.043,side*.043,.043,-.076);
      s(mint,.003,.007,.018,side*.044,.037,-.111);
    }
    d(ink,.035,.001,.05,0,.0725,-.175);
    s(mint,.035,.025,.006,0,.032,-.273);
    if(longShell){
      p(frame,.071,.063,.164,0,.032,-.344,0,true);
      s(mint,.038,.036,.008,0,.032,-.427,0,true);
    }
    if(tallCell)p(ink,.051,.073,.071,0,-.14,.043,.24);
    return true;
  }

  if(id==='mp5'||id==='vector'){
    const blue=id==='mp5',paint=blue?0x526094:0x81536f;
    const trim=blue?0xbecfff:0xffa980,porcelain=blue?0xaebbd0:0xd4bec4;
    const front=-.06-.28*.5-.22*.92;
    g.userData.tip=[0,.032,front-(longShell?.215:.025)];
    g.userData.visualMuzzle=[0,.032,front-(longShell?.2185:.023)];

    q('z',blue?'crest':'shoulder','faceted',dark,.084,.087,.284,0,.022,-.062);
    q('z',blue?'fold':'shard',true,paint,blue?.083:.092,.062,.203,0,.035,-.052);
    q('z',blue?'shard':'heel',true,porcelain,blue?.078:.091,.035,blue?.172:.125,0,.064,blue?-.104:-.083);
    q('y',blue?'heel':'fold',true,frame,.054,.122,.073,0,-.083,.070,.26);
    q('z',blue?'fold':'collar',true,frame,.053,.045,.166,0,.027,-.278);
    q('z',blue?'collar':'shoulder',true,porcelain,blue?.069:.083,.059,.104,0,.035,-.276);
    p(frame,.043,.036,.045,0,.032,front+.003);
    s(trim,.034,.025,.006,0,.032,front-.020);
    if(blue){
      // A swept dorsal fin over a slim open lower edge.
      q('z','shard',true,porcelain,.056,.040,.182,0,.040,.157);
      q('z','crest',true,dark,.045,.024,.126,0,-.036,.195,-.13);
      q('y','collar',false,paint,.058,.100,.044,0,.004,.250);
    }else{
      // Asymmetric-looking folds and a chunky diagonal tail from either side.
      q('z','heel',true,paint,.069,.046,.156,0,.026,.156,-.15);
      q('z','shoulder',false,porcelain,.054,.026,.178,0,-.026,.193,.12);
      q('y','fold',true,dark,.065,.092,.044,0,.004,.245,-.23);
    }
    for(const side of [-1,1]){
      const edge=side*(blue?.044:.050);
      d(porcelain,.001,.031,blue?.078:.060,edge,.029,-.052);
      d(paint,.001,.016,blue?.040:.054,edge,.014,blue?-.120:-.009);
      s(trim,.003,.011,blue?.063:.037,edge*1.018,.042,-.076);
      if(!blue)s(trim,.004,.009,.018,edge*1.018,.038,-.106);
    }
    const lower=tallCell?.179:.129;
    q('y',blue?'heel':'shard',true,dark,.063,lower,.078,0,-.055-lower*.5,-.093,blue?.1:-.13);
    q('z','collar',false,porcelain,.065,.026,.081,0,-.055-lower,-.087,blue?.1:-.13);
    upperAttached(longShell,p,s,frame,trim,front);
    if(lowerPad)p(paint,.047,.101,.055,0,-.058,-.3012);
    badge(trim);
    return true;
  }

  if(id==='rpg'){
    const violet=0x8364a8,pearl=0xbaaedd,glow=0xf0b0ff;
    g.userData.tip=[0,.02,-.85];
    g.userData.visualMuzzle=[0,.023,-.813];
    p(frame,.104,.104,.90,0,.02,-.14,0,true);
    q('z','crest','faceted',dark,.147,.129,.395,0,.022,-.295);
    p(pearl,.161,.112,.094,0,.022,-.527,0,true);
    q('z','collar',true,frame,.128,.086,.210,0,.022,-.70);
    q('z','heel',true,violet,.121,.106,.116,0,.021,.244);
    q('y','fold',true,frame,.060,.161,.090,0,-.071,-.03,.18);
    for(const side of [-1,1]){
      q('z','shard',true,pearl,.024,.068,.208,side*.068,.031,-.313,.08);
      d(dark,.001,.031,.14,side*.083,.020,-.314);
      d(ceramic,.001,.019,.068,side*.087,.034,-.224);
      s(glow,.003,.019,.105,side*.089,.023,-.329);
      s(glow,.003,.011,.039,side*.087,.039,-.233);
    }
    d(violet,.052,.001,.091,0,.089,-.295);
    s(glow,.059,.050,.012,0,.023,-.807,0,true);
    return true;
  }
  return false;
}

function upperAttached(visible,p,s,frame,glow,front){
  if(!visible)return;
  p(frame,.073,.066,.208,0,.032,front-.11,0,true);
  p(0xd8e2e9,.078,.072,.033,0,.032,front-.043,0,true);
  s(glow,.037,.031,.009,0,.032,front-.214,0,true);
}
