import React from 'react';
import { AddItemForm, BookList, SearchBar } from './components.jsx';

const STORAGE = { books: 'chytalnya-lr2-books', favorites: 'chytalnya-lr2-favorites', settings: 'chytalnya-lr2-settings', query: 'chytalnya-lr2-api-query' };
const palette = [['#d9c89a','#61543c','✦'],['#bf7254','#fff0d9','◒'],['#d9a96f','#68482e','☼'],['#9aa99a','#334a40','❋']];
function readStorage(key, fallback) { try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); } catch { return fallback; } }
// Зберігає стан компонента між відкриттями сторінки у форматі JSON.
function useStoredState(key, initial) {
  const [value, setValue] = React.useState(() => readStorage(key, initial));
  React.useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}

function App() {
  const [books, setBooks] = useStoredState(STORAGE.books, null);
  const [favorites, setFavorites] = useStoredState(STORAGE.favorites, []);
  const [settings, setSettings] = useStoredState(STORAGE.settings, {});
  const [apiQuery, setApiQuery] = useStoredState(STORAGE.query, '');
  const [query, setQuery] = React.useState('');
  const [genre, setGenre] = React.useState('all');
  const [sort, setSort] = React.useState('default');
  const [editing, setEditing] = React.useState(null);
  const [formMessage, setFormMessage] = React.useState('');
  const [apiInput, setApiInput] = React.useState(apiQuery);
  const [apiBooks, setApiBooks] = React.useState([]);
  const [apiState, setApiState] = React.useState({ kind: 'idle', text: 'Введіть запит, щоб шукати книги в Open Library.' });
  const [dataState, setDataState] = React.useState('loading');
  const controller = React.useRef(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data.json`).then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); }).then(data => {
      if (cancelled) return;
      if (!Array.isArray(data)) throw new Error('Некоректний формат data.json');
      setBooks(current => current || data); setDataState('data');
    }).catch(() => { if (!cancelled) { setDataState('error'); setBooks(current => current || []); } });
    return () => { cancelled = true; };
  }, []);
  React.useEffect(() => { document.body.classList.toggle('dark', settings.theme === 'dark'); }, [settings.theme]);

  // Скасовує попередній запит, щоб показати результат останнього пошуку.
  const runSearch = React.useCallback(async term => {
    const clean = term.trim();
    if (!clean) { setApiState({ kind: 'idle', text: 'Введіть назву книги або автора для пошуку.' }); return; }
    setApiQuery(clean); setApiInput(clean); controller.current?.abort(); controller.current = new AbortController();
    setApiBooks([]); setApiState({ kind: 'loading', text: 'Завантаження…' });
    const params = new URLSearchParams({ q: clean, fields: 'key,title,author_name,first_publish_year,cover_i,edition_count', limit: '12' });
    try {
      const response = await fetch(`https://openlibrary.org/search.json?${params}`, { headers: { Accept: 'application/json' }, signal: controller.current.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const found = (data.docs || []).filter(item => item.title).map((item, index) => {
        const [color, ink, symbol] = palette[index % palette.length];
        return { id: `api-${item.key || index}`, key: item.key, title: item.title, author: item.author_name?.slice(0, 2).join(', ') || 'Автор невідомий', year: item.first_publish_year || '', genre: 'Open Library', coverUrl: item.cover_i ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg` : '', color, ink, symbol };
      });
      setApiBooks(found); setApiState({ kind: found.length ? 'success' : 'empty', text: found.length ? `Знайдено ${data.numFound ?? found.length} записів. Показано перші ${found.length}.` : 'Даних не знайдено.' });
    } catch (error) { if (error.name !== 'AbortError') setApiState({ kind: 'error', text: 'Не вдалося завантажити дані. Перевірте з’єднання та повторіть запит.' }); }
  }, [setApiQuery]);
  React.useEffect(() => { if (apiQuery) runSearch(apiQuery); }, []);

  const visibleBooks = React.useMemo(() => {
    const q = query.trim().toLocaleLowerCase('uk');
    const list = (books || []).filter(book => (!q || `${book.title} ${book.author} ${book.genre}`.toLocaleLowerCase('uk').includes(q)) && (genre === 'all' || book.genre === genre));
    if (sort === 'title') list.sort((a,b) => a.title.localeCompare(b.title, 'uk'));
    if (sort === 'year-desc') list.sort((a,b) => Number(b.year) - Number(a.year));
    if (sort === 'year-asc') list.sort((a,b) => Number(a.year) - Number(b.year));
    return list;
  }, [books, query, genre, sort]);
  const genres = [...new Set((books || []).map(book => book.genre))].sort((a,b) => a.localeCompare(b, 'uk'));
  const toggleFavorite = book => {
    const key = String(book.key || `local:${book.id}`);
    setFavorites(current => current.some(item => String(item.favoriteKey || item.key || `local:${item.id}`) === key) ? current.filter(item => String(item.favoriteKey || item.key || `local:${item.id}`) !== key) : [{ ...book, favoriteKey: key }, ...current]);
  };
  const submitBook = value => {
    const year = Number(value.year), currentYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 1450 || year > currentYear) { setFormMessage(`Укажіть рік від 1450 до ${currentYear}.`); return; }
    setBooks(current => value.id ? current.map(book => book.id === value.id ? { ...book, ...value } : book) : [{ ...value, id: Date.now(), ...paletteFields(value.title) }, ...(current || [])]);
    setEditing(null); setFormMessage('');
  };
  const deleteBook = id => { const book = books.find(item => item.id === id); setBooks(current => current.filter(item => item.id !== id)); if (book) setFavorites(current => current.filter(item => (item.favoriteKey || item.key) !== `local:${id}`)); if (editing?.id === id) setEditing(null); };
  const changeSetting = (key, value) => setSettings(current => ({ ...current, [key]: value }));

  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#top"><span className="brand-mark">ч.</span><span className="brand-name">читальня<span className="brand-dot">.</span></span></a><div className="side-label">БІБЛІОТЕКА</div><nav className="side-nav"><a className="nav-item is-active" href="#catalog"><span className="nav-icon">▦</span>Усі книги<span className="nav-count">{String(books?.length || 0).padStart(2,'0')}</span></a><a className="nav-item" href="#favorites"><span className="nav-icon">♡</span>Обране<span className="nav-count">{String(favorites.length).padStart(2,'0')}</span></a><a className="nav-item" href="#api-library"><span className="nav-icon">⌕</span>Пошук в API</a><a className="nav-item" href="#add-book"><span className="nav-icon">＋</span>Додати книгу</a></nav><div className="sidebar-bottom"><div className="reading-note"><span className="note-spark">✳</span><p>Кожна прочитана книга відкриває нову кімнату у власному домі.</p><span className="note-author">Еріх Марія Ремарк</span></div><button className="theme-toggle" type="button" onClick={() => changeSetting('theme', settings.theme === 'dark' ? 'light' : 'dark')}><span>{settings.theme === 'dark' ? '☀' : '☾'}</span><span id="theme-label">{settings.theme === 'dark' ? 'Світла тема' : 'Темна тема'}</span><span className="toggle-track"><span className="toggle-thumb" /></span></button><div className="sidebar-foot">ПЕРСОНАЛЬНА КОЛЕКЦІЯ <span>·</span> 2026</div></div></aside>
    <main id="top" className="main-content"><header className="topbar"><div className="breadcrumb">Моя бібліотека <span>/</span> Колекція</div><div className="topbar-right"><span className="today-label">{new Intl.DateTimeFormat('uk-UA',{day:'numeric',month:'long',year:'numeric'}).format(new Date())}</span><span className="avatar">Ч</span></div></header>
      <section className="hero" id="catalog"><div className="hero-copy"><div className="eyebrow"><span /> ВАША КНИЖКОВА ПОЛИЦЯ</div><h1>Знайдіть свою<br/><em>наступну історію.</em></h1><p>Ваша колекція, збережені книги та пошук у каталозі Open Library.</p></div><div className="hero-art" aria-hidden="true"><div className="sun-disc"/><div className="plant plant-one"><i/><i/><i/><i/></div><div className="book-stack"><span className="book book-a"/><span className="book book-b"/><span className="book book-c"/><span className="book book-d"/></div><div className="little-star">✳</div></div></section>
      <section className="catalog-section"><div className="section-heading"><div><div className="eyebrow muted">КОЛЕКЦІЯ</div><h2>Книги на полиці</h2></div><a className="primary-button" href="#add-book">＋ Додати книгу</a></div><div className="toolbar"><SearchBar value={query} onChange={setQuery}/><label className="filter-label" htmlFor="genre-filter">Жанр</label><select id="genre-filter" value={genre} onChange={e => setGenre(e.target.value)}><option value="all">Усі жанри</option>{genres.map(item => <option key={item}>{item}</option>)}</select><label className="filter-label" htmlFor="sort-filter">Сортування</label><select id="sort-filter" value={sort} onChange={e => {setSort(e.target.value);changeSetting('sort',e.target.value)}}><option value="default">За замовчуванням</option><option value="title">За назвою</option><option value="year-desc">Новіші спочатку</option><option value="year-asc">Старіші спочатку</option></select><span className="result-count">{visibleBooks.length} з {books?.length || 0} книг</span></div>
        {dataState === 'loading' ? <div className="empty-state"><h3>Завантаження каталогу…</h3></div> : dataState === 'error' ? <div className="empty-state"><h3>Не вдалося завантажити локальні дані</h3><p>Перевірте файл data.json і повторіть запуск застосунку.</p></div> : <BookList books={visibleBooks} favorites={favorites} onFavorite={toggleFavorite} onEdit={book => {setEditing(book);setFormMessage('Змініть потрібні поля та збережіть книгу.');}} onDelete={deleteBook} empty={{action: query || genre !== 'all' ? <button className="text-button" onClick={() => {setQuery('');setGenre('all')}}>Очистити пошук</button> : null}}/>}</section>
      <section className="api-section" id="api-library"><div className="section-heading"><div><div className="eyebrow muted">ЗОВНІШНІ ДАНІ · OPEN LIBRARY</div><h2>Знайти нову книгу</h2></div><span className="api-badge">REST API · GET</span></div><form className="api-search" onSubmit={e => {e.preventDefault();runSearch(apiInput);}}><div className="search-box"><span className="search-icon">⌕</span><input type="search" value={apiInput} onChange={e => setApiInput(e.target.value)} placeholder="Введіть назву книги або автора..."/><button className="primary-button" type="submit">Шукати <span>↗</span></button></div></form><div className="api-status" data-state={apiState.kind} role="status" aria-live="polite"><span className="status-dot"/><span>{apiState.text}</span>{apiState.kind === 'error' && <button className="text-button" onClick={() => runSearch(apiQuery)}>Повторити спробу</button>}</div>{apiBooks.length > 0 && <BookList books={apiBooks} favorites={favorites} onFavorite={toggleFavorite} source="api"/>}</section>
      <section className="favorites-section" id="favorites"><div className="section-heading"><div><div className="eyebrow muted">ВАША ВИБІРКА</div><h2>Обрані книги</h2></div><span className="result-count">{favorites.length} збережено</span></div><BookList books={favorites} favorites={favorites} onFavorite={toggleFavorite} source="favorites" empty={{title:'Поки що немає обраних книг',text:'Додайте книги до обраного з каталогу або результатів пошуку.'}}/></section>
      <section className="form-panel" id="add-book"><div className="form-intro"><div className="eyebrow muted">ПОПОВНІТЬ КОЛЕКЦІЮ</div><h2>{editing ? 'Редагування книги' : 'Додайте нову книгу'}</h2><p>Збережіть назву, автора та кілька деталей. Книга одразу з’явиться на вашій полиці.</p><div className="form-decoration">✳</div></div><div>{formMessage && <p className="form-message">{formMessage}</p>}<AddItemForm key={editing?.id || 'new'} book={editing} onSubmit={submitBook}/>{editing && <button className="secondary-button" type="button" onClick={() => {setEditing(null);setFormMessage('')}}>Скасувати редагування</button>}</div></section>
      <footer className="main-footer"><span>Зроблено для тих, хто любить читати.</span><span>ЧИТАЙТЕ У СВОЄМУ ТЕМПІ <b>✳</b></span></footer>
    </main>
  </div>;
}

function paletteFields(title) { const [color, ink, symbol] = palette[Math.abs(String(title).length) % palette.length]; return { color, ink, symbol }; }
export default App;
