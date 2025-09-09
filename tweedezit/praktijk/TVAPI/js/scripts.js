// ===========================================
// TV Show Search – scripts.js
// 1) Zoeken met fetch() + loggen in console
// 2) Resultaten tonen (titel, jaar of "–", afbeelding)
// 3) Fouthandeling ("Geen resultaten gevonden", "Netwerkfout")
// ===========================================

// 1) DOM-shortcuts
const form = document.querySelector('#search-form');
const inpQuery = document.querySelector('#query');
const list = document.querySelector('#results');

// 2) Constants
const API_ROOT = 'https://api.tvmaze.com';

// 3) Hulpfuncties

/**
 * Haalt het jaar uit een ISO-datumstring "YYYY-MM-DD".
 * Geeft "–" terug als onbekend.
 * @param {string|null|undefined} iso
 * @returns {string}
 */
function yearFromISO(iso) {
  if (!iso || typeof iso !== 'string' || iso.length < 4) return '–';
  return iso.slice(0, 4);
}

/**
 * Bouwt 1 resultaat-item (LI) voor een show.
 * - Titel
 * - Jaartal (premiered) of "–"
 * - Afbeelding (indien aanwezig)
 * @param {Object} show
 * @returns {string} HTML-string voor <li>
 */
function renderItem(show) {
  const title = show?.name || 'Onbekende titel';
  const year = yearFromISO(show?.premiered);
  const img = show?.image && (show.image.medium || show.image.original);

  return `
    <li>
      ${img ? `<img src="${img}" alt="Poster van ${title}">` : `<img src="" alt="" style="display:none">`}
      <div>
        <div><strong>${title}</strong></div>
        <div>${year}</div>
      </div>
    </li>
  `;
}

/**
 * Toont alle resultaten in de UL.
 * @param {Array<{score:number, show:Object}>} data
 */
function renderResults(data) {
  if (!Array.isArray(data) || data.length === 0) {
    list.innerHTML = `<li>Geen resultaten gevonden.</li>`;
    return;
  }

  const html = data.map(entry => renderItem(entry.show)).join('');
  list.innerHTML = html;
}

/** Toont een foutboodschap */
function showError(msg) {
  list.innerHTML = `<li>${msg}</li>`;
}

// 4) Fetch-functie

/**
 * Doet een fetch naar TVmaze met de ingevoerde query.
 * - Logt het volledige resultaat in de console
 * - Retourneert [] bij probleem
 * @param {string} query
 * @returns {Promise<Array<{score:number, show:Object}>>}
 */
async function searchShows(query) {
  const q = query.trim();
  if (q.length === 0) {
    showError('Geen resultaten gevonden');
    return [];
  }

  try {
    const url = `${API_ROOT}/search/shows?q=${encodeURIComponent(q)}`;
    const res = await fetch(url);
    if (!res.ok) {
      showError('Netwerkfout');
      return [];
    }
    const data = await res.json();
    console.log('✅ Resultaten van API:', data);
    return data;
  } catch (err) {
    showError('Netwerkfout');
    console.log('❌ Netwerkfout:', err);
    return [];
  }
}

// 5) Event handlers

// Submit van het formulier → zoeken + tonen
if (form) {
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const data = await searchShows(inpQuery ? inpQuery.value : '');
    renderResults(data);
  });
}

// ===========================================
// Einde scripts.js
// ===========================================
