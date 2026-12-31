/** One press at the tip. The mark and board carry the pencil through the contact. */
const line = (name, d, width, tooth) => ({ name, d, width, tooth });
const tip = [705,436];
export default () => ({
  version:1, name:'quiet-all-done', family:'compact', seed:208, duration:4000,
  parts:{
    board:{ use:'custom', depth:1, at:[0,0], pivot:'foot', anchors:{foot:[315,1016], mark:tip},
      strokes:[
        line('edge','M374 201 Q275 209 190 228 C165 232 159 244 165 278 Q228 728 288 986 Q293 1021 324 1016 C514 987 771 951 923 916 Q961 909 951 865 C914 644 875 359 840 167 Q833 132 801 136 L628 161',[20,27,30,30,38,29,24,26,20],[.53]),
        line('loop','M412 198 C373 85 534 48 562 117 Q569 131 574 170',[20,29,23,30,23]),
      ],
      fills:['M340 249 Q348 178 367 169 C420 150 562 135 603 133 Q632 130 642 159 L667 208 Q673 226 650 227 Q482 240 366 267 Q339 273 340 249Z'],
    },
    sheet:{ use:'custom', depth:2, parent:'board', at:[0,0], pivot:[544,566], strokes:[
      line('leaf','M316 311 Q287 316 256 322 C285 578 316 692 347 833 Q393 861 453 906 C588 883 707 874 855 840 Q834 669 807 551',[17,21,22,18,25,18,17]),
      line('corner','M347 833 Q378 830 428 822 Q443 816 444 844 L453 905',[15,20,17]),
    ] },
    check:{ use:'custom', depth:3, parent:'board', at:[0,0], strokes:[
      line('check','M397 594 Q442 618 519 699 C557 643 605 555 705 436',[19,46,55,42,27,14],[.64]),
    ] },
    pencil:{ use:'pencil', depth:4, parent:'board', at:tip, pivot:'tip', size:[625,150], tilt:-25 },
  },
  contacts:[{plant:'board.foot'},{hinge:'pencil.tip',on:'board.mark'}],
  motion:{
    pencil:{rotate:[[0,0],[240,0],[770,-4],[1050,-4],[1630,14],[2200,14],[3320,0,'soft'],[4000,0]]},
    board:{rotate:[[0,0],[300,0],[840,-.65],[1110,-.65],[1810,3.8],[2270,3.8],[3380,0,'soft'],[4000,0]]},
  },
  meta:{ frameWidth:220, deform:'sheet', curl:{length:340,dx:18,dy:-62},
    bend:[[0,0],[365,0],[1890,1],[2340,1],[3445,0,'soft'],[4000,0]] },
});
