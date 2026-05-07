import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import axios from 'axios';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

class LocalAIWooCommerceProcessor {
  constructor(productsDir = './produtos') {
    this.productsDir = productsDir;
    this.serverUrl = `${process.env.PUBLIC_URL || ''}`;
    this.supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];

    this.ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
    this.modelName = process.env.OLLAMA_MODEL || 'qwen3-vl:8b';
    this.modelColorName = process.env.OLLAMA_COLOR_MODEL || 'llava:13b';

    // se FAIL_ON_FALLBACK=1, a análise do produto (nome/descrições) deve retornar JSON válido, senão para.
    this.failOnFallback = String(process.env.FAIL_ON_FALLBACK || '0') === '1';

    // Tokens inválidos que não são cores reais
    this.invalidColorTokens = new Set([
      'ok','okay','certo','sim','yes','na','n/a','none','null','undefined','unknown',
      '-', '—', '–', 'sem cor', 'sem-cor', 'semcor', 'não identificada', 'nao identificada'
    ]);

    // Set para rastrear SKUs já usados
    this.usedSkus = new Set();
  }

  /**
   * Gera um SKU aleatório único de 8 caracteres
   */
  generateRandomSku() {
    let sku;
    let attempts = 0;
    const maxAttempts = 100;

    do {
      // Gera 8 caracteres alfanuméricos maiúsculos
      sku = crypto.randomBytes(4).toString('hex').toUpperCase().substring(0, 8);
      attempts++;

      if (attempts >= maxAttempts) {
        // Fallback: adiciona timestamp se não conseguir gerar único
        sku = `${sku}${Date.now().toString(36).toUpperCase()}`.substring(0, 12);
        break;
      }
    } while (this.usedSkus.has(sku));

    this.usedSkus.add(sku);
    return sku;
  }

  isImage(file) {
    return this.supportedFormats.includes(path.extname(file).toLowerCase());
  }

  extractSerialFromFilename(filename) {
    const base = path.basename(filename, path.extname(filename));
    return base.match(/\d+/)?.[0] || base; // se não tiver número (raro), usa base
  }

  buildPublicUrl({ categoria, produto, subpathParts }) {
    const parts = ['produtos', categoria, produto, ...subpathParts].map((p) =>
      encodeURIComponent(String(p))
    );
    return `${this.serverUrl}/${parts.join('/')}`;
  }

  async imageToBase64(imagePath) {
    const buffer = await fs.readFile(imagePath);
    return buffer.toString('base64');
  }

  normalizeColorText(raw) {
    let t = String(raw || '')
      .toLowerCase()
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();

    // remove bullets/hífens no começo ("- azul", "• preto", etc.)
    t = t.replace(/^[\s\-—–•·]+/g, '').trim();

    // remove pontuação e normaliza espaços
    t = t.replace(/[.,;:!?()[\]{}"']/g, ' ').replace(/\s+/g, ' ').trim();

    // se vier "azul claro" -> "azul"
    t = t.split(/\s+/)[0] || '';

    t = t.replace(/^[\s\-—–]+/g, '').trim();

    return t;
  }

  parseJsonFromModelText(rawText) {
    const text = String(rawText || '').trim();
    const noThink = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    const noMd = noThink.replace(/```json/gi, '').replace(/```/g, '').trim();

    try {
      return JSON.parse(noMd);
    } catch {}

    const start = noMd.indexOf('{');
    const end = noMd.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(noMd.slice(start, end + 1));
      } catch {}
    }
    return null;
  }

  async analyzeImageLocal(imagePath, detectColor = false) {
    console.log(`   🤖 Analisando (IA Local): ${path.basename(imagePath)}`);

    const imageBase64 = await this.imageToBase64(imagePath);

    const prompt = detectColor
      ? `Identifique APENAS a cor predominante do produto nesta imagem, faça isso de forma precisa.
Retorne somente o nome da cor em português (preto, branco, azul, vermelho, verde, amarelo, rosa, roxo, marrom, cinza, bege, laranja, marrom-claro, azul-bebê, creme, verde-escuro, ciano, etc).
Responda com UMA ou DUAS palavras apenas, sem explicações.`
      : `Analise este produto e retorne APENAS um JSON válido no formato:
{
  "nome": "nome descritivo do produto de forma fiel ao que é mostrado na imagem",
  "descricao_curta": "descrição breve (1 linha)",
  "descricao_longa": "descrição detalhada (2-3 parágrafos)"
}
Importante: Retorne APENAS o JSON, sem markdown, sem explicações.`;

    const payload = {
      model: detectColor ? this.modelColorName : this.modelName,
      prompt,
      images: [imageBase64],
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: detectColor ? 300 : 800,
      },
    };

    // força JSON somente na análise do produto
    if (!detectColor) payload.format = 'json';

    const response = await axios.post(`${this.ollamaUrl}/api/generate`, payload);

    const responseField = response?.data?.response;
    const thinkingField = response?.data?.thinking;

    const text = String(
      (responseField && String(responseField).trim()) ||
        (thinkingField && String(thinkingField).trim()) ||
        ''
    ).trim();

    if (detectColor) {
      return { cor: this.normalizeColorText(text) };
    }

    const parsed = this.parseJsonFromModelText(text);

    if (!parsed || typeof parsed !== 'object') {
      const preview = text.replace(/\s+/g, ' ').slice(0, 500);

      if (this.failOnFallback) {
        throw new Error(
          `O MODELO NÃO RETORNOU JSON VÁLIDO!\nImagem: ${path.basename(imagePath)}\nPrévia: ${preview}`
        );
      }

      return {
        nome: 'Produto',
        descricao_curta: preview,
        descricao_longa: text,
      };
    }

    return {
      nome: parsed.nome || 'Produto',
      descricao_curta: parsed.descricao_curta || '',
      descricao_longa: parsed.descricao_longa || '',
    };
  }

  async detectImageColor(imagePath) {
    const { cor: raw } = await this.analyzeImageLocal(imagePath, true);

    const cor = this.normalizeColorText(raw);

    // se a cor vier inválida (tokens como "ok", "n/a", etc), usa fallback
    if (!cor || this.invalidColorTokens.has(cor)) {
      const serial = this.extractSerialFromFilename(imagePath);
      return serial ? `cor-${serial}` : 'sem-cor';
    }

    return cor;
  }

  async processAllProducts() {
    console.log('🚀 Processando produtos com IA Local...\n');
    console.log(`🤖 Modelo: ${this.modelName}`);
    console.log(`🔗 Ollama: ${this.ollamaUrl}\n`);

    try {
      await axios.get(`${this.ollamaUrl}/api/tags`);
      console.log('✅ Ollama conectado!\n');
    } catch {
      console.error('❌ OLLAMA NÃO ESTÁ RODANDO! Execute: ollama serve');
      process.exit(1);
    }

    const categorias = await fs.readdir(this.productsDir);
    const rows = [];

    for (const categoria of categorias) {
      const categoriaPath = path.join(this.productsDir, categoria);
      if (!(await fs.stat(categoriaPath)).isDirectory()) continue;

      const produtos = await fs.readdir(categoriaPath);

      for (const produto of produtos) {
        const produtoPath = path.join(categoriaPath, produto);
        if (!(await fs.stat(produtoPath)).isDirectory()) continue;

        console.log(`📦 Produto: ${produto}`);

        const files = await fs.readdir(produtoPath);

        const imagensPrincipais = [];
        const variacoes = []; // { serial, cor, serieECor, urlImagem, localPath }
        let encontrouCores = false;

        for (const file of files) {
          const full = path.join(produtoPath, file);
          const stat = await fs.stat(full);

          if (stat.isDirectory() && file.toLowerCase() === 'cores') {
            encontrouCores = true;

            const coresDirPath = full;
            const coresFiles = (await fs.readdir(coresDirPath))
              .filter((f) => this.isImage(f))
              .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }));

            for (const imgFile of coresFiles) {
              const imgPath = path.join(coresDirPath, imgFile);

              const serial = this.extractSerialFromFilename(imgFile);

              console.log(`   🎨 Detectando cor: ${imgFile}`);
              const cor = await this.detectImageColor(imgPath);

              const urlImagem = this.buildPublicUrl({
                categoria,
                produto,
                subpathParts: ['cores', imgFile],
              });

              const serieECor = `${serial}-${cor}`; // ✅ número + cor

              variacoes.push({ serial, cor, serieECor, urlImagem, localPath: imgPath });

              await new Promise((r) => setTimeout(r, 250));
            }

            continue;
          }

          if (stat.isFile() && this.isImage(file)) {
            imagensPrincipais.push({
              localPath: full,
              url: this.buildPublicUrl({ categoria, produto, subpathParts: [file] }),
            });
          }
        }

        // ✅ se não tem imagens principais e não tem /cores com imagens, ignora
        if (imagensPrincipais.length === 0 && variacoes.length === 0) {
          console.log('   ⚠️  Sem imagens encontradas\n');
          continue;
        }

        // Análise do produto: usa primeira imagem principal; senão, usa a primeira variação
        const imagemParaAnalise =
          imagensPrincipais.length > 0 ? imagensPrincipais[0].localPath : variacoes[0].localPath;

        let aiData;
        try {
          aiData = await this.analyzeImageLocal(imagemParaAnalise, false);
        } catch (err) {
          console.error('   ❌ Falha na análise IA:', err?.message || err);
          process.exit(1);
        }

        const skuBase = this.generateRandomSku();

        // ✅ regra principal: só é variável se tiver imagens dentro de /cores
        const produtoVariavel = encontrouCores && variacoes.length > 0;

        if (!produtoVariavel) {
          console.log('   📝 Produto simples');

          rows.push({
            Type: 'simple',
            SKU: skuBase,
            Name: aiData.nome,
            Published: 1,
            'Is featured?': 0,
            'Visibility in catalog': 'visible',
            Description: aiData.descricao_longa,
            'Short description': aiData.descricao_curta,
            Categories: categoria,
            Images: imagensPrincipais.map((i) => i.url).join(', '),
            'In stock?': 1,
            'Stock': '', // deixar vazio = ilimitado
            'Backorders allowed?': 0,
            'Sold individually?': 0,
          });

          console.log(`   ✅ SKU: ${skuBase}\n`);
          continue;
        }

        // ✅ variável + atributo + variações
        console.log(`   ✨ Produto variável com ${variacoes.length} variações`);

        // atributo = nomes de cor únicos
        const coresUnicas = Array.from(new Set(variacoes.map((v) => v.cor)));

        // Linha do produto variável (PAI)
        rows.push({
          Type: 'variable',
          SKU: skuBase,
          Name: aiData.nome,
          Published: 1,
          'Is featured?': 0,
          'Visibility in catalog': 'visible',
          Description: aiData.descricao_longa,
          'Short description': aiData.descricao_curta,
          Categories: categoria,
          Images: imagensPrincipais.map((i) => i.url).join(', '),
          'Attribute 1 name': 'Cor',
          'Attribute 1 value(s)': coresUnicas.join(', '),
          'Attribute 1 visible': 1,
          'Attribute 1 global': 1,
          'In stock?': 1,
        });

        console.log(`   📌 SKU Pai: ${skuBase}`);

        // ✅ cadastra variações (linhas variation)
        for (const v of variacoes) {
          const skuVariacao = this.generateRandomSku();

          rows.push({
            Type: 'variation',
            SKU: skuVariacao,
            Parent: skuBase, // ✅ CRÍTICO - vincula ao produto pai
            Name: `${aiData.nome} - ${v.serieECor}`,
            Published: 1,
            'Visibility in catalog': 'visible',
            Description: '',
            'Short description': '',
            Categories: '',
            Images: v.urlImagem,
            'Attribute 1 name': 'Cor',
            'Attribute 1 value(s)': v.cor,
            'Attribute 1 visible': 0, // em variations é sempre 0
            'Attribute 1 global': 1,
            'In stock?': 1,
            'Stock': '', // vazio = ilimitado
            'Backorders allowed?': 0,
            'Sold individually?': 0,
          });

          console.log(`      ↳ Variação ${v.serieECor}: ${skuVariacao}`);
        }

        console.log('   ✅ OK\n');
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    return rows;
  }

  async save(rows) {
    if (rows.length === 0) {
      console.log('\n⚠️  Nenhum produto processado!');
      return;
    }

    // ✅ Define todos os headers possíveis para compatibilidade total com WooCommerce
    const allHeaders = [
      'Type',
      'SKU',
      'Parent',
      'Name',
      'Published',
      'Is featured?',
      'Visibility in catalog',
      'Short description',
      'Description',
      'Date sale price starts',
      'Date sale price ends',
      'Tax status',
      'Tax class',
      'In stock?',
      'Stock',
      'Backorders allowed?',
      'Sold individually?',
      'Weight (kg)',
      'Length (cm)',
      'Width (cm)',
      'Height (cm)',
      'Allow customer reviews?',
      'Purchase note',
      'Sale price',
      'Regular price',
      'Categories',
      'Tags',
      'Shipping class',
      'Images',
      'Download limit',
      'Download expiry days',
      'Product URL',
      'Button text',
      'Position',
      'Attribute 1 name',
      'Attribute 1 value(s)',
      'Attribute 1 visible',
      'Attribute 1 global',
      'Attribute 2 name',
      'Attribute 2 value(s)',
      'Attribute 2 visible',
      'Attribute 2 global',
    ];

    const escapeCSV = (value) => {
      if (!value && value !== 0) return '""';
      return `"${String(value).replace(/"/g, '""')}"`;
    };

    // Normaliza todas as linhas para terem todos os headers
    const normalizedRows = rows.map((row) => {
      const normalized = {};
      allHeaders.forEach((header) => {
        normalized[header] = row[header] !== undefined ? row[header] : '';
      });
      return normalized;
    });

    const csv = [
      allHeaders.map(escapeCSV).join(','),
      ...normalizedRows.map((r) => allHeaders.map((h) => escapeCSV(r[h])).join(',')),
    ].join('\n');

    const outputPath = path.join(__dirname, 'woocommerce_import.csv');
    await fs.writeFile(outputPath, csv, 'utf8');

    console.log(`\n✨ CSV gerado com sucesso!`);
    console.log(`   📊 Total de linhas: ${rows.length}`);
    console.log(`   📂 Arquivo: ${outputPath}`);
    console.log(`   🎲 SKUs únicos gerados: ${this.usedSkus.size}`);
  }
}

const processor = new LocalAIWooCommerceProcessor();

processor
  .processAllProducts()
  .then((rows) => rows.length && processor.save(rows))
  .catch((err) => {
    console.error('\n❌ Erro fatal:', err?.message || err);
    process.exit(1);
  });
