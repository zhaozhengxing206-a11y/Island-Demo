// All artwork uses the same 48-unit grid. Explicit strokes keep inventory
// art independent of any currentColor used for the surrounding UI.
const ink = '#452e2a'
const slate = '#28374a'
const gold = '#783f1f'
const cream = '#fff7d5'
const path = (d: string, fill: string, stroke = 'none', width = 2.6) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const draw = (d: string, stroke = ink, width = 1.8) => path(d, 'none', stroke, width)
const spot = (x: number, y: number, r: number, fill: string, stroke = 'none', width = 2.5) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const group = (transform: string, content: string) => `<g transform="${transform}">${content}</g>`

const log =
  path('M0 -8 H21 Q28 -8 28 0 T21 8 H0Z', '#ba6034', ink) +
  path('M3 -6.5H21 Q25 -6 25 -3.5L5 -2Z', '#f69b4a') +
  path('M4 5L26 1Q26 6.5 21 6.5H2Z', '#84402d') +
  draw('M11 1L17 0M18 4L23 3', '#77372b', 1.5) +
  spot(0, 0, 7.9, '#ffc97c', ink) +
  draw('M-3 2A4 4 0 1 1 2 3.5Q-1 4 -1 1T2 -1M-7 -3L-4 -2', '#ad5729', 1.55)

const fruit =
  spot(0, 0, 10.4, '#ee3641', '#612134') +
  path('M-8 3Q0 7 8 -4Q11 3 4 8Q-3 11 -8 3', '#bc1d43') +
  draw('M-6 -2Q-5 -5 -2 -6', '#ffccad', 3) +
  spot(0.6, -5.5, 1, cream)

const roast =
  path('M-7 -5Q-2 -11 5 -7Q9 -4 7 3Q6 8 0 8Q-8 7 -8 1Z', '#e75526', ink, 2.2) +
  path('M-6 2Q3 5 6 -4Q9 3 3 6Q-3 8 -6 2', '#a72623') +
  draw('M-4 -2L-2 -5M0 0L3 -4', '#793322') +
  spot(-5, -3.8, 1.3, '#ffcd65')

const handle =
  path('M5 37L33 6Q35 3 39 7L40 10L13 43Q10 46 6 43Q2 40 5 37Z', '#c67a3e', ink) +
  draw('M9 36L31 11', '#ffc06a', 2.5) +
  path('M12 29L19 35L13 43Q10 46 6 43Q2 40 5 37Z', '#167e86', ink, 2.2) +
  draw('M8 35L15 36M6 39L12 40', '#79d5be')

const fencePost =
  path('M1 42L0 11L5 5L10 11L10 42Z', '#d98743', ink) +
  path('M2 12L5 8L6 11L5 38L3 40Z', '#ffc465') +
  spot(5, 18, 1.65, ink) + spot(5, 31, 1.65, ink)

const icons: Record<string, string> = {
  wood:
    group('translate(11 23) rotate(-29)', log) +
    group('translate(19 36) rotate(-27)', log),

  stone:
    path('M6 28L10 15L19 7L31 9L39 22L35 32L14 35Z', '#98aabd', slate) +
    path('M11 16L20 8.5L30 10L25 16L17 20Z', '#e7f3f3') +
    path('M24 16L30 10L37 22L33 30L18 33Z', '#64788f') +
    path('M3 33L9 24L18 23L25 32L22 40L12 42L4 39Z', '#788da3', slate) +
    path('M5 33L10 25L17 24.5L13 32Z', '#d5e6ed') +
    path('M14 34L18 26L23 32L21 39L11 40Z', '#526579') +
    path('M21 34L27 24L36 21L43 27L45 36L38 41L26 41Z', '#9bafc1', slate) +
    path('M24 33L28 25L36 22.5L39 26L32 32Z', '#e3edf4') +
    path('M32 33L41 27L43 35L38 39L31 39Z', '#677c92'),

  ore:
    path('M17 40L6 30L4 15L16 19L25 35L29 20L40 12L44 24L34 41Z', '#178ed6', slate) +
    path('M6 18L14 21L19 32L10 26ZM31 22L39 15L37 24L29 34Z', '#74fbff') +
    path('M18 43L12 17L22 3L33 14L29 40L24 44Z', '#18c8fd', slate) +
    path('M14 18L22 5L23 15Z', '#deffff') +
    path('M23 15L22 5L31 14L28 19Z', '#51ecff') +
    path('M22 16L28 19L25 42L23 42Z', '#0094ef') +
    path('M28 19L31 14L28 39L25 42Z', '#2158aa') +
    draw('M17 20L20 34', '#9efaff', 2.4) +
    path('M37 2L39 6L43 7L39 9L37 13L35 9L31 7L35 6Z', '#fff798', '#4b6783', 1.25),

  berry:
    path('M24 24C17 9 29 2 43 5Q42 21 24 24Z', '#48a549', '#324329') +
    path('M24 21Q25 6 41 7Z', '#a6d841') +
    path('M23 23Q9 23 7 8Q23 5 23 23Z', '#8ace44', '#324329') +
    draw('M14 13L23 22L36 11', '#477739') +
    group('translate(14 27)', fruit) +
    group('translate(33 25)', fruit) +
    group('translate(25 35)', fruit),

  meal:
    path('M4 40L33 10L44 4L39 14L9 44Q4 46 4 40Z', '#e8aa59', ink) +
    path('M23 14Q8 14 12 4Q22 4 23 14Z', '#79bf41', '#384127', 2.2) +
    group('translate(33 15)', roast) +
    group('translate(24 24) rotate(-12)', roast) +
    group('translate(15 33)', roast) +
    draw('M32 33Q37 35 34 40M39 29Q44 31 41 37', '#bd6130', 2.4),

  axe:
    handle +
    path('M12 13L21 4L32 11Q33 20 45 21Q43 31 32 37L25 25L26 19Z', '#87a4b8', slate) +
    path('M15 12L21 6L30 12L27 16Z', '#c7e1e7') +
    path('M28 21L31 16Q34 20 38 21L29 27Z', '#62788f') +
    path('M28 29Q36 26 39 20L45 21Q43 31 32 37Z', '#e4f6f7', slate, 2.2) +
    path('M19 15L26 7L34 12L27 21Z', '#6c8296', slate, 2) +
    spot(27, 14, 2.4, '#ffd379', slate, 1.6),

  pick:
    handle +
    path('M5 6Q24 3 34 14Q44 24 43 42Q37 26 27 21Q18 13 5 6Z', '#8faac1', slate) +
    path('M10 7Q23 6 31 13L26 15Z', '#e5fbff') +
    path('M34 16Q41 23 42 35L36 23L30 20Z', '#d6ebf3') +
    path('M19 16L27 7L36 14L28 24Z', '#587286', slate) +
    draw('M22 16L27 10L33 15', '#acc5d4', 2) +
    spot(27.5, 15.5, 2, '#ffd37d', slate, 1.35),

  hammer:
    handle +
    path('M10 14L19 4L24 3L44 20L43 25L34 35L29 35L9 19Z', '#c26c34', ink) +
    path('M11 15L20 5L24 5L41 19L36 21L28 32L11 18Z', '#e99a4c') +
    draw('M16 13L21 7L34 18M15 19L23 25', '#ffcb78', 2) +
    path('M29 33L37 22L43 21L43 25L34 35Z', '#f1b262', ink, 1.9) +
    path('M16 24L27 6L32 10L21 28Z', '#4d6472', ink, 2) +
    draw('M22 18L28 9', '#aec5cc', 2),

  bag:
    path('M14 15V9Q14 3 20 3H28Q34 3 34 9V15Z', '#874629', ink) +
    path('M4 29Q4 26 9 26H39Q44 26 44 30V39H4Z', '#bd6d38', ink) +
    path('M9 39L10 17Q10 10 18 10H30Q38 10 38 17L39 39Q39 44 33 44H15Q9 44 9 39Z', '#a75430', ink) +
    path('M10 20H38V26Q25 36 10 26Z', '#7a3825') +
    path('M10 15H38L39 22Q24 34 9 22Z', '#e89447', ink, 2.2) +
    path('M14 32H34V39Q34 41 32 41H16Q14 41 14 39Z', '#e69952', ink, 2.1) +
    draw('M16 35H32', '#ffcd77') +
    path('M20 22H28V32H20Z', '#ffce54', ink, 2) +
    draw('M24 26V29', ink, 2) +
    path('M11 6H36Q42 6 42 12T36 18H11Q5 18 5 12T11 6Z', '#26afaa', slate) +
    draw('M10 9H34', '#95efe2', 2.5) +
    spot(36, 12, 5.8, '#74d9bf', slate, 2) +
    draw('M35 14Q32 11 36 10Q39 10 38 13', '#197875') +
    path('M13 6H18V18H13ZM25 6H30V18H25Z', '#db8645', ink, 1.9),

  fire:
    path('M3 35L8 29H38L45 35L39 42L24 45L9 42Z', '#536476', slate) +
    path('M22 37C7 36 6 24 12 15Q13 21 17 20Q15 13 25 3Q25 11 32 15L35 10C44 25 37 37 22 37Z', '#ff632c', '#752d25') +
    path('M24 36Q11 34 17 24L21 27L25 15Q39 31 24 36Z', '#ffc630') +
    path('M23 36Q19 34 24 26Q31 36 23 36Z', '#fff49b') +
    path('M6 39L10 31L18 32L21 38L15 43L9 42ZM27 39L30 32L39 31L43 38L37 42L31 43Z', '#9eacb8', slate, 2.2) +
    path('M17 42L18 36L24 34L30 37L31 43L24 45Z', '#718598', slate, 2.2) +
    draw('M11 34L15 34M32 35L37 34M21 38L24 37', '#ffdaa4', 2.3),

  tent:
    path('M3 37L16 11L33 7L45 34L31 41Z', '#eb8134', ink) +
    path('M16 11L33 7L39 21L24 24Z', '#ffad37') +
    draw('M19 12L31 9', '#ffdf7a', 2.5) +
    path('M3 37L16 11L31 41Z', '#ffd15a', ink) +
    path('M10 38L16 21L24 40Z', '#703926', ink, 2.1) +
    path('M12 37L16 24L17 36Z', '#bb6227') +
    draw('M13 6L18 14M19 6L15 13M33 7V4M4 34L3 41M43 32L46 38', ink, 2.5),

  fence:
    path('M3 15L45 11V19L3 23ZM3 28L45 25V33L3 36Z', '#a65c32', ink) +
    draw('M5 17L43 13M5 30L43 27', '#f8b659', 2.5) +
    group('translate(8 1)', fencePost) +
    group('translate(30 -2)', fencePost),

  chest:
    path('M5 38V17Q5 9 13 9H34Q43 9 43 17V38Q43 41 40 41H8Q5 41 5 38Z', '#b15c30', ink) +
    path('M7 17Q7 11 14 11H34Q41 11 41 17V20H7Z', '#eea345') +
    draw('M12 14H36', '#ffd378', 2.6) +
    draw('M6 30H42M6 37H42', '#80412e', 2) +
    path('M9 40V17Q9 11 12 10H17Q14 13 14 17V40ZM34 40V17Q34 12 31 10H36Q39 11 39 17V40Z', '#647888', slate, 2) +
    path('M4 20H44V25H4Z', '#e39327', ink, 2.3) +
    draw('M6 22H42', '#ffdf68') +
    path('M19 19H29V29L24 32L19 29Z', '#ffd257', ink, 2.2) +
    spot(24, 24, 2, ink) + draw('M24 24V28', ink, 2.1),

  bench:
    path('M8 23L6 43H13L17 26H31L35 43H42L40 23Z', '#b66638', ink) +
    path('M12 31H36V37H12Z', '#d5823f', ink, 2) +
    path('M3 21L9 15H39L45 21V27H3Z', '#ce7239', ink) +
    path('M5 20L10 16H38L43 20Z', '#ffc068') +
    draw('M4 21H44M10 24H16M33 24H39', '#763b26', 1.7) +
    path('M11 19L22 7L26 10L17 19Z', '#dd8942', ink, 2.1) +
    path('M13 7L18 3L30 11L26 17Z', '#7b93a8', slate, 2.2) +
    draw('M17 7L19 6L27 11', '#d0e2e9', 2) +
    path('M32 18V10H40V18Z', '#50afab', slate, 2.3) +
    draw('M35 10L34 5M38 10L41 4', slate, 2.6),

  lamp:
    spot(24, 9, 6, 'none', ink) +
    path('M9 37L12 18H36L39 37Z', '#ffa524', ink) +
    path('M14 19H34L35 33Q23 41 13 33Z', '#ffe65a') +
    path('M23 36C16 34 19 28 24 22Q24 27 29 30Q30 37 23 36Z', '#fffbe3') +
    draw('M16 21L15 33M32 21L33 33', '#9d5322', 2.4) +
    path('M7 18L16 10H32L41 18V20H7ZM8 36H40L42 41Q42 44 38 44H10Q6 44 6 41Z', '#426975', slate) +
    draw('M13 17L18 13H26M11 39H28', '#98ccbf', 2.6) +
    draw('M4 25H6M42 25H44', '#ef9c17', 3),

  heart:
    path('M24 43C20 40 3 29 3 17C3 5 17 1 24 12C31 1 45 5 45 17C45 29 28 40 24 43Z', '#ff5351', '#682437', 3) +
    path('M24 38Q10 30 6 20Q22 35 39 17Q43 12 40 10C50 21 30 36 24 41Z', '#d21d3c') +
    draw('M9 17Q10 11 15 11', '#ffd6b9', 3.8) +
    spot(19, 13, 1.6, cream),

  food:
    path('M17 25L23 31L14 39Q15 45 10 45Q6 45 6 41Q1 40 3 36Q4 33 9 34Z', cream, ink) +
    path('M12 29Q9 20 18 10Q29 0 39 8Q51 20 36 30Q26 36 19 35Z', '#ee8936', ink) +
    path('M15 28Q33 30 37 11Q46 18 38 26Q31 33 20 33Z', '#b84524') +
    draw('M17 18Q20 11 27 10', '#ffcf6c', 3.6) +
    draw('M24 20L27 16M30 23L33 19', '#993922', 2.8),

  energy:
    path('M26 3L6 28H20L15 45L43 16H28L35 3Z', '#ffba16', gold, 3) +
    path('M27 5L10 26H23L20 36L35 20H23L31 5Z', '#ffe743') +
    draw('M16 22L27 8', '#ffffbb', 2.8),

  star:
    path('M24 2Q27 19 46 24Q28 28 24 46Q20 28 2 24Q20 20 24 2Z', '#ffaf20', gold, 2.8) +
    path('M24 8Q27 21 39 24L24 26L9 24Q21 21 24 8Z', '#ffe955') +
    path('M24 8V24L13 23Q21 21 24 8Z', '#fffbc4') +
    path('M24 24L30 26L24 39Z', '#ffda47'),

  hand:
    path('M16 41L5 26C2 21 7 18 11 21L15 25L11 11C10 6 16 5 18 10L21 19L19 7C18 2 25 1 26 6L28 18L28 9C28 4 35 4 35 9L35 21L37 15C38 11 44 13 43 17L41 31Q40 39 34 42Z', '#ffdfaa', ink) +
    path('M13 32Q28 40 36 30L41 18L39 31Q37 39 31 40L19 39Z', '#eda465') +
    draw('M15 25Q24 23 26 31', '#b66f42', 2.2) +
    path('M16 38L36 36L37 44L17 45Z', '#40b4ae', slate, 2.3) +
    draw('M20 41L25 40.5', '#abf7d9', 2.2),

  sun:
    draw('M24 3V7M24 41V45M3 24H7M41 24H45M9 9L12 12M36 36L39 39M9 39L12 36M36 12L39 9', gold, 5.2) +
    draw('M24 3V7M24 41V45M3 24H7M41 24H45M9 9L12 12M36 36L39 39M9 39L12 36M36 12L39 9', '#ffc73d', 2.4) +
    spot(24, 24, 13, '#ffb619', gold) +
    spot(22, 22, 9.5, '#ffe54e') +
    draw('M16 22Q17 17 22 16', '#fff9bf', 3),

  moon:
    path('M25 4Q11 27 44 29C40 42 26 48 14 40C-3 29 3 5 25 4Z', '#ffca45', '#63402b', 2.8) +
    path('M21 6C14 19 19 30 37 31Q22 43 10 31Q-1 13 21 6Z', '#ffef96') +
    draw('M10 22Q10 15 16 12', '#fffde6', 3) +
    path('M36 6L38 12L44 14L38 16L36 22L34 16L28 14L34 12Z', '#ffdc66', gold, 2),

  unknown:
    spot(24, 24, 18, '#fff0b8', ink) +
    draw('M17 19C17 9 33 10 31 19Q30 23 24 25V27', ink, 3.8) +
    spot(24, 34, 2.4, ink),
}

export function icon(name: string, size = 32): string {
  const art = Object.hasOwn(icons, name) ? icons[name] : icons.unknown
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`
}
