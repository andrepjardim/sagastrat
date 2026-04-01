# APJ SCE Scraper V0.9

Extracção automatizada de certificados energéticos do SCE.pt.

## Requisitos

- Python 3.8+
- **Google Chrome** instalado (obrigatório — o scraper controla o Chrome directamente)
- Windows, Linux ou macOS

## Instalação

### Windows

```
install.bat
```

### Linux / macOS

```
chmod +x install.sh
./install.sh
```

### Manual

```
pip install -r requirements.txt
```

## Como usar

```
python sce_scraper.py
```

1. Introduz o nome da pesquisa (ex: `Saltos`, `Azeda`) — será usado no nome do ficheiro Excel
2. O browser abre automaticamente em `sce.pt/pesquisa-certificados/`
3. Aguarda os 10 segundos do bypass Cloudflare
4. O campo **Resultados/pág** aparece a vermelho já definido para **50** — podes alterar se quiseres
5. Preenche os filtros à tua vontade (Distrito, Concelho, Freguesia, Morada, etc.)
6. Clica **PESQUISAR** e aguarda os resultados
7. Quando a lista aparecer, volta ao terminal e prime **ENTER**
8. O scraper extrai todas as páginas automaticamente com pausas aleatórias de 20–60s entre páginas
9. No final gera `SCE_YYYYMMDD_HHMMSS_NomePesquisa.xlsx`

## Interrupção

- **CTRL+C** a qualquer momento: guarda automaticamente um Excel com os certificados já extraídos

## Campos extraídos

| Campo                 | Descrição                     |
| --------------------- | ----------------------------- |
| Nº Certificado        | Identificador único SCE       |
| Classe Energética     | A+ a G (colorido no Excel)    |
| Tipo de Documento     | Certificado / Pré-Certificado |
| Morada / Localização  | Endereço do imóvel            |
| Localidade            | -                             |
| Freguesia             | -                             |
| Concelho              | -                             |
| Data de Emissão       | -                             |
| Data de Validade      | -                             |
| Nº Perito Qualificado | Código do perito              |
| Conservatória         | Registo Predial               |
| Sob o Nº              | Número de registo             |
| Art. Matricial        | Artigo matricial              |
| Fracção Autónoma      | Ex: R/C, 1º Esq               |
| Estado                | Válido / Expirado             |

## Configurações (topo do ficheiro)

```python
RESULTS_PER_PAGE = 50    # resultados por página
DELAY_MIN = 20           # delay mínimo entre páginas (segundos)
DELAY_MAX = 60           # delay máximo entre páginas (segundos)
EMPTY_PAGE_STOP = 2      # para após N páginas sem dados novos
```

## Dependências

| Pacote                    | Uso                                    |
| ------------------------- | -------------------------------------- |
| `undetected-chromedriver` | Controlo do Chrome com bypass anti-bot |
| `selenium`                | Automação do browser                   |
| `beautifulsoup4`          | Parsing do HTML                        |
| `pandas`                  | Geração do ficheiro Excel              |
| `openpyxl`                | Formatação do Excel                    |

## Notas

- O site detecta scraping intensivo após ~25 páginas via Cloudflare. As pausas de 20–60s reduzem significativamente este risco.
- O scraper detecta automaticamente páginas bloqueadas (conteúdo repetido) e para, guardando o que foi extraído.
- O Chrome é controlado visivelmente (não em modo headless) para maximizar o bypass do Cloudflare.
