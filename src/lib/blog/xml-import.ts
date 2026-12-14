import DOMPurify from "isomorphic-dompurify";

export interface ParsedXmlPost {
  index: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  imageAlt: string;
  categories: string[];
  tags: string[];
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  errors: string[];
  warnings: string[];
  isValid: boolean;
}

export interface XmlParseResult {
  posts: ParsedXmlPost[];
  fatalError?: string;
}

export const MAX_XML_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const SAMPLE_BLOG_IMPORT_XML = `<?xml version="1.0" encoding="UTF-8"?>
<posts>
  <post>
    <title>7 Proven Strategies to Build an Emergency Fund</title>
    <slug>build-an-emergency-fund</slug>
    <excerpt>
      Learn practical strategies to build an emergency fund and improve your financial security.
    </excerpt>
    <content>
      <h2>Introduction</h2>
      <p>Building an emergency fund is an important step towards financial stability.</p>
      <h2>Start Saving Today</h2>
      <p>Set a monthly savings target and track your progress consistently.</p>
      <ul>
        <li>Define your 3 to 6 month expense target</li>
        <li>Automate monthly transfers right after payday</li>
        <li>Review recurring expenses inside Saviora</li>
      </ul>
    </content>
    <featured_image>https://saviora.app/images/og-image.png</featured_image>
    <image_alt>Emergency fund savings planning</image_alt>
    <categories>
      <category>Budgeting &amp; Saving</category>
      <category>Personal Finance</category>
    </categories>
    <tags>
      <tag>Budgeting</tag>
      <tag>Emergency Fund</tag>
      <tag>Saving Goals</tag>
    </tags>
    <seo>
      <title>Emergency Fund Guide – Saviora</title>
      <description>Discover practical emergency fund strategies.</description>
      <canonical_url>https://saviora.app/blog/build-an-emergency-fund</canonical_url>
    </seo>
  </post>
</posts>
`;

export function slugifyBlogValue(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeTaxonomyKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isSafeHttpOrRelativeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const IMPORT_ALLOWED_TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "hr",
  "br",
  "span",
  "div",
  "sub",
  "sup",
  "figure",
  "figcaption",
  "mark",
];

const IMPORT_ALLOWED_ATTR = [
  "href",
  "target",
  "rel",
  "title",
  "src",
  "alt",
  "width",
  "height",
  "class",
  "colspan",
  "rowspan",
  "align",
  "data-callout",
  "data-align",
  "data-width",
];

const SAFE_URI_REGEXP = /^(?:(?:https?|mailto|tel):|\/(?!\/)|#)/i;

/**
 * Strictly sanitizes HTML imported from XML files, removing scripts, event handlers,
 * unsafe protocols, forms, and iframes while preserving rich formatting elements.
 */
export function sanitizeImportedHtml(rawHtml: string): {
  html: string;
  strippedUnsafe: boolean;
} {
  if (!rawHtml || !rawHtml.trim()) {
    return { html: "", strippedUnsafe: false };
  }

  const trimmed = rawHtml.trim();
  const hadUnsafePattern =
    /<\s*(script|style|iframe|object|embed|form|meta|link|base)\b/i.test(trimmed) ||
    /\bon[a-z]+\s*=/i.test(trimmed) ||
    /javascript\s*:/i.test(trimmed);

  // Convert plain-text-only content into clean paragraphs
  const hasHtml = /<\/?[a-z][\s\S]*>/i.test(trimmed);
  const prepared = hasHtml
    ? trimmed
    : trimmed
        .split(/\n{2,}/)
        .map((para) => `<p>${para.trim().replace(/\n/g, "<br />")}</p>`)
        .join("");

  const clean = DOMPurify.sanitize(prepared, {
    ALLOWED_TAGS: IMPORT_ALLOWED_TAGS,
    ALLOWED_ATTR: IMPORT_ALLOWED_ATTR,
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "style"],
    ALLOWED_URI_REGEXP: SAFE_URI_REGEXP,
    RETURN_DOM: false,
    RETURN_DOM_FRAGMENT: false,
  });

  return {
    html: typeof clean === "string" ? clean.trim() : "",
    strippedUnsafe: hadUnsafePattern,
  };
}

function getDirectChildElement(parent: Element, tagNames: string[]): Element | null {
  const lowered = tagNames.map((t) => t.toLowerCase());
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (lowered.includes(child.tagName.toLowerCase())) {
      return child;
    }
  }
  return null;
}

function getDirectChildText(parent: Element, tagNames: string[]): string {
  const el = getDirectChildElement(parent, tagNames);
  if (!el) return "";
  return (el.textContent || "").replace(/\s+/g, " ").trim();
}

function extractRawContentFromElement(contentEl: Element | null): string {
  if (!contentEl) return "";

  const hasElementChildren = Array.from(contentEl.childNodes).some(
    (node) => node.nodeType === 1 // Node.ELEMENT_NODE
  );

  if (hasElementChildren) {
    const serializer = new XMLSerializer();
    const parts: string[] = [];
    for (let i = 0; i < contentEl.childNodes.length; i++) {
      const node = contentEl.childNodes[i];
      if (node.nodeType === 1) {
        let serialized = serializer.serializeToString(node);
        // Strip redundant XML namespace declarations that XMLSerializer may attach
        serialized = serialized.replace(/\s+xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/gi, "");
        parts.push(serialized);
      } else if (node.nodeType === 3 || node.nodeType === 4) {
        const text = node.nodeValue || "";
        if (text.trim()) {
          parts.push(text.trim());
        }
      }
    }
    return parts.join("\n").trim();
  }

  // CDATA or text/escaped HTML inside <content>
  return (contentEl.textContent || "").trim();
}

function extractStringList(
  parent: Element,
  containerTags: string[],
  itemTags: string[]
): string[] {
  const container = getDirectChildElement(parent, containerTags);
  if (!container) return [];

  const loweredItemTags = itemTags.map((t) => t.toLowerCase());
  const seen = new Set<string>();
  const results: string[] = [];

  for (let i = 0; i < container.children.length; i++) {
    const child = container.children[i];
    if (loweredItemTags.includes(child.tagName.toLowerCase())) {
      const value = (child.textContent || "").replace(/\s+/g, " ").trim();
      const key = normalizeTaxonomyKey(value);
      if (value && !seen.has(key)) {
        seen.add(key);
        results.push(value);
      }
    }
  }

  // Also allow comma-separated fallback if no nested child tags were used
  if (results.length === 0 && container.children.length === 0) {
    const raw = (container.textContent || "").trim();
    if (raw) {
      for (const token of raw.split(",")) {
        const value = token.replace(/\s+/g, " ").trim();
        const key = normalizeTaxonomyKey(value);
        if (value && !seen.has(key)) {
          seen.add(key);
          results.push(value);
        }
      }
    }
  }

  return results;
}

/**
 * Parses and validates an XML string containing one or more <post> elements.
 * Runs in browser environments using the native DOMParser & XMLSerializer APIs.
 */
export function parseBlogPostsXml(xmlString: string): XmlParseResult {
  if (!xmlString || !xmlString.trim()) {
    return {
      posts: [],
      fatalError: "The uploaded XML file is empty.",
    };
  }

  if (typeof DOMParser === "undefined") {
    return {
      posts: [],
      fatalError: "XML parser is unavailable in this environment.",
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString.trim(), "application/xml");

  const parserError = doc.querySelector("parsererror");
  if (parserError) {
    const rawError = (parserError.textContent || "").replace(/\s+/g, " ").trim();
    return {
      posts: [],
      fatalError: rawError
        ? `Malformed XML syntax: ${rawError.slice(0, 220)}`
        : "Malformed XML file. Please verify all XML tags are properly closed and special characters like & are escaped as &amp;.",
    };
  }

  const root = doc.documentElement;
  if (!root) {
    return {
      posts: [],
      fatalError: "No root XML element found.",
    };
  }

  let postElements: Element[] = [];
  const rootName = root.tagName.toLowerCase();
  if (rootName === "post") {
    postElements = [root];
  } else {
    // Collect direct <post> children first, or fallback to nested <post> tags
    const directPosts = Array.from(root.children).filter(
      (el) => el.tagName.toLowerCase() === "post"
    );
    postElements =
      directPosts.length > 0
        ? directPosts
        : Array.from(doc.getElementsByTagName("post"));
  }

  if (postElements.length === 0) {
    return {
      posts: [],
      fatalError:
        "No <post> elements were found in this XML file. Expected <posts><post>...</post></posts>.",
    };
  }

  const seenSlugsInFile = new Set<string>();
  const parsedPosts: ParsedXmlPost[] = postElements.map((postEl, index) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const title = getDirectChildText(postEl, ["title"]);
    const rawSlug = getDirectChildText(postEl, ["slug"]);
    const slug = slugifyBlogValue(rawSlug || title);

    if (!title) {
      errors.push("Missing required <title> field.");
    }

    if (!rawSlug && title) {
      warnings.push(`No <slug> provided; generated "${slug}" from title.`);
    }

    if (!slug) {
      errors.push("Unable to generate a valid URL slug.");
    } else if (seenSlugsInFile.has(slug)) {
      errors.push(`Duplicate slug "${slug}" appears multiple times in this XML file.`);
    } else {
      seenSlugsInFile.add(slug);
    }

    const excerpt = getDirectChildText(postEl, [
      "excerpt",
      "short_description",
      "short_excerpt",
      "summary",
      "description",
    ]);

    const contentEl = getDirectChildElement(postEl, ["content", "body", "article_content"]);
    const rawContent = extractRawContentFromElement(contentEl);
    const { html: sanitizedContent, strippedUnsafe } = sanitizeImportedHtml(rawContent);

    const plainTextContent = sanitizedContent.replace(/<[^>]+>/g, " ").trim();
    if (!plainTextContent) {
      errors.push("Missing required <content> field.");
    }
    if (strippedUnsafe) {
      warnings.push("Unsafe scripts, styles, or event attributes were automatically removed from content.");
    }

    const featuredImage = getDirectChildText(postEl, [
      "featured_image",
      "featuredImage",
      "image",
      "thumbnail",
    ]);
    if (featuredImage && !isSafeHttpOrRelativeUrl(featuredImage)) {
      errors.push("Invalid <featured_image> URL (must start with https://, http://, or /).");
    }

    const imageAlt = getDirectChildText(postEl, [
      "image_alt",
      "featured_image_alt",
      "imageAlt",
      "alt",
    ]);

    const categories = extractStringList(postEl, ["categories"], ["category"]);
    const tags = extractStringList(postEl, ["tags"], ["tag"]);

    const seoEl = getDirectChildElement(postEl, ["seo"]);
    const seoTitle =
      (seoEl ? getDirectChildText(seoEl, ["title", "seo_title"]) : "") ||
      getDirectChildText(postEl, ["seo_title", "seoTitle"]);
    const metaDescription =
      (seoEl ? getDirectChildText(seoEl, ["description", "meta_description"]) : "") ||
      getDirectChildText(postEl, ["meta_description", "metaDescription"]);
    const canonicalUrl =
      (seoEl ? getDirectChildText(seoEl, ["canonical_url", "canonicalUrl", "canonical"]) : "") ||
      getDirectChildText(postEl, ["canonical_url", "canonicalUrl"]);

    if (canonicalUrl && !isSafeHttpOrRelativeUrl(canonicalUrl)) {
      errors.push("Invalid <canonical_url> URL (must start with https:// or http://).");
    }

    return {
      index,
      title,
      slug,
      excerpt,
      content: sanitizedContent,
      featuredImage,
      imageAlt,
      categories,
      tags,
      seoTitle,
      metaDescription,
      canonicalUrl,
      errors,
      warnings,
      isValid: errors.length === 0,
    };
  });

  return { posts: parsedPosts };
}
