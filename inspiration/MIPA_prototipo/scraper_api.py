# scraper_api.py
# Iniciar com: uvicorn scraper_api:app --host 127.0.0.1 --port 8765 --reload

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import unicodedata
import re
from scraper import RealEstateScraper  # importa o teu scraper existente

app = FastAPI(title="MIPA Scraper API", version="1.0")

# Permite chamadas do MIPA (file:// ou localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ScrapeRequest(BaseModel):
    concelho: str
    freguesia: str
    tipologia: str = "t2"
    tipo: str = "apartamento"
    area_bruta: float = 80.0

class ScrapeResponse(BaseModel):
    listings: list
    total: int
    portais: dict

scraper = RealEstateScraper()

@app.get("/health")
def health():
    return {"status": "ok", "version": "1.0"}

@app.post("/scrape")
async def scrape(req: ScrapeRequest):
    params = {
        "concelho":   req.concelho,
        "freguesia":  req.freguesia,
        "tipologia":  req.tipologia,
        "tipo":       req.tipo,
        "area_bruta": req.area_bruta,
    }

    import asyncio
    
    # Corre os 3 portais que funcionam em paralelo (exclui Idealista)
    results = await asyncio.gather(
        scraper.safe_scrape("Imovirtual", scraper.scrape_imovirtual, params),
        scraper.safe_scrape("Supercasa",  scraper.scrape_supercasa,  params),
        scraper.safe_scrape("Casayes",    scraper.scrape_casayes,    params),
        return_exceptions=True
    )

    all_listings = []
    portais_count = {}
    for i, (portal, res) in enumerate(zip(["imovirtual", "supercasa", "casayes"], results)):
        if isinstance(res, list):
            all_listings.extend(res)
            portais_count[portal] = len(res)
        else:
            portais_count[portal] = 0

    deduped = scraper.deduplicate(all_listings)

    return {
        "listings": deduped,
        "total": len(deduped),
        "portais": portais_count,
    }

@app.post("/scrape/idealista")
async def scrape_idealista(req: ScrapeRequest):
    """Endpoint separado para Idealista — mais lento, com Stealth"""
    params = {
        "concelho":   req.concelho,
        "freguesia":  req.freguesia,
        "tipologia":  req.tipologia,
        "area_bruta": req.area_bruta,
    }
    result = await scraper.safe_scrape("Idealista", scraper.scrape_idealista, params)
    return {"listings": result, "total": len(result)}