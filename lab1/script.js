const initialBooks = [
  { id: 1, title: "Маленький принц", author: "Антуан де Сент-Екзюпері", genre: "Класика", year: 1943, color: "#d9c89a", ink: "#61543c", symbol: "✦" },
  { id: 2, title: "Тигролови", author: "Іван Багряний", genre: "Пригоди", year: 1944, color: "#bf7254", ink: "#fff0d9", symbol: "◒" },
  { id: 3, title: "Дюна", author: "Френк Герберт", genre: "Фантастика", year: 1965, color: "#d9a96f", ink: "#68482e", symbol: "☼" },
  { id: 4, title: "Нормальні люди", author: "Саллі Руні", genre: "Роман", year: 2018, color: "#9aa99a", ink: "#334a40", symbol: "❋" }
];

let books = initialBooks.map(book => ({ ...book }));
let searchQuery = "";
let activeGenre = "all";

const bookList = document.getElementById("book-list");
const form = document.getElementById("book-form");
const message = document.getElementById("form-message");
const titleInput = document.getElementById("book-title");
const authorInput = document.getElementById("book-author");
const genreInput = document.getElementById("book-genre");
const yearInput = document.getElementById("book-year");
const idInput = document.getElementById("book-id");
const searchInput = document.getElementById("search-input");
const genreFilter = document.getElementById("genre-filter");
const emptyState = document.getElementById("empty-state");

// Створює DOM-елемент і безпечно додає до нього текст.
const makeElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function getVisibleBooks() {
  const query = searchQuery.trim().toLocaleLowerCase("uk");
  return books.filter(book => {
    const searchable = `${book.title} ${book.author} ${book.genre}`.toLocaleLowerCase("uk");
    return (!query || searchable.includes(query)) && (activeGenre === "all" || book.genre === activeGenre);
  });
}

function renderGenres() {
  const selected = activeGenre;
  const genres = [...new Set(books.map(book => book.genre))].sort((a, b) => a.localeCompare(b, "uk"));
  genreFilter.replaceChildren(new Option("Усі жанри", "all"));
  genres.forEach(genre => genreFilter.add(new Option(genre, genre)));
  genreFilter.value = genres.includes(selected) ? selected : "all";
  activeGenre = genreFilter.value;
}

function createCard(book) {
  const card = makeElement("article", "book-card");
  const cover = makeElement("div", "cover");
  cover.style.setProperty("--cover-bg", book.color || "#a9b39e");
  cover.style.setProperty("--cover-shape", book.ink || "#415545");
  cover.style.setProperty("--cover-ink", book.ink || "#415545");
  cover.append(makeElement("span", "cover-spine"));
  cover.append(makeElement("span", "cover-symbol", book.symbol || "✧"));
  const coverLabel = makeElement("span", "cover-label");
  coverLabel.append(document.createTextNode(book.title));
  coverLabel.append(makeElement("small", "", book.author));
  cover.append(coverLabel);

  const body = makeElement("div", "card-body");
  const meta = makeElement("div", "card-meta");
  meta.append(makeElement("span", "genre-tag", book.genre));
  meta.append(makeElement("span", "book-year", String(book.year)));
  body.append(meta, makeElement("h3", "book-title", book.title), makeElement("p", "book-author", book.author));
  const actions = makeElement("div", "card-actions");
  const edit = makeElement("button", "card-action", "✎  Редагувати");
  edit.type = "button";
  edit.addEventListener("click", () => beginEdit(book.id));
  const remove = makeElement("button", "card-action delete", "Видалити ×");
  remove.type = "button";
  remove.setAttribute("aria-label", `Видалити книгу «${book.title}»`);
  remove.addEventListener("click", () => deleteBook(book.id));
  actions.append(edit, remove);
  body.append(actions);
  card.append(cover, body);
  return card;
}

function renderBooks() {
  renderGenres();
  const visibleBooks = getVisibleBooks();
  bookList.replaceChildren(...visibleBooks.map(createCard));
  emptyState.hidden = visibleBooks.length > 0;
  document.getElementById("result-count").textContent = `${visibleBooks.length} з ${books.length} книг`;
  document.getElementById("nav-count").textContent = String(books.length).padStart(2, "0");
}

function clearForm() {
  form.reset();
  idInput.value = "";
  message.textContent = "";
  document.getElementById("form-title").textContent = "Додайте нову книгу";
  document.getElementById("submit-button").innerHTML = 'Додати до колекції <span>↗</span>';
  document.getElementById("cancel-edit").hidden = true;
}

function beginEdit(id) {
  const book = books.find(item => item.id === id);
  if (!book) return;
  idInput.value = String(book.id);
  titleInput.value = book.title;
  authorInput.value = book.author;
  genreInput.value = book.genre;
  yearInput.value = String(book.year);
  message.textContent = "Змініть потрібні поля та збережіть книгу.";
  document.getElementById("form-title").textContent = "Редагування книги";
  document.getElementById("submit-button").innerHTML = 'Зберегти зміни <span>↗</span>';
  document.getElementById("cancel-edit").hidden = false;
  document.getElementById("add-book").scrollIntoView({ behavior: "smooth", block: "center" });
  titleInput.focus({ preventScroll: true });
}

function deleteBook(id) {
  books = books.filter(book => book.id !== id);
  if (Number(idInput.value) === id) clearForm();
  renderBooks();
}

// Перевіряє введення та оновлює каталог без перезавантаження сторінки.
form.addEventListener("submit", event => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const author = authorInput.value.trim();
  const genre = genreInput.value.trim();
  const year = Number(yearInput.value);
  const currentYear = new Date().getFullYear();
  if (!title || !author || !genre || !yearInput.value) {
    message.textContent = "Заповніть усі поля, щоб додати книгу.";
    return;
  }
  if (!Number.isInteger(year) || year < 1450 || year > currentYear) {
    message.textContent = `Укажіть рік від 1450 до ${currentYear}.`;
    yearInput.focus();
    return;
  }
  const editingId = Number(idInput.value);
  if (editingId) {
    const index = books.findIndex(book => book.id === editingId);
    if (index >= 0) books[index] = { ...books[index], title, author, genre, year };
  } else {
    books.unshift({ id: Date.now(), title, author, genre, year, color: "#a9b39e", ink: "#415545", symbol: "✧" });
  }
  clearForm();
  renderBooks();
});

searchInput.addEventListener("input", event => {
  searchQuery = event.target.value;
  renderBooks();
});

genreFilter.addEventListener("change", event => {
  activeGenre = event.target.value;
  renderBooks();
});

document.getElementById("cancel-edit").addEventListener("click", clearForm);
document.getElementById("reset-search").addEventListener("click", () => {
  searchInput.value = "";
  searchQuery = "";
  activeGenre = "all";
  renderBooks();
});
document.getElementById("open-form").addEventListener("click", () => {
  document.getElementById("add-book").scrollIntoView({ behavior: "smooth", block: "center" });
  titleInput.focus({ preventScroll: true });
});
document.getElementById("theme-toggle").addEventListener("click", () => {
  const isDark = document.body.classList.toggle("dark");
  document.getElementById("theme-label").textContent = isDark ? "Світла тема" : "Темна тема";
  document.getElementById("theme-icon").textContent = isDark ? "☀" : "☾";
  document.getElementById("theme-toggle").setAttribute("aria-label", isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
});
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
});
document.getElementById("today-label").textContent = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric" }).format(new Date());

renderBooks();
