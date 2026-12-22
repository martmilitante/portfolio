export const siteUrl = "https://reymartmilitante.dev";
export const author = "Reymart Militante";
export const linkedinUrl = "https://www.linkedin.com/in/reymartmilitante/";
export const absolute = (path: string) => new URL(path, siteUrl).href;
export const jsonLd = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
