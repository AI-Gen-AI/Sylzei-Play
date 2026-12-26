import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateBuildSha } from "../preview-metadata.js";

describe("TC-125 local: preview provenance and crawler instructions",()=>{
  it("requires a complete commit SHA and never invents a missing one",()=>{
    const sha="0123456789abcdef0123456789abcdef01234567";
    expect(validateBuildSha(sha)).toBe(sha);
    for(const invalid of [undefined,"1234567","x".repeat(40),sha+"\n",`<${sha.slice(1)}`]){
      expect(validateBuildSha(invalid)).toBe("");
    }
  });
  it("includes noindex in the HTML independently of client JavaScript",()=>{
    const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
    expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"\s*\/>/);
  });
});
