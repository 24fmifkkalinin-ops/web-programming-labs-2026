const STORAGE = {
  books: "chytalnya-lr2-books",
  favorites: "chytalnya-lr2-favorites",
  settings: "chytalnya-lr2-settings",
  query: "chytalnya-lr2-api-query"
};
const palette = [
  ["#d9c89a", "#61543c", "✦"], ["#bf7254", "#fff0d9", "◒"],
  ["#d9a96f", "#68482e", "☼"], ["#9aa99a", "#334a40", "❋"]
];
let books = [];
let favorites = readStorage(STORAGE.favorites, []);
let apiBooks = [];
let apiQuery = readStorage(STORAGE.query, "");
let localQuery = "";
let activeGenre = "all";
let sortMode = "default";
let requestController = null;

const $ = selector => document.querySelector(selector);
const bookList = $("#book-list");
const apiResults = $("#api-results");
const favoriteList = $("#favorite-list");
const form = $("#book-form");
const message = $("#form-message");
const titleInput = $("#book-title");
const authorInput = $("#book-author");
const genreInput = $("#book-genre");
const yearInput = $("#book-year");
const idInput = $("#book-id");
const searchInput = $("#search-input");
const genreFilter = $("#genre-filter");
const sortFilter = $("#sort-filter");

// Читає JSON зі сховища та повертає резервне значення за помилки.
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.warn(`Не вдалося прочитати ${key} з localStorage`, error);
    return fallback;
  }
}
function saveStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (error) { console.warn(`Не вдалося зберегти ${key} у localStorage`, error); }
}
function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined && text !== null) item.textContent = text;
  return item;
}
function favoriteKey(book) { return String(book.key || `local:${book.id}`); }
function isFavorite(book) { return favorites.some(item => favoriteKey(item) === favoriteKey(book)); }
function toggleFavorite(book) {
  const key = favoriteKey(book);
  if (isFavorite(book)) favorites = favorites.filter(item => favoriteKey(item) !== key);
  else favorites = [{ ...book, favoriteKey: key }, ...favorites];
  saveStorage(STORAGE.favorites, favorites);
  renderAll();
}
function normalizeBook(book) {
  const colorIndex = Math.abs(Number(book.id) || String(book.title).length) % palette.length;
  const [color, ink, symbol] = palette[colorIndex];
  return { ...book, genre: book.genre || "Книга", color: book.color || color, ink: book.ink || ink, symbol: book.symbol || symbol, source: book.source || "local" };
}
function getVisibleBooks() {
  const q = localQuery.trim().toLocaleLowerCase("uk");
  let visible = books.filter(book => {
    const text = `${book.title} ${book.author} ${book.genre}`.toLocaleLowerCase("uk");
    return (!q || text.includes(q)) && (activeGenre === "all" || book.genre === activeGenre);
  });
  if (sortMode === "title") visible.sort((a, b) => a.title.localeCompare(b.title, "uk"));
  if (sortMode === "year-desc") visible.sort((a, b) => Number(b.year) - Number(a.year));
  if (sortMode === "year-asc") visible.sort((a, b) => Number(a.year) - Number(b.year));
  return visible;
}
function renderGenres() {
  const genres = [...new Set(books.map(book => book.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uk"));
  genreFilter.replaceChildren(new Option("Усі жанри", "all"));
  genres.forEach(genre => genreFilter.add(new Option(genre, genre)));
  genreFilter.value = genres.includes(activeGenre) ? activeGenre : "all";
  activeGenre = genreFilter.value;
}
function createBookCard(book, { showEdit = false, showDelete = false, allowFavorite = true } = {}) {
  const card = node("article", "book-card");
  const cover = node("div", "cover");
  cover.style.setProperty("--cover-bg", book.color || palette[0][0]);
  cover.style.setProperty("--cover-shape", book.ink || palette[0][1]);
  cover.style.setProperty("--cover-ink", book.ink || palette[0][1]);
  cover.append(node("span", "cover-spine"));
  if (book.coverUrl) {
    const image = node("img", "cover-image"); image.src = book.coverUrl; image.alt = `Обкладинка книги «${book.title}»`; image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true }); cover.append(image);
  }
  cover.append(node("span", "cover-symbol", book.symbol || "✧"));
  const coverLabel = node("span", "cover-label", book.title);
  coverLabel.append(node("small", "", book.author)); cover.append(coverLabel);
  const body = node("div", "card-body");
  const meta = node("div", "card-meta");
  meta.append(node("span", "genre-tag", book.genre || "Open Library"));
  meta.append(node("span", "book-year", book.year || "рік невідомий"));
  body.append(meta, node("h3", "book-title", book.title), node("p", "book-author", book.author || "Автор невідомий"));
  const actions = node("div", "card-actions");
  if (allowFavorite) {
    const favorite = node("button", `card-action favorite-action${isFavorite(book) ? " is-saved" : ""}`, isFavorite(book) ? "♥  В обраному" : "♡  В обране");
    favorite.type = "button"; favorite.setAttribute("aria-pressed", String(isFavorite(book)));
    favorite.addEventListener("click", () => toggleFavorite(book)); actions.append(favorite);
  }
  if (showEdit) {
    const edit = node("button", "card-action", "✎  Редагувати"); edit.type = "button"; edit.addEventListener("click", () => beginEdit(book.id)); actions.append(edit);
  }
  if (showDelete) {
    const remove = node("button", "card-action delete", "Видалити ×"); remove.type = "button";
    remove.setAttribute("aria-label", `Видалити книгу «${book.title}»`); remove.addEventListener("click", () => deleteBook(book.id)); actions.append(remove);
  }
  if (book.key && !showEdit && !showDelete) {
    const link = node("a", "card-action book-link", "Деталі ↗"); link.href = `https://openlibrary.org${book.key}`; link.target = "_blank"; link.rel = "noopener noreferrer"; actions.append(link);
  }
  body.append(actions); card.append(cover, body); return card;
}
function renderBooks() {
  renderGenres();
  const visible = getVisibleBooks();
  bookList.replaceChildren(...visible.map(book => createBookCard(book, { showEdit: true, showDelete: true })));
  $("#empty-state").hidden = visible.length > 0;
  $("#result-count").textContent = `${visible.length} з ${books.length} книг`;
  $("#nav-count").textContent = String(books.length).padStart(2, "0");
}
function renderApiBooks() {
  apiResults.replaceChildren(...apiBooks.map(book => createBookCard(book)));
}
function renderFavorites() {
  favoriteList.replaceChildren(...favorites.map(book => createBookCard(book, { allowFavorite: true })));
  $("#favorites-empty").hidden = favorites.length > 0;
  $("#favorites-summary").textContent = `${favorites.length} збережено`;
  $("#favorite-count").textContent = String(favorites.length).padStart(2, "0");
}
function renderAll() { renderBooks(); renderApiBooks(); renderFavorites(); }
function setApiStatus(kind, text, retry = false) {
  const status = $("#api-status"); status.dataset.state = kind;
  $("#api-status-text").textContent = text;
  $("#retry-search").hidden = !retry;
}
function clearForm() {
  form.reset(); idInput.value = ""; message.textContent = "";
  $("#form-title").textContent = "Додайте нову книгу";
  $("#submit-button").innerHTML = 'Додати до колекції <span>↗</span>';
  $("#cancel-edit").hidden = true;
}
function beginEdit(id) {
  const book = books.find(item => item.id === id); if (!book) return;
  idInput.value = String(book.id); titleInput.value = book.title; authorInput.value = book.author; genreInput.value = book.genre; yearInput.value = String(book.year);
  message.textContent = "Змініть потрібні поля та збережіть книгу.";
  $("#form-title").textContent = "Редагування книги"; $("#submit-button").innerHTML = 'Зберегти зміни <span>↗</span>'; $("#cancel-edit").hidden = false;
  $("#add-book").scrollIntoView({ behavior: "smooth", block: "center" }); titleInput.focus({ preventScroll: true });
}
function deleteBook(id) {
  const removed = books.find(book => book.id === id);
  books = books.filter(book => book.id !== id); saveStorage(STORAGE.books, books);
  if (removed && isFavorite(removed)) { favorites = favorites.filter(book => favoriteKey(book) !== favoriteKey(removed)); saveStorage(STORAGE.favorites, favorites); }
  if (Number(idInput.value) === id) clearForm(); renderAll();
}
form.addEventListener("submit", event => {
  event.preventDefault();
  const title = titleInput.value.trim(), author = authorInput.value.trim(), genre = genreInput.value.trim(), year = Number(yearInput.value);
  const currentYear = new Date().getFullYear();
  if (!title || !author || !genre || !yearInput.value) { message.textContent = "Заповніть усі поля, щоб додати книгу."; return; }
  if (!Number.isInteger(year) || year < 1450 || year > currentYear) { message.textContent = `Укажіть рік від 1450 до ${currentYear}.`; yearInput.focus(); return; }
  const editingId = Number(idInput.value);
  if (editingId) { const i = books.findIndex(book => book.id === editingId); if (i >= 0) books[i] = { ...books[i], title, author, genre, year }; }
  else books.unshift(normalizeBook({ id: Date.now(), title, author, genre, year }));
  saveStorage(STORAGE.books, books); clearForm(); renderAll();
});
// Завантажує записи Open Library та оновлює індикатор стану запиту.
async function searchOpenLibrary(query = $("#api-search-input").value) {
  const clean = query.trim();
  if (!clean) { setApiStatus("idle", "Введіть назву книги або автора для пошуку."); $("#api-search-input").focus(); return; }
  apiQuery = clean; saveStorage(STORAGE.query, apiQuery); $("#api-search-input").value = clean;
  if (requestController) requestController.abort();
  requestController = new AbortController(); apiBooks = []; renderApiBooks(); setApiStatus("loading", "Завантаження…");
  const params = new URLSearchParams({ q: clean, fields: "key,title,author_name,first_publish_year,cover_i,edition_count", limit: "12" });
  try {
    const response = await fetch(`https://openlibrary.org/search.json?${params}`, { method: "GET", headers: { Accept: "application/json" }, signal: requestController.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    apiBooks = (Array.isArray(data.docs) ? data.docs : []).filter(item => item.title).map((item, index) => {
      const [color, ink, symbol] = palette[index % palette.length];
      return { id: `api-${item.key || index}`, key: item.key, source: "openlibrary", title: item.title,
        author: Array.isArray(item.author_name) ? item.author_name.slice(0, 2).join(", ") : "Автор невідомий",
        year: item.first_publish_year || "", genre: "Open Library", editionCount: item.edition_count || 0,
        coverUrl: item.cover_i ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg` : "", color, ink, symbol };
    });
    renderApiBooks();
    setApiStatus(apiBooks.length ? "success" : "empty", apiBooks.length ? `Знайдено ${data.numFound ?? apiBooks.length} записів. Показано перші ${apiBooks.length}.` : "Даних не знайдено.");
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Помилка Open Library API:", error); apiBooks = []; renderApiBooks(); setApiStatus("error", "Не вдалося завантажити дані. Перевірте з’єднання та повторіть запит.", true);
  }
}
$("#api-search-form").addEventListener("submit", event => { event.preventDefault(); searchOpenLibrary(); });
$("#retry-search").addEventListener("click", () => searchOpenLibrary(apiQuery));
searchInput.addEventListener("input", event => { localQuery = event.target.value; saveStorage("chytalnya-lr2-local-query", localQuery); renderBooks(); });
genreFilter.addEventListener("change", event => { activeGenre = event.target.value; saveSettings(); renderBooks(); });
sortFilter.addEventListener("change", event => { sortMode = event.target.value; saveSettings(); renderBooks(); });
function saveSettings() { saveStorage(STORAGE.settings, { theme: document.body.classList.contains("dark") ? "dark" : "light", sort: sortMode, genre: activeGenre }); }
$("#cancel-edit").addEventListener("click", clearForm);
$("#reset-search").addEventListener("click", () => { searchInput.value = ""; localQuery = ""; activeGenre = "all"; renderBooks(); saveStorage("chytalnya-lr2-local-query", ""); });
$("#open-form").addEventListener("click", () => { $("#add-book").scrollIntoView({ behavior: "smooth", block: "center" }); titleInput.focus({ preventScroll: true }); });
$("#theme-toggle").addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark"); $("#theme-label").textContent = isDark ? "Світла тема" : "Темна тема"; $("#theme-icon").textContent = isDark ? "☀" : "☾";
  $("#theme-toggle").setAttribute("aria-label", isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему"); saveSettings();
});
document.addEventListener("keydown", event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchInput.focus(); } });
$("#today-label").textContent = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

async function initialize() {
  const settings = readStorage(STORAGE.settings, {}); sortMode = settings.sort || "default"; activeGenre = settings.genre || "all";
  if (settings.theme === "dark") { document.body.classList.add("dark"); $("#theme-label").textContent = "Світла тема"; $("#theme-icon").textContent = "☀"; }
  sortFilter.value = sortMode; localQuery = readStorage("chytalnya-lr2-local-query", ""); searchInput.value = localQuery;
  try {
    const response = await fetch("data.json", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const localData = await response.json();
    if (!Array.isArray(localData)) throw new Error("data.json має містити масив книг");
    const savedBooks = readStorage(STORAGE.books, null);
    books = (Array.isArray(savedBooks) ? savedBooks : localData).map(normalizeBook);
    renderAll();
  } catch (error) {
    console.error("Не вдалося завантажити data.json:", error); books = [];
    renderAll(); $("#empty-state").hidden = false; $("#empty-state h3").textContent = "Не вдалося завантажити локальні дані";
  }
  $("#api-search-input").value = apiQuery;
  if (apiQuery) searchOpenLibrary(apiQuery);
}
initialize();
