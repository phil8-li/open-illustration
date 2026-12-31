/** The tilted glass carries its handle at the joint; print responds only inside the glass. */
const line = (name,d,width,tooth) => ({ name,d,width,tooth });
const neck = [931,664];
const rim = 'M946 645 C835 782 587 750 509 610 C392 402 558 193 783 219 C1009 245 1090 474 946 645Z';
export default () => ({
  version:1, name:'quiet-search', family:'compact', seed:913, duration:4000,
  parts:{
    page:{ use:'custom', depth:1, at:[0,0], pivot:'foot', anchors:{foot:[305,1016]}, strokes:[
      line('sheet','M800 107 Q786 105 765 108 C598 137 406 151 194 207 Q146 216 161 267 C228 566 238 762 287 990 Q291 1019 322 1016 C557 965 724 956 935 926 C966 921 975 910 966 870 Q933 695 920 582 Q910 441 941 205',[20,22,26,29,24,32,25,27,20,21],[.48]),
      line('fold','M798 106 L941 205 C892 194 844 215 829 204 Q809 176 798 106',[18,22,20,21]),
      line('margin','M264 376 Q470 331 732 316',[16,21,18,17]),
      line('middle','M298 537 Q567 483 731 482',[20,27,23]),
      line('last','M332 738 Q593 674 765 656',[15,20,26,19]),
      line('post','M357 846 Q516 818 628 813',[19,25,22,14]),
    ] },
    lens:{ use:'custom', depth:2, at:[0,0], pivot:[743,473], anchors:{socket:neck}, silhouette:rim,
      strokes:[line('glass',rim,[46,59,48,35,41,43,49],[.17])] },
    type:{ use:'custom', depth:3, at:[0,0], pivot:[727,472], strokes:[
      line('near','M587 440 Q703 413 815 403',[24,38,36,24]),
      line('result','M624 556 Q738 523 792 522',[20,42,32,19]),
    ] },
    handle:{ use:'custom', depth:4, parent:'lens', at:[0,0], anchors:{joint:neck}, pivot:'joint',
      silhouette:'M923 639 L998 684 L944 736 L901 687Z',
      strokes:[line('socket','M934 628 Q982 651 1004 682 L944 743 L887 684',[28,25,32,22])],
      fills:['M942 749 C931 733 1001 660 1019 672 C1118 736 1230 823 1289 881 C1325 917 1251 1015 1201 985 C1129 941 1010 818 942 749Z M1137 891 Q1188 940 1230 953 Q1190 932 1137 891Z'] },
  },
  contacts:[{plant:'page.foot'},{hinge:'handle.joint',on:'lens.socket'}],
  motion:{
    handle:{rotate:[[0,0],[200,0],[650,3],[900,3],[1470,-7],[2120,-7],[3220,0,'soft'],[4000,0]]},
    lens:{x:[[0,0],[265,0],[770,20],[955,20],[1650,-59],[2200,-59],[3285,0,'soft'],[4000,0]],
      y:[[0,0],[265,0],[770,-12],[955,-12],[1650,41],[2200,41],[3285,0,'soft'],[4000,0]]},
  },
  meta:{ frameWidth:220, deform:'type', approach:[6,5],
    bend:[[0,0],[335,0],[1740,1],[2280,1],[3350,0,'soft'],[4000,0]] },
});
