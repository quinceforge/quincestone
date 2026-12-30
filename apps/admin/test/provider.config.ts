import { defineConfig } from "vitest/config";
export default defineConfig({test:{include:["test/provider-verification.ts"],retry:0}});
