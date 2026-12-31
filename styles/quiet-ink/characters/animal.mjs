/** A small field squirrel. A loose dark tail counterbalances the forward reach. */
const belly = 'M104 77 C76 78 59 113 78 134 C88 144 122 144 133 130 C144 111 124 70 104 77 Z';
const head = 'M94 85 C85 74 85 45 94 44 Q105 41 109 51 Q125 45 136 63 L145 69 C147 85 119 96 94 85 Z';
export default {
  version:1,name:'animal',width:220,height:165,pivot:'hip',neck:'neck',plants:['rear','front'],
  ankles:{rear:"rearAnkle",front:"frontAnkle"},
  joints:{hip:[103,119],neck:[112,81],backHip:[90,122],frontHip:[118,124],rearAnkle:[84,145],frontAnkle:[123,145],rear:[102,151],front:[148,151],back:[117,96],wrist:[137,113],shoulder:[111,95],grip:[141,112],tail:[84,128],tip:[49,44]},
  parts:[
    {id:'ground',when:'air',ink:'M59 154 Q87 150 138 154 Q93 158 59 154Z'},
    {id:'leftArm',bone:['back','wrist'],middle:'farElbow',ink:'M113 97 Q131 94 141 109 Q139 119 133 119 Q119 114 113 97Z'},
    {id:'tail',bone:['tail','tip'],ink:'M93 135 C60 145 28 119 26 86 C23 44 49 25 62 47 C72 66 49 80 60 108 Q69 128 91 119Z M39 69 Q28 103 58 122 C40 105 36 91 39 69 Z'},
    {id:'hind',bone:['backHip','rearAnkle'],middle:'farKnee',side:-1,ink:'M81 118 Q67 141 78 147 L92 147 Q94 139 108 115 Z'},
    {id:'leg',bone:['frontHip','frontAnkle'],middle:'knee',side:-1,ink:'M112 122 Q110 135 118 148 L131 147 L128 120 Z'},
    {id:'farPaw',pin:'rear',ink:'M78 138 Q71 153 82 152 Q109 153 103 148 Q100 144 87 142 Z'},
    {id:'paw',pin:'front',ink:'M117 140 Q112 155 125 152 Q155 153 149 148 Q143 143 125 142 Z'},
    {id:'body',hide:belly,ink:belly+' M106 80 C78 80 64 113 81 132 C93 141 121 140 130 128 Q139 99 106 80 Z'},
    {id:'head',region:'head',hide:head,ink:head+' M98 81 C92 75 89 49 96 48 Q103 45 107 55 C120 49 128 55 134 65 L142 70 Q138 89 98 81 Z'},
    {id:'nose',region:'head',ink:'M137 67 Q149 65 145 74 Q139 77 137 67 Z'},
    {id:'eye',region:'eye',center:[125,68],ink:'M122 68 C122 63 128 64 128 68 C128 72 122 73 122 68Z'},
    {id:'arm',bone:['shoulder','grip'],middle:'elbow',length:36,hide:'M109 91 Q132 91 143 109 L135 118 Q113 117 103 98Z',ink:'M110 91 Q130 90 143 109 L135 118 Q113 116 103 98 Q102 95 106 95 Q119 111 134 114 L139 109 Q124 93 110 94 Z'},
    {id:'nut',region:'object',when:'carry',pin:'grip',contact:[0,0],grips:{wrist:[1,-8]},hide:'M-2 -8 C2 -22 27 -23 32 -11 C42 2 28 18 15 21 Q-6 14 -2 -8 Z',ink:'M-2 -8 C2 -22 27 -23 32 -11 C42 2 28 18 15 21 Q-6 14 -2 -8 Z M3 -9 Q16 -4 31 -10 Q36 4 16 17 Q3 13 3 -9 Z'},
    {id:'crate',region:'object',when:'push',pin:'grip',contact:[0,0],grips:{wrist:[1,-12]},hide:'M-1 -16 L38 -17 L42 35 L0 36 Z',ink:'M-3 -17 Q19 -22 40 -19 L44 37 Q22 39 -1 37 Z M1 -14 Q19 -17 37 -15 L40 32 L3 33 Z'},
    {id:'claw',pin:'grip',ink:'M133 111 Q139 100 147 107 Q156 116 138 118 Q132 118 133 111 Z'},
  ],
  poses:{
    rest:{},
    look:{turn:-23,lean:-9,shift:[-3,3],look:[1,-1],targets:{grip:[138,101]},bends:{tail:7}},
    reach:{lean:26,shift:[5,7],turn:-50,targets:{grip:[163,103],wrist:[151,102]},bends:{tail:-10}},
    carry:{lean:-6.5,shift:[-1,2],turn:6,targets:{grip:[136,113]},bends:{arm:5,tail:-6},object:'carry'},
    push:{lean:28,shift:[5,8],turn:-42,squash:.18,targets:{grip:[152,115],tip:[37,73]},bends:{tail:4},object:'push'},
    walk:{lean:9,shift:[2,2],targets:{rear:[91,148],tip:[26,72],grip:[151,110]},roll:{rear:24},bends:{tail:8}},
    jump:{air:true,shift:[7,-25],turn:-18,roll:{rear:36,front:25},targets:{rear:[87,124],front:[157,118],tip:[32,58],grip:[153,77]},bends:{tail:-5}},
    sit:{shift:[-8,12],squash:.21,turn:-12,targets:{tip:[52,68],grip:[126,132]},bends:{tail:9,hind:-4}},
  },
};
