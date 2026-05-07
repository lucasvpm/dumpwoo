import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const PRODUCTS_DIR = process.env.PRODUCTS_DIR || './produtos';

// Middleware para logs
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

// Serve arquivos estáticos do diretório de produtos
app.use('/produtos', express.static(PRODUCTS_DIR));

// Página inicial com lista de produtos
app.get('/', async (req, res) => {
  try {
    const exists = await fs.pathExists(PRODUCTS_DIR);
    
    if (!exists) {
      return res.send(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Servidor de Produtos</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              max-width: 800px;
              margin: 50px auto;
              padding: 20px;
              background: #f5f5f5;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 10px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            h1 { color: #333; }
            .error {
              background: #fee;
              border-left: 4px solid #c33;
              padding: 15px;
              margin: 20px 0;
            }
            code {
              background: #f0f0f0;
              padding: 2px 6px;
              border-radius: 3px;
              font-family: monospace;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>⚠️ Diretório de Produtos Não Encontrado</h1>
            <div class="error">
              <p>O diretório <code>${PRODUCTS_DIR}</code> não existe.</p>
            </div>
            <h3>Como configurar:</h3>
            <ol>
              <li>Crie o diretório: <code>mkdir ${PRODUCTS_DIR}</code></li>
              <li>Organize suas imagens em pastas (cada pasta = 1 produto)</li>
              <li>Exemplo de estrutura:
                <pre>
${PRODUCTS_DIR}/
├── Camiseta-Azul/
│   ├── frente.jpg
│   ├── costa.jpg
│   └── detalhe.jpg
├── Tenis-Esportivo/
│   ├── foto1.jpg
│   └── foto2.jpg
└── Bolsa-Couro/
    └── produto.jpg
                </pre>
              </li>
            </ol>
          </div>
        </body>
        </html>
      `);
    }

    // Lista todos os produtos (pastas)
    const items = await fs.readdir(PRODUCTS_DIR);
    const products = [];

    for (const item of items) {
      const itemPath = path.join(PRODUCTS_DIR, item);
      const stats = await fs.stat(itemPath);
      
      if (stats.isDirectory()) {
        const files = await fs.readdir(itemPath);
        const images = files.filter(file => {
          const ext = path.extname(file).toLowerCase();
          return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext);
        });

        if (images.length > 0) {
          products.push({
            name: item,
            imageCount: images.length,
            firstImage: `/produtos/${encodeURIComponent(item)}/${encodeURIComponent(images[0])}`,
            images: images
          });
        }
      }
    }

    // Gera HTML com a galeria de produtos
    const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Servidor de Produtos - WooCommerce</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
            background: #f8f9fa;
            padding: 20px;
          }
          .header {
            background: white;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            margin-bottom: 30px;
          }
          .header h1 {
            color: #333;
            margin-bottom: 10px;
          }
          .header .stats {
            color: #666;
            font-size: 14px;
          }
          .status {
            display: inline-block;
            background: #28a745;
            color: white;
            padding: 5px 15px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: bold;
            margin-left: 10px;
          }
          .instructions {
            background: #e7f3ff;
            border-left: 4px solid #2196F3;
            padding: 15px;
            margin-top: 15px;
            border-radius: 4px;
          }
          .instructions h3 {
            color: #1976D2;
            margin-bottom: 10px;
            font-size: 16px;
          }
          .instructions ol {
            margin-left: 20px;
          }
          .instructions li {
            margin: 5px 0;
            color: #555;
          }
          .products-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 20px;
            margin-top: 20px;
          }
          .product-card {
            background: white;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            transition: transform 0.2s, box-shadow 0.2s;
          }
          .product-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 5px 20px rgba(0,0,0,0.15);
          }
          .product-image {
            width: 100%;
            height: 250px;
            object-fit: cover;
            background: #f0f0f0;
          }
          .product-info {
            padding: 15px;
          }
          .product-name {
            font-size: 18px;
            font-weight: 600;
            color: #333;
            margin-bottom: 8px;
          }
          .product-meta {
            color: #666;
            font-size: 14px;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .badge {
            background: #f0f0f0;
            padding: 3px 8px;
            border-radius: 4px;
            font-size: 12px;
          }
          .view-all-btn {
            display: inline-block;
            background: #2196F3;
            color: white;
            padding: 8px 15px;
            border-radius: 5px;
            text-decoration: none;
            font-size: 13px;
            margin-top: 10px;
          }
          .view-all-btn:hover {
            background: #1976D2;
          }
          .empty-state {
            text-align: center;
            padding: 60px 20px;
            background: white;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .empty-state h2 {
            color: #666;
            margin-bottom: 10px;
          }
          .empty-state p {
            color: #999;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🛍️ Servidor de Produtos
            <span class="status">● Online</span>
          </h1>
          <div class="stats">
            <strong>${products.length}</strong> produtos encontrados • 
            <strong>${products.reduce((sum, p) => sum + p.imageCount, 0)}</strong> imagens no total •
            Porta: <strong>${PORT}</strong>
          </div>
          
          ${products.length > 0 ? `
          <div class="instructions">
            <h3>📋 Como importar no WooCommerce:</h3>
            <ol>
              <li>Execute: <code>npm run process</code> para gerar a planilha</li>
              <li>Mantenha este servidor rodando durante a importação</li>
              <li>No WooCommerce: Produtos → Importar</li>
              <li>Faça upload do arquivo <strong>woocommerce_import.xlsx</strong></li>
              <li>As imagens serão baixadas automaticamente deste servidor</li>
            </ol>
          </div>
          ` : ''}
        </div>

        ${products.length > 0 ? `
          <div class="products-grid">
            ${products.map(product => `
              <div class="product-card">
                <img src="${product.firstImage}" 
                     alt="${product.name}" 
                     class="product-image"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22280%22 height=%22250%22%3E%3Crect fill=%22%23ddd%22 width=%22280%22 height=%22250%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23999%22%3EImagem não disponível%3C/text%3E%3C/svg%3E'">
                <div class="product-info">
                  <div class="product-name">${product.name}</div>
                  <div class="product-meta">
                    <span class="badge">📷 ${product.imageCount} ${product.imageCount === 1 ? 'imagem' : 'imagens'}</span>
                  </div>
                  <a href="/produto/${encodeURIComponent(product.name)}" class="view-all-btn">
                    Ver todas as imagens →
                  </a>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <h2>📦 Nenhum produto encontrado</h2>
            <p>Adicione pastas com imagens no diretório <code>${PRODUCTS_DIR}</code></p>
          </div>
        `}
      </body>
      </html>
    `;

    res.send(html);

  } catch (error) {
    console.error('Erro ao listar produtos:', error);
    res.status(500).send('Erro ao carregar produtos');
  }
});

// Página de detalhes do produto
app.get('/produto/:name', async (req, res) => {
  try {
    const productName = decodeURIComponent(req.params.name);
    const productPath = path.join(PRODUCTS_DIR, productName);
    
    const files = await fs.readdir(productPath);
    const images = files.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext);
    });

    const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${productName} - Galeria</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
            background: #f5f5f5;
          }
          .header {
            background: white;
            padding: 20px;
            border-radius: 10px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .header h1 {
            margin: 0 0 10px 0;
            color: #333;
          }
          .back-link {
            color: #2196F3;
            text-decoration: none;
          }
          .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 20px;
          }
          .gallery-item {
            background: white;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .gallery-item img {
            width: 100%;
            height: 300px;
            object-fit: cover;
            cursor: pointer;
            transition: transform 0.2s;
          }
          .gallery-item img:hover {
            transform: scale(1.05);
          }
          .image-name {
            padding: 10px;
            font-size: 14px;
            color: #666;
          }
          .lightbox {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.9);
            z-index: 1000;
            justify-content: center;
            align-items: center;
          }
          .lightbox.active {
            display: flex;
          }
          .lightbox img {
            max-width: 90%;
            max-height: 90%;
            object-fit: contain;
          }
          .close-lightbox {
            position: absolute;
            top: 20px;
            right: 40px;
            color: white;
            font-size: 40px;
            cursor: pointer;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <a href="/" class="back-link">← Voltar</a>
          <h1>${productName}</h1>
          <p>${images.length} ${images.length === 1 ? 'imagem' : 'imagens'}</p>
        </div>

        <div class="gallery">
          ${images.map(img => `
            <div class="gallery-item">
              <img src="/produtos/${encodeURIComponent(productName)}/${encodeURIComponent(img)}" 
                   alt="${img}"
                   onclick="openLightbox(this.src)">
              <div class="image-name">${img}</div>
            </div>
          `).join('')}
        </div>

        <div class="lightbox" id="lightbox" onclick="closeLightbox()">
          <span class="close-lightbox">×</span>
          <img id="lightbox-img" src="" alt="">
        </div>

        <script>
          function openLightbox(src) {
            document.getElementById('lightbox').classList.add('active');
            document.getElementById('lightbox-img').src = src;
          }
          function closeLightbox() {
            document.getElementById('lightbox').classList.remove('active');
          }
        </script>
      </body>
      </html>
    `;

    res.send(html);
  } catch (error) {
    res.status(404).send('Produto não encontrado');
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    server: 'running',
    port: PORT,
    productsDir: PRODUCTS_DIR
  });
});

// Inicia o servidor
app.listen(PORT, '0.0.0.0', () => {
  console.log('\n✨ Servidor iniciado com sucesso!\n');
  console.log(`🌐 URL: ${process.env.PUBLIC_URL}:${PORT}`);
});

export default app;
