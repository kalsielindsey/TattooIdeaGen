import { Client, Environment } from "square/legacy";

const squareClient = new Client({
  bearerAuthCredentials: {
    accessToken: process.env.SQUARE_ACCESS_TOKEN || "",
  },
  environment: process.env.NODE_ENV === "production" ? Environment.Production : Environment.Sandbox,
});

export { squareClient };
export const catalogApi = squareClient.catalogApi;
export const subscriptionsApi = squareClient.subscriptionsApi;
export const customersApi = squareClient.customersApi;
export const paymentsApi = squareClient.paymentsApi;
export const locationsApi = squareClient.locationsApi;
export const cardsApi = squareClient.cardsApi;
