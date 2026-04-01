use reqwest::header::{
    HeaderMap, HeaderValue, ACCEPT, ACCEPT_LANGUAGE, CONTENT_TYPE, USER_AGENT,
};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use tauri::{Emitter, Manager, State};
use tokio::sync::Mutex;

pub const SCE_URL: &str = "https://www.sce.pt/pesquisa-certificados/";
const NOMINATIM_URL: &str = "https://nominatim.openstreetmap.org/search";
const MIPA_USER_AGENT: &str = "MIPA/2.0 real-estate platform Madeira (contact@apjconsulting.pt)";
const BROWSER_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
     (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

// Persistent reqwest client with cookie store (one per app session).
pub struct SceClient(pub Mutex<reqwest::Client>);

impl SceClient {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .cookie_store(true)
            .gzip(true)
            .user_agent(BROWSER_USER_AGENT)
            .build()
            .expect("failed to build SCE reqwest client");
        SceClient(Mutex::new(client))
    }
}

// ── response types ────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SceResponse {
    pub html: String,
    pub status: u16,
    pub ok: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GeocodeResult {
    pub lat: f64,
    pub lng: f64,
    pub display_name: String,
}

// ── helpers ───────────────────────────────────────────────────────────────────

fn sce_headers() -> HeaderMap {
    let mut h = HeaderMap::new();
    h.insert(
        ACCEPT,
        HeaderValue::from_static(
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        ),
    );
    h.insert(
        ACCEPT_LANGUAGE,
        HeaderValue::from_static("pt-PT,pt;q=0.9,en;q=0.8"),
    );
    h.insert("Accept-Encoding", HeaderValue::from_static("gzip, deflate"));
    h.insert("Connection", HeaderValue::from_static("keep-alive"));
    h.insert("Upgrade-Insecure-Requests", HeaderValue::from_static("1"));
    h
}

// ── tauri commands ────────────────────────────────────────────────────────────

/// GET the initial SCE search page.
/// Returns the raw HTML so the frontend can parse form fields and dropdowns.
#[tauri::command]
pub async fn sce_init(state: State<'_, SceClient>) -> Result<SceResponse, String> {
    let client = state.0.lock().await;
    let resp = client
        .get(SCE_URL)
        .headers(sce_headers())
        .send()
        .await
        .map_err(|e| format!("sce_init request failed: {e}"))?;

    let status = resp.status().as_u16();
    let html = resp
        .text()
        .await
        .map_err(|e| format!("sce_init read body: {e}"))?;

    Ok(SceResponse {
        ok: status < 400,
        status,
        html,
    })
}

/// POST to the SCE search page with arbitrary form parameters.
/// Used for the initial search submission and for all subsequent page navigation.
#[tauri::command]
pub async fn sce_post(
    state: State<'_, SceClient>,
    form_params: HashMap<String, String>,
) -> Result<SceResponse, String> {
    let client = state.0.lock().await;
    let mut headers = sce_headers();
    headers.insert(
        CONTENT_TYPE,
        HeaderValue::from_static("application/x-www-form-urlencoded"),
    );
    headers.insert("Origin", HeaderValue::from_static("https://www.sce.pt"));
    headers.insert(
        "Referer",
        HeaderValue::from_static(SCE_URL),
    );

    let resp = client
        .post(SCE_URL)
        .headers(headers)
        .form(&form_params)
        .send()
        .await
        .map_err(|e| format!("sce_post request failed: {e}"))?;

    let status = resp.status().as_u16();
    let html = resp
        .text()
        .await
        .map_err(|e| format!("sce_post read body: {e}"))?;

    Ok(SceResponse {
        ok: status < 400,
        status,
        html,
    })
}

/// Reset the SCE session (clears the cookie jar) so a fresh session can start.
#[tauri::command]
pub async fn sce_reset(state: State<'_, SceClient>) -> Result<(), String> {
    let mut client_guard = state.0.lock().await;
    *client_guard = reqwest::Client::builder()
        .cookie_store(true)
        .gzip(true)
        .user_agent(BROWSER_USER_AGENT)
        .build()
        .map_err(|e| format!("failed to rebuild SCE client: {e}"))?;
    Ok(())
}

// ── Nominatim geocoding ───────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
struct NominatimItem {
    lat: String,
    lon: String,
    display_name: String,
}

// ── browser-based scraping (real WebView2/WKWebView, bypasses Cloudflare) ────

/// Open sce.pt in a real browser window.
/// The initialization script installs window.__MIPA_REPORT__ which sends data
/// back to the main window via the sce_receive_data command.
#[tauri::command]
pub fn sce_open_browser(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::{WebviewUrl, WebviewWindowBuilder};

    // Close any existing SCE browser window
    if let Some(w) = app.get_webview_window("sce-browser") {
        let _ = w.close();
        // Small yield to let the OS process the close before re-opening
        std::thread::sleep(std::time::Duration::from_millis(300));
    }

    // IPC bridge injected before sce.pt scripts — survives page navigations
    // because initialization_script runs on every page load in this window.
    let init_script = r#"
        window.__MIPA_REPORT__ = function (eventName, data) {
            try {
                var payload = typeof data === 'string' ? data : JSON.stringify(data);
                window.__TAURI_INTERNALS__.invoke('sce_receive_data', {
                    eventName: eventName,
                    payload: payload,
                }).catch(function (e) { console.warn('[MIPA] IPC error:', e); });
            } catch (e) { console.warn('[MIPA] report error:', e); }
        };
        console.log('[MIPA] bridge ready');
    "#;

    WebviewWindowBuilder::new(
        &app,
        "sce-browser",
        WebviewUrl::External(
            "https://www.sce.pt/pesquisa-certificados/"
                .parse()
                .map_err(|_| "URL SCE inválida".to_string())?,
        ),
    )
    .title("SCE — Certificados Energéticos")
    .inner_size(1200.0, 800.0)
    .initialization_script(init_script)
    .build()
    .map_err(|e| format!("Falha ao abrir janela SCE: {e}"))?;

    Ok(())
}

/// Close the SCE browser window (no-op if already closed).
#[tauri::command]
pub fn sce_close_browser(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("sce-browser") {
        let _ = w.close();
    }
}

/// Inject and execute arbitrary JavaScript in the SCE browser window.
/// Fire-and-forget from Rust — results come back via sce_receive_data.
#[tauri::command]
pub fn sce_inject(app: tauri::AppHandle, js: String) -> Result<(), String> {
    let window = app
        .get_webview_window("sce-browser")
        .ok_or_else(|| "Janela SCE não encontrada — chama sce_open_browser primeiro".to_string())?;
    window.eval(&js).map_err(|e| format!("eval falhou: {e}"))
}

/// Called by window.__MIPA_REPORT__ inside the SCE browser window.
/// Forwards the event to the main window so the frontend listen() can catch it.
#[tauri::command]
pub fn sce_receive_data(
    app: tauri::AppHandle,
    event_name: String,
    payload: String,
) -> Result<(), String> {
    // Broadcast to all windows — the main window's listen() will receive it.
    app.emit(&event_name, payload)
        .map_err(|e| format!("emit falhou: {e}"))
}

// ── Nominatim geocoding ───────────────────────────────────────────────────────

/// Geocode an address string via Nominatim (OpenStreetMap).
/// The frontend MUST enforce a 1 req/s delay between calls (Nominatim ToS).
#[tauri::command]
pub async fn nominatim_geocode(
    state: State<'_, SceClient>,
    query: String,
) -> Result<Option<GeocodeResult>, String> {
    let client = state.0.lock().await;
    let results: Vec<NominatimItem> = client
        .get(NOMINATIM_URL)
        .header(USER_AGENT, MIPA_USER_AGENT)
        .query(&[
            ("q", query.as_str()),
            ("format", "json"),
            ("limit", "1"),
            ("countrycodes", "pt"),
        ])
        .send()
        .await
        .map_err(|e| format!("nominatim request failed: {e}"))?
        .json()
        .await
        .map_err(|e| format!("nominatim parse json: {e}"))?;

    Ok(results.into_iter().next().map(|r| GeocodeResult {
        lat: r.lat.parse().unwrap_or(0.0),
        lng: r.lon.parse().unwrap_or(0.0),
        display_name: r.display_name,
    }))
}
