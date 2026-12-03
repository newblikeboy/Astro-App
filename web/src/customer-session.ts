import { api } from "./api";

/** logoutCustomer revokes only the customer session and clears tab-local report/login state after success. */
export async function logoutCustomer(csrf: string) {
  await api("/logout", "POST", {}, csrf);
  sessionStorage.removeItem("m4y-guest-report");
  sessionStorage.removeItem("m4y-login-intent");
}
