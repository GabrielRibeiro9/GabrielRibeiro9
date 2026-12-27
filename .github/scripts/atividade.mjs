// Desenha as contribuições do último ano como caixas empilhadas num galpão.
// Uso: GITHUB_TOKEN=... node atividade.mjs <usuario> <pasta de saida>
import { writeFileSync } from 'node:fs';

const [login, pasta] = process.argv.slice(2);
const CAIXA = 10; // contribuições por caixa
const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{
  totalContributions weeks{contributionDays{contributionCount date weekday}}}}}}`;

const resposta = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'atividade-perfil' },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await resposta.json();
if (!resposta.ok || json.errors || !json.data?.user) throw new Error(JSON.stringify(json));
const { totalContributions: total, weeks } = json.data.user.contributionsCollection.contributionCalendar;

const L = 880, A = 13.2, B = 5.4, X0 = 7 * A + 24;
const max = Math.max(1, ...weeks.flatMap((s) => s.contributionDays.map((d) => d.contributionCount)));
const ESC = Math.min(1.35, 150 / max); // altura de cada contribuição, sempre linear
const n = (v) => +v.toFixed(1);
const ponto = (s, d) => [X0 + (s - d) * A, (s + d) * B];

// Reserva no topo só o espaço que a pilha mais alta precisa
let topo = 0;
weeks.forEach((s, i) => s.contributionDays.forEach((d) => {
  topo = Math.min(topo, ponto(i, d.weekday)[1] - d.contributionCount * ESC);
}));
const Y0 = 78 - Math.min(0, topo);
const H = Math.ceil(Y0 + (weeks.length + 7) * B + 30);

const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function desenha({ texto, suave, piso }) {
  const partes = [];
  weeks.forEach((semana, i) => {
    for (const { weekday: d, contributionCount: c } of semana.contributionDays) {
      const [x, y0] = ponto(i, d);
      const y = Y0 + y0, a = A - 1, b = B - 0.4, h = n(c * ESC);
      const topoD = (t) => `M${n(x)} ${n(t)}l${a} ${b}l${-a} ${b}l${-a} ${-b}z`;
      if (!c) { partes.push(`<path fill="${piso}" d="${topoD(y)}"/>`); continue; }
      const t = y - h;
      let g = `<path fill="#a87a42" d="M${n(x - a)} ${n(t + b)}l${a} ${b}v${h}l${-a} ${-b}z"/>`
        + `<path fill="#c39252" d="M${n(x + a)} ${n(t + b)}l${-a} ${b}v${h}l${a} ${-b}z"/>`
        + `<path fill="#e4bd84" d="${topoD(t)}"/>`;
      let juntas = '';
      for (let k = CAIXA; k < c; k += CAIXA) {
        juntas += `M${n(x - a)} ${n(y + b - k * ESC)}l${a} ${b}l${a} ${-b}`;
      }
      if (juntas) g += `<path fill="none" stroke="#6f4a20" stroke-width="1" d="${juntas}"/>`;
      partes.push(`<g><title>${d3(semana, d)}</title>${g}</g>`);
    }
  });
  let rotulos = '', anterior = -9;
  weeks.forEach((s, i) => {
    const dia1 = s.contributionDays.find((d) => d.date.endsWith('-01'));
    if (!dia1 || i - anterior < 3) return;
    anterior = i;
    const [x, y] = ponto(i, 6.9);
    rotulos += `<text x="${n(x - 6)}" y="${n(Y0 + y + 20)}" text-anchor="middle" font-size="17" fill="${suave}">${meses[+dia1.date.slice(5, 7) - 1]}</text>`;
  });
  const num = total.toLocaleString('pt-BR');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}" role="img" aria-label="${num} contribuições no último ano">`
    + `<g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif">`
    + `<text x="${L - 8}" y="36" text-anchor="end" font-size="34" font-weight="600" fill="${texto}">${num} contribuições no último ano</text>`
    + `<text x="${L - 8}" y="66" text-anchor="end" font-size="20" fill="${suave}">Cada pilha é um dia. Cada caixa cheia vale ${CAIXA} contribuições.</text>`
    + partes.join('') + rotulos + '</g></svg>';
}
function d3(semana, d) {
  const dia = semana.contributionDays.find((k) => k.weekday === d);
  return `${dia.date.split('-').reverse().join('/')}: ${dia.contributionCount}`;
}

writeFileSync(`${pasta}/atividade-clara.svg`, desenha({ texto: '#1f2328', suave: '#59636e', piso: '#dfe3e8' }));
writeFileSync(`${pasta}/atividade-escura.svg`, desenha({ texto: '#f0f6fc', suave: '#9198a1', piso: '#232a33' }));
console.log(`${total} contribuições, maior dia ${max}`);
