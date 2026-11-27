import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useFavorites } from '../context/FavoriteContext';
import { money } from '../utils/format';
import type { ListingDetails } from '../api/listingDetails';
import { useChat } from '../context/ChatContext';

export function BuyBox({ l }: { l: ListingDetails }) {
  const chat = useChat();
  const cart = useCart();
  const favorites = useFavorites();
  const nav = useNavigate();
  const reserved = l.status === 'reserved';
  const inCart = cart.has(l.id);
  const inFav = favorites.has(l.id);
  const checkout = () => { if (!reserved) { cart.add(l); nav('/cart'); } };

  return (
    <section className="buybox">
      <div className="card__row">
        <span className={`tag ${reserved ? 'badge--hold' : 'tag--free'}`}>
          {reserved ? '🔒 Забронировано' : 'Доступно к заказу'}
        </span>
        <small>Арт: {l.sku}</small>
      </div>
      <h1>{l.title}</h1>
      <div className="buybox__price"><strong>{money(l.price)}</strong> <span className="tag">Без комиссии</span></div>
      <p className="muted"><small>Оплата переводом через СБП или наличными при получении</small></p>

      {reserved && (
        <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px 14px', color: '#92400e', marginBottom: '8px' }}>
          <b>Товар забронирован.</b> В корзину добавить нельзя, чат с продавцом закрыт. Но вы можете добавить его в избранное!
        </div>
      )}

      <button
        className="btn btn--green btn--wide"
        disabled={reserved}
        onClick={checkout}
        style={reserved ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
      >
        {reserved ? 'Товар забронирован' : 'Оформить заказ'}
      </button>

      <button
        className="btn btn--ghost btn--wide"
        disabled={reserved}
        onClick={checkout}
        style={reserved ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
      >
        {reserved ? 'Уже находится на брони' : 'Забронировать на 24 часа (без предоплаты)'}
      </button>

      <div className="buybox__row">
        <button
          className="btn btn--ghost"
          disabled={reserved || inCart}
          onClick={() => !reserved && cart.add(l)}
          style={reserved ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
        >
          {reserved ? 'Недоступно' : inCart ? 'В корзине' : 'В корзину'}
        </button>
        <button
          className="btn btn--ghost"
          aria-pressed={inFav}
          onClick={() => favorites.toggle(l)}
        >
          {inFav ? '♥ В избранном' : '♡ В избранное'}
        </button>
      </div>

      <button
        className="btn btn--dark btn--wide"
        disabled={reserved}
        onClick={() => !reserved && chat.openForListing(l)}
        style={reserved ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
      >
        {reserved ? 'Продавцу нельзя написать (товар забронирован)' : 'Написать продавцу в чат ТПУ'}
      </button>
      <div className="buybox__row"><small>Ответ за 5 минут</small><small>Гарантия возврата 3 дня</small></div>
    </section>
  );
}

export function DealTerms() {
  return (
    <section className="terms">
      <h2>Условия сделки и безопасность</h2>
      <ul>
        <li><b>Оплата при встрече:</b> перевод через СБП или наличные только после вашего осмотра.</li>
        <li><b>Проверка на месте:</b> можно включить в розетку на посту дежурного/вахтера.</li>
        <li><b>Соседский манибэк:</b> если в течение 3 дней выявится скрытый дефект, продавец вернет 100% средств.</li>
      </ul>
    </section>
  );
}