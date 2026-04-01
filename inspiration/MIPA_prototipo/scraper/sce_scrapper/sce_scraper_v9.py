#!/usr/bin/env python3
"""
APJ SCE SCRAPER V0.9 — Certificados Energéticos
sce.pt/pesquisa-certificados/
"""

import undetected_chromedriver as uc
from selenium.webdriver.common.by import By
from selenium.webdriver.common.action_chains import ActionChains
from selenium.common.exceptions import NoSuchElementException, ElementNotInteractableException
from bs4 import BeautifulSoup
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import pandas as pd
from datetime import datetime
import time, re, logging, sys, os, random

# ─── LOGGING ────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-7s  %(message)s",
    datefmt="%H:%M:%S",
    handlers=[logging.StreamHandler(sys.stdout)]
)
log = logging.getLogger("SCE")

# ─── CONSTANTES ─────────────────────────────────────────────────────────────

URL              = "https://www.sce.pt/pesquisa-certificados/"
TURNSTILE_SLEEP  = 10
RESULTS_PER_PAGE = 50
PAGE_LOAD_WAIT   = 20    # timeout máx a aguardar conteúdo novo após clique
EMPTY_PAGE_STOP  = 2     # para após N páginas consecutivas sem certificados

# Delay humano entre páginas: aleatório entre estes dois valores (segundos)
DELAY_MIN = 20
DELAY_MAX = 60

COLUNAS = [
    "Nº Certificado", "Classe Energética", "Tipo de Documento",
    "Morada / Localização", "Localidade", "Freguesia", "Concelho",
    "Data de Emissão", "Data de Validade", "Nº Perito Qualificado",
    "Conservatória", "Sob o Nº", "Art. Matricial", "Fracção Autónoma", "Estado",
]

CLASSE_CORES = {
    "A+": "1A7C3E", "A": "4CAF50", "B": "8BC34A",
    "C":  "CDDC39", "D": "FFEB3B", "E": "FF9800",
    "F":  "FF5722", "G": "B71C1C",
}

# ─── COMPORTAMENTO HUMANO ─────────────────────────────────────────────────────

def human_delay(label: str = ""):
    """Delay aleatório entre DELAY_MIN e DELAY_MAX segundos com countdown visível."""
    delay = random.uniform(DELAY_MIN, DELAY_MAX)
    msg = f"  ⏳ Pausa humana{' (' + label + ')' if label else ''}: {delay:.0f}s"
    log.info(msg)
    # Countdown a cada 5s para o utilizador saber que está vivo
    elapsed = 0
    while elapsed < delay:
        chunk = min(5.0, delay - elapsed)
        time.sleep(chunk)
        elapsed += chunk
        remaining = delay - elapsed
        if remaining > 3:
            print(f"\r     {remaining:.0f}s restantes …   ", end="", flush=True)
    print("\r" + " " * 40 + "\r", end="", flush=True)  # limpa linha

def human_mouse_move(driver, element):
    """
    Move o rato de forma não-linear até ao elemento antes de clicar.
    Simula trajectória humana com pontos intermédios aleatórios.
    """
    try:
        actions = ActionChains(driver)
        # Movimento aleatório intermédio antes de ir ao alvo
        actions.move_by_offset(
            random.randint(-30, 30),
            random.randint(-20, 20)
        )
        actions.pause(random.uniform(0.1, 0.3))
        actions.move_to_element_with_offset(
            element,
            random.randint(-5, 5),
            random.randint(-3, 3)
        )
        actions.pause(random.uniform(0.1, 0.4))
        actions.click()
        actions.perform()
    except Exception:
        # Fallback para clique directo se ActionChains falhar
        element.click()

# ─── SETUP DA PÁGINA ─────────────────────────────────────────────────────────

def setup_page(driver):
    js = f"""
        var el = document.getElementById('ceResultsPorPagina');
        if (el) {{
            el.value = '{RESULTS_PER_PAGE}';
            el.type = 'text';
            el.style.cssText = 'display:inline-block !important; width:55px; font-size:13px; ' +
                               'font-weight:bold; border:2px solid #e74c3c; ' +
                               'background:#fff3f3; padding:3px 6px; ' +
                               'border-radius:4px; margin-left:8px;';
            if (!document.getElementById('lbl_resultados')) {{
                var lbl = document.createElement('span');
                lbl.id = 'lbl_resultados';
                lbl.innerText = ' Resultados/pág: ';
                lbl.style.cssText = 'font-size:13px; font-weight:bold; color:#e74c3c;';
                el.parentNode.insertBefore(lbl, el);
            }}
        }}
    """
    try:
        driver.execute_script(js)
        log.info(f"Resultados/página: {RESULTS_PER_PAGE} (campo visível a vermelho no browser)")
    except Exception as e:
        log.warning(f"Não foi possível alterar resultados/página: {e}")

# ─── PARSING HTML ────────────────────────────────────────────────────────────

def img_src_to_classe(src: str) -> str:
    f = src.split("/")[-1].upper()
    if "AMAIS" in f or "A+" in f:
        return "A+"
    for l in ["A", "B", "C", "D", "E", "F", "G"]:
        if re.match(rf"^{l}[_\.]", f):
            return l
    return "N/D"

def label_next_text(div, fragment: str) -> str:
    label = div.find("label", string=re.compile(fragment, re.I))
    if not label:
        return "N/D"
    found = False
    for node in label.parent.children:
        if node == label:
            found = True
            continue
        if found:
            t = node.get_text(strip=True) if hasattr(node, "get_text") else str(node).strip()
            if t:
                return t
    return "N/D"

def parse_div(div) -> dict:
    cert = {c: "N/D" for c in COLUNAS}

    lbl = div.find("label", string=re.compile(r"DOCUMENTO\s*N", re.I))
    if lbl:
        s = lbl.find_next("strong")
        if s:
            cert["Nº Certificado"] = s.get_text(strip=True)
    if cert["Nº Certificado"] == "N/D":
        did = div.get("id", "")
        if did.startswith("div_"):
            cert["Nº Certificado"] = did[4:]

    img = div.find("img", src=re.compile(r"classesEnergeticas", re.I))
    if img:
        cert["Classe Energética"] = img_src_to_classe(img["src"])

    for frag, col in [
        (r"TIPO DE DOCUMENTO",  "Tipo de Documento"),
        (r"MORADA",             "Morada / Localização"),
        (r"LOCALIDADE",         "Localidade"),
        (r"FREGUESIA",          "Freguesia"),
        (r"CONCELHO",           "Concelho"),
        (r"DATA DE EMISS",      "Data de Emissão"),
        (r"DATA DE VALID",      "Data de Validade"),
        (r"PERITO QUALIFICADO", "Nº Perito Qualificado"),
    ]:
        cert[col] = label_next_text(div, frag)

    node = div.find(string=re.compile(r"Im[oó]vel descrito", re.I))
    if node:
        ss = node.find_parent().find_all("strong")
        if len(ss) > 0: cert["Conservatória"] = ss[0].get_text(strip=True)
        if len(ss) > 1: cert["Sob o Nº"]      = ss[1].get_text(strip=True)

    node = div.find(string=re.compile(r"Art\.\s*matricial", re.I))
    if node:
        ss = node.find_parent().find_all("strong")
        if len(ss) > 0: cert["Art. Matricial"]   = ss[0].get_text(strip=True)
        if len(ss) > 1: cert["Fracção Autónoma"] = ss[1].get_text(strip=True)

    return cert

# ─── SCRAPING DE UMA PÁGINA ──────────────────────────────────────────────────

def scrape_current_page(driver) -> list:
    soup = BeautifulSoup(driver.page_source, "html.parser")

    estado_map = {}
    table = soup.find("table", id="dadosCE")
    if table:
        for tr in table.find_all("tr")[1:]:
            tds = tr.find_all("td")
            if len(tds) >= 6:
                lnk = tds[0].find("a")
                num = lnk.get_text(strip=True) if lnk else ""
                if num:
                    estado_map[num] = tds[5].get_text(strip=True)

    divs = soup.find_all("div", id=re.compile(r"^div_SCE"))
    results = []
    for div in divs:
        try:
            cert = parse_div(div)
            cert["Estado"] = estado_map.get(cert["Nº Certificado"], "N/D")
            results.append(cert)
        except Exception as e:
            log.warning(f"  Erro em {div.get('id','?')}: {e}")
    return results

# ─── PAGINAÇÃO ───────────────────────────────────────────────────────────────

def get_total_pages(driver) -> int:
    try:
        btn = driver.find_element(By.XPATH, "//input[@name='navVoltaTudo' and @value='>>']")
        m = re.search(r"paginateSubmit\((\d+)\)", btn.get_attribute("onclick") or "")
        if m:
            return int(m.group(1))
    except Exception:
        pass
    try:
        btns = driver.find_elements(
            By.XPATH, "//input[@name='bt_navegacao' and string-length(@value)=1 "
                      "and number(@value)=number(@value)]"
        )
        nums = [int(b.get_attribute("value")) for b in btns
                if b.get_attribute("value").isdigit()]
        if nums:
            return max(nums)
    except Exception:
        pass
    return 1

def first_cert_id(driver) -> str:
    try:
        soup = BeautifulSoup(driver.page_source, "html.parser")
        first = soup.find("div", id=re.compile(r"^div_SCE"))
        return first["id"] if first else ""
    except Exception:
        return ""

def click_next_page(driver, target_page: int) -> bool:
    prev_first = first_cert_id(driver)

    clicked = False
    for xpath in [
        f"//input[@name='bt_navegacao' and @value='{target_page}']",
        "//input[@name='bt_navegacao' and @value='>']",
    ]:
        try:
            btn = driver.find_element(By.XPATH, xpath)
            driver.execute_script("arguments[0].scrollIntoView({block:'center'});", btn)
            time.sleep(random.uniform(0.4, 1.0))
            human_mouse_move(driver, btn)
            clicked = True
            break
        except (NoSuchElementException, ElementNotInteractableException):
            continue

    if not clicked:
        log.warning(f"  Botão para página {target_page} não encontrado")
        return False

    # Aguarda que o conteúdo mude
    deadline = time.time() + PAGE_LOAD_WAIT
    while time.time() < deadline:
        time.sleep(1)
        if first_cert_id(driver) != prev_first:
            time.sleep(0.5)
            return True

    log.warning(f"  Timeout a aguardar conteúdo da página {target_page}")
    return False

def get_page_ids(driver) -> set:
    """Devolve os Nº Certificado visíveis na tabela (para detectar conteúdo repetido)."""
    soup  = BeautifulSoup(driver.page_source, "html.parser")
    table = soup.find("table", id="dadosCE")
    ids   = set()
    if table:
        for tr in table.find_all("tr")[1:]:
            tds = tr.find_all("td")
            if tds:
                lnk = tds[0].find("a")
                if lnk:
                    ids.add(lnk.get_text(strip=True))
    return ids

def scrape_all(driver) -> list:
    total = get_total_pages(driver)
    log.info(f"Total de páginas: {total}  |  Delay entre páginas: {DELAY_MIN}-{DELAY_MAX}s")

    all_certs  = []
    bad_streak = 0
    prev_ids   = set()

    log.info("Página 1 …")
    page_certs = scrape_current_page(driver)
    prev_ids   = get_page_ids(driver)
    log.info(f"  {len(page_certs)} certificados")
    all_certs.extend(page_certs)

    for p in range(2, total + 1):
        try:
            human_delay(f"antes de ir para página {p}/{total}")

            log.info(f"Página {p}/{total} …")
            click_next_page(driver, target_page=p)

            current_ids = get_page_ids(driver)
            page_certs  = scrape_current_page(driver)
            log.info(f"  {len(page_certs)} certificados")

            if not page_certs or current_ids == prev_ids:
                bad_streak += 1
                reason = "vazia" if not page_certs else "conteúdo repetido (bloqueio detectado)"
                log.warning(f"  Página {reason} ({bad_streak}/{EMPTY_PAGE_STOP})")
                if bad_streak >= EMPTY_PAGE_STOP:
                    log.warning("  A parar — a guardar os certificados já extraídos.")
                    break
            else:
                bad_streak = 0
                prev_ids   = current_ids
                all_certs.extend(page_certs)

        except KeyboardInterrupt:
            log.warning(f"  CTRL+C detectado na página {p} — a interromper extracção.")
            raise  # propaga para o main() guardar o ficheiro

    return all_certs

# ─── EXCEL ───────────────────────────────────────────────────────────────────

def save_excel(certs: list, filename: str):
    df = pd.DataFrame(certs, columns=COLUNAS)
    df.to_excel(filename, index=False, sheet_name="Certificados")

    wb = load_workbook(filename)
    ws = wb["Certificados"]
    thin   = Side(style="thin", color="D0D0D0")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    for ci in range(1, len(COLUNAS) + 1):
        c = ws.cell(row=1, column=ci)
        c.fill      = PatternFill("solid", fgColor="1F4E79")
        c.font      = Font(bold=True, color="FFFFFF", name="Arial", size=10)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border    = border
    ws.row_dimensions[1].height = 32

    col_classe = COLUNAS.index("Classe Energética") + 1
    for ri in range(2, ws.max_row + 1):
        bg = "FFFFFF" if ri % 2 == 0 else "F0F4FA"
        for ci in range(1, len(COLUNAS) + 1):
            c           = ws.cell(row=ri, column=ci)
            c.font      = Font(name="Arial", size=9)
            c.alignment = Alignment(vertical="center")
            c.fill      = PatternFill("solid", fgColor=bg)
            c.border    = border
        c = ws.cell(row=ri, column=col_classe)
        classe = str(c.value or "").strip().upper()
        if classe in CLASSE_CORES:
            c.fill      = PatternFill("solid", fgColor=CLASSE_CORES[classe])
            c.font      = Font(bold=True, color="FFFFFF", name="Arial", size=9)
            c.alignment = Alignment(horizontal="center", vertical="center")

    widths = {
        "Nº Certificado": 22, "Classe Energética": 14, "Tipo de Documento": 18,
        "Morada / Localização": 38, "Localidade": 18, "Freguesia": 26,
        "Concelho": 18, "Data de Emissão": 15, "Data de Validade": 15,
        "Nº Perito Qualificado": 20, "Conservatória": 22, "Sob o Nº": 12,
        "Art. Matricial": 14, "Fracção Autónoma": 15, "Estado": 12,
    }
    for ci, col in enumerate(COLUNAS, 1):
        ws.column_dimensions[get_column_letter(ci)].width = widths.get(col, 16)

    ws.freeze_panes    = "A2"
    ws.auto_filter.ref = ws.dimensions
    wb.save(filename)
    log.info(f"Ficheiro guardado: {filename}")

# ─── MAIN ────────────────────────────────────────────────────────────────────

def main():
    print("\n" + "="*55)
    print("  APJ SCE SCRAPER V0.9 — Certificados Energéticos")
    print("="*55)

    driver = uc.Chrome(version_main=145, headless=False)

    try:
        while True:
            nome = input("\n  📋 Nome desta pesquisa (ex: Saltos, Azeda, ICM): ").strip()
            nome_clean = re.sub(r'[\\/*?:"<>|]', "", nome).replace(" ", "_")

            driver.get(URL)
            log.info(f"Browser aberto — aguardar {TURNSTILE_SLEEP}s (Turnstile) …")
            time.sleep(TURNSTILE_SLEEP)

            setup_page(driver)

            print("\n" + "─"*55)
            print(f"  Pesquisa: {nome or '(sem nome)'}")
            print(f"  Resultados/pág: {RESULTS_PER_PAGE} (campo visível a vermelho).")
            print(f"  Delay entre páginas: {DELAY_MIN}–{DELAY_MAX}s aleatório.")
            print("  Preenche os filtros no browser, clica PESQUISAR,")
            print("  aguarda os resultados e prime ENTER aqui.")
            print("─"*55)
            input()
            time.sleep(1)

            try:
                driver.find_element(By.ID, "dadosCE")
            except NoSuchElementException:
                log.error("Tabela de resultados não encontrada. Pesquisa feita?")
                continue

            log.info("A extrair certificados …")
            certs = scrape_all(driver)

            def _save(c, n):
                if not c:
                    log.warning("Nenhum certificado extraído.")
                    return
                ts       = datetime.now().strftime("%Y%m%d_%H%M%S")
                suffix   = f"_{n}" if n else ""
                filename = f"SCE_{ts}{suffix}.xlsx"
                save_excel(c, filename)
                print(f"\n  ✅  {len(c)} certificado(s) → {filename}")

            _save(certs, nome_clean)

            if input("\n  🔄 Nova pesquisa? (s/N): ").strip().lower() != "s":
                break

    except KeyboardInterrupt:
        print("\n  ⏹  Interrompido pelo utilizador")
        if "certs" in vars() and certs:
            log.info(f"A guardar {len(certs)} certificados extraídos antes da interrupção …")
            ts       = datetime.now().strftime("%Y%m%d_%H%M%S")
            n        = nome_clean if "nome_clean" in vars() and nome_clean else "parcial"
            filename = f"SCE_{ts}_{n}.xlsx"
            save_excel(certs, filename)
            print(f"  💾  Guardado: {filename}")
    finally:
        try:
            driver.service.stop()
        except Exception:
            pass
        try:
            driver.quit()
        except Exception:
            pass
        os._exit(0)

if __name__ == "__main__":
    main()
