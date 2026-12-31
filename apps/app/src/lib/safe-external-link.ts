/*
 * Derived from Formbricks packages/survey-ui/src/lib/url.ts (MIT-licensed package).
 * Copyright (c) 2024 Formbricks GmbH.
 * Source: https://github.com/formbricks/formbricks/tree/main/packages/survey-ui
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
/**
 * True when a stored survey link target is safe to hand to `window.open()` or `location.replace()`.
 *
 * `@formbricks/types` constrains the scheme of these fields (and on write checks the URL's format),
 * but the renderer must not depend on that alone: it is handed survey JSON from the API, and rows
 * written before that validation landed — or through a write path that skips validation, as draft
 * survey updates do — can still carry a `javascript:`, `data:` or `vbscript:` URL, which executes on
 * the survey's own origin when navigated to.
 *
 * Parsing (rather than a prefix test) normalizes obfuscated schemes such as `java\tscript:`, which a
 * `startsWith` check would wave through. Kept local rather than imported from `@formbricks/types`
 * because this package deliberately carries no dependency on it — the same reason `isSafeMediaUrl`
 * lives here. `packages/surveys/src/lib/safe-link-url-parity.test.ts` holds the scheme list equal to
 * `SAFE_LINK_VALIDATORS` in `packages/types/common.ts`.
 */
export const isSafeLinkUrl = (url: string): boolean => {
  try {
    const { protocol } = new URL(url.trim());
    return protocol === "https:" || protocol === "http:" || protocol === "mailto:" || protocol === "tel:";
  } catch {
    return false;
  }
};
