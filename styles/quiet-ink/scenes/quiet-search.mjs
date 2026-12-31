/** A wrist turns the torch. The paper corner curls where the beam reaches it. */
const line = (name,d,width,tooth) => ({name,d,width,tooth});
const edge = 'M450 728 C684 705 889 605 1152 488 Q1262 596 1325 810 Q1329 833 1302 844 C1083 891 890 973 642 1016 Q558 890 450 728Z';
export default () => ({
  version:1, name:'quiet-search', family:'compact', seed:913, duration:4000,
  parts:{
    light:{use:'custom', at:[0,0], depth:1, parent:'torch', pivot:[756,442], strokes:[
      line('high','M876 368 Q979 388 1089 422',[22,20,17,9]),
      line('low','M762 550 Q779 574 813 604',[22,24,18,11]),
    ]},
    page:{use:'custom', at:[0,0], depth:2, pivot:[740,900], anchors:{foot:[642,1016]}, silhouette:edge,
      strokes:[
        line('sheet',edge,[23,26,32,25,31,39,27,24],[.64]),
        line('title','M768 720 Q892 666 1009 626',[20,40,36,16]),
        line('line','M686 811 Q901 734 1125 664',[18,27,22,12]),
        line('short','M721 885 Q840 835 1015 787',[16,24,28,13]),
      ]},
    torch:{use:'custom', at:[760,442], tilt:28, depth:3, pivot:[310,410], anchors:{grip:[-376,0]},
      strokes:[line('barrel','M-158 -70 C-280 -76 -457 -70 -551 -76 C-598 -80 -622 71 -570 73 Q-392 84 -157 70',[22,25,31,24,33,25],[.68])],
      fills:['M-183 -65 Q-111 -152 -39 -164 C84 -188 35 178 -44 165 Q-122 158 -185 67Z M-30 -128 C-76 -93 -90 142 -42 129 C-2 118 24 -149 -30 -128Z']},
    hand:{use:'hand',grip:'wrap-edge',scale:1.25,tilt:28,depth:4},
  },
  contacts:[{plant:'page.foot'},{hold:'hand.grip',on:'torch.grip',turn:true}],
  motion:{torch:{rotate:[[0,0],[200,0],[880,-16],[1170,-16],[1820,4],[2320,4],[3330,0,'soft'],[4000,0]]}},
  meta:{frameWidth:220, deformations:{
    light:{approach:[6,5],bend:[[0,0],[260,0],[1790,1],[2220,1],[3390,0],[4000,0]]},
    page:{curl:{length:412,dx:-80,dy:-145,corner:true},bend:[[0,0],[1770,0],[2240,1],[2520,1],[3450,0],[4000,0]]},
  },links:[{cause:'torch',answer:'light'},{cause:'light',answer:'page',at:1710}]},
});
