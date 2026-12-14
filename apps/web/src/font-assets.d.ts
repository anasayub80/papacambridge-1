/** Font files imported from JavaScript resolve to their built URL (the root layout preloads one). */
declare module "*.woff2" {
  const url: string;
  export default url;
}
