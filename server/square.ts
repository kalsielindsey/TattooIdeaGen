import { SquareClient, SquareEnvironment } from "square";

const squareClient = new SquareClient({
  token: process.env.SQUARE_ACCESS_TOKEN || "",
  environment: process.env.NODE_ENV === "production" ? SquareEnvironment.Production : SquareEnvironment.Sandbox,
});

export { squareClient };
export const catalog = squareClient.catalog;
export const subscriptions = squareClient.subscriptions;
export const customers = squareClient.customers;
export const payments = squareClient.payments;
