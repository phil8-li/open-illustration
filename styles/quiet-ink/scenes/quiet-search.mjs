/** The light uncovers the lettering. Nothing blows about in the beam. */
const line = (name,d,width,tooth) => ({name,d,width,tooth});
const edge = 'M450 728 C684 705 889 598 1097 511 Q1148 486 1184 540 Q1275 681 1325 810 Q1329 833 1302 844 C1083 891 890 973 642 1016 Q558 890 450 728Z';
export default () => ({
  version:1, name:'quiet-search', family:'compact', seed:913, duration:4000,
  parts:{
    page:{use:'custom', at:[0,0], depth:2, pivot:'foot', anchors:{foot:[642,1016]},
      strokes:[line('sheet',edge,[23,26,32,25,31,39,27,24],[.64])]},
    title:{use:'custom',at:[0,0],depth:2.1,strokes:[line('header','M1027 636 Q904 661 735 737',[25,42,38,22])]},
    writing:{use:'custom',at:[0,0],depth:2.2,strokes:[line('text','M1135 707 Q945 770 713 848',[17,26,28,15])]},
    beam:{use:'custom',at:[0,0],depth:2.3,parent:'torch',strokes:[
      line('high','M816 311 Q932 361 1042 436',[16,22,14,8]),
      line('low','M661 517 Q694 542 733 578',[17,22,15,9]),
    ]},
    torch:{use:'custom', at:[688,376], tilt:23, depth:3, pivot:[265,384], anchors:{grip:[-376,0]},
      strokes:[line('barrel','M-158 -70 C-280 -76 -457 -70 -551 -76 C-598 -80 -622 71 -570 73 Q-392 84 -157 70',[22,25,31,24,33,25],[.68])],
      fills:['M-183 -65 Q-111 -152 -39 -164 C84 -188 35 178 -44 165 Q-122 158 -185 67Z M-30 -128 C-76 -93 -90 142 -42 129 C-2 118 24 -149 -30 -128Z']},
    hand:{use:'hand',grip:'wrap-edge',scale:1.25,tilt:23,depth:4},
  },
  contacts:[{plant:'page.foot'},{hold:'hand.grip',on:'torch.grip',turn:true}],
  motion:{
    torch:{rotate:[[0,0],[240,0],[555,1.4],[1320,-21],[1810,-21],[2670,1.7],[3050,1.7],[3560,0,'soft'],[4000,0]]},
    writing:{drawOn:[[0,1],[620,1],[1010,0],[2230,0],[2640,1],[4000,1]]},
    title:{drawOn:[[0,1],[680,1],[1070,0],[2300,0],[2700,1],[4000,1]]},
  },
  meta:{frameWidth:220,rigidGrip:true,links:[{cause:'torch',answer:'writing',at:560,until:2580},{cause:'writing',answer:'title'}]},
});
