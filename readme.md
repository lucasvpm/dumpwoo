# 🧠📦 WooCommerce AI Image Processor (Local AI + Ollama)

Processador automático de produtos para WooCommerce utilizando **IA local (Ollama)**.

Este projeto foi criado para automatizar uma das tarefas mais demoradas de e-commerce:
**cadastrar produtos manualmente a partir de imagens.**

A aplicação analisa fotos de produtos, entende o que é o item, gera nome, descrição, detecta cores, cria variações e exporta um **CSV compatível com importação do WooCommerce**.

Tudo roda **100% local**, sem enviar imagens para OpenAI ou qualquer API externa.

---

## ✨ O que o sistema faz

A partir de uma pasta contendo imagens organizadas por produto, o sistema:

1. Lê todas as imagens
2. Analisa cada produto usando IA multimodal
3. Identifica:

   * Nome do produto
   * Descrição longa
   * Descrição curta
   * Categoria
4. Detecta cores automaticamente
5. Cria atributos WooCommerce
6. Cria variações automaticamente
7. Associa cada cor à sua imagem
8. Gera SKUs únicos
9. Exporta um arquivo:

```
woocommerce_import.csv
```

Pronto para importar no WooCommerce.

---

## 🧠 Modelos de IA utilizados

O sistema usa **IA local via Ollama**:

| Função                              | Modelo        |
| ----------------------------------- | ------------- |
| Entender o produto (nome/descrição) | `qwen3-vl:8b` |
| Detectar cor da imagem              | `llava:13b`   |

Nada é enviado para a internet.

---

## 📁 Estrutura de Pastas

Organize seus produtos assim:

```
produtos/
│
├── Marca/
│   ├── Nome do Produto/
│   │   ├── mockup.jpg
│   │   └── cores/
│   │       ├── 1001.png
│   │       ├── 1002.png
│   │       └── 1003.png
```

### Regras importantes

| Situação                          | Resultado                     |
| --------------------------------- | ----------------------------- |
| Produto só com imagens principais | Produto simples               |
| Produto com pasta `cores/`        | Produto variável              |
| Imagens dentro de `cores/`        | Cada imagem vira uma variação |

O sistema usa o número do arquivo como **código da cor** e a IA identifica o **nome da cor automaticamente**.

Exemplo:

```
cores/3581.png → Variação: Azul (3581)
```

---

## 🖥️ Requisitos

* Node.js 18+
* Ollama instalado
* Pelo menos **16GB de VRAM recomendado**
* GPU recomendada (mas não obrigatória)

Instalar Ollama:

https://ollama.ai

---

## ⚙️ Instalação

Clone o repositório:

```bash
git clone https://github.com/SEU-USUARIO/SEU-REPO.git
cd SEU-REPO
```

Instale as dependências:

```bash
npm install
```

Instale os modelos:

```bash
ollama pull qwen3-vl:8b
ollama pull llava:13b
```

---

## 🔐 Configuração (.env)

Crie um arquivo:

```
.env
```

Exemplo:

```
PUBLIC_URL=http://localhost:3000
PORT=3000
PRODUCTS_DIR=./produtos

OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen3-vl:8b
OLLAMA_COLOR_MODEL=llava:13b

FAIL_ON_FALLBACK=0
```

---

## 🌐 Servidor de imagens

O WooCommerce precisa acessar as imagens.
O projeto inclui um servidor local para isso.

Inicie:

```bash
npm run server
```

Ele irá:

* Servir as imagens
* Gerar URLs públicas
* Permitir que o WooCommerce baixe as fotos

Acesse:

```
http://localhost:3000
```

Você verá uma galeria dos produtos detectados.

---

## 🚀 Processar os produtos

Com o servidor rodando:

```bash
npm start
```

O sistema irá:

1. Percorrer todas as pastas
2. Analisar cada imagem com IA
3. Detectar cores
4. Criar variações
5. Gerar descrições
6. Gerar SKUs únicos
7. Criar o CSV

Saída:

```
woocommerce_import.csv
```

---

## 📦 Importando no WooCommerce

No WordPress:

```
WooCommerce → Produtos → Importar
```

Envie:

```
woocommerce_import.csv
```

E pronto 🎉

Os produtos serão criados automaticamente, com:

* Nome
* Descrição
* Imagens
* Atributos
* Variações
* Cores

---

## 🧩 Como funciona internamente

### 1) Análise do produto

A IA olha a imagem principal e retorna um JSON contendo:

* Nome
* Descrição curta
* Descrição longa
* Categoria

### 2) Detecção de cor

Cada imagem dentro de `cores/` é enviada para a IA:

A IA responde apenas:

```
azul
preto
vermelho
bege
```

O sistema normaliza e evita respostas inválidas como:

```
ok
yes
unknown
n/a
```

### 3) Criação de variações

Para cada cor detectada:

* cria atributo
* cria variação
* associa imagem
* gera SKU exclusivo

---

## 🔑 Geração de SKU

O SKU é criado automaticamente:

* 8 caracteres aleatórios
* nunca repete
* fallback com timestamp

Exemplo:

```
A8F21C9D
```

---

## 🧪 Scripts disponíveis

| Comando               | Função                    |
| --------------------- | ------------------------- |
| npm start             | Processar imagens         |
| npm run server        | Servidor de imagens       |
| npm run check-ollama  | Testar conexão com Ollama |
| npm run install-model | Baixar modelo principal   |

---

## ⚠️ Problemas comuns

### IA responde em inglês

Defina idioma no prompt ou limpe cache do Ollama:

```
ollama rm qwen3-vl:8b
ollama pull qwen3-vl:8b
```

### WooCommerce não baixa imagens

Verifique:

```
PUBLIC_URL
```

Deve ser acessível pelo WordPress (não localhost em produção).

### CSV importou mas sem variações

Confira:

```
produto/cores/
```

Sem essa pasta = produto simples.

---

## 🛡️ Privacidade

* Nenhuma imagem sai do seu computador
* Nenhuma API externa
* Nenhum custo de tokens
* Totalmente offline

---

## 📜 Licença

MIT

Pode usar, modificar e vender sem restrições.

---

## ❤️ Motivação

Criado para eliminar horas de cadastro manual em lojas WooCommerce, permitindo transformar uma pasta de imagens em uma loja pronta para venda em minutos.

---
