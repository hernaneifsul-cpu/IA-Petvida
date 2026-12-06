# PetVida · Atendente virtual de clínica veterinária (Node.js + LLM)

Aplicação Node.js que usa uma LLM (OpenRouter com modelos gratuitos, ou Ollama) para fazer o atendimento de uma clínica veterinária fictícia. A mensagem do tutor passa por duas etapas:

1. **Triagem (classificador):** a LLM transforma o texto livre em um JSON `{intencao, especie, urgencia, resumo}`, que é **validado** antes de ser usado.
2. **Atendimento (resposta):** a LLM responde **somente** com trechos recuperados da base de conhecimento (`dados/base.json`). Se não houver trecho relevante, a resposta é "não tenho essa informação" e o tutor é encaminhado à recepção.

> Os preços, horários e telefones da base são **fictícios**.

## Como rodar

Requisitos: **Node.js 20.6 ou superior** (usa `--env-file`). Não há dependências para instalar.

```bash
git clone <URL-DO-REPOSITORIO>
cd <pasta-do-repositorio>
cp .env.example .env        # no Windows: copy .env.example .env
# edite o .env e preencha OPENROUTER_API_KEY (chave gratuita em https://openrouter.ai/keys)
npm start
```

Abra **http://localhost:3000**.

### Usando Ollama (sem chave)

No `.env`:

```
LLM_URL=http://localhost:11434/v1/chat/completions
LLM_MODELOS=llama3.2
```

### Testes

```bash
npm test          # offline, não gasta tokens: validador, regra de emergência, busca e memória
npm run avaliar   # usa a LLM: mede a acurácia da classificação em tests/casos.json
```

## Estrutura

```
server.js           servidor HTTP (limites de texto e de tokens por sessão)
src/llm.js          única função que chama a LLM (fallback entre modelos, timeout, uso de tokens)
src/triagem.js      classificação em JSON + validação + retry + regra de emergência
src/busca.js        busca por palavra-chave com pontuação na base de conhecimento
src/resposta.js     prompt do atendente restrito aos trechos recuperados
src/memoria.js      histórico por sessão, janela deslizante e orçamento de tokens
dados/base.json     base de conhecimento da clínica
public/index.html   interface web (chat, etiquetas, JSON da triagem, contador de tokens)
testes.js           testes offline
avaliar.js          avaliação da classificação com a LLM
tests/casos.json    casos de teste do domínio
```

## Conceitos aplicados

| Conceito | Onde |
|---|---|
| Classificação em JSON com validação | `src/triagem.js` (`validarEstrito`, valores fora da lista são rejeitados) |
| Resposta sem inventar | `src/resposta.js` (prompt "use APENAS a BASE") + resposta fixa quando a busca não acha nada |
| Memória da conversa | `src/memoria.js` (histórico por sessão reenviado a cada pedido) |
| Controle de tokens | `max_tokens` por chamada, poda do histórico, limite de texto, limite por sessão, contador na interface |
| Interface web | `public/index.html` |
| Defesa contra prompt injection | texto do usuário tratado como dado nos prompts; caso de teste "pirata" |

## Melhorias em relação ao exemplo do laboratório

1. **Busca na base (`busca.js`):** só os trechos relevantes vão para o prompt, em vez da base inteira. Gasta menos tokens e reduz a chance de alucinação. Sem trecho relevante, nem chamamos a LLM.
2. **Retry da classificação:** se o JSON vier inválido, a LLM recebe uma correção e tenta mais uma vez antes de cair no valor padrão.
3. **Regra determinística de emergência:** palavras como "convulsão" ou "envenenamento" forçam `emergencia/alta`, mesmo que a LLM erre. Em um domínio de risco, a segurança não depende só do modelo.
4. **Fallback entre modelos:** `LLM_MODELOS=a,b,c` tenta o próximo modelo se um falhar ou estiver sem cota.
5. **Limite de tokens por sessão** e exibição do consumo na interface.

## Segurança

- O `.env` está no `.gitignore`; o repositório contém apenas `.env.example`.
- Se a chave for commitada por engano, revogue-a em https://openrouter.ai/keys e gere outra.
