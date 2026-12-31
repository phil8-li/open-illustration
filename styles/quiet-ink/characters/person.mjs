/** Profile in a loose smock. One outline per layer; the held card sits behind the knuckles. */
const head = 'M92 57 C92 49 84 43 87 32 C92 15 116 14 121 35 L127 40 Q128 43 122 44 Q122 54 111 53 L110 61 L92 60 Z';
const shirt = 'M88 52 C73 57 72 79 69 97 Q92 105 117 97 Q124 70 109 54 Q100 57 88 52 Z';
const sleeve = 'M109 60 C119 63 134 77 140 92 Q135 96 125 98 C114 85 105 75 103 68 Q102 62 109 60 Z';
export default {
  version:1, name:'person', width:220, height:165, pivot:'hip',neck:'neck',plants:['rear','front'],
  ankles:{rear:"backAnkle",front:"ankle"},
  joints:{hip:[94,95],neck:[101,55],backHip:[83,93],frontHip:[104,93],backAnkle:[78,143],ankle:[116,143],rear:[91,151],front:[131,151],shoulder:[107,63],back:[84,61],wrist:[60,99],grip:[136,99]},
  parts:[
    {id:'seat',when:'seat',ink:'M33 125 Q60 123 74 125 L72 129 L63 129 L65 152 L61 152 L59 129 L43 130 L41 153 L37 152 L39 130 L32 130 Z'},
    {id:'ground',when:'air',ink:'M59 154 Q87 150 138 154 Q93 158 59 154Z'},
    {id:'backArm',bone:['back','wrist'],middle:'farElbow',side:1,ink:'M80 58 Q63 68 55 95 L67 101 Q74 82 91 69 Z M80 64 Q66 76 60 93 L65 96 Q71 79 85 68 Z'},
    {id:'farHand',pin:'wrist',ink:'M57 94 Q51 99 53 106 C58 111 65 103 65 98 Z'},
    {id:'rearLeg',bone:['backHip','backAnkle'],middle:'farKnee',side:-1,ink:'M74 91 Q72 101 72 116 Q69 139 72 142 Q80 144 86 141 Q89 125 92 116 Q95 108 98 93 Z'},
    {id:'frontLeg',bone:['frontHip','ankle'],middle:'knee',side:-1,ink:'M89 92 Q90 104 99 118 Q103 141 109 142 Q124 144 124 139 Q122 129 120 117 Q117 102 114 88 Z'},
    {id:'backShoe',pin:'rear',ink:'M71 137 Q68 151 72 152 Q87 153 95 150 Q99 145 84 143 L84 137 Z'},
    {id:'shoe',pin:'front',ink:'M110 137 Q104 151 112 152 C125 155 142 149 134 145 L123 142 L122 136 Z'},
    {id:'head',region:'head',hide:head,ink:head+' M96 55 Q96 50 91 44 C82 22 111 16 118 36 L123 41 L119 42 Q120 49 109 47 L107 57 Z'},
    {id:'hair',region:'head',ink:'M95 47 C85 49 79 40 80 30 Q73 25 79 21 Q86 15 99 16 C108 8 123 15 123 23 Q123 32 103 29 L101 38 Q93 30 92 39 Z'},
    {id:'eye',region:'eye',center:[114,36],ink:'M112 36 C112 32 117 33 116 37 C116 39 112 40 112 36Z'},
    {id:'smock',hide:shirt,ink:shirt+' M88 55 Q77 65 74 94 Q91 98 111 91 C116 78 112 60 108 58 Q96 60 88 55 Z'},
    {id:'sleeve',bone:['shoulder','grip'],middle:'elbow',side:1,hide:sleeve,ink:sleeve+' M109 64 C119 69 128 79 135 90 L127 94 C115 81 108 70 107 68 Q106 65 109 64 Z'},
    {id:'parcel',region:'object',when:'carry',pin:'grip',contact:[0,0],grips:{wrist:[2,-11]},hide:'M-3 -5 L28 -10 L32 19 L1 23 Z',ink:'M-4 -7 Q11 -11 29 -12 L34 21 L0 25 Z M0 -4 L26 -8 L30 18 L3 21 Z'},
    {id:'crate',region:'object',when:'push',pin:'grip',contact:[0,0],grips:{wrist:[0,-17]},hide:'M-1 -23 L49 -26 L55 52 L0 53 Z',ink:'M-4 -23 Q-6 -27 1 -27 Q28 -30 48 -28 Q53 -28 53 -23 L57 50 Q58 56 52 56 L0 55 Q-3 55 -3 49 Z M1 -22 Q23 -25 49 -24 Q50 6 53 50 L1 51 Z'},
    {id:'hand',pin:'grip',hide:'M127 96 Q130 109 144 103 L146 98 Q145 94 136 93 Z',ink:'M125 96 Q130 110 141 107 C148 106 153 94 141 94 L138 91 Z M130 97 L137 95 Q146 98 145 100 L139 99 L143 103 Q134 106 130 97 Z'},
  ],
  poses:{
    rest:{shift:[3,0],targets:{grip:[122,106]}},
    look:{turn:-25,lean:-8,shift:[-5,3],look:[1,-1],breath:.06,targets:{grip:[120,97]}},
    reach:{lean:9.5,shift:[1,1],turn:-19,targets:{grip:[160,66],wrist:[54,89]}},
    carry:{lean:-6,shift:[2,1],turn:15,targets:{grip:[119,100]},object:'carry'},
    push:{lean:30,shift:[2,4],turn:-18,squash:.09,targets:{grip:[146,98],rear:[77,151]},roll:{rear:19},object:'push'},
    walk:{lean:7,shift:[5,-1],targets:{rear:[71,151],grip:[155,82],wrist:[62,92]},roll:{rear:32}},
    jump:{air:true,shift:[3,-10],turn:-17,targets:{rear:[61,125],front:[140,121],grip:[158,47],wrist:[40,53]},roll:{rear:48,front:27}},
    sit:{seat:true,shift:[-22,26],squash:.1,turn:8,targets:{grip:[111,113],wrist:[28,119]}},
  },
};
