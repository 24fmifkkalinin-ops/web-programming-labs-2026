import React from 'react';

export function SearchBar({ value, onChange, placeholder = 'Назва, автор або жанр...' }) {
  return <label className="search-box"><span className="search-icon" aria-hidden="true">⌕</span><input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" />{placeholder.startsWith('Назва') && <kbd>⌘ K</kbd>}</label>;
}

export function BookCard({ book, saved, onFavorite, onEdit, onDelete, source = 'local' }) {
  const palette = [['#d9c89a','#61543c','✦'],['#bf7254','#fff0d9','◒'],['#d9a96f','#68482e','☼'],['#9aa99a','#334a40','❋']];
  const [color, ink, symbol] = palette[Math.abs(Number(book.id) || String(book.title).length) % palette.length];
  return <article className="book-card">
    <div className="cover" style={{ '--cover-bg': book.color || color, '--cover-shape': book.ink || ink, '--cover-ink': book.ink || ink }}>
      <span className="cover-spine" />
      {book.coverUrl && <img className="cover-image" src={book.coverUrl} alt={`Обкладинка книги «${book.title}»`} loading="lazy" onError={e => e.currentTarget.remove()} />}
      <span className="cover-symbol">{book.symbol || symbol}</span><span className="cover-label">{book.title}<small>{book.author}</small></span>
    </div>
    <div className="card-body"><div className="card-meta"><span className="genre-tag">{book.genre || 'Open Library'}</span><span className="book-year">{book.year || 'рік невідомий'}</span></div><h3 className="book-title" title={book.title}>{book.title}</h3><p className="book-author">{book.author || 'Автор невідомий'}</p>
      <div className="card-actions">
        <button className={`card-action favorite-action${saved ? ' is-saved' : ''}`} type="button" aria-pressed={saved} onClick={() => onFavorite(book)}>{saved ? '♥  В обраному' : '♡  В обране'}</button>
        {source === 'local' && <><button className="card-action" type="button" onClick={() => onEdit(book)}>✎  Редагувати</button><button className="card-action delete" type="button" onClick={() => onDelete(book.id)}>Видалити ×</button></>}
        {source === 'api' && book.key && <a className="card-action book-link" href={`https://openlibrary.org${book.key}`} target="_blank" rel="noreferrer">Деталі ↗</a>}
      </div>
    </div>
  </article>;
}

export function BookList({ books, favorites, onFavorite, onEdit, onDelete, source = 'local', empty }) {
  if (!books.length) return <div className="empty-state"><span className="empty-icon">⌕</span><h3>{empty?.title || 'Книг не знайдено'}</h3><p>{empty?.text || 'Спробуйте змінити запит або додайте нову книгу до колекції.'}</p>{empty?.action}</div>;
  return <div className={`book-grid${source === 'api' ? ' api-grid' : ''}`} aria-live="polite">{books.map((book, index) => {
    const key = String(book.key || `local:${book.id ?? index}`);
    return <BookCard key={key} book={book} source={source} saved={favorites.some(item => String(item.favoriteKey || item.key || `local:${item.id}`) === key)} onFavorite={onFavorite} onEdit={onEdit} onDelete={onDelete} />;
  })}</div>;
}

export function AddItemForm({ book, onSubmit }) {
  const [form, setForm] = React.useState({ title: '', author: '', genre: '', year: '' });
  React.useEffect(() => setForm(book ? { title: book.title, author: book.author, genre: book.genre, year: String(book.year) } : { title: '', author: '', genre: '', year: '' }), [book]);
  const update = e => setForm(current => ({ ...current, [e.target.name]: e.target.value }));
  const submit = e => { e.preventDefault(); onSubmit({ ...form, year: Number(form.year), id: book?.id }); if (!book) setForm({ title: '', author: '', genre: '', year: '' }); };
  return <form onSubmit={submit}>
    <div className="form-row"><label className="field field-wide">Назва книги<input name="title" value={form.title} onChange={update} maxLength="80" placeholder="Наприклад, Маленький принц" required /></label><label className="field">Автор<input name="author" value={form.author} onChange={update} maxLength="60" placeholder="Ім’я та прізвище" required /></label></div>
    <div className="form-row"><label className="field">Жанр<input name="genre" value={form.genre} onChange={update} maxLength="30" placeholder="Фантастика, роман..." required /></label><label className="field">Рік видання<input name="year" value={form.year} onChange={update} type="number" min="1450" max={new Date().getFullYear()} placeholder="2024" required /></label></div>
    <div className="form-actions"><button className="primary-button submit-button" type="submit">{book ? 'Зберегти зміни' : 'Додати до колекції'} <span>↗</span></button></div>
  </form>;
}
