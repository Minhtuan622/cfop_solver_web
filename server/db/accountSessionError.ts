/** Session issuance rejected by the authoritative account row inside the
 * transaction, even if an earlier authentication precheck succeeded. */
export class AccountSessionUnavailableError extends Error {
  constructor(readonly code: "ACCOUNT_LOCKED" | "ACCOUNT_MISSING") {
    super(code);
    this.name = "AccountSessionUnavailableError";
  }
}
