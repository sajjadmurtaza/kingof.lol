import { describe, expect, it } from "vitest";
import { sanitizeMetadataField, sanitizeProductMetadata, stripHtml } from "./sanitize-metadata";

describe("sanitize-metadata", () => {
  it("strips HTML and control characters from fields", () => {
    expect(stripHtml("<b>Hello</b> <script>alert(1)</script>")).toBe("Hello alert(1)");
    expect(sanitizeMetadataField("  ok\u0000  ", 10)).toBe("ok");
    expect(sanitizeMetadataField(null)).toBe("");
    expect(
      sanitizeProductMetadata({
        title: "<img src=x onerror=alert(1)>Acme",
        description: "Safe <b>text</b>",
        siteName: "Acme<script>",
      }),
    ).toEqual({
      title: "Acme",
      description: "Safe text",
      siteName: "Acme",
    });
  });
});
