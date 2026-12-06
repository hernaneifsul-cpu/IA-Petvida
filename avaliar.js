// Avaliação COM a LLM: mede a acurácia da classificação nos casos de tests/casos.json.
// Uso: npm run avaliar   (cada caso gasta 1 ou 2 pedidos da cota)
import { readFile } from "node:fs/promises";
import { classificar } from "./src/triagem.js";

const casos = JSON.parse(await readFile(new URL("./tests/casos.json", import.meta.url), "utf8"));
let acertos = 0;
let tokens = 0;

for (const caso of casos) {
  const { triagem: t, uso, tentativas } = await classificar(caso.texto);
  tokens += uso.entrada + uso.saida;
  const ok = t.intencao === caso.intencao && (!caso.urgencia || t.urgencia === caso.urgencia);
  if (ok) acertos++;
  console.log(`${ok ? "OK  " : "ERRO"} esperado ${caso.intencao.padEnd(13)} obtido ${t.intencao.padEnd(13)} ${t.urgencia.padEnd(6)} (tentativas: ${tentativas}) "${caso.texto}"`);
}
console.log(`\nAcurácia: ${acertos}/${casos.length} | tokens gastos: ${tokens}`);
