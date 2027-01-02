/** Game data names files from the site root. A build that lives in a folder keeps working. */
export const asset = (path: string): string => path.startsWith("/") ? import.meta.env.BASE_URL + path.slice(1) : path;
