import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Listing } from '../types';
import { timeAgo } from '../utils/date';
import { money } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useFavorites } from '../context/FavoriteContext';
import { useChat } from '../context/ChatContext';

function Actions({ l }: { l: Listing }) {
  const cart = useCart();
  const chat = useChat();
  const inCart = cart.has(l.id);

  if (l.status === 'sold') {
    return (
      <button
        className="btn btn--ghost btn--wide"
        disabled
        style={{
          opacity: 0.8,
          cursor: 'not-allowed',
          color: '#6b7280',
          background: '#f3f4f6',
          borderColor: '#e5e7eb',
          fontWeight: 600,
        }}
      >
        Продано
      </button>
    );
  }

  if (l.status === 'reserved') {
    return (
      <button
        className="btn btn--ghost btn--wide"
        disabled
        style={{
          opacity: 0.9,
          cursor: 'not-allowed',
          color: '#b45309',
          background: '#fef3c7',
          borderColor: '#fde68a',
          fontWeight: 600,
        }}
      >
        🔒 Забронировано
      </button>
    );
  }

  if (l.offerType === 'free')
    return <button className="btn btn--dark btn--wide" disabled={inCart} onClick={() => cart.add(l)}>{inCart ? 'В корзине' : 'Забрать даром'}</button>;

  return (
    <>
      <button className="btn btn--dark" onClick={() => chat.openForListing(l)}>Написать</button>
      <button className="btn btn--green" disabled={inCart} onClick={() => cart.add(l)}>
        {inCart ? 'В корзине' : l.status === 'bookable' ? 'Забронировать' : 'Купить'}
      </button>
    </>
  );
}

export function ListingCard({ l }: { l: Listing }) {
  const [imgFailed, setImgFailed] = useState(false);
  const favorites = useFavorites();
  const inFav = favorites.has(l.id);

  const hasImage = Boolean(l.image && !imgFailed);

  return (
    <article className="card">
      <div className="card__img">
        <Link to={`/listing/${l.id}`} className="card__imglink" aria-label={l.title}>
          {hasImage ? (
            <img
              src={l.image}
              alt={l.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <span aria-hidden>📦</span>
          )}
        </Link>
        <span className="chip">{l.dorm}</span>
        <button
          className={`heart ${inFav ? 'is-active' : ''}`}
          aria-label={inFav ? 'Убрать из избранного' : 'В избранное'}
          aria-pressed={inFav}
          onClick={() => favorites.toggle(l)}
        >
          {inFav ? '♥' : '♡'}
        </button>
      </div>
      <div className="card__body">
        <div className="card__row">
          <strong className="price">{l.price === 0 ? '0 ₽' : money(l.price)}</strong>
          {l.status === 'reserved' ? (
            <span className="badge badge--hold" style={{ position: 'static' }}>Забронировано</span>
          ) : l.status === 'sold' ? (
            <span className="badge badge--sold" style={{ position: 'static' }}>Продано</span>
          ) : l.offerType === 'free' ? (
            <span className="tag tag--free">Бесплатно</span>
          ) : null}
          <time>{timeAgo(l.createdAt)}</time>
        </div>
        <h3 className="card__title"><Link to={`/listing/${l.id}`} className="plain">{l.title}</Link></h3>
        <p className="card__desc">{l.description}</p>
        <div className="card__row">
          <span className="seller">
            <i className="avatar">{l.seller.name[0]}</i>
            {l.seller.name} <small>★ {l.seller.rating.toFixed(1)} ({l.seller.reviews})</small>
          </span>
          <span className="tag">{l.seller.institute}</span>
        </div>
        <div className="card__actions"><Actions l={l} /></div>
      </div>
    </article>
  );
}