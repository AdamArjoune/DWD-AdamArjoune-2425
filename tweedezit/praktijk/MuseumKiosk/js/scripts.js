// ===========================================
// Museum Kiosk – scripts.js
// 1) Thema wisselen + bewaren
// 2) Tickets bedienen (inc/dec/reset + validatie)
// 3) Prijs en totalen (prijs uit HTML, lijnprijs & totalen)
// 4) Naam verplicht + "Bevestig" enablen wanneer (naam && totalQty>0)
// 5) Modal openen/sluiten + totaalprijs tonen + ESC
// 6) Opmerking + teller (max 120, live bijwerken)
// 7) Alles resetten (tickets, naam, opmerking, samenvatting, thema)
// ===========================================

// -------------------------------------------
// 1) DOM-shortcuts en constants
// -------------------------------------------
const STORAGE_KEY_THEME = 'mk.theme';
const body = document.body;

// Thema
const btnTheme = document.querySelector('.theme-toggle');

// Tickets
const ticketList = document.querySelector('.ticket-list');

// Samenvatting (rechts)
const elTotalQty = document.querySelector('.total-qty');
const elTotalPrice = document.querySelector('.total-price');
const elLastOrder = document.querySelector('.last-order');

// Naam + bevestigen
const inpName = document.querySelector('#name');
const btnConfirm = document.querySelector('.confirm');
const btnClearAll = document.querySelector('.clear-all');

// Modal
const modal = document.querySelector('.modal');
const modalSummary = document.querySelector('.modal-summary');
const modalCloseBtns = document.querySelectorAll('.modal-close');
const btnModalConfirm = document.querySelector('.modal-confirm'); // (voor latere stappen)
let escHandlerBound = null;

// Opmerking + teller (in modal)
const txtNote = document.querySelector('.note');
const elNoteCount = document.querySelector('.note-count');
const NOTE_MAX = 120; // defensief (staat ook als maxlength)

// -------------------------------------------
// 2) Thema-functies
// -------------------------------------------

/**
 * Past het thema toe door class 'theme--dark' te togglen op <body>.
 * @param {'light'|'dark'} mode
 */
function applyTheme(mode) {
  body.classList.toggle('theme--dark', mode === 'dark');

  if (btnTheme) {
    btnTheme.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
    btnTheme.title = mode === 'dark' ? 'Schakel naar licht thema' : 'Schakel naar donker thema';
  }
}

/** Init thema bij paginalaad */
(function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEY_THEME);
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved);
  } else {
    applyTheme('light');
  }
})();

/** Klikhandler voor de themaknop */
function handleThemeToggle() {
  const isDark = body.classList.contains('theme--dark');
  const next = isDark ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem(STORAGE_KEY_THEME, next);
}

// -------------------------------------------
// 3) Ticket-hulpfuncties (functionaliteit 2)
// -------------------------------------------

/**
 * Vindt de <li class="ticket"> rij en het bijhorende <input class="qty">.
 * @param {HTMLElement} el
 * @returns {{row: HTMLElement, input: HTMLInputElement}|null}
 */
function getTicketRowAndInput(el) {
  const row = el.closest('.ticket');
  if (!row) return null;
  const input = row.querySelector('.qty');
  if (!input) return null;
  return { row, input };
}

/**
 * Leest geldige qty (integer >= 0) uit een input.
 * @param {HTMLInputElement} input
 * @returns {number}
 */
function readValidQty(input) {
  const raw = parseInt(input.value, 10);
  if (Number.isNaN(raw)) return 0;
  if (raw < 0) return 0;
  return Math.floor(raw);
}

/**
 * Schrijft qty veilig terug in de input (integer >= 0).
 * @param {HTMLInputElement} input
 * @param {number} qty
 */
function writeQty(input, qty) {
  const safe = Math.max(0, Math.floor(qty));
  input.value = String(safe);
}

/** +1 */
function incrementQty(input) {
  const current = readValidQty(input);
  writeQty(input, current + 1);
}

/** -1 (min 0) */
function decrementQty(input) {
  const current = readValidQty(input);
  writeQty(input, Math.max(0, current - 1));
}

/** reset naar 0 */
function resetQty(input) {
  writeQty(input, 0);
}

// -------------------------------------------
// 4) Prijs & totalen (functionaliteit 3)
// -------------------------------------------

/**
 * Haalt de eenheidsprijs uit de tekst in .ticket__price (bv. "€ 12").
 * Ondersteunt "." en ",".
 * @param {HTMLElement} priceEl
 * @returns {number}
 */
function parseUnitPrice(priceEl) {
  const txt = (priceEl?.textContent || '').trim();
  let numStr = txt.replace(/[^\d.,-]/g, '');
  // verwijder duizendpunten en vervang komma door punt
  numStr = numStr.replace(/\./g, '').replace(',', '.');
  const val = parseFloat(numStr);
  return Number.isNaN(val) ? 0 : val;
}

/** Format naar Euro (nl-BE) */
function formatEuro(value) {
  try {
    return new Intl.NumberFormat('nl-BE', {
      style: 'currency',
      currency: 'EUR'
    }).format(value);
  } catch {
    return '€ ' + value.toFixed(2).replace('.', ',');
  }
}

/**
 * Berekent:
 * - lijnprijzen
 * - totaal aantal tickets
 * - totale prijs
 * Toont totalen rechts én geeft ze terug.
 * @returns {{ totalQty: number, totalPrice: number }}
 */
function recalcTotals() {
  const rows = document.querySelectorAll('.ticket');
  let totalQty = 0;
  let totalPrice = 0;

  rows.forEach(row => {
    const input = row.querySelector('.qty');
    const priceEl = row.querySelector('.ticket__price');
    if (!input || !priceEl) return;

    const qty = readValidQty(input);
    const unit = parseUnitPrice(priceEl);
    const line = unit * qty;

    totalQty += qty;
    totalPrice += line;
  });

  if (elTotalQty) elTotalQty.textContent = String(totalQty);
  if (elTotalPrice) elTotalPrice.textContent = formatEuro(totalPrice);

  return { totalQty, totalPrice };
}

// -------------------------------------------
// 5) Naam + Bevestig knop (functionaliteit 4)
// -------------------------------------------

/** Is de naam geldig ingevuld (niet leeg na trim)? */
function hasValidName() {
  if (!inpName) return false;
  return inpName.value.trim().length > 0;
}

/**
 * Update de "Bevestig" knop:
 * - enabled als (naam ingevuld && totalQty > 0)
 * - anders disabled
 * Roept intern recalcTotals() op om altijd up-to-date totalen te hebben.
 */
function updateConfirmState() {
  const { totalQty } = recalcTotals();
  const ok = hasValidName() && totalQty > 0;
  if (btnConfirm) btnConfirm.disabled = !ok;
}

// -------------------------------------------
// 6) Modal open/dicht + inhoud (functionaliteit 5)
// -------------------------------------------

/** Vul de modal-samenvatting: toon minimaal de totaalprijs (en totaal tickets) */
function renderModalSummary() {
  const { totalQty, totalPrice } = recalcTotals();
  if (!modalSummary) return;

  modalSummary.innerHTML = `
    <p><strong>Naam:</strong> ${inpName ? inpName.value.trim() : ''}</p>
    <p><strong>Totaal tickets:</strong> ${totalQty}</p>
    <p><strong>Totaal prijs:</strong> ${formatEuro(totalPrice)}</p>
  `;
}

/** Open modal: class 'hidden' verwijderen en ESC-listener activeren + noteteller bijwerken */
function openModal() {
  if (!modal) return;
  renderModalSummary();
  modal.classList.remove('hidden');

  // Zorg dat de teller juist staat wanneer de modal opent
  updateNoteCounter();

  // ESC-toets om te sluiten
  escHandlerBound = function onEsc(e) {
    if (e.key === 'Escape' || e.key === 'Esc') {
      closeModal();
    }
  };
  document.addEventListener('keydown', escHandlerBound, { passive: true });
}

/** Sluit modal: class 'hidden' toevoegen en ESC-listener verwijderen */
function closeModal() {
  if (!modal) return;
  modal.classList.add('hidden');

  if (escHandlerBound) {
    document.removeEventListener('keydown', escHandlerBound);
    escHandlerBound = null;
  }
}

// -------------------------------------------
// 7) Opmerking + teller (functionaliteit 6)
// -------------------------------------------

/**
 * Houdt de opmerking binnen de limiet en werkt de teller bij.
 * - trimt naar max 120 tekens (defensief, naast HTML maxlength)
 * - toont live het aantal ingevoerde tekens
 */
function updateNoteCounter() {
  if (!txtNote || !elNoteCount) return;

  // Defensief: hard trimmen indien overschrijding
  if (txtNote.value.length > NOTE_MAX) {
    txtNote.value = txtNote.value.slice(0, NOTE_MAX);
  }

  elNoteCount.textContent = String(txtNote.value.length);
}

// -------------------------------------------
// 8) Alles resetten (functionaliteit 7)
// -------------------------------------------

/**
 * Zet alle tickets op 0, wist naam en opmerking,
 * leegt samenvatting, zet thema terug naar licht,
 * sluit modal en zet knoppen/tellers correct.
 */
function handleClearAll() {
  // 1) Tickets -> 0
  document.querySelectorAll('.ticket .qty').forEach(inp => {
    writeQty(inp, 0);
  });

  // 2) Naam & opmerking leegmaken
  if (inpName) inpName.value = '';
  if (txtNote) {
    txtNote.value = '';
    updateNoteCounter();
  }

  // 3) Samenvatting rechts resetten + "Laatste bestelling" leeg
  if (elTotalQty) elTotalQty.textContent = '0';
  if (elTotalPrice) elTotalPrice.textContent = formatEuro(0);
  if (elLastOrder) elLastOrder.textContent = '—';

  // 4) Modal samenvatting leegmaken (en modal sluiten indien open)
  if (modalSummary) modalSummary.innerHTML = '';
  if (modal && !modal.classList.contains('hidden')) {
    closeModal();
  }

  // 5) Thema reset naar licht en bewaren
  applyTheme('light');
  localStorage.setItem(STORAGE_KEY_THEME, 'light');

  // 6) Confirm-knop updaten (disabled worden)
  updateConfirmState();
}

// -------------------------------------------
// 9) Event handlers
// -------------------------------------------

/** Thema-toggle */
if (btnTheme) {
  btnTheme.addEventListener('click', handleThemeToggle);
}

/**
 * Eén click handler op de volledige ticketlijst (event delegation):
 * - .inc => +1
 * - .dec => -1 (min 0)
 * - .reset => 0
 * + na elke actie: totalen herberekenen + confirm-state updaten
 */
if (ticketList) {
  ticketList.addEventListener('click', function handleTicketClick(e) {
    const target = e.target;
    const btn = target.closest('.inc, .dec, .reset');
    if (!btn || !ticketList.contains(btn)) return;

    const data = getTicketRowAndInput(btn);
    if (!data) return;

    const { input } = data;

    if (btn.classList.contains('inc')) {
      incrementQty(input);
    } else if (btn.classList.contains('dec')) {
      decrementQty(input);
    } else if (btn.classList.contains('reset')) {
      resetQty(input);
    }

    // Totaal + confirm-state updaten
    updateConfirmState();
  });

  /**
   * Validatie bij typen van aantallen.
   * - corrigeert ongeldige invoer
   * - herberekent totalen
   * - enablen/disable van "Bevestig"
   */
  ticketList.addEventListener('input', function handleQtyTyping(e) {
    const el = e.target;
    if (!el.matches('.qty')) return;

    const input = /** @type {HTMLInputElement} */ (el);
    const valid = readValidQty(input);
    writeQty(input, valid);

    updateConfirmState();
  });
}

/** Naam-veld: bij elke input confirm-state updaten */
if (inpName) {
  inpName.addEventListener('input', updateConfirmState);
}

/** Bevestig-knop: modal openen (alleen als enabled) */
if (btnConfirm) {
  btnConfirm.addEventListener('click', function () {
    if (btnConfirm.disabled) return; // extra bescherming
    openModal();
  });
}

/** Modal sluiten via X-knop, backdrop of Annuleren-knop (alle hebben class 'modal-close') */
modalCloseBtns.forEach(btn => {
  btn.addEventListener('click', closeModal);
});

/** Opmerking: live teller + harde limiet */
if (txtNote) {
  txtNote.setAttribute('maxlength', String(NOTE_MAX));
  txtNote.addEventListener('input', updateNoteCounter);
}

/** Alles resetten knop */
if (btnClearAll) {
  btnClearAll.addEventListener('click', handleClearAll);
}

// -------------------------------------------
// 10) Init – beginstatus bij paginalaad
// -------------------------------------------
updateConfirmState();   // berekent totalen + zet correcte disabled-staat
updateNoteCounter();    // zet teller op 0/actuele waarde bij start

// ===========================================
// Einde scripts.js
// ===========================================
