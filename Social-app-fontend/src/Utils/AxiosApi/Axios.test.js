import axiosInstance, { injectAxiosStore } from "./Axios";

describe("Axios request interceptor", () => {
  const getRequestFulfilledHandler = () => {
    const handlers = axiosInstance.interceptors.request.handlers;
    return handlers.find((h) => h && typeof h.fulfilled === "function").fulfilled;
  };

  beforeEach(() => {
    injectAxiosStore({
      getState: () => ({
        login: {
          accessToken: "stale-legacy-token",
        },
      }),
      dispatch: jest.fn(),
    });
  });

  afterEach(() => {
    injectAxiosStore(null);
  });

  it("does not attach Authorization header on public auth endpoints", () => {
    const fulfilled = getRequestFulfilledHandler();

    for (const url of ["/auth/login", "/auth/register", "/auth/refresh"]) {
      const config = fulfilled({
        url,
        headers: { Authorization: "Bearer pre-existing" },
      });
      expect(config.headers.Authorization).toBeUndefined();
    }
  });

  it("attaches Authorization header on protected endpoints", () => {
    const fulfilled = getRequestFulfilledHandler();

    for (const url of ["/auth/logout", "/auth/account", "/post/get-all-posts"]) {
      const config = fulfilled({
        url,
        headers: {},
      });
      expect(config.headers.Authorization).toBe("Bearer stale-legacy-token");
    }
  });
});
