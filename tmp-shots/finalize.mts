import { closeFinishedAwardMonths } from "../server/services/awards";

await closeFinishedAwardMonths(Date.parse("2027-01-02T00:00:00Z"));
process.exit(0);
