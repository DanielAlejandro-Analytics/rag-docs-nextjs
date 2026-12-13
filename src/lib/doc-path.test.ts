// Autoprueba: node --test src/lib/doc-path.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { docPath, docUrl } from "./doc-path.ts";

test("docPath quita la numeración, la extensión y el index", () => {
  assert.equal(docPath("01-app/02-guides/upgrading/version-16.md"), "app/guides/upgrading/version-16");
  assert.equal(docPath("01-app/02-guides/index.md"), "app/guides");
  assert.equal(docUrl("index.md"), "https://nextjs.org/docs/");
});
