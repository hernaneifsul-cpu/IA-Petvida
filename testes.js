// Testes OFFLINE (não gastam tokens): validador, regras de emergência e busca.
// Uso: npm test
import assert from "node:assert/strict";
import { validar, validarEstrito, aplicarRegras, PADRAO } from "./src/triagem.js";
import { buscar } from "./src/busca.js";
import { podar } from "./src/memoria.js";

let ok = 0;
function teste(nome, fn) {
  try { fn(); ok++; console.log("OK   " + nome); }
  catch (e) { console.log("ERRO " + nome + "\n     " + e.message); process.exitCode = 1; }
}

// Validador
teste("JSON dentro de ```json", () => {
  const r = validar('```json\n{"intencao":"preco","especie":"gato","urgencia":"baixa","resumo":"valor da consulta"}\n```');
  assert.equal(r.intencao, "preco");
  assert.equal(r.especie, "gato");
});
teste("texto antes do JSON + valor inventado vira inválido", () => {
  assert.equal(validarEstrito('Claro! {"intencao":"cirurgia","urgencia":"urgente"}'), null);
});
teste("texto sem JSON cai no padrão", () => assert.deepEqual(validar("não sei"), PADRAO));
teste("espécie inválida vira nao_informada", () => {
  const r = validar('{"intencao":"preco","especie":"dragao","urgencia":"baixa","resumo":"x"}');
  assert.equal(r.especie, "nao_informada");
});

// Regra determinística de emergência
teste("convulsão força emergência/alta", () => {
  const r = aplicarRegras("Meu gato está tendo CONVULSÃO", { ...PADRAO });
  assert.equal(r.intencao, "emergencia");
  assert.equal(r.urgencia, "alta");
});
teste("texto comum não é alterado", () => {
  assert.deepEqual(aplicarRegras("quanto custa a consulta", { ...PADRAO }), PADRAO);
});

// Busca na base
const primeiro = (q, o) => buscar(q, o)[0]?.id;
teste("busca: preço da consulta", () => assert.equal(primeiro("Qual o preço da consulta?"), "consulta"));
teste("busca: vacina V10", () => assert.equal(primeiro("quanto custa a vacina v10 do cachorro"), "vacinas"));
teste("busca: horário de sábado", () => assert.equal(primeiro("vocês abrem no sábado?"), "horario"));
teste("busca: pergunta fora da base não retorna nada", () => assert.equal(buscar("vocês vendem ração de peixe ornamental?").length, 0));
teste("busca: emergência forçada vem primeiro", () => assert.equal(primeiro("meu cão está mal", { forcar: ["emergencia"] }), "emergencia"));

// Poda de memória
teste("poda mantém alternância e janela", () => {
  const h = [];
  for (let i = 0; i < 8; i++) { h.push({ role: "user", content: "u" + i }, { role: "assistant", content: "a" + i }); }
  h.push({ role: "user", content: "atual" });
  podar(h, 100);
  assert.ok(h.length <= 10);
  assert.equal(h[0].role, "user");
  assert.equal(h.at(-1).content, "atual");
});

console.log(`\n${ok} testes passaram.`);
