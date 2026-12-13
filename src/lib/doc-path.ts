// "01-app/02-guides/upgrading/version-16.md" → "app/guides/upgrading/version-16"
export const docPath = (file: string) =>
  file
    .replace(/\.mdx?$/, "")
    .split("/")
    .map((part) => part.replace(/^\d+-/, ""))
    .join("/")
    .replace(/(^|\/)index$/, "");

export const docUrl = (file: string) => `https://nextjs.org/docs/${docPath(file)}`;
