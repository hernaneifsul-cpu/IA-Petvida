// Memória da conversa + controle de tokens. A LLM não lembra de nada:
// guardamos o histórico por sessão e reenviamos a cada pedido.
const sessoes = new Map();
const MAX_SESSOES = 200;
const MAX_MENSAGENS = 10;       // janela deslizante: últimas 5 trocas
const ORCAMENTO_ENTRADA = 1500; // tokens estimados (sistema + histórico)

export const estimar = (texto) => Math.ceil(String(texto).length / 4); // ~4 caracteres por token

export function obterSessao(id) {
  if (!sessoes.has(id)) {
    if (sessoes.size >= MAX_SESSOES) sessoes.delete(sessoes.keys().next().value);
    sessoes.set(id, { historico: [], tokens: 0, ultimaPergunta: "" });
  }
  return sessoes.get(id);
}

// Descarta as trocas mais antigas (sempre de 2 em 2, para manter user/assistant alternados)
export function podar(historico, tokensFixos) {
  const total = () => tokensFixos + historico.reduce((s, m) => s + estimar(m.content), 0);
  while (historico.length > 1 && (historico.length > MAX_MENSAGENS || total() > ORCAMENTO_ENTRADA)) {
    historico.splice(0, 2);
  }
}
