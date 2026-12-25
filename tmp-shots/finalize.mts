import { closeFinishedAwardYears } from "../server/services/awards";

await closeFinishedAwardYears(Date.parse("2027-01-20T00:00:00Z"));
process.exit(0);
