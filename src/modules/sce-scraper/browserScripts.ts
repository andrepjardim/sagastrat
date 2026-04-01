/**
 * JavaScript strings injected into the SCE browser WebviewWindow.
 * Uses String.raw to avoid TypeScript escape processing — regex literals in
 * the injected JS are passed as-is to the webview's JS engine.
 */

// Injected once into the SCE browser window when results are ready.
// Calls window.__MIPA_REPORT__('sce-page-data', { certs, totalPages, firstId })
export const SCRAPE_JS = String.raw`
(function () {
  function imgSrcToClasse(src) {
    var f = src.split('/').pop().toUpperCase();
    if (f.indexOf('AMAIS') >= 0 || f.indexOf('A+') >= 0) return 'A+';
    var cls = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    for (var i = 0; i < cls.length; i++) {
      if (new RegExp('^' + cls[i] + '[_.]').test(f)) return cls[i];
    }
    return 'N/D';
  }

  function labelNextText(container, re) {
    var labels = container.querySelectorAll('label');
    for (var i = 0; i < labels.length; i++) {
      if (re.test(labels[i].textContent || '')) {
        var parent = labels[i].parentElement;
        var nodes = parent ? parent.childNodes : [];
        var found = false;
        for (var j = 0; j < nodes.length; j++) {
          if (nodes[j] === labels[i]) { found = true; continue; }
          if (found) {
            var t = (nodes[j].textContent || '').trim();
            if (t) return t;
          }
        }
      }
    }
    return 'N/D';
  }

  function walkText(container, re, cb) {
    var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      if (re.test(node.textContent || '')) { cb(node.parentElement); return; }
    }
  }

  function parseDiv(div) {
    var cert = {
      certificate_number: 'N/D', energy_class: 'N/D', document_type: 'N/D',
      address: 'N/D', locality: 'N/D', parish_name: 'N/D', municipality: 'N/D',
      issue_date: 'N/D', validity_date: 'N/D', expert_number: 'N/D',
      conservatory: 'N/D', property_number: 'N/D', matricial_article: 'N/D',
      fraction: 'N/D', cert_status: 'N/D',
    };

    // Certificate number: label "DOCUMENTO N" → next <strong>
    var labels = div.querySelectorAll('label');
    for (var i = 0; i < labels.length; i++) {
      if (/DOCUMENTO\s*N/i.test(labels[i].textContent || '')) {
        var p = labels[i].closest('p,div,span,td') || labels[i].parentElement;
        var s = p ? p.querySelector('strong') : null;
        if (s) { cert.certificate_number = s.textContent.trim(); break; }
      }
    }
    if (cert.certificate_number === 'N/D' && div.id && div.id.indexOf('div_') === 0) {
      cert.certificate_number = div.id.slice(4);
    }

    // Energy class from img src
    var img = div.querySelector('img[src*="classesEnergeticas"]');
    if (img) cert.energy_class = imgSrcToClasse(img.src);

    // Text fields via label sibling scan
    cert.document_type = labelNextText(div, /TIPO DE DOCUMENTO/i);
    cert.address       = labelNextText(div, /MORADA/i);
    cert.locality      = labelNextText(div, /LOCALIDADE/i);
    cert.parish_name   = labelNextText(div, /FREGUESIA/i);
    cert.municipality  = labelNextText(div, /CONCELHO/i);
    cert.issue_date    = labelNextText(div, /DATA DE EMISS/i);
    cert.validity_date = labelNextText(div, /DATA DE VALID/i);
    cert.expert_number = labelNextText(div, /PERITO QUALIFICADO/i);

    // Conservatória / Sob o Nº
    walkText(div, /Im[oó]vel descrito/i, function (parent) {
      var ss = parent.querySelectorAll('strong');
      if (ss[0]) cert.conservatory   = ss[0].textContent.trim();
      if (ss[1]) cert.property_number = ss[1].textContent.trim();
    });

    // Art. Matricial / Fracção
    walkText(div, /Art\.\s*matricial/i, function (parent) {
      var ss = parent.querySelectorAll('strong');
      if (ss[0]) cert.matricial_article = ss[0].textContent.trim();
      if (ss[1]) cert.fraction          = ss[1].textContent.trim();
    });

    return cert;
  }

  function scrapeCurrentPage() {
    var estadoMap = {};
    var table = document.getElementById('dadosCE');
    if (table) {
      var rows = table.querySelectorAll('tr');
      for (var i = 1; i < rows.length; i++) {
        var tds = rows[i].querySelectorAll('td');
        if (tds.length >= 6) {
          var lnk = tds[0].querySelector('a');
          var num = lnk ? lnk.textContent.trim() : '';
          if (num) estadoMap[num] = tds[5].textContent.trim();
        }
      }
    }
    var divs = document.querySelectorAll('div[id^="div_SCE"]');
    var certs = [];
    for (var i = 0; i < divs.length; i++) {
      try {
        var cert = parseDiv(divs[i]);
        cert.cert_status = estadoMap[cert.certificate_number] || 'N/D';
        certs.push(cert);
      } catch (e) { /* skip malformed div */ }
    }
    return certs;
  }

  function getTotalPages() {
    var btn = document.querySelector('input[name="navVoltaTudo"][value=">>"]');
    if (btn) {
      var m = /paginateSubmit\((\d+)\)/.exec(btn.getAttribute('onclick') || '');
      if (m) return parseInt(m[1], 10);
    }
    var btns = document.querySelectorAll('input[name="bt_navegacao"]');
    var max = 1;
    for (var i = 0; i < btns.length; i++) {
      var v = parseInt(btns[i].value, 10);
      if (!isNaN(v) && String(v) === btns[i].value) max = Math.max(max, v);
    }
    return max;
  }

  function getFirstCertId() {
    var first = document.querySelector('div[id^="div_SCE"]');
    return first ? first.id : '';
  }

  try {
    var certs      = scrapeCurrentPage();
    var totalPages = getTotalPages();
    var firstId    = getFirstCertId();
    window.__MIPA_REPORT__('sce-page-data', { certs: certs, totalPages: totalPages, firstId: firstId });
  } catch (e) {
    window.__MIPA_REPORT__('sce-page-error', { message: String(e) });
  }
})();
`;

/**
 * Returns JS that clicks page `page` in the SCE window and polls for the
 * content to change (first div[id^="div_SCE"] id differs from prevFirstId).
 * Reports 'sce-page-ready' | 'sce-page-timeout' | 'sce-page-error'.
 */
export function makeClickPageJS(prevFirstId: string, page: number): string {
  const safeId = JSON.stringify(prevFirstId);
  const safePage = String(page);
  return `(function () {
  var prevId = ${safeId};
  var btn = document.querySelector('input[name="bt_navegacao"][value="${safePage}"]');
  if (!btn) btn = document.querySelector('input[name="bt_navegacao"][value=">"]');
  if (!btn) {
    window.__MIPA_REPORT__('sce-page-error', { message: 'Botão página ${safePage} não encontrado' });
    return;
  }
  btn.scrollIntoView({ block: 'center' });
  btn.click();
  var deadline = Date.now() + 20000;
  var poll = setInterval(function () {
    var first = document.querySelector('div[id^="div_SCE"]');
    var currId = first ? first.id : '';
    if (currId !== prevId) {
      clearInterval(poll);
      window.__MIPA_REPORT__('sce-page-ready', { firstId: currId });
    } else if (Date.now() > deadline) {
      clearInterval(poll);
      window.__MIPA_REPORT__('sce-page-timeout', { message: 'Timeout página ${safePage}' });
    }
  }, 500);
})();`;
}
