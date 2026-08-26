async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Ошибка запроса");
  }

  return data;
}

export const api = {
  getListings() {
    return request("/listings");
  },

  createListing(listing) {
    return request("/listings", {
      method: "POST",
      body: JSON.stringify(listing)
    });
  },

  me() {
    return request("/api/auth/me");
  },

  login(credentials) {
    return request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials)
    });
  },

  register(credentials) {
    return request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(credentials)
    });
  },

  logout() {
    return request("/api/auth/logout", {
      method: "POST"
    });
  }
};

