// MELHORIA: em vez de mandar a base inteira à LLM, buscamos só os trechos
// relevantes por palavra-chave com pontuação. Menos tokens, menos chance de inventar.
import { readFile } from "node:fs/promises";

const base = JSON.parse(await readFile(new URL("../dados/base.json", import.meta.url), "utf8"));

const PARADAS = new Set(["para", "com", "uma", "que", "por", "como", "mais", "meu", "minha", "voce", "voces", "quero", "queria", "tem", "tenho", "fazem", "fazer", "sao", "nao", "dos", "das", "nos", "nas", "isso", "esse", "essa", "qual", "quais", "muito", "pode", "posso", "vai", "estou", "esta"]);
const MINIMO = 3; // pontuação mínima para considerar o trecho relevante

export function normalizar(t) {
  return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function radical(p) {
  return p.length > 4 ? p.replace(/(s|es)$/, "") : p;
}
function tokenizar(t) {
  return normalizar(t).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !PARADAS.has(p)).map(radical);
}

const indice = base.map((e) => ({
  entrada: e,
  palavras: new Set(tokenizar(e.palavras.join(" "))),
  titulo: new Set(tokenizar(e.titulo)),
  texto: new Set(tokenizar(e.texto)),
}));

// Palavra-chave explícita vale 3, título 2, corpo 1.
export function buscar(consulta, { max = 3, forcar = [] } = {}) {
  const termos = [...new Set(tokenizar(consulta))];
  const pontuados = indice
    .map((i) => {
      let pontos = 0;
      for (const t of termos) {
        if (i.palavras.has(t)) pontos += 3;
        else if (i.titulo.has(t)) pontos += 2;
        else if (i.texto.has(t)) pontos += 1;
      }
      return { entrada: i.entrada, pontos };
    })
    .filter((p) => p.pontos >= MINIMO)
    .sort((a, b) => b.pontos - a.pontos)
    .map((p) => p.entrada);

  const forcados = base.filter((e) => forcar.includes(e.id));
  const todos = [...forcados, ...pontuados.filter((e) => !forcar.includes(e.id))];
  return todos.slice(0, max);
}
