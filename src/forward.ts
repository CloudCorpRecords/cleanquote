/**
 * cleanquote core: a forwarding client for the hosted
 * MCP server at https://eoslog.com/mcp/free.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://eoslog.com/mcp/free
 * and may be replaced with the CLEANQUOTE_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `cleanquote error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://eoslog.com/mcp/free";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/eoslog-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "Prices one residential house cleaning visit with the math behind EosLog's free cleaning price calculator: time on site from the home's size and square footage, times a frequency factor and the cleaner's hourly rate, plus supplies, drive and add-ons, adjusted for the local market and rounded to $5. Returns the price, a low to high range, hours on site, a per square foot cross-check, the math, and a link that opens the calculator with these inputs so the user can adjust them. Every input is optional and has the calculator's default.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "size": {
          "type": "string",
          "enum": [
            "1br1ba",
            "2br1ba",
            "2br2ba",
            "3br2ba",
            "4br2ba",
            "4br3ba",
            "5br3ba",
            "5br4ba",
            "6br4ba",
            "6br5ba",
            "7br5ba"
          ],
          "default": "2br1ba",
          "description": "Bedrooms and bathrooms, for example 3br2ba for 3 bedrooms and 2 bathrooms."
        },
        "sqft": {
          "type": "integer",
          "minimum": 300,
          "maximum": 10000,
          "description": "Square footage. Defaults to the typical size for the layout (1,600 for 3br2ba)."
        },
        "frequency": {
          "type": "string",
          "enum": [
            "weekly",
            "biweekly",
            "monthly",
            "deep",
            "moveout"
          ],
          "default": "biweekly",
          "description": "How often the home is cleaned. deep is a first or one-time deep clean; moveout is a one-time move-out clean."
        },
        "hourly_rate": {
          "type": "integer",
          "minimum": 20,
          "maximum": 120,
          "default": 40,
          "description": "What the cleaner bills per cleaner-hour, in US dollars."
        },
        "market": {
          "type": "string",
          "enum": [
            "rural",
            "standard",
            "coastal"
          ],
          "default": "standard",
          "description": "rural (0.80x), standard for most US metros (1.00x), or coastal for a high-cost coastal metro (1.30x)."
        },
        "addons": {
          "type": "array",
          "uniqueItems": true,
          "maxItems": 6,
          "items": {
            "type": "string",
            "enum": [
              "pets",
              "kids",
              "oven",
              "fridge",
              "trash",
              "laundry"
            ]
          },
          "description": "Extras that apply: pets (+$15), kids under 10 (+$20), oven inside (+$35), fridge inside (+$30), trash takeout (+$10), laundry, one load washed and folded (+$20)."
        }
      }
    },
    "name": "estimate_house_cleaning_price",
    "title": "Estimate a house cleaning price"
  },
  {
    "description": "Makes a professional quote (estimate) PDF for a small service business from the details the user gives: the business name, the customer, and each line item's name, quantity and price, plus an optional tax rate, discount, deposit, note and how many days the quote stays valid. EosLog adds up the subtotal, discount, tax and total, saves the quote behind an unguessable link for 90 days, and returns that link (view, download or email the PDF) and a direct PDF link. Use it when the user wants a quote or estimate to send a customer. It uses the user's prices and never sets them.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "business_name": {
          "type": "string",
          "maxLength": 100,
          "description": "The business sending the document, as it should print at the top."
        },
        "business_phone": {
          "type": "string",
          "maxLength": 30,
          "description": "Business phone to print on it."
        },
        "business_email": {
          "type": "string",
          "maxLength": 120,
          "description": "Business email to print on it."
        },
        "customer_name": {
          "type": "string",
          "maxLength": 100,
          "description": "Who the document is for, a person or a company. Printed as Customer when left out."
        },
        "title": {
          "type": "string",
          "maxLength": 150,
          "description": "Optional subject line, for example Biweekly house cleaning."
        },
        "line_items": {
          "type": "array",
          "minItems": 1,
          "maxItems": 25,
          "description": "One row per service or item, with the prices the user gives.",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "maxLength": 120,
                "description": "What the line is for."
              },
              "description": {
                "type": "string",
                "maxLength": 500,
                "description": "Optional detail under the name."
              },
              "quantity": {
                "type": "number",
                "minimum": 0.01,
                "maximum": 10000,
                "default": 1,
                "description": "Units, hours or visits."
              },
              "unit_price": {
                "type": "number",
                "minimum": 0,
                "maximum": 1000000,
                "description": "Price per unit in US dollars."
              }
            },
            "required": [
              "name",
              "unit_price"
            ]
          }
        },
        "tax_rate": {
          "type": "number",
          "minimum": 0,
          "maximum": 25,
          "default": 0,
          "description": "Sales tax percent on the subtotal after any discount, for example 8.25. The user supplies it."
        },
        "discount_percent": {
          "type": "number",
          "minimum": 0,
          "maximum": 100,
          "description": "Optional discount, as a percent off the subtotal."
        },
        "deposit_percent": {
          "type": "number",
          "minimum": 0,
          "maximum": 100,
          "description": "Optional deposit to schedule the job, as a percent of the total."
        },
        "valid_days": {
          "type": "integer",
          "minimum": 1,
          "maximum": 365,
          "default": 30,
          "description": "How many days the quote stays valid."
        },
        "message": {
          "type": "string",
          "maxLength": 1000,
          "description": "Optional note to the customer."
        }
      },
      "required": [
        "business_name",
        "line_items"
      ]
    },
    "name": "create_quote_pdf",
    "title": "Create a quote PDF"
  },
  {
    "description": "Makes a professional invoice PDF for a small service business from the details the user gives: the business name, the customer, and each line item's name, quantity and price, plus an optional tax rate, discount, payment terms, service date, invoice number and note. EosLog adds up the subtotal, discount, tax and total due, sets the due date from the payment terms, saves the invoice behind an unguessable link for 90 days, and returns that link (view, download or email the PDF) and a direct PDF link. Use it when the user wants an invoice to send a customer. It uses the user's prices and never sets them.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "business_name": {
          "type": "string",
          "maxLength": 100,
          "description": "The business sending the document, as it should print at the top."
        },
        "business_phone": {
          "type": "string",
          "maxLength": 30,
          "description": "Business phone to print on it."
        },
        "business_email": {
          "type": "string",
          "maxLength": 120,
          "description": "Business email to print on it."
        },
        "customer_name": {
          "type": "string",
          "maxLength": 100,
          "description": "Who the document is for, a person or a company. Printed as Customer when left out."
        },
        "line_items": {
          "type": "array",
          "minItems": 1,
          "maxItems": 25,
          "description": "One row per service or item, with the prices the user gives.",
          "items": {
            "type": "object",
            "properties": {
              "name": {
                "type": "string",
                "maxLength": 120,
                "description": "What the line is for."
              },
              "description": {
                "type": "string",
                "maxLength": 500,
                "description": "Optional detail under the name."
              },
              "quantity": {
                "type": "number",
                "minimum": 0.01,
                "maximum": 10000,
                "default": 1,
                "description": "Units, hours or visits."
              },
              "unit_price": {
                "type": "number",
                "minimum": 0,
                "maximum": 1000000,
                "description": "Price per unit in US dollars."
              }
            },
            "required": [
              "name",
              "unit_price"
            ]
          }
        },
        "tax_rate": {
          "type": "number",
          "minimum": 0,
          "maximum": 25,
          "default": 0,
          "description": "Sales tax percent on the subtotal after any discount, for example 8.25. The user supplies it."
        },
        "discount_percent": {
          "type": "number",
          "minimum": 0,
          "maximum": 100,
          "description": "Optional discount, as a percent off the subtotal."
        },
        "payment_terms": {
          "type": "string",
          "enum": [
            "upon_receipt",
            "net_15",
            "net_30",
            "net_45"
          ],
          "default": "upon_receipt",
          "description": "When payment is due: on receipt, or 15, 30 or 45 days after the invoice date."
        },
        "service_date": {
          "type": "string",
          "maxLength": 60,
          "description": "Optional date or period of the work, as text, for example October 2026 or 10/1 to 10/15."
        },
        "invoice_number": {
          "type": "string",
          "maxLength": 40,
          "description": "Optional invoice number. One based on the date and time is used when left out."
        },
        "notes": {
          "type": "string",
          "maxLength": 1000,
          "description": "Optional note, such as how to pay."
        }
      },
      "required": [
        "business_name",
        "line_items"
      ]
    },
    "name": "create_invoice_pdf",
    "title": "Create an invoice PDF"
  },
  {
    "description": "Says whether state sales tax (or the state's equivalent) applies to home (residential) and commercial cleaning services in one US state or DC, from EosLog's state by state reference. Each answer is what that state's own official pages say, with the official source links, the state base rate where the source states one, and the date it was checked. It is not tax advice and does not cover local taxes.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "state": {
          "type": "string",
          "minLength": 2,
          "maxLength": 40,
          "description": "Two-letter code (TX) or full name (Texas). DC is included."
        },
        "audience": {
          "type": "string",
          "enum": [
            "home",
            "commercial",
            "both"
          ],
          "default": "both",
          "description": "home for residential cleaning, commercial for offices and other businesses, or both."
        }
      },
      "required": [
        "state"
      ]
    },
    "name": "cleaning_sales_tax_by_state",
    "title": "Check if cleaning is taxable in a state"
  },
  {
    "description": "Lists adopted local laws that ban or restrict gas leaf blowers in one US state, or one city or town in it, from EosLog's sourced table: the rule, when it took or takes effect and any later phases, who is cited, the penalty, and the official sources with the date each row was checked. Also reports a state law that blocks local bans (Florida, Georgia, and Texas). Without a city it lists every place in the state briefly; pass city for the full row. A place with no row may still have a rule EosLog has not confirmed.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "state": {
          "type": "string",
          "minLength": 2,
          "maxLength": 40,
          "description": "Two-letter code (CA) or full name (California). DC is included."
        },
        "city": {
          "type": "string",
          "maxLength": 100,
          "description": "Optional city, town, village or county name, for example Los Angeles."
        }
      },
      "required": [
        "state"
      ]
    },
    "name": "gas_leaf_blower_rules",
    "title": "Look up gas leaf blower rules"
  },
  {
    "description": "Finds the free EosLog tool for a service business task: a quote or invoice generator (with a page for the trade where one exists), a price calculator for house, move-out, deep, commercial or Airbnb cleaning, pressure washing or landscaping (with the URL params that prefill it), or contract and form templates, filtered by trade when given. Returns titles and https://eoslog.com URLs. Every tool is free and needs no account.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "need": {
          "type": "string",
          "enum": [
            "quote",
            "invoice",
            "house_cleaning_price",
            "move_out_cleaning_price",
            "deep_cleaning_price",
            "commercial_cleaning_bid",
            "airbnb_cleaning_price",
            "pressure_washing_price",
            "landscaping_price",
            "contract_or_form_template"
          ],
          "description": "What the user is trying to do."
        },
        "trade": {
          "type": "string",
          "enum": [
            "hvac",
            "plumbing",
            "electrical",
            "landscaping",
            "cleaning",
            "pest_control",
            "handyman",
            "property_management",
            "pressure_washing"
          ],
          "description": "Optional trade, used to pick trade pages and templates."
        }
      },
      "required": [
        "need"
      ]
    },
    "name": "find_free_tool",
    "title": "Find a free EosLog tool"
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `cleanquote error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class CleanquoteClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).CLEANQUOTE_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "cleanquote", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): CleanquoteClient {
  return new CleanquoteClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new CleanquoteClient(deps).callTool(name, args);
}
