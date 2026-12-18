// Power, high speed limit in m/s, lateral grip and impact mass are used by Race.
export const garage=[
 ['Velora 812 GT','Sport GT',0xff2417,12.8,71,1,1],
 ['Lamborghini Huracán','V10 supercar',0xffbc08,13.8,74,1.06,.93],
 ['Rinzen R34','Track coupe',0x2471ff,13.3,70,1.11,.97],
 ['Vandal 440','Muscle',0xff6822,14.2,73,.94,1.19],
 ['Asterion LM','Hypercar',0xe9efff,13.9,76,1.03,.86],
 ['Strata RS','Rally hatch',0x0cc7a0,13.1,68,1.17,.89],
 ['Atlas V8','Performance SUV',0x8645d3,13.6,69,.97,1.38]
].map(([name,style,paint,power,top,grip,mass],id)=>({name,style,paint,power,top,grip,mass,id}))
export const drivers=['You','Petra','Kairo','Indra','Aero','Rei','Eira']
