// Servidor HTTP sem dependências: só módulos do próprio Node.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { classificar } from "./src/triagem.js";
import { responder } from "./src/resposta.js";
import { obterSessao } from "./src/memoria.js";

const PORTA = process.env.PORTA ?? 3000;
const LIMITE_TEXTO = 500;                                         // caracteres por mensagem
const LIMITE_SESSAO = Number(process.env.LIMITE_TOKENS_SESSAO ?? 15000); // tokens por sessão
const LIMITE_CORPO = 10_000;                                      // bytes por requisição

if (!process.env.OPENROUTER_API_KEY && !process.env.LLM_URL?.includes("localhost")) {
  console.warn("Aviso: OPENROUTER_API_KEY não definida. Copie .env.example para .env.");
}

const pagina = await readFile(new URL("./public/index.html", import.meta.url));

const servidor = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(pagina);
  }

  if (req.method === "POST" && req.url === "/api/mensagem") {
    try {
      const { sessao, texto } = JSON.parse(await lerCorpo(req));
      if (typeof sessao !== "string" || sessao.length > 64 || typeof texto !== "string" || !texto.trim()) {
        return enviarJSON(res, 400, { erro: "Envie sessao e texto." });
      }
      if (texto.length > LIMITE_TEXTO) {
        return enviarJSON(res, 400, { erro: `Mensagem acima de ${LIMITE_TEXTO} caracteres.` });
      }

      const s = obterSessao(sessao);
      if (s.tokens >= LIMITE_SESSAO) {
        return enviarJSON(res, 429, { erro: "Limite de uso desta conversa atingido. Atualize a página para começar outra." });
      }

      const { triagem, uso: usoTriagem } = await classificar(texto);          // etapa 1
      const r = await responder(sessao, texto, triagem);                       // etapa 2

      const gasto = usoTriagem.entrada + usoTriagem.saida + r.uso.entrada + r.uso.saida;
      s.tokens += gasto;
      console.log(`[mensagem] ${triagem.intencao}/${triagem.urgencia} | ${gasto} tokens (sessão: ${s.tokens}/${LIMITE_SESSAO})`);

      return enviarJSON(res, 200, {
        triagem,
        resposta: r.resposta,
        fontes: r.fontes,
        tokens: { mensagem: gasto, sessao: s.tokens, limite: LIMITE_SESSAO },
      });
    } catch (erro) {
      console.error(erro.message);
      return enviarJSON(res, 502, { erro: "Não consegui falar com a LLM agora. Tente de novo." });
    }
  }

  res.writeHead(404).end();
});

servidor.listen(PORTA, () => {
  console.log(`PetVida rodando em http://localhost:${PORTA}`);
});

function lerCorpo(req) {
  return new Promise((ok, falha) => {
    let corpo = "";
    req.on("data", (parte) => {
      corpo += parte;
      if (corpo.length > LIMITE_CORPO) { req.destroy(); falha(new Error("Corpo grande demais")); }
    });
    req.on("end", () => ok(corpo));
    req.on("error", falha);
  });
}

function enviarJSON(res, status, objeto) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(objeto));
}
