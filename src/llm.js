// Única função que conversa com a LLM. O resto do app só chama chamarLLM().
// MELHORIA: fallback entre vários modelos (LLM_MODELOS=a,b,c) + timeout.
const URL = process.env.LLM_URL ?? "https://openrouter.ai/api/v1/chat/completions";
const MODELOS = (process.env.LLM_MODELOS ?? process.env.LLM_MODELO ?? "openrouter/free")
  .split(",").map((m) => m.trim()).filter(Boolean);
const CHAVE = process.env.OPENROUTER_API_KEY ?? "";

export async function chamarLLM(mensagens, { temperatura = 0.7, maxTokens = 400 } = {}) {
  let ultimoErro;
  for (const modelo of MODELOS) {
    try {
      const r = await fetch(URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${CHAVE}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelo, messages: mensagens, temperature: temperatura, max_tokens: maxTokens }),
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) throw new Error(`${modelo} respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);

      const dados = await r.json();
      const texto = dados.choices?.[0]?.message?.content ?? "";
      if (!texto.trim()) throw new Error(`${modelo} devolveu resposta vazia (finish_reason: ${dados.choices?.[0]?.finish_reason}, modelo real: ${dados.model})`);

      const uso = { entrada: dados.usage?.prompt_tokens ?? 0, saida: dados.usage?.completion_tokens ?? 0 };
      console.log(`[tokens] entrada ${uso.entrada} | saída ${uso.saida} | modelo ${dados.model ?? modelo}`);
      return { texto, uso, modelo: dados.model ?? modelo };
    } catch (erro) {
      console.warn(`[fallback] ${erro.message}`);
      ultimoErro = erro;
    }
  }
  throw ultimoErro ?? new Error("Nenhum modelo configurado");
}
