// Hand-drawn landmarks and weather on the same 48-unit grid as the inventory.
type ChartMark = 'cape'|'pines'|'ridge'|'meadow'|'cove'|'map'|'pin'|
  'clear'|'cloudy'|'rain'|'fog'|'storm'|'moon'

const ink='#43312b', sea='#203c53', gold='#8c481f', paper='#fff7de'
const shape=(d:string,fill:string,stroke='none',width=2.6)=>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const line=(d:string,stroke=ink,width=2)=>shape(d,'none',stroke,width)
const dot=(x:number,y:number,r:number,fill:string,stroke='none',width=2.5)=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const group=(attr:string,art:string)=>`<g transform="${attr}">${art}</g>`
const outlined=(d:string,fill:string,stroke:string,width:number)=>
  line(d,stroke,width+3.3)+line(d,fill,width)

const pine=
  shape('M18 42L19 31H26L27 42Z','#b76a35',ink)+
  shape('M22 3L12 19L16 18L8 29L13 28L5 38Q20 42 38 37L31 28L36 29L28 18L32 19Z','#207953','#1f433b',2.7)+
  shape('M22 6L15 17L22 14L29 17Z','#aeda51')+
  shape('M22 14L12 26L22 23L31 26Z','#65b642')+
  shape('M22 23L9 37L18 34L24 36Z','#43a849')+
  line('M14 28L22 25L29 28M17 18L22 16L27 18','#1b6446',1.7)

const blade=
  shape('M23 20L23 3H30L29 16Z',paper,ink,2.2)+
  shape('M24 4H29L28 8H24Z','#ffac28')+
  line('M24 10H29','#ce8341',1.5)

const rays='M24 3V7M24 41V45M3 24H7M41 24H45M9 9L12 12M36 36L39 39M9 39L12 36M36 12L39 9'
const sun=
  outlined(rays,'#ffd94a',gold,2.4)+
  dot(24,24,13,'#ffad1b',gold)+
  dot(22.3,22.3,10,'#ffe94a')+
  line('M16 22Q17 17 22 16','#fffbc9',3)

function cloud(dark=false) {
  return shape('M12 31C1 31 0 16 11 15C13 1 32 0 35 13C47 12 50 30 37 31Z',
    dark?'#536580':'#a5cee1',sea,2.7)+
    shape('M11 26C3 25 4 17 13 16C14 4 31 2 34 15Q42 13 43 22Q40 26 33 24Q27 29 20 25Q16 28 11 26',
      dark?'#7f91ad':'#fffef4')+
    line('M16 15Q17 9 23 9',dark?'#c9d2de':'#ffffff',3.1)
}

const marks:Record<ChartMark,string>={
  cape:
    shape('M4 41L9 35L19 33L35 35L44 42L31 45H11Z','#75ad52','#3b503c')+
    shape('M13 40L17 17H31L35 40Z',paper,ink,2.8)+
    shape('M17 19L30 19L31 23H16ZM15 29H32L33 35H14Z','#ed4430')+
    shape('M26 18H30L33.5 39H28Z','#903e273b')+
    shape('M20 40V35Q24 30 28 35V40Z','#155367',ink,1.9)+
    shape('M17 17V10H31V17Z','#ffcb39',ink,2.4)+
    line('M21 12V15M5 10L11 13M37 13L43 10','#ef9a18',3)+
    line('M20 12V15','#fffbc0',2.6)+
    shape('M14 10L24 3L34 10Z','#ed4930',ink,2.4)+
    shape('M13 16H35L33 20H15Z','#476675',sea,2.2),

  pines:
    group('translate(17 6) scale(.75 .87)',pine)+
    group('translate(-1 0) scale(.95 1)',pine)+
    line('M6 42Q21 45 42 42','#385444',2.6),

  ridge:
    shape('M3 40L10 30L25 31L37 38L36 43H5Z','#73859b',sea)+
    outlined('M11 14L28 33M26 14L10 33','#be7742',ink,2.3)+
    shape('M5 38L10 10L15 11L11 38ZM26 37L22 10H28L33 37Z','#ed9f53',ink,2.2)+
    shape('M6 8H32V15H6ZM6 24H30V28H6Z','#ad5a32',ink,2.2)+
    dot(19,10,6.5,'#6a8797',sea,2.4)+dot(19,10,2.6,'#ffbc56',ink,1.6)+
    shape('M24 43L20 29L29 33L31 23L38 17L44 26L37 43Z','#118cef',sea,2.7)+
    shape('M29 41L32 24L38 19L37 27ZM22 32L28 35L28 41Z','#71ffff')+
    shape('M38 27L42 26L37 40L31 41Z','#2653b0'),

  meadow:
    shape('M3 42Q21 29 45 42Q30 47 3 42Z','#93c444','#40542d',2.2)+
    shape('M13 42L16 18H32L35 42Z','#ffe8b6',ink)+
    shape('M27 19H31L34 41H29Z','#daa264')+
    shape('M13 18L24 7L35 18Z','#298984',sea)+
    shape('M20 42V35Q24 30 28 35V42Z','#1d8586',sea,2)+
    [43,133,223,313].map(a=>group('rotate('+a+' 24 20)',blade)).join('')+
    dot(24,20,4,'#ffbf43',ink,2.5),

  cove:
    shape('M3 40Q6 34 17 33H34Q43 34 45 41Q30 46 3 43Z','#ffd075','#925730',2.3)+
    group('rotate(-12 24 30)',
      line('M24 31V5',ink,3.2)+
      shape('M23 6L6 26H23Z',paper,sea,2.2)+
      shape('M20 12L14 19H22V12Z','#e84632')+
      shape('M27 10Q37 17 41 26H27Z','#ed4733',ink,2.2)+
      shape('M28 16L33 18L37 22H28Z',paper)+
      shape('M4 29H44L35 38H12Z','#ce3b2d',ink,2.8)+
      line('M9 32H39',paper,2.8))+
    line('M6 42Q11 39 18 42','#fff0a3',2.3),

  map:
    shape('M3 10L17 4L31 10L44 5L45 38L31 44L17 38L3 44Z','#ffefa9',ink,2.9)+
    shape('M17 6L31 11V42L17 37Z','#dfb36d')+
    shape('M7 13L16 9L31 15L41 11V35L31 39L16 33L7 38Z','#75d5dd')+
    shape('M10 25L15 19L20 20L26 15L32 22L39 24L34 32L23 30L18 33L10 30Z','#87bd4c','#397041',1.9)+
    line('M17 6V37M31 12V42','#754f3159',2)+
    line('M23 20L31 28M31 20L23 28','#b83429',3.7),

  pin:
    shape('M24 45Q8 28 8 19C8 -2 40 -2 40 19Q40 28 24 45Z','#d62932','#732331',3)+
    shape('M13 26Q4 6 25 5Q38 6 37 19Q34 31 22 32Q17 31 13 26Z','#ff5845')+
    dot(24,19,7.4,paper,'#a22a2b',2.6)+
    line('M14 15Q16 10 21 9','#ffcf9e',2.8),

  clear:sun,
  cloudy:group('translate(1 1) scale(.72)',sun)+group('translate(5 12) scale(.91)',cloud()),
  rain:
    outlined('M15 34L10 42M26 34L21 44M37 34L33 41','#52cbff','#245375',3.3)+cloud(),
  fog:
    group('translate(2 -1) scale(.91 .86)',cloud())+
    outlined('M4 24H29M37 24H44M11 32H42M5 40H13M21 40H36','#d6eff4','#43687f',3.4),
  storm:
    outlined('M13 34L9 41M39 34L35 41','#6ccfff','#28516b',2.9)+cloud(true)+
    shape('M23 22H33L26 31H33L18 46L21 35H15Z','#ffbd1b','#653520',2.6)+
    shape('M24 23H30L22 33H18Z','#fff585'),
  moon:
    shape('M25 4Q11 27 44 29C40 42 26 48 14 40C-3 29 3 5 25 4Z','#ffca45','#63402b',2.8)+
    shape('M21 6C14 19 19 30 37 31Q22 43 10 31Q-1 13 21 6Z','#ffef96')+
    line('M10 22Q10 15 16 12','#fffde6',3)+
    shape('M36 6L38 12L44 14L38 16L36 22L34 16L28 14L34 12Z','#ffdc66',gold,2)
}

export function chartIcon(k:ChartMark,size:number):string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${marks[k]}</svg>`
}
