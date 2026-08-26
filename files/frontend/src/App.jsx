import { useEffect, useMemo, useState } from "react";

import { api } from "./api";

const emptyAuth = {
  email: "",
  username: "",
  password: ""
};

const emptyListing = {
  title: "",
  description: "",
  price: "",
  category: "",
  city: ""
};

function formatPrice(price) {
  return new Intl.NumberFormat("ru-KZ").format(price) + " ₸";
}

export default function App() {
  const [listings, setListings] = useState([]);
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [authMode, setAuthMode] = useState(null);
  const [authForm, setAuthForm] = useState(emptyAuth);
  const [listingForm, setListingForm] = useState(emptyListing);
  const [showListingForm, setShowListingForm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadListings() {
    const data = await api.getListings();
    setListings(data);
  }

  useEffect(() => {
    async function loadPage() {
      try {
        await loadListings();

        try {
          const currentUser = await api.me();
          setUser(currentUser);
        } catch {
          setUser(null);
        }
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    }

    loadPage();
  }, []);

  const filteredListings = useMemo(() => {
    const normalizedSearch = search.toLowerCase();
    const normalizedCity = city.toLowerCase();

    return listings.filter((listing) => {
      const matchesSearch =
        listing.title.toLowerCase().includes(normalizedSearch) ||
        listing.description.toLowerCase().includes(normalizedSearch) ||
        listing.category.toLowerCase().includes(normalizedSearch);

      const matchesCity =
        !normalizedCity ||
        listing.city.toLowerCase().includes(normalizedCity);

      return matchesSearch && matchesCity;
    });
  }, [listings, search, city]);

  async function submitAuth(event) {
    event.preventDefault();
    setError("");

    try {
      const data =
        authMode === "register"
          ? await api.register(authForm)
          : await api.login({
              email: authForm.email,
              password: authForm.password
            });

      setUser(data);
      setAuthMode(null);
      setAuthForm(emptyAuth);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function logout() {
    await api.logout();
    setUser(null);
  }

  function openListingForm() {
    if (!user) {
      setAuthMode("login");
      return;
    }

    setShowListingForm(true);
  }

  async function submitListing(event) {
    event.preventDefault();
    setError("");

    try {
      await api.createListing({
        ...listingForm,
        price: Number(listingForm.price)
      });

      setListingForm(emptyListing);
      setShowListingForm(false);
      await loadListings();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <header className="header">
        <div className="container header-content">
          <a className="logo" href="/">
            Bazar<span>Hub</span>
          </a>

          <nav className="navigation">
            {user ? (
              <>
                <span className="username">Привет, {user.username}</span>
                <button className="button button-light" onClick={logout}>
                  Выйти
                </button>
              </>
            ) : (
              <>
                <button
                  className="button button-light"
                  onClick={() => setAuthMode("login")}
                >
                  Войти
                </button>

                <button
                  className="button button-dark"
                  onClick={() => setAuthMode("register")}
                >
                  Регистрация
                </button>
              </>
            )}

            <button className="button button-primary" onClick={openListingForm}>
              + Подать объявление
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <p className="eyebrow">Объявления рядом с вами</p>
            <h1>Найдите то, что действительно нужно</h1>
            <p className="hero-description">
              Покупайте и продавайте автомобили, технику, недвижимость
              и другие товары.
            </p>

            <div className="search-panel">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Что вы ищете?"
              />

              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Город"
              />

              <button className="button button-primary">Найти</button>
            </div>
          </div>
        </section>

        <section className="container listings-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Свежие предложения</p>
              <h2>Все объявления</h2>
            </div>

            <span className="result-count">
              Найдено: {filteredListings.length}
            </span>
          </div>

          {error && <div className="alert">{error}</div>}

          {loading ? (
            <div className="empty-state">Загружаем объявления…</div>
          ) : filteredListings.length === 0 ? (
            <div className="empty-state">
              <h3>Ничего не найдено</h3>
              <p>Попробуйте изменить поисковый запрос.</p>
            </div>
          ) : (
            <div className="listing-grid">
              {filteredListings.map((listing) => (
                <article className="listing-card" key={listing.id}>
                  <div className="listing-image">
                    <span>{listing.category.slice(0, 1).toUpperCase()}</span>
                  </div>

                  <div className="listing-content">
                    <div className="listing-meta">
                      <span>{listing.category}</span>
                      <span>{listing.city}</span>
                    </div>

                    <h3>{listing.title}</h3>
                    <p>{listing.description}</p>
                    <strong>{formatPrice(listing.price)}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer>
        <div className="container">
          <strong>BazarHub</strong>
          <span>Учебный marketplace-проект</span>
        </div>
      </footer>

      {authMode && (
        <div className="modal-backdrop">
          <div className="modal">
            <button
              className="modal-close"
              onClick={() => setAuthMode(null)}
            >
              ×
            </button>

            <p className="eyebrow">
              {authMode === "register" ? "Новый аккаунт" : "С возвращением"}
            </p>

            <h2>
              {authMode === "register" ? "Регистрация" : "Вход"}
            </h2>

            <form onSubmit={submitAuth}>
              <label>
                Email
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(event) =>
                    setAuthForm({
                      ...authForm,
                      email: event.target.value
                    })
                  }
                />
              </label>

              {authMode === "register" && (
                <label>
                  Имя пользователя
                  <input
                    required
                    minLength="3"
                    value={authForm.username}
                    onChange={(event) =>
                      setAuthForm({
                        ...authForm,
                        username: event.target.value
                      })
                    }
                  />
                </label>
              )}

              <label>
                Пароль
                <input
                  required
                  type="password"
                  minLength={authMode === "register" ? 10 : 1}
                  value={authForm.password}
                  onChange={(event) =>
                    setAuthForm({
                      ...authForm,
                      password: event.target.value
                    })
                  }
                />
              </label>

              <button className="button button-primary button-wide">
                {authMode === "register" ? "Создать аккаунт" : "Войти"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showListingForm && (
        <div className="modal-backdrop">
          <div className="modal">
            <button
              className="modal-close"
              onClick={() => setShowListingForm(false)}
            >
              ×
            </button>

            <p className="eyebrow">Новое предложение</p>
            <h2>Подать объявление</h2>

            <form onSubmit={submitListing}>
              {Object.entries(listingForm).map(([field, value]) => (
                <label key={field}>
                  {field === "title" && "Название"}
                  {field === "description" && "Описание"}
                  {field === "price" && "Цена"}
                  {field === "category" && "Категория"}
                  {field === "city" && "Город"}

                  {field === "description" ? (
                    <textarea
                      required
                      value={value}
                      onChange={(event) =>
                        setListingForm({
                          ...listingForm,
                          [field]: event.target.value
                        })
                      }
                    />
                  ) : (
                    <input
                      required
                      type={field === "price" ? "number" : "text"}
                      min={field === "price" ? "0" : undefined}
                      value={value}
                      onChange={(event) =>
                        setListingForm({
                          ...listingForm,
                          [field]: event.target.value
                        })
                      }
                    />
                  )}
                </label>
              ))}

              <button className="button button-primary button-wide">
                Опубликовать
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
