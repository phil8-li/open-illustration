/** One press at the tip. The mark and board carry the pencil through the contact. */
const line = (name, d, width, tooth) => ({ name, d, width, tooth });
const tip = [705,436];
export default () => ({
  version:1, name:'quiet-all-done', family:'compact', seed:208, duration:5500,
  parts:{
    board:{ use:'custom', depth:1, at:[0,0], pivot:'foot', anchors:{foot:[315,1016], mark:tip},
      strokes:[
        line('edge','M374 201 Q275 209 190 228 C165 232 159 244 165 278 Q228 728 288 986 Q293 1021 324 1016 C514 987 771 951 923 916 Q961 909 951 865 C914 644 875 359 840 167 Q833 132 801 136 L628 161',[20,27,30,30,38,29,24,26,20]),
        line('loop','M412 198 C373 85 534 48 562 117 Q569 131 574 170',[20,29,23,30,23]),
      ],
      fills:['M340 249 Q348 178 367 169 C420 150 562 135 603 133 Q632 130 642 159 L667 208 Q673 226 650 227 Q482 240 366 267 Q339 273 340 249Z'],
    },
    sheet:{ use:'custom', depth:2, parent:'board', at:[0,0], pivot:[544,566], strokes:[
      line('leaf','M316 311 Q287 316 256 322 C285 578 316 692 347 833 Q393 861 453 906 C588 883 707 874 855 840 Q834 669 807 551',[17,21,22,18,25,18,17]),
      line('corner','M347 833 Q378 830 428 822 Q443 816 444 844 L453 905',[15,20,17]),
    ] },
    check:{ use:'custom', depth:3, parent:'board', at:[0,0], anchors:{end:tip}, strokes:[
      line('check','M397 594 Q442 618 519 699 C557 643 605 555 705 436',[19,46,55,42,27,14],[.64]),
    ] },
    pencil:{ use:'custom', depth:4, parent:'board', at:tip, pivot:'middle', anchors:{tip:[0,0],middle:[315,0],eraser:[626,0]}, tilt:-25,
      silhouette:'M0 0 L169 -74 L614 -74 L614 74 L169 74Z', strokes:[
        line('wood','M1 0 L170 -74 C295 -76 448 -69 564 -77 C648 -82 644 78 564 74 Q373 70 170 74 L0 0',[14,22,21,29,26,31,27,16],[.73]),
        line('shaving','M170 -74 Q162 -50 189 -46 C230 -42 161 -10 185 5 Q220 26 170 74',[13,17,20,15]),
        line('facet','M202 -32 Q325 -28 463 -33',[12,15,9]),
        line('band','M488 -74 Q510 -11 488 73',[20,25,21]),
        line('eraser','M544 -75 Q567 -8 541 74',[15,17,14]),
      ],fills:['M0 0 L84 -41 Q124 1 87 43Z'] },
  },
  contacts:[{plant:'board.foot'},
    {follow:'pencil.eraser',path:'check.end',from:1450,to:2450},
    {follow:'pencil.tip',path:'check.end',from:3700,to:4700}],
  motion:{
    pencil:{
      x:[[0,0],[200,0],[500,-23],[1010,-42],[2900,-236],[3200,-252],[4950,0],[5500,0]],
      y:[[0,0],[200,0],[500,15],[1010,151],[2850,291],[3230,290],[4950,0],[5500,0]],
      rotate:[[0,0],[200,0],[480,-5],[1400,177,[.29,0,.71,1]],[2450,177],[2630,180],[3650,-6,[.29,0,.71,1]],[4050,-4],[4700,5],[5070,0],[5500,0]],
    },
    check:{drawOn:[[0,1],[1450,1],[2450,0],[3700,0],[4700,1],[5500,1]]},
    board:{rotate:[[0,0],[1990,0],[2220,1.8],[2630,0],[3900,0],[4130,3.5],[4470,1.7],[4760,0],[5500,0]]},
  },
  meta:{frameWidth:220,curl:{approach:[6,5],bend:[[0,0],[2050,0],[2400,1],[2820,0],[3960,0],[4220,1],[4700,0],[5500,0]]},links:[{cause:'pencil',answer:'check',at:1390,until:4640},{cause:'check',answer:'board',at:1930}]},
});
