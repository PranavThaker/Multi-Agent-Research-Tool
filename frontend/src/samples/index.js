// Public example reports shown to visitors who are not logged in. They are static files
// compiled into the frontend, so browsing them needs no login, database or API call.
import covid from "./covid-economy.json";
import india from "./india-gdp.json";
import quantum from "./quantum-cryptography.json";

export const SAMPLES = [quantum, india, covid].map((r) => ({ ...r, sample: true }));
